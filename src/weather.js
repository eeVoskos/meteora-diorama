// Weather: snow and wet on every surface, falling rain and snow, and the "Weather" switch. The light and the sky that go with it are in scene.js.
import * as THREE from 'three';
import { P } from './palette.js';
import { night } from './night.js';
import { mulberry32 } from './geom.js';
import { say, segmented } from './controls.js';

// Uniforms, 0 to 1; scene.js sets them with the weather.
export const snow = { value: 0 }, wet = { value: 0 };
export const gloom = { value: 0 }; // how grey the Nature layer's clouds are; life.js reads it

const COAT = `#include <emissivemap_fragment>
if (snow + wet > 0.0) {
  float up = inverseTransformDirection(normal, viewMatrix).y;
  diffuseColor.rgb = mix(diffuseColor.rgb, c_snow, 0.86 * snow * smoothstep(0.45, 0.8, up)); // a little of the ground shows through, so roads can still be told
  diffuseColor.rgb *= 1.0 - wet * mix(0.12, 0.34, smoothstep(0.3, 0.9, up));
  roughnessFactor *= 1.0 - 0.45 * wet * smoothstep(0.5, 0.95, up);
}`;

// Lets every solid surface under `root` turn white or wet. Call once, when everything is in the scene and before it is first drawn.
// Water and what moves (the Nature layer has no standard materials) stay as they are.
export function coat(root) {
  const done = new Set();
  root.traverse((o) => {
    const mat = o.material;
    if (!mat?.isMeshStandardMaterial || o.name === 'river' || done.has(mat)) return;
    done.add(mat);
    const own = mat.onBeforeCompile, key = own.toString();
    mat.onBeforeCompile = (sh, renderer) => {
      own.call(mat, sh, renderer);
      Object.assign(sh.uniforms, { snow, wet, c_snow: { value: new THREE.Color(P.snow) } });
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float snow, wet;\nuniform vec3 c_snow;')
        .replace('#include <emissivemap_fragment>', COAT);
    };
    mat.customProgramCacheKey = () => `coat ${key}`; // three.js tells programs apart by the text of the hook, now the same for all
  });
}

const COUNT = { rain: 1500, snow: 1500 }, FULL = 1440 * 900, CYCLE = 60; // drops on a picture of FULL CSS pixels or more (smaller ones get fewer), and s after which the fall repeats; whole numbers of falls per cycle hide the seam

