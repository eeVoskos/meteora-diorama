# AGENTS.md

Notes for coding agents (and people) working on this repository. Read the README first for what the project is
and how to run it; this file covers how to change it safely.

## Hard rules

- **No build step, no package manager, no dependencies.** The page is plain ES modules. three.js 0.170.0 comes
  only from the import map in `index.html`. Do not add npm packages, bundlers or frameworks.
- **Python tools use the standard library only**, and are run as `python3 -I tools/<name>.py` from the project
  folder.
- **Never commit** `.env`, `dist/`, or anything in `cache/` other than `cache/osm/raw.json`.
  `.gitignore` already covers them; do not weaken it.
- **Never print, log or copy the keys.** The Google key lives in `.env` as `GOOGLE_MAPS_KEY=` and nowhere else. The WeatherXM Pro key
  is the Worker secret `WEATHERXM_API_KEY` (and a line in `.env` for `wrangler dev`); the page must never see it.
- **Do not re-fetch the map snapshot.** `cache/osm/raw.json` is pinned: rock outline ids, landmark ids, angles and
  offsets across `src/landmarks/` and the tests depend on its exact content. To add
  area, use `python3 -I tools/fetch_osm.py extend`, which only adds ids that are not there yet.
- **Requests to outside services** (Overpass, Google) carry a generic `User-Agent` (`osm-diorama/0.1`) and no
  personal details. Google tiles are fetched once and kept in `cache/google/`; do not delete or re-download them.
- **Pushing to `main` deploys.** Cloudflare builds and publishes every push to `main`, so work on a branch and open a pull
  request; merging it is the maintainer's step. Do not run `wrangler deploy` yourself.

## Run, test, verify

```bash
python3 -m http.server 8137 --bind 127.0.0.1   # then http://localhost:8137
node --test tests/                             # page logic, Node 20+
python3 -I tools/test_tools.py                 # data tools
```

Neither the tests nor the page need a key. `private/` holds the measured model the page loads; despite its name it is in
the repository. Only rebuilding it needs the Google tiles (see README, "Rebuild the model data").

Looking at a change in a browser:

- `?view=<name>` jumps to a named view (`home`, `town`, `rocks`, any landmark key, any place id from
  `data/pois.json`). `?time=dawn|day|dusk|night` sets the light and
  `?weather=sun|cloudy|rain|snow|live` the weather. They combine.
- `window.__diorama` exposes `scene`, `camera`, `renderer`, `controls`, `render()`, `setView(name)`,
  `updateShadows()`, `hf` (the heightfield), `osm`, `treePoints` and `labels`. `window.__life` holds the traffic
  agents while the Nature layer is on.
- `setView` takes a registered name only. For an arbitrary spot, register one first:
  `(await import('/src/scene.js')).registerView('tmp', { x, y, zoom, azimuth, elevation })`.
- Browsers cache the modules hard. After editing, reload with the cache bypassed.
- Served from `localhost` or `127.0.0.1` the page shows a frame rate counter at the top right (`showFps` in `main.js`).
- To time a frame: call `__diorama.render()` followed by `gl.readPixels(0, 0, 1, 1, …)` to force the GPU to
  finish, and take the best of several runs. `gl.finish()` alone gives meaningless numbers, and the first view
  after a load includes warm-up.

## Publishing kit

`publishing/` holds the pictures, videos and copy for sharing the project. It is never deployed: `tools/build_site.py` copies only what it
lists. `docs/og.jpg` must stay the same file as `publishing/social/og-1200x630.jpg`; when it changes, raise `?v=` in `index.html`. Keep
every file under 42 MB, and do not use Git LFS.

## Architecture in one page

**Coordinates.** Local metres from 39.7145° N, 21.6265° E: `x` east, `y` north. Block: x −1840…2400,
y −1980…1836 (`tools/geo.py` and `BLOCK` in `src/geom.js` must agree). three.js: X = x, Y = height, Z = −y.
Landmark modules work in their own frame: `u` east, `v` north from the site's centroid.

