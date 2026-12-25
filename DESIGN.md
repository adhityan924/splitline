# Splitline design

The first view pairs two racing cars and driver times with a circuit trace and a speed comparison. A reader can follow one corner from entry to exit without losing track of either driver.

Use an off-white canvas, charcoal typography, fine neutral rules, compact tabular numerals and a near-black navigation bar with a lime racing mark. Give the two drivers distinct, consistent trace colours and text labels. Driver cards feature original detailed overhead open-wheel car illustrations, without sponsor marks. Keep the track legible and large. Use compact controls for replay and sector selection. Preserve scroll and touch interaction on mobile. Cover focus, keyboard, empty, loading and error states.

Use the [FastF1 examples](https://docs.fastf1.dev/gen_modules/examples_gallery/index.html) for distance plots and [F1 Race Replay](https://github.com/IAmTomShaw/f1-race-replay) for the shared replay clock. The local portfolio UI brief guides the layout. Retain independent branding, show the source, document approximation and avoid implying any official affiliation.

## Interaction details

A two-colour lighting treatment follows the selected team colours. A short rolling effect on the swap icon and the settled position of the channel pill confirm the selection. Keep motion away from the circuit coordinates and the plot cursor.

## Overtake

Swap drivers carries both car silhouettes through separate lanes in 610 ms. The lanes run vertically when the driver cards stack. Names, team colors and splits switch together. Circuit coordinates and recorded lap samples remain fixed. Reduced motion shows the result immediately.
