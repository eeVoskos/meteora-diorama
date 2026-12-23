// What hangs on the town's houses and stands on their roofs: balconies, awnings, chimneys, solar water heaters, stairheads.
// All invented, but the same on every load: the choices are seeded with the building's id.
import * as THREE from 'three';
import { P } from './palette.js';
import { ringArea, centroid, pointInRing, mulberry32, hash01 } from './geom.js';
import { STOREY, HEAD, SHOP, BALCONY, isHouse } from './rules.js';

const DEPTH = 1.1;  // m a balcony stands out; openWalls() keeps 1.3 m free
const RAIL = 0.95;  // m

const col = (hex) => new THREE.Color(hex);
const C = { slab: col(P.wall[1]), rail: col(P.railing), tile: col(P.roofTile[1]), panel: col(P.solarPanel), tank: col(P.solarTank), flat: col(P.flatRoof), awnings: P.awnings.map(col) };

// Collects boxes for the whole town into two meshes: solid parts, and the see-through railings.
export function createDetails() {
  const solid = { p: [], n: [], c: [] }, bars = { p: [], n: [], c: [] };
  const quad = (out, a, b, c, d, color) => {
    const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(d, a)).normalize();
    for (const v of [a, b, c, a, c, d]) { out.p.push(v.x, v.y, v.z); out.n.push(n.x, n.y, n.z); out.c.push(color.r, color.g, color.b); }
  };
  // Box around `o` with half-axes a, b, c (right-handed).
  const box = (o, a, b, c, color) => {
    const v = (i, j, k) => o.clone().addScaledVector(a, i).addScaledVector(b, j).addScaledVector(c, k);
    quad(solid, v(1, -1, -1), v(1, 1, -1), v(1, 1, 1), v(1, -1, 1), color);
    quad(solid, v(-1, -1, 1), v(-1, 1, 1), v(-1, 1, -1), v(-1, -1, -1), color);
    quad(solid, v(-1, 1, -1), v(-1, 1, 1), v(1, 1, 1), v(1, 1, -1), color);
    quad(solid, v(-1, -1, 1), v(-1, -1, -1), v(1, -1, -1), v(1, -1, 1), color);
    quad(solid, v(-1, -1, 1), v(1, -1, 1), v(1, 1, 1), v(-1, 1, 1), color);
    quad(solid, v(1, -1, -1), v(-1, -1, -1), v(-1, 1, -1), v(1, 1, -1), color);
  };
  const at = (x, y, h) => new THREE.Vector3(x, h, -y), up = (h) => new THREE.Vector3(0, h, 0);

  function balcony(w, floor, masonry, wall) {
    const u = at(-w.ny, w.nx, 0), n = at(w.nx, w.ny, 0), half = w.len / 2 - 0.3; // u, up, n: right-handed
    const o = (s, d, h) => at(w.x, w.y, floor + h).addScaledVector(u, s).addScaledVector(n, d);
    const S = (v, k) => v.clone().multiplyScalar(k);
    box(o(0, DEPTH / 2, -0.09), S(u, half), up(0.09), S(n, DEPTH / 2), C.slab);
    const t = masonry ? 0.06 : 0.03, h = masonry ? RAIL / 2 : 0.03, y = masonry ? RAIL / 2 : RAIL, color = masonry ? wall : C.rail;
    box(o(0, DEPTH - t, y), S(u, half), up(h), S(n, t), color);
    for (const s of [-1, 1]) box(o(s * (half - t), DEPTH / 2 - t, y), S(u, t), up(h), S(n, DEPTH / 2 - t), color);
    if (masonry) return;
    const l = -half + t, r = half - t, d = DEPTH - t;
    for (const [s0, d0, s1, d1] of [[l, d, r, d], [r, d, r, 0], [l, 0, l, d]]) quad(bars, o(s0, d0, 0), o(s1, d1, 0), o(s1, d1, RAIL), o(s0, d0, RAIL), C.rail);
  }

  function heater(o, u, down, n) { // panel on a slope, its tank along the upper edge; u, n, down: right-handed
    const S = (v, k) => v.clone().multiplyScalar(k);
    box(o.clone().addScaledVector(n, 0.15), S(u, 0.95), S(n, 0.05), S(down, 0.65), C.panel);
    box(o.clone().addScaledVector(n, 0.3).addScaledVector(down, -0.85), S(u, 0.75), S(n, 0.22), S(down, 0.22), C.tank);
  }

  return {
    // `roof`: { box, rise, overhang } of a hip roof, or null for a flat one.
    add(b, fronts, top, wall, roof) {
      const rnd = mulberry32(Math.floor(hash01(b.id) * 1e9) + 2), area = Math.abs(ringArea(b.p));
      const masonry = rnd() < 0.3, cloth = C.awnings[Math.floor(rnd() * C.awnings.length)], shaded = rnd() < 0.7;
      for (const [w, { ground, kind }] of fronts) {
        if (kind & BALCONY) for (let f = top - STOREY; f > ground + HEAD; f -= STOREY) balcony(w, f, masonry, wall);
        if (kind & SHOP && shaded) {
          const u = at(-w.ny, w.nx, 0), out = at(w.nx, w.ny, -0.35).multiplyScalar(0.6), n = new THREE.Vector3().crossVectors(out, u).normalize();
          box(at(w.x, w.y, ground + HEAD - 0.12).add(out), u.multiplyScalar(w.len / 2 - 0.4), n.multiplyScalar(0.03), out, cloth);
        }
      }
      if (area < 45 || !isHouse(b, top - (fronts.values().next().value?.ground ?? top))) return;
      const chimney = rnd() < 0.65, solar = rnd() < 0.45, along = rnd() - 0.5;
      if (roof) {
        const { box: q, rise, overhang } = roof, c = Math.cos(q.angle), s = Math.sin(q.angle), D = q.d / 2 + overhang, R = (q.w - q.d) / 2;
        const spot = (u, w, h) => at(q.cx + u * c - w * s, q.cy + u * s + w * c, top + rise * (1 - Math.abs(w) / D) + h);
        const south = c > 0 ? -1 : 1; // the long slope that faces more to the south
        if (chimney) {
          const o = spot(R * (along > 0 ? 0.8 : -0.8), -south * D * 0.3, 0.2), U = at(c * 0.35, s * 0.35, 0), W = at(s * 0.3, -c * 0.3, 0);
          box(o, U, up(0.9), W, wall);
          box(o.clone().add(up(0.95)), U.clone().multiplyScalar(1.25), up(0.06), W.clone().multiplyScalar(1.25), C.tile);
        }
        if (solar) {
          const down = at(-s * south * D, c * south * D, -rise).normalize(), u = at(-c * south, -s * south, 0);
          const n = new THREE.Vector3().crossVectors(down, u);
          heater(spot(R * along, south * D * 0.5, 0), n.y > 0 ? u : u.negate(), down, n.y > 0 ? n : n.negate());
        }
        return;
      }
      const [x, y] = centroid(b.p), inside = (px, py, r) => [[-r, -r], [r, -r], [r, r], [-r, r]].every(([i, j]) => pointInRing(px + i, py + j, b.p));
      const w = [...fronts.keys()][0], [ux, uy] = w ? [-w.ny, w.nx] : [1, 0]; // in line with the front
      if (area > 90 && inside(x, y, 2.6)) {
        box(at(x, y, top + 1.2), at(ux * 1.7, uy * 1.7, 0), up(1.2), at(uy * 1.4, -ux * 1.4, 0), wall);
        box(at(x, y, top + 2.45), at(ux * 1.9, uy * 1.9, 0), up(0.08), at(uy * 1.6, -ux * 1.6, 0), C.flat);
      }
      const sx = area > 90 ? x + ux * 3.4 : x, sy = area > 90 ? y + uy * 3.4 : y;
      if (solar && inside(sx, sy, 1.4)) heater(at(sx, sy, top + 0.75), at(1, 0, 0), at(0, -0.8, -0.6), at(0, -0.6, 0.8));
    },
    build() {
      const mesh = ({ p, n, c }, name, opts) => {
        const g = new THREE.BufferGeometry();
        for (const [k, a] of [['position', p], ['normal', n], ['color', c]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3));
        const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, ...opts }));
        m.name = name;
        m.receiveShadow = true;
        return m;
      };
      const body = mesh(solid, 'house-details', {});
      body.castShadow = true;
      // Bars are thinner than a pixel from almost everywhere, so a railing is one half-clear sheet.
      return [body, mesh(bars, 'railings', { transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide })];
    },
  };
}
