import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { P } from './palette.js';
import { ringArea, centroid, pointInRing, orientedBox, mulberry32, hash01 } from './geom.js';
import { zoneOf, buildingLevels, roofKind, seatHeights, openWalls, planFronts, DOOR, SHOP, BALCONY, STOREY } from './rules.js';
import { createDetails } from './facades.js';
import { night } from './night.js';

const OVERHANG = 0.4;   // m of eave beyond the walls
const PITCH = 0.3;      // roof rise as a share of the short side
const MAX_RISE = 3.5;   // m
const PARAPET = 0.5;    // m tall
const PARAPET_W = 0.4;  // m inset of the flat slab from the wall face

const col = (hex) => new THREE.Color(hex);
const WALLS = [
  ...P.wall.map(col),
  // Minority tints from the sheet's "occasional ochre or pastel": cream pulled toward the station ochre / St Stephen pink.
  col(P.wall[1]).lerp(col(P.stationOchre), 0.45),
  col(P.wall[0]).lerp(col(P.stStephenDrum), 0.3),
];
const TILES = P.roofTile.map(col);
const FLAT = col(P.flatRoof);
const SCHOOL = col(P.wall[1]).lerp(col(P.stationOchre), 0.6); // pale yellow-ochre institutional render

function pickWall(r) { return r < 0.55 ? WALLS[0] : r < 0.88 ? WALLS[1] : r < 0.95 ? WALLS[2] : WALLS[3]; }
function pickTile(r) { return r < 0.5 ? TILES[0] : r < 0.85 ? TILES[1] : TILES[2]; }

const material = (opts) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, ...opts });

// Windows, shutters, doors and shopfronts are drawn by the wall shader; at night some of the windows are lit. Each wall face carries
// `face`: metres along it, its length (0: blank), a random number and the height of the roof line, from which the storeys count down;
// and `front`: the ground outside, what is on it (rules.js planFronts) and a random number for the whole house.
function faces(g, seed, top, fronts) {
  const p = g.attributes.position, n = g.attributes.normal, a = new Float32Array(p.count * 4), f = new Float32Array(p.count * 3);
  if (fronts) for (let i = 0; i < p.count; i += 3) { // not indexed: three vertices per triangle, and both triangles of a wall span its length
    const nx = n.getX(i), nz = n.getZ(i);
    if (Math.abs(n.getY(i)) > 0.5) continue;
    const s = [0, 1, 2].map((k) => p.getZ(i + k) * nx - p.getX(i + k) * nz), lo = Math.min(...s), len = Math.max(...s) - lo;
    const off = p.getX(i) * nx + p.getZ(i) * nz, mid = lo + len / 2, x = off * nx - mid * nz, y = -(off * nz + mid * nx);
    const front = [...fronts].find(([w]) => Math.abs(w.x - x) < 0.05 && Math.abs(w.y - y) < 0.05)?.[1];
    if (!front) continue; // built against a neighbour, or too short
    const r = hash01(Math.round(seed * 1e6) + Math.round(Math.atan2(nx, nz) * 10)); // another pattern on each side of the house
    s.forEach((v, k) => { a.set([v - lo, len, r, top], (i + k) * 4); f.set([front.ground, front.kind, seed], (i + k) * 3); });
  }
  g.setAttribute('face', new THREE.BufferAttribute(a, 4));
  g.setAttribute('front', new THREE.BufferAttribute(f, 3));
  return g;
}

