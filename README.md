# Meteora Diorama

A 3D model of Kalampaka, Kastraki and the Meteora rocks in Thessaly, Greece. It runs in the browser:
[meteora-diorama.stheo.dev](https://meteora-diorama.stheo.dev).

![The Holy Trinity monastery on its rock pillar at dawn, between cliffs under snow and Kalampaka at night, drawn by the page](docs/render.jpg)

The model covers 4.2 × 3.8 km of real terrain, with the rock pillars at their true shapes and heights. On it stand
about 3,100 buildings with measured heights, and about 170,000 trees planted where aerial imagery shows trees and
woods. The six monasteries are modelled by hand, and so are three churches, the town hall, the railway station and
the museum.

You can look around at dawn, day, dusk or night, in sun, cloud, rain or snow, or with the time and weather Kalampaka has
right now. The view is isometric or 3D. Clouds, birds, cars, walkers, swaying
trees and a flowing river keep the scene moving. Pins in English and Greek mark 67 places, and each one opens a card
with a short description and the place's height.

![The page with labels on and the card for Great Meteoron open](docs/screenshot.jpg)

## Run it locally

You need Python 3, or any other static web server, and an internet connection, because the page loads
[three.js](https://threejs.org) from a CDN. There is nothing to install or build.

```bash
git clone https://github.com/eeVoskos/meteora-diorama.git && cd meteora-diorama
```

```bash
python3 -m http.server 8137 --bind 127.0.0.1
```

Then open <http://localhost:8137>. Opening `index.html` straight from disk won't work, because browsers block a page
from loading its data over `file://`.

## Using the page

Drag to orbit, scroll or pinch to zoom, and drag with the right button or two fingers to pan.

The bar at the bottom has the rest:

- The sky button, at the left, shows the time of day and the weather and opens both: dawn, day, dusk or night, with sun, cloud, rain
  or snow. Live follows Kalampaka as it is now: the time from where the sun stands there, the weather from the
  [WeatherXM](https://weatherxm.com) forecast.
- Labels, which are off at first. Turn them on and click a pin to open its card; "Go there" moves the camera to the
  place. You can filter the pins by settlements, monasteries, points of interest and rocks.
- Nature, which is everything that moves. It starts on, unless your system asks for reduced motion.
- 3D, for a camera with perspective instead of the isometric one.

At the top right, the speaker turns the sound on: quiet music over a whisper of nature that follows the time and the weather, such as crickets
at night or soft rain. It is off at first, and nothing of it is downloaded until you turn it on. Next to it, one button switches between English and Greek and "i" shows the data credits.

### Link to a view

Add `?view=<name>` to the address to open the page at a certain spot, `?time=<time>` for the time of day and
`?weather=<weather>` for the weather. They work together: `?view=rocks&time=dusk&weather=snow`.

| Option | Values |
|---|---|
| `view` | `home`, `town`, `kastraki`, `rocks`, `church`, `waterfall` |
| `view`, landmarks | `great-meteoron`, `varlaam`, `roussanou`, `st-nicholas`, `holy-trinity`, `st-stephen`, `dormition`, `agios-vissarion`, `agios-konstantinos`, `town-hall`, `station`, `museum` |
| `view`, other places | Any id in `data/pois.json`, such as `st-barbara` |
| `time` | `dawn`, `day`, `dusk`, `night` |
| `weather` | `sun` (as it opens), `cloudy`, `rain`, `snow`, or `live`, which sets the time too |

## How it works

![Diagram: OpenStreetMap data and Google Solar API tiles are turned into data/osm.json and private/ ahead of time, data/pois.json is written by hand, and the page loads all three. While Live is on, the page also gets the weather from worker/index.js, which asks WeatherXM Pro](docs/how-it-works.svg)

The page is plain HTML and JavaScript modules. It builds the model each time it opens, from three sets of data that are
all in this repository:

| Data | What it holds | Source |
|---|---|---|
| `data/osm.json` | Buildings, roads, names, land cover | OpenStreetMap |
| `data/pois.json` | Descriptions of 43 places, in English and Greek | Written by hand |
| `private/` | Terrain, building heights, trees, ground cover | Measured from Google Solar API data |

The Live weather is the only data from elsewhere. While Live is on, the page asks `/api/weather` every 15 minutes. A small server
script, `worker/index.js`, answers with this hour's weather from the [WeatherXM Pro](https://pro.weatherxm.com) forecast, so
the API key never reaches the browser. The time of day needs no request: the page works it out from the sun.

### What is measured and what is made up

The terrain is a 4 m grid of measured heights (`private/heights.bin`), with 1 m detail on the rocks
(`private/rocks.bin`). Building footprints come from the map, and their heights and roof kinds from the measurements.
Where there is no measurement, simple rules in `src/rules.js` decide.

In open ground, each tree stands where the imagery shows a crown. In closed woods you can't tell one crown from the next,
so `tools/build_google.py` finds the woods by colour and texture and plants a tree every 8 m or so. The ground there is
the height of the treetops minus 4 m. The river Pinios, in the south-west corner, follows the channel in the imagery,
because the map's line is up to 100 m off.

Some things can't be seen from above, so they are invented:

- The ledges, streaks and hollows on the rock faces.
- Windows, shutters, doors, shops, balconies, awnings, chimneys and solar water heaters.
- Which windows are lit at night, where the street lamps stand and how the floodlights fall.

They look the same on every load. The rock under the six monasteries is hidden by their roofs, so its height is an estimate
(`HIDDEN` in `tools/build_google.py`).

### Where things are in the code

- `src/terrain.js` builds the terrain and rock meshes, and its shader draws the rock faces. `src/ground.js` paints
  the ground texture from the land cover, the measured ground classes and the roads.
- `src/buildings.js` extrudes the buildings, and its shader draws windows, doors and anything else that is flat.
  `src/facades.js` models what sticks out of the walls. `openWalls` and `planFronts` in `src/rules.js` choose which walls get
  them: those with open air or a street in front.
- `src/landmarks/` has one small module per landmark. Each builds its model from the shared parts in `kit.js`, on the
  outline the map gives it.
- `src/night.js` handles the floodlights and lamp posts. `src/rules.js` decides where lamps stand (`lampSpots`) and which
  churches are floodlit (`churchLights`: those near a lamp). The monasteries' floodlights are set by `glow` in
  `src/landmarks/registry.js`.
- `src/sky.js` is the sky button and its panel, with the Live switch. `src/postcard.js` draws the small pictures on them,
  `src/daytime.js` works out the time of day in Kalampaka, and `src/weather.js` makes rain and snow fall and surfaces turn
  wet or white. The light for each time and weather is in `src/scene.js` (`TIMES` and `WEATHERS`).
- `src/life.js` moves the clouds, birds, walkers and cars, and turns the car lights on at night. `src/river.js` draws the
  water.
- `src/audio.js` plays the sound. The music is one file, `src/ambient.mp3`, whose end is blended into its start so that it loops.
  Wind, rain, crickets and chimes are worked out in the browser, and `mixFor` sets how loud each one is.
- `src/pois.js` adds the kinds and descriptions from `data/pois.json` to places the map already names, and new pins for the
  others. `src/labels.js` draws the pins and `src/card.js` the card.

Positions are in metres from an origin at 39.7145° N, 21.6265° E, with `x` east and `y` north. The block spans
x −1840…2400 and y −1980…1836. Those limits are in both `tools/geo.py` and `BLOCK` in `src/geom.js`, and the two must agree.
In three.js, X = x, Y = height and Z = −y.

To save work, the page redraws every frame only while Nature is on or rain or snow is falling; otherwise it waits until something changes. Shadows
are drawn once per time of day. How much sky each spot can see is worked out once, at load (`src/openness.js`), and darkens
the clefts and the feet of the pillars.

### Project layout

| Path | What it is |
|---|---|
| `index.html` | Markup, styles and the import map that pins three.js |
| `src/` | The page's modules |
| `worker/` | The small server script behind the Live weather |
| `data/`, `private/` | The data the page loads |
| `tools/` | Python and Node scripts that fetch and build the data |
| `tests/` | Tests for the page's logic. `tests/fixtures/` holds a coarse terrain grid they read |
| `docs/reference/visual-reference.md` | Colours, shapes and facts about the real places, with sources |
| `cache/` | Downloaded inputs. Ignored by git, except the map snapshot `cache/osm/raw.json` |
| `dist/` | The site, assembled for deployment. Ignored by git |
| `AGENTS.md` | Notes for contributors and coding agents |

## Rebuild the model data

You only need this if you change how the model is measured (`tools/build_google.py`). It takes Python 3.9 or newer and a
Google Maps Platform API key with the Solar API enabled. Google charges for Solar API requests, so the key's project
needs billing switched on. The whole model takes 24 data-layer requests; check Google's current prices first.

1. Create a file named `.env` in the project folder with this line. Git ignores the file; never commit it.

   ```
   GOOGLE_MAPS_KEY=your-key-here
   ```

2. Check the key. This makes one request, downloads no imagery, and prints whether Kalampaka is covered and at what
   quality.

   ```bash
   python3 -I tools/probe_google.py
   ```

3. Download the tiles (surface heights, aerial image and building mask) into `cache/google/`. There are 24, each one
   kilometre wide, and they take about 650 MB. If the download is interrupted, run it again: it skips the tiles you have.

   ```bash
   python3 -I tools/fetch_google.py all
   ```

4. Build `private/`, about 13 MB. Besides the terrain, heights and trees, it holds buildings that the map lacks.

   ```bash
   python3 -I tools/build_google.py
   ```

### Other tools

The Python tools use only the standard library. Run them from the project folder.

| Command | What it does |
|---|---|
| `python3 -I tools/probe_google.py [lat lon]` | Checks whether the Solar API covers a place, and at what quality |
| `python3 -I tools/fetch_google.py sample` | Downloads one small tile, to try things out |
| `python3 -I tools/build_osm.py` | Rebuilds `data/osm.json` from the map snapshot `cache/osm/raw.json` |
| `python3 -I tools/fetch_osm.py extend` | Adds newly covered area to the snapshot without touching what is there |
| `node tools/site-info.mjs <landmark>` | Prints what the map and terrain say about one landmark's site |

Don't fetch the map snapshot again from scratch. Many values set by hand, such as rock outlines and the positions and angles of
landmarks, depend on the exact ids and shapes in `cache/osm/raw.json`. To cover more ground, use `extend`.

## Tests

Neither set needs a Google key. The first needs Node 20 or newer.

```bash
node --test tests/
```

```bash
python3 -I tools/test_tools.py
```

## Deploy

The live site is a Cloudflare Worker that serves static files and answers one address, `/api/weather`. It is connected to this repository, so every push to `main`
builds and publishes it. To deploy your own copy:

```bash
npx wrangler deploy
```

Wrangler asks you to log in and which account to use. If your login has only one account, it uses that one without asking.
`npx wrangler dev` previews the Worker locally.

The Live weather needs a [WeatherXM Pro](https://pro.weatherxm.com) API key. Without one everything else works, and Live
follows only the time. Store the key as a secret after the first deploy; Wrangler asks for it, so it never ends up in a file:

```bash
npx wrangler secret put WEATHERXM_API_KEY
```

To try Live on your computer, put `WEATHERXM_API_KEY=your-key-here` in `.env` and use `npx wrangler dev`: the plain web server
above has no `/api/weather`. The Worker (`worker/index.js`) keeps each forecast for an hour, so visitors share one request an hour.

Before it uploads, Wrangler runs `tools/build_site.py`, which copies the files the site needs into `dist/`: `index.html`,
`src/`, `data/osm.json`, `data/pois.json`, `private/` and `docs/render.jpg`. Nothing else is copied, so your API key and the
downloaded tiles stay on your machine. To use another static host, run `python3 -I tools/build_site.py` yourself and upload
the contents of `dist/`.

`docs/render.jpg` is the picture people see when the link is shared. The tags for that preview, at the top of `index.html`,
contain the site's full address, so change them if yours is different. When the picture changes, raise the number after `?v=` there.

## Model another place

The code is written for this one block of Greece, and moving it takes real work:

- Set the origin and block size in `tools/geo.py` and `src/geom.js`.
- Set the area to fetch in `tools/fetch_osm.py` (the bounding box) and `tools/fetch_google.py` (the tile grid).
- Replace the landmark models in `src/landmarks/` and many constants in `src/rules.js`, which are specific to Kalampaka.

Solar API coverage and quality vary, so run `tools/probe_google.py <lat> <lon>` before you start.

## Ideas for later

- Test on phones, Safari and Firefox. So far the page has only been used in Chrome on a laptop, and its 7 to 8 million
  triangles may be too much for a phone.
- Put the camera position in the address, so a link opens on exactly what you see.
- Fly to a place smoothly when you press "Go there". Now the camera jumps.
- Add a guided tour of the six monasteries, with their cards.
- Take the wind from the current weather in Kalampaka too.
- Add a list of places to browse and search.

## Credits and licences

The code is under the [MIT licence](LICENSE). The data and the music have their own terms:

- Map data (`data/osm.json` and `cache/osm/raw.json`) is © [OpenStreetMap](https://www.openstreetmap.org/copyright)
  contributors, under the Open Database License (ODbL).
- `private/` is derived from Google Solar API data and is not covered by the MIT licence.
- The music (`src/ambient.mp3`) was generated with [ElevenLabs](https://elevenlabs.io). It is subject to their terms and is not covered by the MIT licence.
- The Live weather is powered by [WeatherXM](https://weatherxm.com).
- The place descriptions in `data/pois.json` come from the author's Tiny Meteora project.
- `tests/fixtures/heights.*` is derived from AW3D30 © JAXA. Only the tests use it.

3D rendering is by [three.js](https://threejs.org) (MIT).
