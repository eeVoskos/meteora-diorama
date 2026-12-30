import { loadData, LoadError } from './data.js';
import { createScene, registerView, hasView } from './scene.js';
import { buildTerrain, setGlow, setGround, setOpenness } from './terrain.js';
import { bakeOpenness } from './openness.js';
import { paintGround } from './ground.js';
import { buildBuildings } from './buildings.js';
import { buildTrees, treeDetail } from './trees.js';
import { churchLights, churchPlan, lampSpots, MAX_SLOPE } from './rules.js';
import { buildLamps, night } from './night.js';
import { mats } from './landmarks/kit.js';
import * as THREE from 'three';
import { buildLandmarks, landmarkSkipIds, LANDMARKS } from './landmarks/index.js';
import { createLabels } from './labels.js';
import { createCard } from './card.js';
import { withPois } from './pois.js';
import { churchIds, buildChurches } from './churches.js';
import { buildYardWalls } from './yards.js';
import { buildFountain } from './fountain.js';
import { createLife } from './life.js';
import { buildRiver } from './river.js';
import { icon, say, toggle } from './controls.js';
import { createSky } from './sky.js';
import { coat } from './weather.js';
import { createSound } from './audio.js';

// Measured trees on rock walls come from height errors at cliff edges.
function offCliffs(points, hf) {
  const s = hf.step, keep = [];
  for (let i = 0; i < points.length; i += 4) {
    const x = points[i], y = points[i + 1];
    if (Math.hypot(hf.at(x + s, y) - hf.at(x, y), hf.at(x, y + s) - hf.at(x, y)) / s <= MAX_SLOPE) keep.push(x, y, points[i + 2], points[i + 3]);
  }
  return Float32Array.from(keep);
}

// Frames drawn in the last second. The scene draws on demand, so with Nature off a still view draws none.
function showFps(view) {
  const el = document.createElement('div');
  el.id = 'fps';
  el.setAttribute('aria-hidden', 'true');
  document.body.append(el);
  let frames, since, timer;
  const reset = () => { frames = 0; since = performance.now(); };
  const start = () => {
    clearInterval(timer);
    reset();
    timer = setInterval(() => {
      el.textContent = frames ? `${Math.round(frames * 1000 / (performance.now() - since))} FPS` : 'idle';
      reset();
    }, 1000);
  };
  view.onRender(() => { frames++; });
  document.addEventListener('visibilitychange', start); // or the time away, when nothing is drawn, would count as slow
  start();
}

// Off at first: browsers let a page make a sound only after a click.
function soundButton(sound) {
  const b = document.createElement('button');
  b.type = 'button';
  b.id = 'sound';
  b.className = 'corner';
  b.setAttribute('aria-pressed', 'false');
  b.append(icon('muted'), icon('sound')); // index.html shows the one that fits
  for (const attr of ['aria-label', 'title']) say(b, { en: 'Sound', el: 'Ήχος' }, attr);
  b.addEventListener('click', () => {
    const on = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', String(on));
    sound.toggle(on);
  });
  document.getElementById('lang').before(b);
}

registerView('kastraki', { x: -330, y: 370, zoom: 700, azimuth: 230, elevation: 30 }); // village under Holy Spirit rock
registerView('town', { x: -277, y: -817, zoom: 500, azimuth: 200, elevation: 30 }); // town hall, Kalampaka centre
registerView('rocks', { x: 80, y: 1290, zoom: 650, azimuth: 165, elevation: 30 }); // Great Meteoron and Varlaam

