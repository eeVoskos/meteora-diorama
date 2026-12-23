// Roussanou (St Barbara, nunnery) — reference sheet section 1.
// The old monastery covers the whole top of a sheer rock, its stone walls carrying on the cliff: a tall west block with
// a lower round corner beyond it, a lower north-east block with the entrance, and between them the small church, of which only the
// brick dome and the apse show. A timber gallery sits on a slim square tower against the south-east face. The red-roofed
// nuns' building with its timber balconies steps down the garden side at the foot of the rock. Visitors climb the mapped
// steps, cross a small bridge to a round terrace on a knob of rock, and go up a stair and a second bridge to the door.
// Places and roof heights are read from the imagery, as map metres and metres above the sea; the rock under the roofs is
// set in tools/build_google.py (HIDDEN).

export function build(kit, site) {
  const { mats, at, group, box } = kit;
  const g = group(), X0 = site.x, Y0 = site.y;
  const add = (...o) => { for (const x of o) g.add(x); };
  const { put, mass, onFace, chimney, gallery, footbridge } = kit.onMap(g, site);
  const Z = (h) => h - site.base, G = site.ground;

  // ── Old monastery.
  const T = 0.47; // the rock runs west-south-west to east-north-east
  const west = [446.8, 786.3, 18, 13.5], east = [461.3, 793.9, 11.5, 12];
  mass(...west, 468, 486, T, 3.2);
  mass(...east, 472, 485.2, T, 2.3);
  mass(455, 789.4, 9, 9.5, 470, 485, T, 1.6); // over the church, between the two
  onFace(box(17.9, 2.9, 0.2, mats.plaster), west[0], west[1], west[3], T, 1, 0, 482.9); // rendered top storey on the north-west
  const rows = (b, side, list) => { for (const [n, gap, s, h, w = 0.7, t = 1.1] of list) onFace(kit.windows(n, gap, w, t, mats.dark, 0.13), b[0], b[1], b[3], T, side, s, h); };
  rows(west, 0, [[4, 3.4, -1.5, 483.6], [5, 3, 0, 480.8], [3, 4.6, 1, 478.4, 0.6, 0.9]]);
  rows(west, 1, [[6, 2.6, 0, 483.8], [2, 9, 0, 480.6], [4, 2.4, 0, 478.4, 0.6, 0.9]]);
  rows(east, 0, [[2, 2.4, -3, 482.6, 0.6, 0.9]]);
  rows(east, 1, [[3, 2.6, 0, 482.8]]);
  put(kit.windows(3, 3.4, 0.7, 1.1), west[0] - 9 * Math.cos(T), west[1] - 9 * Math.sin(T), 483.6, T - Math.PI / 2);
  onFace(gallery(6, 1.3, 2.3, 4), west[0], west[1], west[3], T, 1, -1.5, 480.4); // balcony over the cliff, under its own strip of roof
  onFace(at(kit.hipRoof(6, 1.3, 0.4, mats.tileDark, 0.3), 0, -0.65), west[0], west[1], west[3], T, 1, -1.5, 482.7);
  onFace(gallery(4.4, 1.2, 1, 2), 455.5, 791, 12, T, 1, 0, 481.6); // small terrace between the blocks

  // Round corner, lower than the rest: stone foot, a band of windows under the eaves.
  put(group(kit.drum(3.5, 13, 8, mats.stone), at(kit.drum(3.3, 1.3, 8, mats.dark), 0, 0, 13), at(kit.cone(4.2, 1.5, 8, mats.tileDark), 0, 0, 14.3)), 436.6, 782.6, 465.2);

  // Church: octagonal brick drum with a low tiled cap, and the apse on the south-east face.
  put(group(kit.drum(2, 4.2, 8, mats.brick), at(kit.drumWindows(2, 8, 0.45, 1.9, mats.plaster), 0, 0, 1.6), at(kit.drumWindows(2.04, 8, 0.2, 1.6), 0, 0, 1.75),
    at(kit.cone(2.6, 1.2, 8, mats.tile), 0, 0, 4.2), at(kit.cross(1.1), 0, 0, 5.3)), 455, 788.6, 485.6, T + Math.PI / 8);
  put(group(kit.drum(1.9, 13, 8, mats.stone), at(kit.cone(2.4, 1.1, 8, mats.tileDark), 0, 0, 13), at(kit.drumWindows(1.9, 8, 0.4, 1.1), 0, 0, 10.4)), 457.2, 785.2, 473);
  // Small bell gable tower at the north-west edge.
  put(group(box(2, 4.4, 2, mats.stone), at(kit.windows(1, 1, 0.9, 1.6), 0, -1, 2.2), at(kit.windows(1, 1, 0.9, 1.6), 0, 1, 2.2, Math.PI), at(kit.hipRoof(2, 2, 0.8, mats.tile, 0.3), 0, 0, 4.4)), 455.2, 796.2, 483, T);

  // Slim tower with the timber gallery on top.
  {
    const [x, y] = [464.9, 786.1], w = 3.4, floor = 482;
    put(box(w, floor - 463, w, mats.stone), x, y, 463, T);
    put(box(w + 1.1, 0.25, w + 1.1, mats.timber), x, y, floor, T);
    put(box(w - 0.8, 2.6, w - 0.8, mats.timber), x, y, floor, T);
    for (const t of [0, 1, 2, 3]) {
      const a = T + (t * Math.PI) / 2;
      put(at(gallery(w + 1, 0.1, 2.6, 4), 0, -(w + 0.9) / 2), 0, 0); g.children[g.children.length - 1].rotation.y = a;
      g.children[g.children.length - 1].position.set(x - X0, Z(floor + 0.25), Y0 - y);
    }
    put(kit.hipRoof(w + 1, w + 1, 1.3, mats.tileDark, 0.6), x, y, floor + 2.85, T);
    for (const h of [467.5, 472, 476.5]) for (const t of [0, 1]) put(at(kit.windows(1, 1, 0.6, 0.9), 0, -w / 2), x, y, h, T + (t * Math.PI) / 2);
  }
  for (const [x, y, top] of [[443, 787.6, 489.3], [451, 786.3, 489.4], [463.5, 797.5, 488], [464.3, 791.3, 488]]) chimney(x, y, 485, top);

  // ── Way in: round terrace, stair and bridge to the door; and the lower bridge from the visitors' steps.
  {
    const c = [474.4, 805], r = 3.7, floor = 480.4, sill = 482.6, door = [466.9, 797.3];
    const D = Math.hypot(c[0] - door[0], c[1] - door[1]), a = Math.atan2(door[1] - c[1], door[0] - c[0]);
    const along = (s) => [c[0] + s * Math.cos(a), c[1] + s * Math.sin(a)];
    put(group(kit.drum(r, floor - 472, 16, mats.stone), at(kit.drum(r - 0.4, 0.1, 16, mats.concrete), 0, 0, floor - 472)), ...c, 472);
    const ring = [];
    for (let i = 0; i <= 24; i++) { // parapet, open at the stair and at the way down
      const t = (i / 24) * 2 * Math.PI, gap = (b) => Math.abs(Math.atan2(Math.sin(t - b), Math.cos(t - b))) < 0.35;
      if (gap(a) || gap(0)) { if (ring.length > 1) add(kit.wall(ring.splice(0), 0.4, mats.stone)); ring.length = 0; continue; }
      ring.push([c[0] - X0 + (r - 0.2) * Math.cos(t), c[1] - Y0 + (r - 0.2) * Math.sin(t), Z(floor - 0.2), Z(floor + 0.9)]);
    }
    if (ring.length > 1) add(kit.wall(ring, 0.4, mats.stone));
    const run = 3.6, s0 = r - 0.8;
    put(group(kit.stairs(run, sill - floor, 1.6, 9, mats.concrete, 6), // solid stair with sloping parapets
      ...[-1, 1].map((k) => kit.wall([[0, k, -6, 0.9], [run, k, -6, sill - floor + 0.9]], 0.35, mats.stone))), ...along(s0), floor, a);
    const b0 = s0 + run, len = D - b0 + 0.6;
    put(footbridge(len, 1.5), ...along(b0 + len / 2 - 0.1), sill - 0.2, a);
    put(at(box(1.3, 2.2, 0.12, mats.dark), 0, 0), ...door, sill, a + Math.PI / 2);
    put(group(box(0.1, 3.2, 0.1, mats.dark), at(box(1.2, 0.1, 0.1, mats.dark), 0, 0, 2.3)), c[0] - 1, c[1] + 2, floor); // cross among the flagpoles
    // Down the far side and over the gap to the rock.
    const low = 477.4;
    put(kit.stairs(3, floor - low, 1.8, 9, mats.stone, 5), c[0] + r + 2.4, c[1], low, Math.PI);
    put(footbridge(7.6, 1.5), c[0] + r + 6, c[1], low - 0.2);
  }
  // The mapped flights of steps, draped on the ground: one tread block about every 1.6 m.
  const flight = (pts, width) => {
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = pts[i - 1], [c, d] = pts[i], n = Math.max(1, Math.round(Math.hypot(c - a, d - b) / 1.6)), t = Math.atan2(d - b, c - a);
      for (let k = 0; k < n; k++) {
        const u = a + ((c - a) * (k + 0.5)) / n, v = b + ((d - b) * (k + 0.5)) / n, len = Math.hypot(c - a, d - b) / n;
        const { lo, hi } = kit.groundRange(site, u, v, len, width, t);
        add(at(box(len + 0.3, hi - lo + 0.8, width, mats.concrete), u, v, lo - 0.6, t));
      }
    }
  };
  flight([[15, 65], [13, 49], [3, 38], [0, 30], [4, 26], [10, 27], [33, 35], [36, 34], [36, 30], [4, 16]], 2.2);
  flight([[61, 7], [49, 13], [44, 13], [37, 8], [27, 7], [25, 10], [28, 13], [26, 15], [13, 14], [4, 16], [2.5, 14.6]], 2.2);

  // ── Nuns' building at the foot of the rock.
  {
    const t = -0.69, front = [472.4, 776, 29, 10], back = [475.6, 783.6, 21, 9];
    mass(...front, 451, 466.6, t, 2.8, mats.tile);
    mass(...back, 456, 470.4, t, 2.6, mats.tile);
    mass(494, 775.4, 14, 7.5, 460, 469.4, 0.1, 1.9, mats.tile);
    onFace(box(16, 1.3, 0.3, mats.timber), back[0], back[1], back[3], t, 0, -1, 468.6); // glazed strip above the lower roof
    onFace(kit.windows(9, 1.7, 1.3, 0.9, mats.glass, 0.35), back[0], back[1], back[3], t, 0, -1, 468.8);
    for (const h of [463.6, 460.4]) {
      onFace(gallery(27, 1.7, 2.9, 9), front[0], front[1], front[3], t, 0, 0, h);
      onFace(kit.windows(9, 3, 0.9, 1.9), front[0], front[1], front[3], t, 0, 0, h + 0.1);
    }
    onFace(at(kit.hipRoof(27.6, 1.8, 0.3, mats.tile, 0.3), 0, -0.9), front[0], front[1], front[3], t, 0, 0, 466.5);
    onFace(kit.windows(7, 3.8, 0.8, 1.2), front[0], front[1], front[3], t, 0, 0, 457);
    for (const h of [457, 460.6, 463.8]) { // end wall toward the south-east
      put(kit.windows(3, 2.8, 0.8, 1.2), front[0] + 14.5 * Math.cos(t), front[1] + 14.5 * Math.sin(t), h, t + Math.PI / 2);
    }
    onFace(gallery(5, 1.2, 2.4, 3), 494, 775.4, 7.5, 0.1, 0, 2, 466.4);
    onFace(kit.windows(4, 3, 0.8, 1.2), 494, 775.4, 7.5, 0.1, 0, 0, 466.9);
    for (const [x, y] of [[470.5, 786], [476, 781], [482.5, 778.5], [478, 769.5]]) chimney(x, y, 466, y < 775 ? 470.2 : 474.4);
  }

  // Garden below: a retaining wall along the terrace edge, and cypresses.
  const edge = [[452, 768], [460, 762.5], [468, 758.5], [476, 756.5], [486, 756]];
  add(kit.wall(edge.map(([x, y]) => { const u = x - X0, v = y - Y0, h = [G(u - 1, v - 2), G(u, v), G(u + 1, v + 2)]; return [u, v, Math.min(...h) - 1, Math.max(...h) + 0.7]; }), 0.6, mats.stone));
  for (const [x, y, h] of [[455, 772, 8], [459, 767, 7], [465, 764, 9], [472, 760, 7], [484, 758.5, 8], [448, 768, 9]]) add(at(kit.cypress(h), x - X0, y - Y0, G(x - X0, y - Y0) - 0.5));

  return g;
}
