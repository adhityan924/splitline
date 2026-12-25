"""Create Splitline's local qualifying comparison data from archived OpenF1 records."""

import json
from bisect import bisect_left
from datetime import datetime, timedelta
from pathlib import Path
from statistics import median
from time import sleep
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parent
CACHE = ROOT / ".cache"
DATA = ROOT / "web/data"
CIRCUITS = {
    9586: ("monza", "Italian Grand Prix", "Monza", 5793),
    9554: ("silverstone", "British Grand Prix", "Silverstone", 5891),
    9570: ("spa", "Belgian Grand Prix", "Spa-Francorchamps", 7004),
}
TEAMS = {"McLaren": "McLaren", "Ferrari": "Ferrari", "Mercedes": "Mercedes", "Red Bull Racing": "Red Bull"}


def records(kind, key=None, lap=None):
    params = {"session_key": key} if key else {"year": 2024, "session_name": "Qualifying"}
    name = f"{key}-{kind}" if key else kind
    if lap:
        start = datetime.fromisoformat(lap["date_start"]).replace(tzinfo=None)
        driver = lap["driver_number"]
        params.update({"driver_number": driver, "date>": (start - timedelta(seconds=1)).isoformat(timespec="seconds"),
                       "date<": (start + timedelta(seconds=lap["lap_duration"] + 2)).isoformat(timespec="seconds")})
        name += f"-{driver}"
    path = CACHE / f"{name}.json"
    if path.exists():
        rows = json.loads(path.read_text())
    else:
        print(f"Fetching {name}", flush=True)
        rows = download(kind, params)
    if not isinstance(rows, list) or not rows or (key and any(row["session_key"] != key for row in rows)):
        raise ValueError(f"Missing or mismatched OpenF1 response for {name}")
    if not path.exists():
        temp = path.with_suffix(".tmp")
        temp.write_text(json.dumps(rows, separators=(",", ":")))
        temp.replace(path)
    return rows


def download(kind, params):
    request = Request("https://api.openf1.org/v1/" + kind + "?" + urlencode(params),
                      headers={"User-Agent": "Splitline/1.0"})
    for attempt in range(3):
        sleep(0.75)
        try:
            with urlopen(request, timeout=25) as response:
                return json.load(response)
        except HTTPError as error:
            if attempt == 2 or error.code not in {429, 500, 502, 503, 504}:
                raise
            sleep(65 if error.code == 429 else 3 * (attempt + 1))


def finalists(key):
    people = {p["driver_number"]: p for p in records("drivers", key) if p["team_name"] in TEAMS}
    laps = records("laps", key)
    stints = records("stints", key)
    for result in sorted(records("session_result", key), key=lambda r: r["position"] or 99):
        number = result["driver_number"]
        times = result["duration"]
        if number not in people or not isinstance(times, list) or len(times) < 3 or not times[2] or result["dsq"]:
            continue
        matches = [lap for lap in laps if lap["driver_number"] == number and lap["lap_duration"] == times[2]
                   and lap["date_start"] and not lap["is_pit_out_lap"]]
        if not matches:
            raise ValueError(f"No matching Q3 lap for {number} at {key}")
        lap = max(matches, key=lambda row: row["lap_number"])
        tyre = next((s["compound"] for s in stints if s["driver_number"] == number
                     and s["lap_start"] <= lap["lap_number"] <= s["lap_end"]), None)
        yield people[number], lap, result["position"], tyre


def series(rows, lap, channels):
    start = datetime.fromisoformat(lap["date_start"])
    values = []
    for row in rows:
        if row["driver_number"] != lap["driver_number"]:
            raise ValueError("Mismatched driver")
        elapsed = round((datetime.fromisoformat(row["date"]) - start).total_seconds(), 3)
        values.append((elapsed, *(row[field] for field in channels)))
    values.sort()
    if not values or values[0][0] > 0 or values[-1][0] < lap["lap_duration"]:
        raise ValueError("Track does not span the timed lap")
    if any(a[0] >= b[0] for a, b in zip(values, values[1:])):
        raise ValueError("Duplicate timestamps")
    return values


def interp(t, times, values):
    i = bisect_left(times, t)
    if i < len(times) and times[i] == t:
        return values[i]
    if not 0 < i < len(times):
        raise ValueError("Outside the recorded window")
    ratio = (t - times[i-1]) / (times[i] - times[i-1])
    return values[i-1] + ratio * (values[i] - values[i-1])


def integrate(times, speeds):
    if any(v is None or not 0 < v <= 400 for v in speeds):
        raise ValueError("Missing or invalid speed")
    distance = [0]
    for i in range(1, len(times)):
        dt = times[i] - times[i-1]
        if not 0 < dt <= 2:
            raise ValueError("Unreliable speed coverage")
        distance.append(distance[-1] + (speeds[i-1] + speeds[i]) * dt / 7.2)
    return distance


