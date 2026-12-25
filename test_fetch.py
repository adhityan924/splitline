import json
import math
import unittest
from unittest.mock import patch

import fetch

# Official Q3 classifications in milliseconds. Sources and session IDs are in DATA.md.
CLASSIFICATION = {
    "monza": {"NOR": 79327, "PIA": 79436, "RUS": 79440, "LEC": 79461, "SAI": 79467,
              "HAM": 79513, "VER": 80022, "PER": 80062},
    "silverstone": {"RUS": 85819, "HAM": 85990, "NOR": 86030, "VER": 86203, "PIA": 86237,
                    "SAI": 86509},
    "spa": {"VER": 113159, "LEC": 113754, "PER": 113765, "HAM": 113835, "NOR": 113981,
            "PIA": 114027, "RUS": 114184, "SAI": 114477},
}


class HistoricalComparison(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.events = {slug: json.loads((fetch.DATA / f"{slug}.json").read_text()) for slug in CLASSIFICATION}

    def test_classification_matches_published_qualifying_times(self):
        for slug, event in self.events.items():
            actual = [(d["code"], round(d["time"] * 1000)) for d in event["drivers"]]
            self.assertEqual(actual, list(CLASSIFICATION[slug].items()), slug)

    def test_distance_and_time_cover_each_lap(self):
        for event in self.events.values():
            for driver in event["drivers"]:
                points = driver["samples"]
                self.assertEqual(points[0][:2], [0, 0])
                self.assertEqual(points[-1][:2], [1, driver["time"]])
                self.assertTrue(all(a[0] < b[0] and a[1] < b[1] for a, b in zip(points, points[1:])))
                self.assertLess(abs(driver["rawLength"]/event["length"] - 1), .03)
                for _, _, speed, throttle, brake, gear in points:
                    self.assertTrue(speed is None or 0 < speed <= 400)
                    self.assertTrue(throttle is None or 0 <= throttle <= 100)
                    self.assertIn(brake, (0, 100, None))
                    self.assertTrue(gear is None or 1 <= gear <= 8)

    def test_alignment_preserves_measured_sector_times(self):
        for event in self.events.values():
            for driver in event["drivers"]:
                timing = {f: t for f, t, *_ in driver["samples"]}
                for i, split in enumerate([*event["sectorFractions"], 1]):
                    self.assertAlmostEqual(timing[split], sum(driver["sectors"][:i+1]), places=3)

    def test_missing_data_remains_absent(self):
        piastri = self.events["monza"]["drivers"][1]
        self.assertEqual(piastri["gapCount"], 1)
        self.assertTrue(any(p[2:] == [None]*4 for p in piastri["samples"]))
        hamilton = self.events["silverstone"]["drivers"][1]
        self.assertTrue(any(p[2] and p[4] is None for p in hamilton["samples"]))

    def test_map_closure_and_order(self):
        for event in self.events.values():
            route = event["track"]
            self.assertEqual((route[0][0], route[-1][0]), (0, 1))
            self.assertTrue(all(a[0] < b[0] for a,b in zip(route, route[1:])))
            self.assertLess(math.dist(route[0][1:], route[-1][1:]), 15)

    def test_integral_units_and_invalid_inputs(self):
        self.assertEqual(fetch.integrate([0, .5, 1], [36, 72, 108]), [0, 7.5, 20])
        for dt, v in [(0, 80), (3, 80), (1, None), (1, -1)]:
            with self.assertRaises(ValueError):
                fetch.integrate([0, dt], [40, v])
        with self.assertRaises(ValueError):
            fetch.interp(-.1, [0, 1], [80, 82])

    @patch.object(fetch, "sleep")
    @patch.object(fetch, "urlopen")
    def test_upstream_backoff_is_bounded(self, urlopen, sleep):
        urlopen.side_effect = fetch.HTTPError("https://api.openf1.org", 429, "Busy", {}, None)
        with self.assertRaises(fetch.HTTPError):
            fetch.download("sessions", {})
        self.assertEqual(urlopen.call_count, 3)
        self.assertEqual(sum(call.args == (65,) for call in sleep.call_args_list), 2)
