// Pure building rules (no three.js): zone, storeys and roof kind, all deterministic per OSM id.
import { ringArea, hash01, orientedBox, pointInRing, mulberry32 } from './geom.js';
import { ROAD_WIDTH } from './traffic.js';

export const STOREY = 3.0;

const TOWN_HALL = 302995899;
const KASTRAKI_RADIUS = 800; // m from the Kastraki place node
const CENTRE_RADIUS = 450;   // m from the town hall
const BIG_BLOCK = 150;       // m²: centre footprints this large get a fourth storey
const FLAT_BLOCK = 600;      // m²: only the very largest centre footprints are flat-roofed apartment/hotel blocks
// Share of the remaining buildings with a flat roof, chosen so Kalampaka lands at ~10 % and Kastraki at ~5 %
// (reference sheet: 85–90 % tiled in Kalampaka, ~95 % in Kastraki).
const FLAT_SHARE = { centre: 0.14, outer: 0.08, kastraki: 0.05 };
const NEVER_FLAT = new Set(['church', 'chapel']);
const SCHOOL_BIG = 600; // m²: school blocks this large get a third storey
const CHAPEL_MAX = 60;  // m² footprint: below is a chapel
const LARGE_MIN = 250;  // m² footprint: from here a cross-in-square
const SQUARISH = 1.3;   // len / wid below this counts as near-square
const SLIVER = 3;       // m: narrower church footprints stay ordinary buildings

const dist = (x, y, p) => Math.hypot(x - p.x, y - p.y);

export function zoneOf(x, y, places) {
  const towns = places.filter((p) => p.k === 'town');
  const kastraki = towns.find((p) => p.en === 'Kastraki');
  const kalampaka = towns.find((p) => p !== kastraki);
  const hall = places.find((p) => p.id === TOWN_HALL);
  const dk = kastraki ? dist(x, y, kastraki) : Infinity;
  if (dk < KASTRAKI_RADIUS && (!kalampaka || dk < dist(x, y, kalampaka))) return 'kastraki';
  if (hall && dist(x, y, hall) < CENTRE_RADIUS) return 'centre';
  return 'outer';
}

export function buildingLevels(b, zone) {
  if (b.lv > 0) return b.lv;
  const area = Math.abs(ringArea(b.p));
  if (b.t === 'school') return area >= SCHOOL_BIG ? 3 : 2;
  if (area < 30) return 1;
  if (zone === 'centre') return area >= BIG_BLOCK ? 4 : 3;
  if (zone === 'kastraki') return area < 50 ? 1 : 2;
  return 2;
}

// Wall base and roof line. A footprint on a cliff (> 8 m of relief) is seated at its centroid instead of spanning the drop.
export function seatHeights(lo, hi, centre, levels) {
  if (hi - lo <= 8) return { base: lo - 1, top: hi + levels * STOREY };
  return { base: Math.max(lo - 1, centre - 6), top: centre + levels * STOREY };
}

export function roofKind(b, zone) {
  if (NEVER_FLAT.has(b.t)) return 'hip';
  if (b.rf) return b.rf; // measured from imagery (private/google.json), when that file is present
  if (b.t === 'school') return 'flat';
  if (zone === 'centre' && Math.abs(ringArea(b.p)) >= FLAT_BLOCK) return 'flat';
  return hash01(b.id ?? 0) < FLAT_SHARE[zone] ? 'flat' : 'hip';
}

// Church layout on the footprint's oriented box: long axis `angle` from east, `east` = which end (+1/−1 along
// the axis) points more to the east, for the sanctuary apse.
export function churchPlan(b) {
  const area = Math.abs(ringArea(b.p));
  let { cx, cy, w: len, d: wid, angle } = orientedBox(b.p);
  // Near-square: run the nave along whichever box axis is closer to east–west, so the apse faces east.
  if (len < SQUARISH * wid && Math.abs(Math.sin(angle)) > Math.abs(Math.cos(angle))) {
    [len, wid] = [wid, len];
    angle = (angle + Math.PI / 2) % Math.PI;
  }
  const kind = area < CHAPEL_MAX ? 'chapel' : area >= LARGE_MIN ? 'large' : 'parish';
  return { kind, cx, cy, len, wid, angle, east: Math.cos(angle) >= 0 ? 1 : -1 };
}