def trace(person, lap, pos, compound, rows):
    raw = series(rows, lap, ["speed", "throttle", "brake", "n_gear"])
    raw_t, raw_v = zip(*((p[0], p[1]) for p in raw))
    if None in raw_v:
        raise ValueError("Cannot integrate a lap with missing speed readings")
    duration = lap["lap_duration"]
    sectors = [lap[f"duration_sector_{n}"] for n in (1, 2, 3)]
    if any(not n or n <= 0 for n in sectors) or abs(sum(sectors) - duration) > .0011:
        raise ValueError("Inconsistent lap time")
    splits = [sectors[0], round(sum(sectors[:2]), 3)]
    gaps = [(a, b) for a,b in zip(raw_t, raw_t[1:]) if round(b-a, 3) > .8 and b > 0 and a < duration]
    if any(b-a > 2 for a,b in gaps):
        raise ValueError("Telemetry gap exceeds two seconds")
    times = sorted({0, duration, *splits, *(t for t in raw_t if 0 < t < duration),
                    *(round((a+b)/2, 4) for a,b in gaps if 0 < (a+b)/2 < duration)})
    speeds = [interp(t, raw_t, raw_v) for t in times]
    lengths = integrate(times, speeds)
    points = []
    for t, v, length in zip(times, speeds, lengths):
        i = bisect_left(raw_t, t)
        if any(a < t < b for a,b in gaps):
            channels = [None] * 4
        else:
            nearest = min(raw[max(0, i-1):i+1], key=lambda row: abs(t-row[0]))
            _, _, throttle, brake, gear = nearest
            channels = [round(v, 2), throttle if throttle in range(101) else None,
                        brake if brake in (0, 100) else None, gear if gear in range(1, 9) else None]
        points.append([length/lengths[-1], t, *channels])
    return dict(code=person["name_acronym"], name=person["first_name"]+" "+person["last_name"],
                number=person["driver_number"], team=TEAMS[person["team_name"]], lap=lap["lap_number"],
                time=duration, sectors=sectors, samples=points, position=pos, compound=compound,
                rawLength=round(lengths[-1], 2), gapCount=len(gaps),
                splits=splits, anchors=[points[times.index(t)][0] for t in splits])


def align(drivers):
    boundaries = [round(median(d["anchors"][j] for d in drivers), 8) for j in range(2)]
    for driver in drivers:
        points = driver["samples"]
        fractions = [p[0] for p in points]
        times = [p[1] for p in points]
        driver["sectorError"] = [round(interp(f, fractions, times) - t, 5)
                                 for f, t in zip(boundaries, driver.pop("splits"))]
        original = [0, *driver.pop("anchors"), 1]
        target = [0, *boundaries, 1]
        for point in points:
            point[0] = round(interp(point[0], original, target), 8)
    return boundaries


def route(rows, lap, driver):
    raw = series(rows, lap, ["x", "y"])
    times, x, y = zip(*raw)
    if max(b-a for a, b in zip(times,times[1:])) > 2:
        raise ValueError("Location coverage insufficient")
    fractions, elapsed, *_ = zip(*driver["samples"])
    timeline = [0, *(t for t in times if 0 < t < driver["time"]), driver["time"]]
    return [[round(interp(t, elapsed, fractions), 8), round(interp(t, times, x)/10, 2),
             round(interp(t, times, y)/10, 2)] for t in timeline]


def main():
    CACHE.mkdir(exist_ok=True)
    DATA.mkdir(parents=True, exist_ok=True)
    sessions = {row["session_key"]: row for row in records("sessions")}
    for key, (slug, event, circuit, length) in CIRCUITS.items():
        selected = list(finalists(key))
        if len(selected) < 2 or selected[0][2] != 1:
            raise ValueError(f"Incomplete Q3 results for {slug}")
        pole = selected[0][1]
        location = records("location", key, pole)
        drivers = [trace(*entry, records("car_data", key, entry[1])) for entry in selected]
        if any(abs(driver["rawLength"] - length) > .03 * length for driver in drivers):
            raise ValueError(f"Integrated distance differs from {circuit} length by over 3%")
        boundaries = align(drivers)
        track = route(location, pole, drivers[0])
        doc = dict(id=slug, event=event, circuit=circuit, length=length, date=sessions[key]["date_start"][:10],
                   sessionKey=key, sectorFractions=boundaries, track=track, drivers=drivers)
        output = DATA / f"{slug}.json"
        temp = output.with_suffix(".tmp")
        temp.write_text(json.dumps(doc, allow_nan=False, separators=(",", ":")) + "\n")
        temp.replace(output)
        print(f"{slug}: {len(drivers)} Q3 laps, {len(track)} map points", flush=True)


if __name__ == "__main__":
    main()