const HASH = 'float wHash(vec2 p) { p = fract(p * vec2(0.1234, 0.4562)); p += dot(p, p + 45.32); return fract(p.x * p.y * 95.4); }';
const WINDOWS = `
#include <color_fragment>
float wPx = max(length(fwidth(vec2(vFace.x, vUp))), 0.01), wGlass = 0.0;
if (vFace.y > 2.4) {
  const float H = ${STOREY.toFixed(1)};
  float kind = floor(vFront.y + 0.5), what = mod(kind, ${BALCONY.toFixed(1)}), ground = vFront.x, up = vUp - ground;
  float shop = step(${SHOP - 0.5}, what), door = step(${DOOR - 0.5}, what) - shop;
  float hue = fract(vFront.z * 7.0); // style of the whole house
  float bays = max(1.0, floor(vFace.y / (2.8 + fract(vFront.z * 31.0)))), bay = vFace.y / bays, down = (vFace.w - vUp) / H; // m per window along the wall, storeys below the roof line
  vec2 cell = floor(vec2(vFace.x / bay, down)), at = (fract(vec2(vFace.x / bay, down)) - 0.5) * vec2(bay, H);
  float storey = vFace.w - H * (cell.y + 1.0); // height of this storey's floor
  float tall = step(${BALCONY - 0.5}, kind) * step(ground + 2.6, storey); // a balcony door instead of a window
  float r = wHash(cell + vFace.z * 91.7), busy = 0.08 + 0.5 * vFace.z * vFace.z; // busy: share of this wall's windows that are lit
  float entry = door * step(abs(cell.x - floor(bays * 0.5)), 0.5);
  float seen = step(0.0, down) * step(ground + 0.5 + 2.2 * max(shop, entry), storey + 0.85 - 0.8 * tall) * step(0.1, wHash(cell + 11.0 + vFace.z) + tall); // the odd window is missing
  vec2 q = at - vec2(0.0, 0.375 * tall), h = vec2(0.5, 0.65 + 0.375 * tall);
  float fine = 1.0 - smoothstep(0.6, 1.6, wPx); // from afar one tone and one glow per wall, or it would flicker
  float pane = wBox(q, h, wPx) * seen, frame = wBox(q, h + 0.09, wPx) * seen;
  vec3 shut = hue < 0.24 ? c_shut[0] : hue < 0.4 ? c_shut[1] : hue < 0.5 ? c_shut[2] : c_frame * 0.8;
  float leaves = hue < 0.5 ? wBox(vec2(abs(q.x) - 0.84, q.y), vec2(0.25, h.y), wPx) * seen : 0.0; // the rest have roller blinds
  float slats = 1.0 - 0.25 * step(0.5, fract(vUp * 9.0)) * (1.0 - smoothstep(0.02, 0.06, wPx));
  float closed = step(0.72, r); // never one that is lit at night
  vec3 glass = c_glass * (0.7 + 0.9 * wHash(cell + 5.0 + vFace.z));
  glass = mix(glass, c_frame, (1.0 - smoothstep(0.03, 0.03 + wPx, abs(q.x))) * (1.0 - smoothstep(0.1, 0.3, wPx)));
  vec3 wall = diffuseColor.rgb;
  wall = mix(wall, c_frame, frame);
  wall = mix(wall, shut * slats, leaves);
  wall = mix(wall, mix(glass, shut * slats, closed), pane);
  wall = mix(wall, c_door, wBox(vec2(at.x, up - 1.05), vec2(0.5, 1.1), wPx) * entry);
  float front = shop * wBox(vec2(vFace.x - 0.5 * vFace.y, up - 1.35), vec2(0.5 * vFace.y - 0.4, 1.1), wPx);
  float post = 1.0 - smoothstep(0.05, 0.05 + wPx, min(abs(abs(at.x) - 0.5 * bay), abs(up - 2.0)));
  wall = mix(wall, mix(c_glass * 0.8, c_door * 0.6, post), front);
  diffuseColor.rgb = mix(mix(diffuseColor.rgb, c_glass, 0.13 * step(0.0, down) * step(0.0, up)), wall, fine);
  wGlass = fine * max(pane * (1.0 - closed), front * (1.0 - post));
  float glow = mix(step(r, busy) * pane, 0.7 * busy * step(0.0, down), 1.0 - fine);
  totalEmissiveRadiance += night * glow * (0.6 + 0.5 * wHash(cell + 7.0 + vFace.z)) * mix(c_lamp, c_cool, step(0.85, wHash(cell + 3.0)));
  totalEmissiveRadiance += night * fine * front * (1.0 - post) * step(0.4, hue) * 0.7 * c_lamp;
}
`;
function windowed(mat) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, {
      night, c_lamp: { value: col(P.lamp) }, c_cool: { value: col(P.windowCool) }, c_glass: { value: col(P.glass) },
      c_frame: { value: col(P.frame) }, c_door: { value: col(P.door) }, c_shut: { value: P.shutters.map(col) },
    });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 face;\nattribute vec3 front;\nvarying vec4 vFace;\nvarying vec3 vFront;\nvarying float vUp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFace = face;\nvFront = front;\nvUp = position.y;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec4 vFace;