// Church buildings that get a generated church: not a landmark, and not a sliver (rock-face hermitages mapped as strips).
export function churchIds(osm, skipIds) {
  return new Set(osm.buildings.filter((b) => b.t === 'church' && !skipIds.has(b.id) && orientedBox(b.p).d >= SLIVER).map((b) => b.id));
}

// Churches floodlit at night: those with a street lamp nearby, so remote chapels stay dark. `pools` is where their light
// falls on the ground, as a flat [x, y, …] list: the middle of each side.
export function churchLights(osm, ids, spots) {
  const lit = new Set(), pools = [];
  for (const b of osm.buildings) {
    if (!ids.has(b.id)) continue;
    const { cx, cy, len, wid, angle } = churchPlan(b), c = Math.cos(angle), s = Math.sin(angle);
    if (!spots.some((x, i) => i % 2 === 0 && Math.hypot(x - cx, spots[i + 1] - cy) < 60)) continue;
    lit.add(b.id);
    for (const e of [-0.5, 0.5]) pools.push(cx + e * len * c, cy + e * len * s, cx - e * wid * s, cy + e * wid * c);
  }
  return { lit, pools };
}

// Steeper ground than this carries no trees: measured trees there come from height errors at cliff edges.
export const MAX_SLOPE = Math.tan((50 * Math.PI) / 180);

const LAMP_STEP = 28;   // m between lamps along a street, on alternate sides
const LAMP_APART = 16;  // m: no two lamps closer, so junctions and split roads do not bunch them
const LAMP_ROADS = ['primary', 'secondary', 'tertiary', 'street']; // main roads first: they win at junctions

// Quick point queries: 40 m cells, each with a test per thing whose bounding box touches it.
function index(S = 40) {
  const cells = new Map();
  return {
    block(x0, y0, x1, y1, hit) {
      for (let i = Math.floor(x0 / S); i <= x1 / S; i++) for (let j = Math.floor(y0 / S); j <= y1 / S; j++) {
        const k = `${i},${j}`;
        (cells.get(k) ?? cells.set(k, []).get(k)).push(hit);
      }
    },
    hits: (x, y) => (cells.get(`${Math.floor(x / S)},${Math.floor(y / S)}`) ?? []).filter((hit) => hit(x, y)),
  };
}