**Data.** `src/data.js` loads `data/osm.json` (map), `data/pois.json` (place descriptions) and `private/` (measured: `heights.json` + `heights.bin`
4 m terrain grid, `rocks.bin` 1 m detail on the rocks, `google.json` building heights, extra buildings and rocks,
trees and the river's course, `ground.bin` ground classes on a 2 m grid). All of them are required.

**Modules** (`src/`):

| Module | Job |
|---|---|
| `main.js` | Wires everything together in order; the only place that touches the DOM besides `labels.js`, `controls.js`, `sky.js`, `life.js` |
| `scene.js` | Renderer, the two cameras, orbit controls, named views, the draw loop |
| `terrain.js`, `ground.js` | Terrain meshes (4 m block, 1 m rocks) and rock shader; the painted ground texture |
| `openness.js` | How much sky each spot sees, drawn once on the GPU at load; the terrain shader dims the sky's light with it |
| `heightfield.js` | `hf.at(x, y)`: terrain height anywhere |
| `rules.js` | Pure rules: town zones, storeys, roof kinds, church plans, where street lamps stand, which churches are floodlit, which walls get doors, shops and balconies |
| `night.js` | The `night` uniform (1 at night) that lit materials read, the floodlights of monasteries and churches (`floodlit`; the monasteries' spill on the rock is in `terrain.js`), and the lamp posts; the light of lamps and churches on the ground is painted by `ground.js` |
| `buildings.js`, `churches.js`, `yards.js`, `fountain.js` | Generic buildings (the wall shader draws windows, shutters, doors and shopfronts), parish churches, yard walls, the town fountain |
| `facades.js` | Balconies, awnings, chimneys, solar heaters and stairheads of the generic buildings, merged into two meshes |
| `landmarks/` | `registry.js` (metadata), `kit.js` (shared parts and materials), `index.js` (placement), one module per landmark |
| `trees.js` | Instanced trees in 300 m tiles, three detail levels picked per tile, wind sway in the vertex shader |
| `logo.svg` | The logo's picture, in the title and on the browser tab |
| `sky.js`, `postcard.js`, `daytime.js` | The sky button and its panel (time, weather, Live); the little pictures on them, drawn as SVG text; the time of day in Kalampaka from the sun's height, for Live |
| `weather.js` | Falling rain and snow (laid over the picture, not in the model), and `coat`, which lets every standard material turn white or wet |
| `river.js` | The water strip on the river's measured course; its ripples move only while the Nature layer is on |
| `labels.js`, `overlap.js`, `controls.js` | HTML labels and pins, overlap culling, the control bar |
| `pois.js`, `card.js` | Joins the map's places with `data/pois.json`; the info card a pin opens |
| `life.js`, `lifeplan.js`, `traffic.js` | The Nature layer: clouds, birds, cars (with lights at night) and walkers on the road graph |
| `geom.js`, `palette.js` | Geometry helpers and seeded random; every colour |

**Live weather.** `worker/index.js` runs on Cloudflare, not in the page. It answers `/api/weather` with `{ weather }`, one of `sun`, `cloudy`,
`rain`, `snow`, from the WeatherXM Pro forecast for this hour, which it keeps for an hour, in memory and in Cloudflare's cache, to spare the key's quota.

**Drawing.** `scene.js` draws on demand. `view.animate(f)` registers a per-frame callback and makes the scene
redraw continuously until it is removed (only the Nature layer and falling rain or snow do this). `view.onBeforeRender(f)` calls
`f(metresPerPixel, metresPerPixelAt)` before each frame (the second gives the value at a point); trees use them to sway
and to pick each tile's detail level. The shadow map is static:
after adding or moving anything that casts a shadow, call `view.updateShadows()`. `view.setTime(key)` sets the
sun, the fill light, the glow, the sky, the haze and the valley mist from the `TIMES` table in `scene.js` and redraws
the shadows; `view.setWeather(key)` changes them by the `WEATHERS` table. `sun`, the default, must leave the picture exactly as `TIMES` has it. `scene.js` replaces three.js's fog and custom tone mapping shader chunks for every material; check them
when three.js is upgraded, as well as the `onBeforeCompile` hooks in `terrain.js`, `trees.js`, `river.js`, `buildings.js` and `life.js`.

## Conventions

- Keep logic that can be pure out of three.js and the DOM, and test it (`rules.js`, `geom.js`, `lifeplan.js`,
  `traffic.js`, `overlap.js`, `heightfield.js` and `landmarks/registry.js` are all tested under Node).
- Randomness is seeded (`mulberry32`, `hash01`), so the model is the same on every load. Keep it that way.
- Colours go in `src/palette.js`, taken from `docs/reference/visual-reference.md`.
- Comments say why, not what, in one line. A long line is fine; a decoded one-liner is not.
- British spelling in prose and comments (colour, metres).
- The smallest change that fully solves the task. No options, wrappers or abstractions nobody asked for.
- UI text exists in English and Greek: pass `{ en, el }` to the helpers in `controls.js`.
- The page must stay usable by keyboard and screen reader: real buttons, `aria-*` states, visible focus.

## How to

- **Add a landmark.** Add its entry to `src/landmarks/registry.js` (OSM id, names), write
  `src/landmarks/<key>.js` exporting `build(kit, site)`, and register it in `MODULES` in `index.js`. Run
  `node tools/site-info.mjs <key>` to see the outline, nearby buildings, paths and terrain heights in the site
  frame. Use only the materials in `kit.mats`. Check the facts in `docs/reference/visual-reference.md`.
- **Add or edit a place.** Edit `data/pois.json`: `id` (also its `?view=` name), `k` (`town`, `monastery` or
  `landmark`), `x`/`y` in local metres, names, `kind` and `text` in both languages. Give it `osm` (the place's
  OpenStreetMap id in `data/osm.json`) to describe a place the map already names instead of adding a pin;
  `pin: [x, y]` then moves its pin off the map's point.
  `tests/pois.test.js` checks the file.
- **Add a time of day.** Add a row to `TIMES` in `scene.js`, a name to `TIME` in `sky.js`, its colours to `postcard` in `palette.js` and the sun's place to `BODY` in `postcard.js`.
- **Add a kind of weather.** Add a row to `WEATHERS` in `scene.js` and a name to `WEATHER` in `sky.js`, and draw it in `postcard.js`; if Live should pick it, also `conditions` in `worker/index.js`.
- **Add a material.** Create it before `coat(view.scene)` runs in `main.js`, or snow will not settle on it.
- **Add a named view.** `registerView(key, { x, y, zoom, azimuth, elevation })` in `main.js`.
- **Add a control.** Use `toggle` or `segmented` from `controls.js`. Buttons go in `#bar`; what a button opens goes in `#ui`, above it.
- **Add to the Nature layer.** Put the motion maths in `lifeplan.js` or `traffic.js` with a test, and the meshes
  in `life.js`. Everything there must be removable when the layer is switched off.
- **Change what is measured.** Edit `tools/build_google.py`, cover it in `tools/test_tools.py`, re-run it to
  rewrite `private/`, commit the result (once per change: each version adds up to 13 MB to the history), and keep
  `src/data.js` in step with the file formats. Where a roof hides the ground the
  imagery cannot show it: `HIDDEN` holds the ground under Roussanou, Varlaam, St Nicholas, Holy Trinity, St Stephen and Great Meteoron, set by hand together with their models.
- **Grow the area.** Change the block in `tools/geo.py` and `src/geom.js` together, extend the map snapshot,
  fetch the extra Google tiles, then rebuild `data/osm.json` and `private/`.

## Things already tried and dropped

Do not bring these back without a new idea behind them:

- **A map-only terrain** (AW3D30 30 m elevation sharpened with OSM rock outlines). The rock tops came out flat and
  unnatural. Its tool is gone; `tests/fixtures/heights.*` is a grid it produced, kept as a test fixture.
- **Fewer terrain triangles when zoomed out.** It visibly softened the rocks: cliffs are near-vertical, so a
  coarse cell covers many screen pixels there, and building the coarse meshes in the same index buffer also
  blurred the vertex normals. If terrain cost matters, keep full detail on steep cells.
- **A driving mode** (steer a car along the roads). The ground paint and models are not made to be seen from a
  car's height.

## Performance notes

On an Apple M3 Max laptop at 2560 × 1600 a frame takes 6 to 17 ms depending on the view: 7 to 8 M triangles, of
which 1.8 M are the 4 m terrain and 3.2 M the 1 m rocks. Trees are the next cost; about 170,000, culled per tile, with a
26-triangle shape where a screen pixel covers more than 0.4 m and a 14-triangle one from 1.2 m. Phones have not been measured.

The number of pixels matters most. A scaled 4K display asks for 6720 × 3780, where a frame took 30 to 40 ms zoomed out, so
`resize()` in `scene.js` draws at most 3840 × 2160 pixels (17 to 25 ms). Measure with a real device pixel ratio of 2: setting only the
canvas size gives times that are far too good.

Zoomed out halfway (1 to 3 km of ground), the noise in the rock shader (`ROCK_GLSL` in `terrain.js`) costs the most, more than all the
trees: 1 m triangles smaller than a pixel make the graphics card shade each pixel several times. Every part of it therefore sits
behind a test for where it shows; do the same for anything added there. Drawing half the trees would save only 1 to 2 ms.
The noise reads its random numbers from a small texture (`noiseTable` in `geom.js`) instead of computing them, and the ground is drawn
after everything else solid (`renderOrder`), so what trees and buildings hide is never shaded. When timing a changed material, keep the
drawing order equal: three.js sorts by material id, so a cloned material is drawn later, which alone saves up to 3 ms.
Building the model blocks the page for about 1.5 s. The loading scene (`#loader` in `index.html`) keeps moving through it only because
it animates nothing but `transform` and `opacity` on whole HTML elements, and because `main.js` waits for it to start first.
Before timing, check that nothing else keeps the graphics card busy: a game in the background made frames three to four times slower.

## Known gaps

- Not tested on touch devices, Safari or Firefox.
- The swap between tree shapes can be visible while zooming; tree shadows do not follow the sway.
- The Greek/English switch changes labels, cards and controls, not the title on the page or the info panel.
- "Go there" jumps; there is no camera flight.