// Drops and flakes are laid over the picture, not placed in the model: true to scale they would be invisible from above.
// They still slide with the camera's bearing and tilt, near ones faster, so they read as hanging in the air.
function buildFall() {
  const geo = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1));
  const n = Math.max(...Object.values(COUNT)), rng = mulberry32(3107), seeds = new Float32Array(n * 4).map(rng); // plain chance: an even spread shows as a grid
  geo.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false,
    uniforms: { t: { value: 0 }, size: { value: new THREE.Vector2() }, turn: { value: new THREE.Vector2() }, flakes: { value: 0 }, night, colour: { value: new THREE.Color() } },
    vertexShader: `
      attribute vec4 seed;
      uniform float t, flakes;
      uniform vec2 size, turn; // size of the picture in CSS pixels; bearing (whole turns) and tilt (radians above the horizon) of the camera
      varying vec2 vAt;
      varying float vNear;
      void main() {
        float near = mix(seed.z * seed.z, seed.z, flakes); // most drops are far off: small, faint and slower
        float falls = floor(mix(mix(55.0, 115.0, near) * (0.85 + 0.3 * seed.w), mix(5.0, 11.0, near), flakes));
        vec2 at = vec2(seed.x + turn.x * floor(2.0 + 3.0 * near), seed.y - t * falls + turn.y * (0.3 + 0.5 * near));
        float fall = mod(floor(at.y), falls); // which of its falls this is: each one starts somewhere else along the top
        at.x += fract(sin(fall * 12.9898 + seed.w * 78.233) * 43758.5453);
        at.x += flakes * 0.02 * sin(6.2832 * (t * floor(8.0 + 8.0 * seed.w) + seed.w));
        at = fract(at) * 1.2 - 0.1;
        vec2 px = at * size, dir = normalize(vec2(0.1 + 0.07 * (seed.w - 0.5), 1.0));
        if (flakes > 0.5) px += position.xy * mix(3.0, 8.0, near * near);
        else {
          px.x += dir.x * (px.y - 0.5 * size.y); // the slant of the streak is the way it falls
          px += dir * position.y * mix(14.0, 80.0, near) * (0.7 + 0.6 * seed.x) * max(0.3, cos(turn.y)) + vec2(dir.y, -dir.x) * position.x * mix(0.9, 1.8, near);
        }
        vAt = uv * 2.0 - 1.0;
        vNear = near;
        gl_Position = vec4(px / size * 2.0 - 1.0, 0.0, 1.0);
      }`,
    fragmentShader: `
      uniform float flakes, night;
      uniform vec3 colour;
      varying vec2 vAt;
      varying float vNear;
      void main() {
        float a = flakes > 0.5 ? (1.0 - smoothstep(0.4, 1.0, length(vAt))) * mix(0.55, 0.95, vNear) : (1.0 - vAt.y * vAt.y) * mix(0.16, 0.42, vNear);
        gl_FragColor = vec4(colour, a * (1.0 - 0.45 * night));
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'fall';
  mesh.frustumCulled = false; // it is placed on the screen, so its bounds say nothing
  mesh.renderOrder = 10;
  return mesh;
}

const NAMES = { sun: { en: 'Sun', el: 'Ήλιος' }, cloudy: { en: 'Cloudy', el: 'Συννεφιά' }, rain: { en: 'Rain', el: 'Βροχή' }, snow: { en: 'Snow', el: 'Χιόνι' } };
const TITLE = { en: 'Weather', el: 'Καιρός' };
const REFRESH = 15 * 60e3; // ms between two looks at the live weather

export function createWeather({ view, ui, start }) {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let mesh = null, falling = '', stop = null, choice = 'sun', timer = 0;

  view.onBeforeRender(() => {
    if (!mesh?.visible) return;
    const u = mesh.material.uniforms, el = view.renderer.domElement;
    u.size.value.set(el.clientWidth, el.clientHeight);
    mesh.geometry.instanceCount = Math.ceil(COUNT[falling] * Math.min(1, el.clientWidth * el.clientHeight / FULL));
    u.turn.value.set(view.controls.getAzimuthalAngle() / (2 * Math.PI), Math.PI / 2 - view.controls.getPolarAngle());
  });

  function show(kind) {
    stop?.(); stop = null;
    const falls = kind in COUNT;
    if (falls && !mesh) view.scene.add(mesh = buildFall());
    if (mesh) mesh.visible = falls;
    if (falls) {
      const u = mesh.material.uniforms;
      falling = kind;
      u.flakes.value = +(kind === 'snow');
      u.colour.value.set(P[kind === 'snow' ? 'snow' : 'foam']).convertLinearToSRGB(); // written to the screen as it is
      if (!still.matches) stop = view.animate((dt) => { u.t.value = (u.t.value + dt / CYCLE) % 1; });
    }
    view.setWeather(kind);
  }

  async function live() {
    let kind;
    try {
      const res = await fetch('/api/weather', { signal: AbortSignal.timeout(10000) });
      kind = res.ok && (await res.json()).weather;
    } catch { /* no connection, or no such address on a plain file server: told below */ }
    if (choice !== 'live') return; // another choice was made meanwhile
    if (NAMES[kind]) {
      say(title, { en: `Weather now: ${NAMES[kind].en.toLowerCase()}`, el: `Καιρός τώρα: ${NAMES[kind].el.toLowerCase()}` });
      show(kind);
    } else {
      seg.set('sun');
      choose('sun');
      say(title, { en: 'Live weather is not available', el: 'Ο καιρός live δεν είναι διαθέσιμος' });
    }
  }

  function choose(v) {
    choice = v;
    clearInterval(timer);
    say(title, TITLE);
    if (v !== 'live') return show(v);
    timer = setInterval(live, REFRESH);
    live();
  }

  const options = [...Object.entries(NAMES).map(([value, text]) => ({ value, text })), { value: 'live', text: { en: 'Live', el: 'Live' } }];
  if (!options.some((o) => o.value === start)) start = 'sun';
  const seg = segmented(TITLE, options, start, choose);
  const box = document.createElement('div'), title = say(document.createElement('span'), TITLE);
  box.id = 'weather';
  title.setAttribute('role', 'status');
  box.append(title, seg.el);
  ui.append(box);
  if (start !== 'sun') choose(start);
}
