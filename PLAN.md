# Splitline implementation plan

A fan or race engineer wants to know which driver carried more speed through a section and how the gap changed. Compare two real qualifying laps, replay a linked map and charts, and verify the answer against recorded sector times.

1. Data. Use historical 2024 qualifying sessions at Monza, Silverstone and Spa where available. Include the quickest valid Q3 lap for a curated group of finalists. Use the public OpenF1 sessions, laps, car_data, location and driver metadata. Keep the original lap and sector durations. Integrate speed over time and normalize to lap length. Identify missing data and report alignment error. Keep the acquisition script, tests and provenance in fetch.py, test_fetch.py and DATA.md. No invented samples.
2. Interface. web/index.html, style.css and app.js. Select an event, select two different drivers, explore speed, time delta, braking and throttle, replay by distance, inspect sector times, compare recorded results and export a CSV. Keep time differences signed with a named reference.
3. Graphics. Use a measured path for the track and an original SVG illustration for each team. web/compare.mjs owns calculations. Draw the charts using native browser vector graphics.
4. Verification. Test data integrity, interpolation, signs, endpoint agreement, missing values and data availability. Run the main flow on desktop and phone. Record limitations, usage, comparison evidence and screenshots. No publishing.

## Architecture

```mermaid
flowchart LR
  A[OpenF1 historical endpoints] --> B[Validate and align laps]
  B --> C[Local session JSON]
  C --> D[Selected pair and distance]
  D --> E[Track and charts]
  D --> F[Sector comparison]
  D --> G[CSV]
```

## Session file contract

web/data/monza.json, silverstone.json and spa.json. Each has {id,event,circuit,length,date,sessionKey,track,drivers,sectorFractions}. Length in metres. Track is an ordered array of [fraction,x,y] from 0 to 1. Coordinates use a local origin and the map is rotated to fit the screen. Drivers have {code,name,number,team,lap,time,sectors,samples,position,compound,rawLength,gapCount,sectorError}. Lap is the session lap number. Time and sectors are in seconds. Each sample is [fraction,elapsedSeconds,speedKmh,throttlePercent,brakePercent,gear]. Brake is binary 0/100. Use null for unavailable readings. First and last fractions 0 and 1. Keep actual timing precision.

## Local verification

Seven Python tests and seven JavaScript tests passed offline on 23 December 2026 UTC. The browser now rejects incomplete map coordinates, missing lap times and inconsistent sector totals before plotting. Back to comparison uses the same action as the navigation tab. The button needs a browser recheck.

The earlier browser checks covered all three events, driver changes and reversal, the four channels, sector and speed modes, scrubbing, playback, session results and CSV export. The Spa export for Verstappen and Norris had 702 data rows. Its final distance was 7,004 m and the recorded gap was 0.822 s. Desktop and phone captures show the final layout. Moving mobile playback below the plots kept it clear of the trace.

## Interaction revision

Swap drivers twice. Check names, times and gap direction. Select a sector. Check that its end position and the same pair remain selected after switching channels.

The documented local suites passed 14 tests. Check the rendered interaction separately on desktop and phone.