try {
  // Probe on a throwaway canvas so the real one keeps three.js's context attributes (antialias).
  if (!document.createElement('canvas').getContext('webgl2')) {
    throw new LoadError('This browser cannot draw 3D graphics (WebGL is unavailable).');
  }
  // Let the loading animation start: once it runs it survives the blocking work below, but it cannot start during it.
  await new Promise((go) => {
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(go)));
    setTimeout(go, 250); // a background tab gets no animation frames
  });
  const { hf, osm, pois, needles, trees, river, ground } = await loadData();
  const view = createScene(document.getElementById('view'), hf);
  view.scene.add(buildTerrain(hf, needles));
  const { renderer } = view;
  const skip = landmarkSkipIds(osm);
  const churches = churchIds(osm, skip);
  const spots = lampSpots(osm), lamps = buildLamps(spots, hf);
  view.scene.add(lamps);
  view.onBeforeRender(() => {
    lamps.visible = night.value > 0;
    mats.glass.emissiveIntensity = 0.6 * night.value;
    mats.pane.emissiveIntensity = night.value;
  });
  const { lit, pools } = churchLights(osm, new Set([...churches, ...LANDMARKS.filter((l) => l.church).map((l) => l.id)]), spots);
  setGround(paintGround(osm, renderer.capabilities.maxTextureSize, ground, [...spots, ...pools]), hf, renderer.capabilities.getMaxAnisotropy());
  setGlow(LANDMARKS.filter((l) => l.glow).map((l) => l.glow), hf);
  setOpenness(bakeOpenness(renderer, hf));
  renderer.domElement.addEventListener('webglcontextrestored', () => { setOpenness(bakeOpenness(renderer, hf)); view.render(); }); // it lives on the GPU only

  view.scene.add(buildRiver(river, hf));

  view.scene.add(buildBuildings(osm.buildings, osm.places, osm.roads, hf, new Set([...skip, ...churches])));
  view.scene.add(buildLandmarks(osm, hf));
  view.scene.add(buildChurches(osm, hf, churches, lit));
  view.scene.add(buildYardWalls(osm, hf));
  const fountain = buildFountain(osm, hf);
  if (fountain) view.scene.add(fountain);
  const osioi = osm.buildings.find((b) => b.id === 379736575); // Οσίων Μετεωριτών Πατέρων
  if (osioi) { const pl = churchPlan(osioi); registerView('church', { x: pl.cx, y: pl.cy, zoom: 90, azimuth: 210, elevation: 22 }); }

  const treePoints = offCliffs(trees, hf); // the tool that measures them caps their number
  view.scene.add(buildTrees(treePoints, hf));
  view.onBeforeRender(treeDetail);

  // Label anchors sit just above each landmark model's highest point.
  const landmarks = LANDMARKS.map((l) => ({ id: l.id, en: l.en, el: l.el, top: new THREE.Box3().setFromObject(view.scene.getObjectByName(l.key)).max.y }));
  // Every named place can be visited: landmarks and a few others have a tuned view, the rest get a plain one.
  const places = withPois(osm.places, pois);
  const viewKey = (p) => LANDMARKS.find((l) => l.id === p.id)?.key ?? p.key ?? String(p.id);
  for (const p of places) {
    if (!hasView(viewKey(p))) registerView(viewKey(p), { x: p.x, y: p.y, zoom: { town: 900, peak: 420 }[p.k] ?? 260, azimuth: 200, elevation: 30 });
  }
  const ui = document.getElementById('ui'), bar = document.getElementById('bar');
  const card = createCard({ go: (p) => view.setView(viewKey(p)) });
  document.getElementById('dock').prepend(card.el);
  const labels = createLabels({ places, landmarks, needles, hf, camera: () => view.camera, canvas: document.getElementById('view'), ui, bar, card });
  view.onRender(labels.update);
  createLife({ view, hf, bar, osm });
  bar.append(toggle({ en: '3D', el: '3D' }, (on) => view.setProjection(on), { id: 'view-toggle', lead: icon('cube') })); // isometric (orthographic) by default
  say(document.getElementById('view-toggle'), { en: '3D perspective', el: '3D προοπτική' }, 'aria-label');

  coat(view.scene);
  const params = new URLSearchParams(location.search);
  view.setView(params.get('view') ?? 'home');
  const sound = createSound();
  soundButton(sound);
  createSky({ view, ui, bar, time: params.get('time'), weather: params.get('weather'), onChange: sound.setSky }); // draws the shadow map, now that everything is in the scene
  window.__diorama = { ...view, hf, osm, treePoints, labels };
  if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) showFps(view); // for development, never on the live site
  requestAnimationFrame(() => {
    const msg = document.getElementById('msg');
    msg.classList.add('done'); // fades out
    setTimeout(() => { msg.style.display = 'none'; }, 600); // and stops the loading animation
  });
} catch (e) {
  console.error(e);
  showLoadError(e instanceof LoadError ? e.message : 'Something went wrong while building the model. Reload to try again.');
}