varying vec3 vFront;
varying float vUp;
uniform float night;
uniform vec3 c_lamp, c_cool, c_glass, c_frame, c_door, c_shut[3];
${HASH}
float wBox(vec2 p, vec2 h, float px) { vec2 e = 1.0 - smoothstep(-0.5 * px, 0.5 * px, abs(p) - h); return e.x * e.y; }`)
      .replace('#include <color_fragment>', WINDOWS)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.25, wGlass);');
  };
  return mat;
}

// Rows of clay tiles running down each slope, close up only.
function tiled(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAt, vSlope;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;\nvSlope = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vAt, vSlope;\n${HASH}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
vec2 tDir = vSlope.xz / max(length(vSlope.xz), 0.01), tAt = vec2(dot(vAt.xz, vec2(tDir.y, -tDir.x)), dot(vAt.xz, tDir)) / vec2(0.3, 0.42);
float tPx = length(fwidth(tAt)), tRow = fract(tAt.y);
diffuseColor.rgb *= 1.0 + (1.0 - smoothstep(0.3, 0.9, tPx)) * (0.16 * cos(6.2832 * tAt.x) - 0.2 * smoothstep(0.8, 1.0, tRow) + 0.22 * (wHash(floor(tAt)) - 0.5));`);
  };
  return mat;
}

function shapeOf(p, holes = []) {
  const pts = (r) => { const v = []; for (let i = 0; i < r.length; i += 2) v.push(new THREE.Vector2(r[i], r[i + 1])); return v; };
  const s = new THREE.Shape(pts(p));
  for (const h of holes) s.holes.push(new THREE.Path(pts(h)));
  return s;
}

// Shape in the (x, y) plane extruded `depth` up from `y0`, turned into world axes (X = x, Y = up, Z = −y).
function prism(shape, y0, depth, color) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 1 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, y0, 0);
  g.deleteAttribute('uv');
  g.clearGroups();
  return paint(g, color);
}

function paint(g, c) {
  const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

// Ring moved inward by d along each edge's normal (mitred); null when that breaks the ring.
function inset(p, d) {
  const n = p.length / 2, s = Math.sign(ringArea(p)), out = [];
  for (let i = 0; i < n; i++) {
    const [ax, ay] = [p[((i - 1 + n) % n) * 2], p[((i - 1 + n) % n) * 2 + 1]];
    const [bx, by] = [p[i * 2], p[i * 2 + 1]];
    const [cx, cy] = [p[((i + 1) % n) * 2], p[((i + 1) % n) * 2 + 1]];
    const l1 = Math.hypot(bx - ax, by - ay), l2 = Math.hypot(cx - bx, cy - by);
    if (l1 < 1e-6 || l2 < 1e-6) return null;
    // Inward normals (left of the edge for a counter-clockwise ring).
    const n1 = [-(by - ay) / l1 * s, (bx - ax) / l1 * s], n2 = [-(cy - by) / l2 * s, (cx - bx) / l2 * s];
    const mx = n1[0] + n2[0], my = n1[1] + n2[1], k = (1 + n1[0] * n2[0] + n1[1] * n2[1]);
    if (k < 0.3) return null; // spike: the mitre would shoot off
    out.push(bx + (mx / k) * d, by + (my / k) * d);
  }
  const a0 = Math.abs(ringArea(p)), a1 = ringArea(out) * s;
  if (a1 < 0.4 * a0) return null;
  for (let i = 0; i < out.length; i += 2) if (!pointInRing(out[i], out[i + 1], p)) return null;
  return out;
}

// Hipped roof on the footprint's oriented box: two trapezoids, two hip triangles and a soffit underneath.
function hipRoof(box, y0, color) {
  const W = box.w + 2 * OVERHANG, D = box.d + 2 * OVERHANG;
  const rise = Math.min(PITCH * box.d, MAX_RISE), R = (W - D) / 2;
  const c = Math.cos(box.angle), s = Math.sin(box.angle);
  const v = (u, w, h) => [box.cx + u * c - w * s, y0 + h, -(box.cy + u * s + w * c)];
  const A = v(-W / 2, -D / 2, 0), B = v(W / 2, -D / 2, 0), C = v(W / 2, D / 2, 0), Dd = v(-W / 2, D / 2, 0);
  const E = v(-R, 0, rise), F = v(R, 0, rise);
  const tris = [A, B, F, A, F, E, B, C, F, C, Dd, E, C, E, F, Dd, A, E, A, C, B, A, Dd, C];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3));
  g.computeVertexNormals();
  return paint(g, color);
}