function bounds(p) {
  const xs = p.filter((_, i) => !(i % 2)), ys = p.filter((_, i) => i % 2);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

// Adds every street to an index, `margin` m wider than its carriageway on each side.
function blockRoads(roads, block, margin) {
  for (const { c, p } of roads) if (LAMP_ROADS.includes(c)) for (let i = 0; i + 3 < p.length; i += 2) {
    const [u, v, a, b] = p.slice(i, i + 4), dx = a - u, dy = b - v, half = ROAD_WIDTH[c] / 2 + margin;
    block(Math.min(u, a) - half, Math.min(v, b) - half, Math.max(u, a) + half, Math.max(v, b) + half, (x, y) => {
      const f = Math.min(1, Math.max(0, ((x - u) * dx + (y - v) * dy) / (dx * dx + dy * dy || 1)));
      return Math.hypot(x - u - dx * f, y - v - dy * f) < half;
    });
  }
}

const WALL_MIN = 2.5, REACH = [2, 5, 8, 11]; // m: shortest wall that counts, and how far out a street is looked for

// Walls with open air in front, per building: [{ x, y (middle), nx, ny (outwards), len, clear, street }]. `clear`: nothing within 1.3 m
// along the whole wall. Clear walls come first, then those on a street, then the longest.
export function openWalls(buildings, roads) {
  const houses = index(), streets = index(), out = new Map();
  for (const { p } of buildings) houses.block(...bounds(p), (x, y) => pointInRing(x, y, p));
  blockRoads(roads, streets.block, 1);
  for (const b of buildings) {
    const { p } = b, s = Math.sign(ringArea(p)), walls = [];
    for (let i = 0; i < p.length; i += 2) {
      const ax = p[i], ay = p[i + 1], dx = p[(i + 2) % p.length] - ax, dy = p[(i + 3) % p.length] - ay, len = Math.hypot(dx, dy);
      if (len < WALL_MIN) continue;
      const nx = (dy / len) * s, ny = (-dx / len) * s;
      const free = (f, d) => !houses.hits(ax + dx * f + nx * d, ay + dy * f + ny * d).length;
      const gaps = [0.1, 0.5, 0.9].filter((f) => free(f, 1.3)).length, clear = gaps === 3;
      if (!gaps) continue;
      const x = ax + dx / 2, y = ay + dy / 2;
      let street = false;
      if (clear) for (const d of REACH) {
        if (!free(0.5, d)) break;
        if (streets.hits(x + nx * d, y + ny * d).length) { street = true; break; }
      }
      walls.push({ x, y, nx, ny, len, clear, street });
    }
    out.set(b, walls.sort((u, v) => v.clear - u.clear || v.street - u.street || v.len - u.len));
  }
  return out;
}

export const DOOR = 1, SHOP = 2, BALCONY = 4; // what stands on a front, added up; the wall shader (buildings.js) reads it
export const HEAD = 2.6; // m a balcony or an awning stays above the ground
const PLAIN = new Set(['industrial', 'warehouse', 'garages', 'farm', 'toilets', 'train_station', 'roof']);
const HALL = 500; // m²: a building this large and under 7 m tall is a hall or a store

export const isHouse = (b, tall) => !PLAIN.has(b.t) && !(Math.abs(ringArea(b.p)) > HALL && tall < 7);

// Which open walls (openWalls) of a building carry a door, a shop or balconies: Map wall → { ground, kind }.
export function planFronts(b, zone, top, open, hf) {
  const fronts = new Map(), area = Math.abs(ringArea(b.p));
  if (area < 30) return fronts; // sheds stay blank
  const rnd = mulberry32(Math.floor(hash01(b.id) * 1e9) + 1);
  const shops = zone === 'centre' ? 0.75 : 0.12, balconies = zone === 'centre' ? 0.9 : 0.6;
  const shop = rnd() < shops, balcony = rnd() < balconies;
  open.forEach((w, i) => {
    const ground = hf.at(w.x + 0.5 * w.nx, w.y + 0.5 * w.ny), tall = top - ground;
    let kind = i || !w.clear ? 0 : DOOR;
    if (w.clear && w.len > 4 && b.t !== 'school' && isHouse(b, tall)) {
      if (shop && w.street && tall > 5) kind = SHOP;
      if (balcony && (!i || (w.street && zone === 'centre')) && tall > STOREY + HEAD) kind += BALCONY;
    }
    fronts.set(w, { ground, kind });
  });
  return fronts;
}

// Street lamps as a flat [x, y, …] list: beside the paved streets of the settlements, never in a building or on a road.
export function lampSpots({ roads, cover, buildings }) {
  const towns = cover.filter((c) => c.k === 'residential').map((c) => c.p);
  const { block, hits } = index(), out = [];
  for (const { p } of buildings) block(...bounds(p), (x, y) => pointInRing(x, y, p));
  blockRoads(roads, block, 0);
  for (const c of LAMP_ROADS) for (const { p } of roads.filter((r) => r.c === c && r.s !== 'unpaved')) {
    let next = LAMP_STEP / 2, side = 1; // next: m to go to the next lamp
    for (let i = 0; i + 3 < p.length; i += 2) {
      const dx = p[i + 2] - p[i], dy = p[i + 3] - p[i + 1], len = Math.hypot(dx, dy), off = ROAD_WIDTH[c] / 2 + 0.8;
      for (; next < len; next += LAMP_STEP, side = -side) {
        const x = p[i] + (dx * next - dy * off * side) / len, y = p[i + 1] + (dy * next + dx * off * side) / len;
        if (hits(x, y).length || !towns.some((t) => pointInRing(x, y, t))) continue;
        block(x - LAMP_APART, y - LAMP_APART, x + LAMP_APART, y + LAMP_APART, (u, v) => Math.hypot(u - x, v - y) < LAMP_APART);
        out.push(x, y);
      }
      next -= len;
    }
  }
  return out;
}
