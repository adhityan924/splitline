# Splitline

Align two qualifying laps by distance and identify where their time gap changed.

## Before you start

Run `python3 fetch.py` before the tests or demo. The script downloads public historical sessions from OpenF1 and writes `web/data/`. Access depends on upstream availability. No race data is redistributed.

Where did one driver gain time over another? Compare two recorded Formula One qualifying laps at the same distance around the circuit. This independent, local analysis tool uses historical OpenF1 data.

Monza qualifying comparison

## Try a lap

Open Monza and select sector one. Verstappen was 0.100 seconds ahead of Norris. Norris gained 0.368 seconds in the second sector and another 0.427 in the third. He finished 0.695 seconds ahead. The [official classification](https://www.formula1.com/en/results/2024/races/1244/italy/qualifying) confirms the final margin.

Drag the cursor through a braking zone. Switch between speed, throttle, brake and gear. Compare the instantaneous speed advantage with the accumulated time gap. Swap the drivers to reverse the reference. The faster driver stays the same. Open Session results to choose another lap. The URL preserves your event and pairing. Export CSV saves both laps on a shared distance axis.

## How it works

Python validates timing and integrates speed into distance. The browser reads one local session at a time. The map, telemetry and export share a distance coordinate. Timing lines anchor the comparison. Values between them are estimates. Missing sensor readings leave gaps. Brake is an on/off signal. Two different runs cannot establish why a driver was faster.

The [data notes](DATA.md) cover 22 laps, alignment error and each source. The car illustrations are original SVGs. Geist is bundled under its [font license](web/assets/geist.LICENSE.txt).

## Run

From the splitline directory run `python3 -m http.server 3036 --bind 127.0.0.1 --directory web`. Open [Splitline](http://127.0.0.1:3036/). Stop with Control-C. No installation or build. The web directory contains public assets and derived session files only.

## Data and verification

Use `python3 fetch.py` to retrieve and process the documented historical sessions from [OpenF1](https://openf1.org/docs/). Run `python3 -m unittest -v` and `node --test compare.test.mjs` here. Use the in-app browser to check the presentation and controls. See the [architecture](PLAN.md#architecture), [design choices](DESIGN.md) and [verification record](PLAN.md#local-verification). This is a personal, non-commercial demo. Keep the data local.
