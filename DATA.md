# Splitline data notes

## What is measured?

The local files represent three **2024 qualifying sessions**. Q3 means the final part of qualifying. This is a comparison of each selected driver’s fastest classified Q3 lap. Drivers can set those laps on different runs, with different fuel, traffic and track conditions. Q3 rank can differ from the race starting grid.

| Circuit | OpenF1 session | Length | Selected laps | Quickest Q3 lap |
| --- | --- | ---: | ---: | --- |
| [Monza](https://www.formula1.com/en/racing/2024/italy) | [9586](https://api.openf1.org/v1/session_result?session_key=9586) | 5,793 m | 8 | [Norris 1:19.327](https://www.formula1.com/en/results/2024/races/1244/italy/qualifying) |
| [Silverstone](https://www.formula1.com/en/racing/2024/great-britain) | [9554](https://api.openf1.org/v1/session_result?session_key=9554) | 5,891 m | 6 | [Russell 1:25.819](https://www.formula1.com/en/results/2024/races/1240/great-britain/qualifying) |
| [Spa-Francorchamps](https://www.formula1.com/en/racing/2024/belgium) | [9570](https://api.openf1.org/v1/session_result?session_key=9570) | 7,004 m | 8 | [Verstappen 1:53.159](https://www.formula1.com/en/results/2024/races/1242/belgium/qualifying) |

The links in the final column are the official classifications used to check all 22 lap times. The selection covers McLaren, Mercedes, Ferrari and Red Bull finalists. At Silverstone only six of their drivers reached Q3.

## Reproducing a session

Run `python3 fetch.py` from the project directory. The first run reads the historical [OpenF1 API](https://openf1.org/docs/). Subsequent runs use the local .cache directory. For a new source snapshot, move the existing cache aside first. Keep the input cache and derived session files local for personal analysis. Public API access alone gives no assurance about redistribution rights.

1. Match the qualifying session and driver number across sessions, drivers, session_result and laps. Match the Q3 time to the timed lap, excluding pit exits. Use the latest match in case of a tie. Resolve the tyre compound from the stint containing the lap.
2. Request car_data only around each timed lap and location for the fastest classified lap in each session. The upstream lap start is approximate. Speed is in km/h. Throttle is a percentage, brake is an on/off indication, and gear is discrete. A brake value of 100 means pressed and gives no information about brake force.
3. Clip samples at lap and sector boundaries. Interpolate speed linearly at inserted boundaries and take other channels from the nearest recorded sample. Estimate distance in metres with the trapezoidal rule. Each interval contributes the average speed in km/h times elapsed seconds divided by 3.6.
4. Normalize by the integrated lap length. For each of the two timing lines, take the median distance fraction across the selected laps. Within each sector, linearly map each driver’s distance to these shared timing lines. This preserves sector durations and avoids accumulating drift into the next sector.
5. Associate the fastest car’s recorded local x and y coordinates with that lap’s aligned distance. The reference origin is arbitrary. The path shows approximate progress around a single circuit. It cannot establish lane choice, racing lines or an exact geographic location.

## Validation and limits

The local JSON contains an ordered track of [fraction, x, y] and per-driver samples of [fraction, elapsed seconds, km/h, throttle, brake, gear]. The two entries in `sectorFractions` are the shared boundaries. Each driver includes `rawLength` in metres, `gapCount`, and `sectorError` in seconds. The latter measures the difference between estimated and recorded elapsed time at each shared boundary **before** sector correction.

Across 22 laps the largest absolute difference between integrated and nominal lap length was 1.21% rounded up. Across 44 intermediate timing lines, the mean absolute pre-correction time difference was 19.06 ms, and the maximum was 77.30 ms. The corrected sector times match by construction. These checks cannot determine how accurate the comparison is inside a corner. Neither a speed trace nor a time gap establishes what caused a driver to gain time.

A gap longer than 0.8 seconds is marked with null telemetry inside the interval. Distance through that interval uses the speed at its two ends. The three sessions have 22 such gaps. A Silverstone brake value of 104 falls outside the documented states and is also shown as missing. An interval longer than two seconds, missing speed, invalid sector sum or distance mismatch above 3% stops processing before replacing the affected session file. HTTP 429 and selected transient server errors trigger bounded retries.

Run `python3 -m unittest -v` to check the timing references, data ranges, distance ordering, missing values, sector anchors, map closure, integration units and retry behavior offline. The source files are independent of the application server and the runtime needs no external services.