export function buildBuildings(buildings, places, roads, hf, skipIds = new Set()) {
  const walls = [], tiles = [], flats = [], details = createDetails(), open = openWalls(buildings, roads);
  let skipped = 0, cliffHouses = 0, firstError;
  for (const b of buildings) {
    if (skipIds.has(b.id)) continue;
    try {
      const [cx, cy] = centroid(b.p);
      let lo = hf.at(cx, cy), hi = lo;
      for (let i = 0; i < b.p.length; i += 2) {
        const h = hf.at(b.p[i], b.p[i + 1]);
        if (h < lo) lo = h; if (h > hi) hi = h;
      }
      if (b.t === 'roof') { // canopy (OSM building=roof): a thin slab 4 m above the highest ground, no walls
        const g = prism(shapeOf(b.p, b.h), hi + 3.6, 0.4, FLAT);
        if (!g.attributes.position.count) throw new Error('empty geometry');
        flats.push(g);
        continue;
      }
      const zone = zoneOf(cx, cy, places);
      const { base, top } = seatHeights(lo, hi, hf.at(cx, cy), buildingLevels(b, zone));
      if (hi - lo > 8) cliffHouses++;
      const rnd = mulberry32(Math.floor(hash01(b.id) * 4294967296));
      const wall = b.t === 'school' ? (rnd(), SCHOOL) : pickWall(rnd()), tile = pickTile(rnd());
      const out = [], fronts = planFronts(b, zone, top, open.get(b), hf);
      let roof = null;
      out.push([walls, faces(prism(shapeOf(b.p, b.h), base, top - base, wall), hash01(b.id), top, fronts)]);
      if (roofKind(b, zone) === 'hip') {
        const box = orientedBox(b.p);
        if (!(box.w > 0.5 && box.d > 0.5)) throw new Error('degenerate footprint');
        out.push([tiles, hipRoof(box, top, tile)]);
        roof = { box, rise: Math.min(PITCH * box.d, MAX_RISE), overhang: OVERHANG };
      } else {
        const inner = inset(b.p, PARAPET_W);
        if (inner) {
          const rim = shapeOf(b.p, [inner]);
          out.push([walls, faces(prism(rim, top, PARAPET, wall))]); // blank
          out.push([flats, prism(shapeOf(inner, b.h), top, 0.1, FLAT)]);
        } else {
          out.push([flats, prism(shapeOf(b.p, b.h), top, 0.1, FLAT)]); // shortcut: no parapet when the inset fails
        }
      }
      for (const g of out) if (!g[1].attributes.position.count) throw new Error('empty geometry');
      for (const [list, g] of out) list.push(g);
      details.add(b, fronts, top, wall, roof);
    } catch (e) {
      if (!skipped++) firstError = e.message;
    }
  }
  console.info(`cliff-seated houses: ${cliffHouses}`);
  console.info(`buildings skipped: ${skipped}${skipped ? ` (first: ${firstError})` : ''}`);

  const group = new THREE.Group();
  group.name = 'buildings';
  for (const [list, name] of [[walls, 'walls'], [tiles, 'tile-roofs'], [flats, 'flat-roofs']]) {
    if (!list.length) continue;
    const mesh = new THREE.Mesh(mergeGeometries(list), (list === walls ? windowed : list === tiles ? tiled : (m) => m)(material({})));
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    for (const g of list) g.dispose();
  }
  group.add(...details.build());
  return group;
}
