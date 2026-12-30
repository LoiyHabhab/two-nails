# Two Nails

Wind a picture's string round the nails so that it stays up now and crashes when the chosen nail is pulled.

- `npm run dev`, `npm run build`, `npm test`
- `src/core/` is exact algebra and the only thing that decides whether a picture falls. `src/game/sim.js` only animates the verdict.
- `tools/minimal.js` re-checks pars; `tools/play.mjs` plays with real pointer or touch events; `tools/falls.mjs` checks landings; `tools/artifact.mjs` packs one offline HTML file.
- `src/game/levels.js` holds the 27 levels in order. `tools/levels.mjs` hangs every solution and does every pull.
- `src/scene/themes.js` holds the rooms. `tools/hangs.mjs` audits hanging physics over hundreds of windings.
- Bake scripts need Python with numpy, scipy and opencv.
- `src/game/hints.js` holds the idea and steps behind every puzzle; `src/core/answers.js` unfolds every shortest answer by symmetry, so hints accept any of them. `tools/hints.mjs` clicks through the card.
- `src/game/daily.js` is the daily run: day number, streak, share text. Changing the puzzle picker in `safe.js` changes every future daily. `tools/daily.mjs` plays one through.
- Audits: `tools/monkey.mjs` (random play), `edges.mjs` (awkward moments), `layout.mjs` (overlaps on any screen size), `black.mjs` (nothing cut off by distance), `turns.mjs` (the drawn string keeps its turns at every quality). Player text stays short and plain, for people who read little English.
- Zoom lives in `stage.js` (`zoomAt`, `look`); `tools/zoom.mjs` checks it with real touches and the wheel.
- `src/game/safe.js` picks the Safe Hands puzzles (string already wound, pull what is not needed). `tools/safe.mjs` plays every order of pulls and watches the string.
