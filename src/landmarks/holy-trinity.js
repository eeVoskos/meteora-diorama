// Holy Trinity (Agia Triada) on its isolated pillar above Kalampaka — reference sheet section 1.
// The buildings stand on the north-east of the summit: a long low range with the small old church (one low drum) at its
// west end, an arcaded range on the terrace where the stair arrives, a timber loggia on the south-east edge, and south
// of them the large church with its tall eight-sided drum, an annexe and a belfry. North of the range lies a walled
// lawn with a small chapel. The rest is bare rock with paths, up to the white viewing terrace and the cross that faces
// the town. Access (OSM): paved path from the road down into the ravine, then about 140 steps in five flights up the
// east cliff. Goods cable car to the road side.
// Places and roof heights are read from the imagery, as map metres and metres above the sea (the map's own outline lies
// some 10 m too far north-west); the large church's drum is newer than the imagery and comes from photos. The ground
// under the roofs is set in tools/build_google.py (HIDDEN).
import * as THREE from 'three';

export function build(kit, site) {
  const { mats, at, group, box } = kit;
  const g = group();
  const add = (...o) => { for (const x of o) g.add(x); };
  const gr = site.ground;

  const { put, mass, onFace, onEnd, rows, chimney, gallery, G, slab, rim, strip } = kit.onMap(g, site);

  // ── Courts: the level ground between the buildings, and the walled court on the south-east edge.
  slab([[772, -146], [784, -148], [806, -136], [802, -123], [796, -121], [783, -121.6], [775, -133], [769, -138]], 524, 528.2, mats.concrete);
  slab([[776.5, -131.6], [783.4, -122.4], [794.8, -129.6], [784.6, -138.4]], 528, 528.5, mats.garden);
  const court = [[808, -156], [806, -160], [803, -165], [800, -169], [796.6, -172.6], [792, -174.4]];
  slab([[789, -153], [806, -146], ...court, [787, -174]], 518, 530.1, mats.stone);
  rim(court, 0, 531);

  // ── Long range (cells and guest rooms) with a lower wing toward the court.
  const R = 0.53, long = [794.6, -147.2, 27, 11, 526, 533.4, R], low = [804.6, -149.4, 11, 7, 516, 531, R];
  mass(...long, 2.1, mats.tile);
  rows(long, 0, [[4, 2.6, -5, 531.2]]);
  rows(long, 1, [[8, 2.9, 0, 530.8]]);
  mass(...low, 1.3, mats.tile);
  rows(low, 0, [[3, 3, 0, 528.6]]);
  for (const s of [-9, -3, 3, 9]) chimney(long[0] + s * Math.cos(R) - 4 * Math.sin(R), long[1] + s * Math.sin(R) + 4 * Math.cos(R), 533.4, 537);
  { // timber loggia on the edge, where the nets came up
    const loggia = [812.8, -145.6, 5.6, 4.8, 505, 527.4, R];
    mass(...loggia, 0.1);
    put(box(5, 2.8, 4.2, mats.timber), loggia[0], loggia[1], 527.4, R);
    onFace(gallery(8.2, 1.9, 2.8, 4), loggia[0], loggia[1], 4.8, R, 0, 0, 527.4);
    onEnd(gallery(8.6, 1.9, 2.8, 3), loggia, 1, 527.4);
    put(kit.hipRoof(9.6, 8.2, 1.6, mats.tile, 0.4), loggia[0], loggia[1], 530.2, R);
  }

  // ── Arcaded range on the north-east, over the terrace where the stair arrives.
  const E = 2.06, east = [808.4, -132.6, 19.5, 8, 520, 530.6, E];
  mass(...east, 1.8, mats.tile);
  onFace(group(kit.windows(3, 3.3, 2.5, 3.1, mats.dark), at(kit.arcade(10, 4, 3, mats.ashlar, 0.6), 0, -0.4)), east[0], east[1], east[3], E, 0, -3.8, 523);
  onFace(group(at(kit.arcade(8.4, 2.4, 5, mats.brick, 0.2), 0, -0.1), kit.windows(5, 1.68, 1.1, 1.9)), east[0], east[1], east[3], E, 0, -2, 527.6);
  rows(east, 0, [[2, 1.6, -8, 527.8, 0.9, 1.5], [2, 1.6, 5.6, 527.8, 0.9, 1.5], [1, 1, 5, 524]]);
  rows(east, 1, [[3, 3, 5, 529]]);
  chimney(807, -127.4, 531, 534.4);
  onEnd(group(at(kit.arcade(6, 3.4, 1, mats.ashlar, 0.5), 0, -2.6), at(box(0.5, 3.4, 2.8, mats.ashlar), -2.75, -1.4), at(box(0.5, 3.4, 2.8, mats.ashlar), 2.75, -1.4), at(kit.hipRoof(6, 3, 0.8, mats.tile, 0.4), 0, -1.4, 3.4)), east, 1, 526.4);

  // ── Church of the Holy Trinity (1475/76): narrow and tall at the range's west end, on the rock, one low drum.
  const old = [777.4, -149.6, 9.6, 7, 524, 534.6, R];
  mass(...old, 1.9, mats.tile, mats.ashlar);
  for (const h of [528, 530.8, 533.2]) put(box(9.8, 0.3, 7.2, mats.brick), old[0], old[1], h, R);
  rows(old, 1, [[2, 3.6, 0, 531.4, 0.6, 1.3], [2, 3.6, 0, 528.8, 0.5, 1]]);
  onEnd(kit.windows(1, 1, 0.7, 1.5), old, -1, 531);

  // ── The large church south of the range: nave along north–south, gabled transepts, a tall eight-sided drum, apse to the south.
  const N = 1.6, nave = [785.4, -165.4, 18, 9, 526, 535.8, N], cross = [785.5, -168.4];
  mass(...nave, 2.5, mats.tile);
  mass(...cross, 11, 5.6, 526, 536.2, N - Math.PI / 2, 2, mats.tile, mats.stone, true);
  put(kit.apse(3.2, 9.4, mats.stone), nave[0] - 9 * Math.cos(N), nave[1] - 9 * Math.sin(N), 525, N + Math.PI);
  for (const h of [530.6, 534.6]) put(box(18.2, 0.25, 9.2, mats.brick), nave[0], nave[1], h, N);
  for (const side of [0, 1]) {
    rows(nave, side, [[1, 1, 7, 531.4, 0.6, 1.8], [2, 3, 3, 531.4, 0.6, 1.8], [1, 1, -7.2, 531.4, 0.6, 1.8]]);
    onFace(group(at(kit.arcade(3.4, 5.6, 1, mats.brick, 0.25), 0, -0.05), at(kit.windows(2, 0.9, 0.6, 2.2), 0, -0.2, 1.4)), cross[0], cross[1], 11, N, side, 0, 530);
  }
  onFace(kit.windows(1, 1, 1.3, 2.5, mats.timber, 0.1), nave[0], nave[1], 9, N, 0, 4.4, 530.1);
  const drum = (x, y, r, foot, h) => put(group(kit.drum(r, h, 8, mats.brick), at(kit.drumWindows(r, 8, r * 0.42, h * 0.62, mats.ashlar), 0, 0, h * 0.24),
    at(kit.drumWindows(r + 0.04, 8, r * 0.17, h * 0.46), 0, 0, h * 0.3), at(kit.cone(r + 0.5, r * 0.5, 8, mats.tile), 0, 0, h), at(kit.cross(1.1), 0, 0, h + r * 0.45)), x, y, foot, N + Math.PI / 8);
  put(box(6.2, 1.6, 6.2, mats.stone), ...cross, 537, N);
  drum(...cross, 2.8, 538.4, 5);
  drum(777.6, -149.4, 1.8, 535.2, 3);

  // ── West of it: its low annexe, the belfry and the paved court.
  const annexe = [778.2, -166, 17, 5.4, 526, 533, N];
  mass(...annexe, 1.5, mats.tile);
  rows(annexe, 1, [[4, 3.6, 0, 530.8, 0.8, 1.2]]);
  { // belfry: four corner piers, a bell, a low tiled roof
    const o = group(box(3.2, 0.4, 3.2, mats.stone), at(kit.hipRoof(3.2, 3.2, 1.1, mats.tile, 0.4), 0, 0, 4.2), at(kit.cross(0.8), 0, 0, 5.2), at(kit.cone(0.5, 0.8, 8, mats.dark), 0, 0, 2.6));
    for (const u of [-1.1, 1.1]) for (const v of [-1.1, 1.1]) o.add(at(box(1, 4.2, 1, mats.stone), u, v));
    put(o, 772.6, -164.6, G(772.6, -164.6) - 0.3, N);
  }
  slab([[752, -158], [757, -156.4], [771, -157], [771.6, -162.6], [764, -164], [753, -163.4]], 526, 530.2, mats.concrete);

  // ── Chapel by the lawn, and the low house on the edge behind it.
  const chapel = [771, -141, 4.6, 4.2, 526, 532, R];
  mass(...chapel, 1.2, mats.tile, mats.ashlar);
  put(box(4.8, 0.3, 4.4, mats.brick), chapel[0], chapel[1], 529.2, R);
  onEnd(kit.windows(2, 1.8, 0.6, 1.2), chapel, 1, 529.8);
  onFace(kit.windows(2, 1.8, 0.6, 1.2), chapel[0], chapel[1], chapel[3], R, 1, 0, 529.8);
  mass(775.4, -127, 9, 4.6, 514, 526.6, 1.1, 1.4, mats.tile);

  // ── Walls along the edges: the terrace at the head of the stair, and the north side by the lawn.
  rim([[830.4, -123], [829, -129], [830, -133.6], [827.4, -137.6], [821, -139.4]], 0, 524.3);
  rim([[824.4, -117.6], [822.4, -114], [819, -110.6], [815, -107.4], [809, -104.8], [803, -104.4], [795, -107]], 0, 527.5);

  // ── The bare south-west of the summit: a white-walled viewing terrace with the cross that faces Kalampaka, a hut,
  // and the path from the church. Its wall runs back along the south edge.
  const view = [[726, -193], [733.6, -198.6], [745, -193.4], [754.4, -189.6], [752, -186], [744, -185], [735, -189.4]];
  slab(view, 526, 532.9, mats.concrete);
  add(kit.wall([...view.slice(0, 5)].map(([x, y]) => [x - site.x, y - site.y, 529 - site.base, 533.8 - site.base]), 0.5, mats.plaster));
  put(box(1.8, 1.2, 1.8, mats.stone), 734, -196.4, 532.8);
  put(kit.cross(5, mats.white), 734, -196.4, 534, -0.35);
  strip([[771, -160], [764, -166.5], [757, -174], [750, -181.6]].map(([x, y]) => [x - site.x, y - site.y]), 2.2, mats.concrete, 0.2);
  rim([[757, -189.5], [764, -186], [772, -182], [779, -178.6], [785, -177.6]], 1);
  mass(717.6, -182, 7.4, 3.6, 526, 531, -1.1, 1.1, mats.tile);

  // ── Planting: cypresses by the arcade and on the rock, low round trees on the terraces.
  for (const [x, y, h, foot] of [[815.4, -125.4, 9], [817, -122.6, 8], [802.4, -159.6, 4.5, 530], [799, -166, 4, 530], [762, -154, 8.5], [765, -152, 7.5], [759, -168, 6], [738, -178, 6.5], [724, -188, 5]])
    put(kit.cypress(h), x, y, foot ?? G(x, y) - 0.3);
  for (const [x, y, r] of [[824.6, -133, 1.9], [827, -137.4, 1.7], [812, -110, 1.8], [806, -113, 1.6], [799, -117, 2], [817, -113.6, 1.5], [788, -118.4, 1.7], [764, -148, 1.8], [757, -152, 1.6], [768, -149, 1.4], [747, -172, 1.3], [797, -157.4, 1.5]])
    put(group(kit.drum(0.18, 1.5, 5, mats.timber), at(kit.dome(r, mats.cypress, 7, 3), 0, 0, 1), at(box(r, 0.1, r, mats.cypress), 0, 0, 0.95)), x, y, G(x, y) - 0.2);

  // ── Rock-cut stair (1925): five flights zigzagging up the east cliff from the ravine floor to the shelf.
  const vS = 8, vN = 22, run0 = vN - vS, n = 5;
  const yTop = gr(68, 22) + 0.2, yFoot = gr(82, 7) + 0.2, rise = (yTop - yFoot) / n;
  const out = (vv, y) => { // u at which the east cliff, along v = vv, falls to height y
    let a = 50, b = 92;
    for (let k = 0; k < 20; k++) { const m = (a + b) / 2; if (gr(m, vv) > y) a = m; else b = m; }
    return (a + b) / 2;
  };
  const us = [];
  for (let i = 0; i < n; i++) {
    const y = yFoot + rise * i, north = i % 2 === 0;
    let u = out((vS + vN) / 2, y + rise / 2) - 0.5;
    if (i > 0) u = Math.min(u, us[i - 1] - 2.4);
    us.push(u);
    const { lo } = kit.groundRange(site, u, (vS + vN) / 2, 2.4, run0);
    add(at(kit.stairs(run0, rise, 2.2, 16, mats.stone, y - lo + 1), u, north ? vS : vN, y, north ? Math.PI / 2 : -Math.PI / 2));
    // landing at the turn (or the foot), solid to the ground
    const lu = i > 0 ? (u + us[i - 1]) / 2 : u, lw = i > 0 ? us[i - 1] - u + 2.2 : 2.2;
    const lv = north ? vS - 1.2 : vN + 1.2, r = kit.groundRange(site, lu, lv, lw, 2.4);
    add(at(box(lw, y - r.lo + 1, 2.4, mats.stone), lu, lv, r.lo - 1));
  }
  {
    const u = us[n - 1], r = kit.groundRange(site, u, vN + 1.2, 2.4, 2.4);
    add(at(box(2.4, yTop - r.lo + 1, 2.4, mats.stone), u, vN + 1.2, r.lo - 1));     // top landing
  }

  // ── Walks: shelf walk from the stair top to the gate; the path from the road down into the ravine (OSM).
  strip([[us[n - 1] - 1, vN + 1.2], [60, 21], [56.6, 17], [50, 11], [44.6, 5.6]], 2.6, mats.concrete, 0.2);
  strip([[261, 63], [256, 65], [252, 64], [246, 57], [242, 48], [238, 41], [235, 32], [232, 22], [223, 13], [213, 8],
    [199, 2], [190, -4], [179, -9], [175, -8], [175, -5], [177, 0], [190, 14], [203, 29], [206, 40], [206, 54],
    [203, 56], [200, 52], [196, 45], [191, 36], [176, 31], [165, 25], [156, 18], [148, 10], [143, 7], [141, 9],
    [142, 18], [146, 31], [147, 38], [145, 40], [140, 39], [136, 34], [127, 23], [119, 18], [110, 15], [104, 12],
    [90, 8.5], [us[0], vS - 1.2]], 2.4, mats.concrete, 0.15, 6);

  // ── Goods cable car: a hut on the edge of the terrace, two cables to a landing on the road side.
  {
    const A = [47, 21], B = [228, 26];
    const ra = kit.groundRange(site, ...A, 3, 3), rb = kit.groundRange(site, ...B, 5, 4);
    const ya = ra.hi + 2.6, yb = rb.hi + 3.5;
    add(at(group(
      at(box(3, ra.hi + 3 - ra.lo + 1, 2.6, mats.white), 0, 0, ra.lo - 1),
      at(box(3.4, 0.25, 3, mats.concrete), 0, 0, ra.hi + 3),
    ), ...A));
    add(at(group(
      at(box(5, rb.hi + 3 - rb.lo + 1, 4, mats.concrete), 0, 0, rb.lo - 1),
      at(box(5.6, 0.4, 4.6, mats.concrete), 0, 0, rb.hi + 3),
    ), ...B));
    const a = new THREE.Vector3(A[0] + 2.5, ya, -A[1]), b = new THREE.Vector3(B[0], yb, -B[1]);
    const dir = b.clone().sub(a), len = dir.length();
    dir.normalize();
    const side = new THREE.Vector3(-dir.z, 0, dir.x).normalize().multiplyScalar(0.7);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
    for (const s of [1, -1]) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, len), mats.dark);
      c.position.copy(a).lerp(b, 0.5).addScaledVector(side, s);
      c.quaternion.copy(q);
      add(c);
    }
    const p = a.clone().lerp(b, 0.33);
    const cabin = group(at(box(0.15, 1.6, 0.15, mats.dark), 0, 0, -1.6), at(box(2, 1.6, 1.6, mats.white), 0, 0, -3.2));
    cabin.position.copy(p).add(side);
    cabin.rotation.y = Math.atan2(-dir.z, dir.x);
    add(cabin);
  }

  return g;
}
