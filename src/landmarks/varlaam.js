// Varlaam (All Saints) — reference sheet section 1.
// The buildings cover the north of the summit: the old north range on the cliff edge with the net tower at its east
// end, the two-domed katholikon beside it on its own walled platform, and round a small inner court the chapel of the
// Three Hierarchs, the old kitchen with its lantern, and the tall south-west wing. South of them the ground steps
// down: an upper court with trees, a paved terrace on a high wall with blind arches and a domed kiosk at its corner,
// and well below the south-west wing a garden inside a battlemented wall. The entrance building stands over the
// gate, where the stair cut into the east face arrives from the footbridge.
// Places and roof heights are read from the imagery, as map metres and metres above the sea (the map's own outlines
// lie some 7 m too far north); the ground under the roofs is set in tools/build_google.py (HIDDEN).

export function build(kit, site) {
  const { mats, at, group, box } = kit;
  const g = group();
  const { put, mass, onFace, onEnd, rows, chimney, gallery } = kit.onMap(g, site);
  const G = (x, y) => site.ground(x - site.x, y - site.y) + site.base;
  const slab = (ring, foot, top, m) => put(kit.prism(ring.map(([x, y]) => [x - site.x, y - site.y]), top - foot, m), site.x, site.y, foot);
  const wall = (path, thick, m, closed) => g.add(kit.wall(path.map(([x, y, a, b]) => [x - site.x, y - site.y, a - site.base, b - site.base]), thick, m, closed));

  // ── Floors between the buildings.
  slab([[255, 1181], [262, 1187], [285, 1189], [313, 1191], [313, 1172], [290, 1168], [280, 1167], [266, 1171]], 538, 548.6, mats.concrete);

  // ── North range and the net tower.
  const T = 0.14;
  const north = [301.5, 1190.8, 28, 12, 538, 552.6, T];
  mass(...north, 3.4);
  rows(north, 1, [[8, 3.2, 0, 550.2, 0.6, 1.1], [4, 5.4, -3, 546.8, 0.6, 1]]);
  rows(north, 0, [[7, 3.4, 0, 549.6]]);
  for (const x of [292, 299, 306]) chimney(x, 1193, 553, 556.8);
  {
    const [x, y, w, d, floor] = [313.4, 1199.6, 6.4, 8, 549.4];
    put(box(w, floor - 526, d, mats.stone), x, y, 526, T);
    put(box(w - 0.6, 2.6, d - 0.6, mats.timber), x, y, floor, T);
    onFace(gallery(w + 1.6, 1.5, 2.6, 4), x, y, d, T, 1, 0, floor);
    onEnd(gallery(d + 1.6, 1.5, 2.6, 5), [x, y, w, d, 0, 0, T], 1, floor);
    put(kit.hipRoof(w + 2.4, d + 2.4, 1.7, mats.tileDark, 0.5), x + 0.5, y + 0.5, floor + 2.6, T);
    for (const h of [534, 539.5, 544.8]) {
      onFace(kit.windows(1, 1, 0.8, 1.2), x, y, d, T, 1, 0, h);
      onEnd(kit.windows(1, 1, 0.8, 1.2), [x, y, w, d, 0, 0, T], 1, h);
    }
  }

  // ── Katholikon of All Saints: the lite under the big hipped roof, the naos with side choirs and apse, two brick drums.
  const K = 0.1;
  slab([[299, 1172.4], [313, 1171.6], [320.5, 1173.5], [324, 1177.5], [324, 1182], [321.5, 1187.5], [318, 1193], [312, 1193]], 532, 549, mats.stone); // walled platform
  const lite = [294.2, 1175.6, 12.6, 12.4, 544, 554.6, K];
  mass(...lite, 3.1, mats.tile);
  rows(lite, 0, [[2, 7.4, 0, 551.4]]);
  onFace(group(gallery(3.6, 1.2, 2.3, 2), kit.windows(1, 1, 1.1, 2.1, mats.timber), at(kit.hipRoof(3.6, 1.2, 0.4, mats.tile, 0.3), 0, -0.6, 2.4)), lite[0], lite[1], lite[3], K, 0, 0, 551);
  const naos = [308.6, 1177.2, 17, 8.4, 547, 553.8, K];
  mass(...naos, 1.9, mats.tile, mats.ashlar);
  onFace(at(kit.apse(2.6, 5.4, mats.ashlar), 0, 0, 0, -Math.PI / 2), naos[0], naos[1], naos[3], K, 0, 3, 548.6); // side choirs
  onFace(at(kit.apse(2.6, 5.4, mats.ashlar), 0, 0, 0, -Math.PI / 2), naos[0], naos[1], naos[3], K, 1, -3, 548.6);
  put(kit.apse(3, 5, mats.ashlar), naos[0] + 8.5 * Math.cos(K), naos[1] + 8.5 * Math.sin(K), 548.6, K);
  onEnd(at(kit.windows(1, 1, 0.8, 1.8), 0, -2.95), naos, 1, 550.6);
  const drum = (x, y, r, foot, h) => put(group(kit.drum(r, h, 8, mats.brick), at(kit.drumWindows(r, 8, 0.6, 1.9, mats.plaster), 0, 0, h - 2.7), at(kit.drumWindows(r + 0.04, 8, 0.28, 1.6), 0, 0, h - 2.55),
    at(kit.cone(r + 0.7, 1.4, 8, mats.tile), 0, 0, h), at(kit.cross(1.3), 0, 0, h + 1.3)), x, y, foot, K + Math.PI / 8);
  put(box(5.6, 1.8, 5.6, mats.ashlar), 312.8, 1177.6, 554.2, K);
  drum(312.8, 1177.6, 2.5, 555.6, 4.4);
  drum(305.8, 1176.9, 2, 554.4, 3.8);
  put(kit.cross(3, mats.white), 322, 1183, 549);

  // ── West of it, round the inner court.
  const chapel = [278.6, 1190.2, 15, 6.6, 536, 551.8, -0.3]; // Three Hierarchs: gable toward the cliff
  mass(...chapel, 2.6, mats.tile, mats.stone, true);
  onEnd(kit.windows(1, 1, 0.7, 1.5), chapel, -1, 549);
  const kitchen = [274, 1181.8, 14, 6.2, 544, 551.6, -0.3];
  mass(...kitchen, 2.2, mats.tile);
  put(group(kit.drum(1.7, 3, 8, mats.brick), at(kit.cone(2.2, 1, 8, mats.tileDark), 0, 0, 3), at(kit.drum(0.8, 1.2, 8, mats.brick), 0, 0, 3.6), at(kit.cone(1.1, 0.6, 8, mats.tile), 0, 0, 4.8)), 278, 1181.2, 552);
  const nw = [262.6, 1186.4, 14, 10.4, 535, 552, -0.17];
  mass(...nw, 3.1, mats.tile);
  rows(nw, 1, [[4, 3, 0, 549], [3, 4, 0, 545.4, 0.7, 1.1]]);
  onFace(group(gallery(11, 1.6, 2.5, 5), at(kit.hipRoof(11, 1.6, 0.4, mats.tileDark, 0.3), 0, -0.8, 2.6)), nw[0], nw[1], nw[3], nw[6], 1, 0, 548.7);
  onEnd(kit.windows(2, 4, 0.8, 1.2), nw, -1, 549);

  // ── South-west wing, four storeys over the garden, in two bent halves; a loggia looks over the terrace.
  const sw = [262.4, 1173.8, 20, 12.6, 532, 552.2, -0.52], se = [280.6, 1164.8, 20, 12.6, 530, 552.8, -0.06];
  mass(...sw, 3.6, mats.tile);
  mass(...se, 3.4, mats.tile);
  rows(sw, 0, [[5, 3.4, -1, 549.6], [5, 3.4, -1, 545.8]]);
  rows(se, 0, [[6, 3, 0, 550], [6, 3, 0, 546.2], [2, 3, 1.5, 542.4]]);
  for (const s of [-6, 5]) { // oriels on timber brackets
    const o = [se[0] + s * Math.cos(se[6]) + 6.8 * Math.sin(se[6]), se[1] + s * Math.sin(se[6]) - 6.8 * Math.cos(se[6])];
    put(group(box(4, 3.2, 1.6, mats.plaster), at(kit.windows(3, 1.2, 0.7, 1.3), 0, -0.8, 1.2), at(box(4.2, 0.3, 1.8, mats.timber), 0, 0, -0.3), at(kit.hipRoof(4, 1.6, 0.5, mats.tile, 0.4), 0, 0, 3.2)), ...o, 549.3, se[6]);
  }
  onEnd(group(kit.windows(3, 3.3, 2.3, 3, mats.dark), at(kit.arcade(10, 3.6, 3, mats.ashlar, 0.5), 0, -0.35), at(box(10, 0.9, 0.15, mats.timber), 0, -0.3)), se, 1, 548.6);
  onEnd(group(kit.windows(3, 1.8, 1.3, 2.4, mats.dark), at(kit.arcade(5.6, 3, 3, mats.brick, 0.5), 0, -0.35), at(kit.hipRoof(5.6, 1.2, 0.6, mats.tile, 0.3), 0, -0.5, 3)), sw, -1, 545.4);
  for (const [x, y] of [[257, 1178], [264, 1171], [270, 1171], [277, 1166], [285, 1163]]) chimney(x, y, 553, 557.4);

  // ── Entrance building over the gate, with an open porch toward the terrace.
  const C = -1.02, gate = [319.8, 1167.8, 13, 9, 532, 549.2, C];
  mass(...gate, 2.4, mats.tile);
  rows(gate, 1, [[2, 8, -1, 546.4]]);
  onFace(group(box(2.2, 3, 0.2, mats.dark), at(kit.arcade(3.6, 4, 1, mats.stone, 0.7), 0, -0.3)), gate[0], gate[1], gate[3], C, 1, -1, 543.4);
  put(group(at(kit.arcade(8, 3, 2, mats.ashlar, 0.5), 0, -1.9), at(box(0.5, 3, 4, mats.ashlar), -3.75, 0), at(box(0.5, 3, 4, mats.ashlar), 3.75, 0), at(kit.hipRoof(8, 4, 0.9, mats.tile, 0.4), 0, 0, 3)),
    gate[0] + 8.4 * Math.cos(C), gate[1] + 8.4 * Math.sin(C), 544.6, C + Math.PI / 2);

  // ── Upper court: lawn, trees, steps down to the terrace.
  slab([[290.8, 1158.2], [304, 1159.4], [313, 1163], [312.6, 1172], [290.8, 1170]], 534, 547, mats.stone);
  slab([[292, 1163], [303, 1164], [311, 1166.4], [311, 1169.8], [292, 1168.6]], 546, 547.3, mats.garden);
  put(kit.stairs(3, 2.4, 5, 6, mats.concrete), 306.6, 1157.4, 544.6, 1.25);

  // ── South terrace on its high wall: blind arches outside, posts and rails along the edge.
  const rim = [[299.6, 1156], [298.8, 1146], [300.8, 1139.2], [314.4, 1139.2], [319.4, 1142.2], [323.4, 1147], [326.2, 1152.6], [327, 1160]];
  slab([...rim, [320, 1163], [312, 1163], [304, 1160]], 522, 544.6, mats.stone);
  slab([[300.2, 1156], [299.4, 1146.2], [301.3, 1139.8], [314.2, 1139.8], [319, 1142.7], [322.9, 1147.4], [325.6, 1152.8], [326.4, 1160], [312, 1162.6], [304, 1159.6]], 544, 544.75, mats.concrete);
  for (let i = 1; i < rim.length; i++) {
    const [a, b] = rim[i - 1], [c, d] = rim[i], len = Math.hypot(c - a, d - b), t = Math.atan2(d - b, c - a), n = Math.max(1, Math.round(len / 3.2));
    if (i > 1) for (const h of [538.8, 533.4]) put(kit.arcade(len, 5, n, mats.stone, 1.1), (a + c) / 2, (b + d) / 2, h, t);
    put(box(len, 0.12, 0.12, mats.timber), (a + c) / 2, (b + d) / 2, 545.6, t);
    put(box(len, 0.12, 0.12, mats.timber), (a + c) / 2, (b + d) / 2, 545.1, t);
    for (let k = 0; k < n; k++) put(box(0.55, 1.4, 0.55, mats.stone), a + ((c - a) * k) / n, b + ((d - b) * k) / n, 544.6, t);
  }
  { // kiosk: eight columns, brick arches, a low tiled dome
    const o = group(kit.drum(3.2, 0.2, 8, mats.stone), at(kit.drum(3.1, 1.1, 8, mats.brick), 0, 0, 3), at(kit.dome(3.6, mats.tile, 8, 3), 0, 0, 4.1), at(kit.cross(0.9), 0, 0, 6.2));
    o.children[2].scale.y = 0.6;
    for (let i = 0; i < 8; i++) o.add(at(kit.drum(0.24, 3, 6, mats.plaster), 2.75 * Math.cos((i * Math.PI) / 4), 2.75 * Math.sin((i * Math.PI) / 4)));
    put(o, 314.2, 1145, 544.7);
  }
  mass(295.4, 1155.4, 7, 3.8, 532, 546.8, 2.05, 1.2, mats.tile, mats.stone, true); // shed between terrace and garden

  // ── Garden below the south-west wing: lawn, battlemented wall, and the lower plot with its tool house.
  for (const [ring, foot, top] of [
    [[[269.6, 1158.5], [290, 1158], [295, 1153.6], [298.4, 1146.6], [298, 1141.8], [276, 1143.6], [270.6, 1147.6], [269, 1153]], 524, 535.6],
    [[[254.6, 1161.5], [262, 1161], [269.4, 1157], [270.2, 1147.8], [262, 1149.6], [256, 1153]], 512, 529.4],
  ]) {
    slab(ring, foot, top - 0.2, mats.stone);
    slab(ring, top - 0.2, top, mats.garden);
  }
  const battlement = (path, top) => {
    wall(path.map(([x, y]) => [x, y, Math.min(G(x, y) - 2, top - 3), top]), 0.7, mats.stone);
    for (let i = 1; i < path.length; i++) {
      const [a, b] = path[i - 1], [c, d] = path[i], len = Math.hypot(c - a, d - b), n = Math.round(len / 2.4);
      for (let k = 0; k < n; k++) put(box(1.2, 1, 0.7, mats.stone), a + ((c - a) * (k + 0.5)) / n, b + ((d - b) * (k + 0.5)) / n, top, Math.atan2(d - b, c - a));
    }
  };
  battlement([[299, 1140.6], [286, 1142], [275.6, 1143], [270, 1147.4], [268.6, 1152]], 537);
  battlement([[269.6, 1147.2], [261.6, 1149], [255.4, 1152.6], [254, 1158]], 530.8);
  mass(256.4, 1163.4, 6.4, 4.4, 512, 533.2, -0.6, 1.3, mats.tileDark);
  put(kit.stairs(7, 6.2, 1.8, 14, mats.stone, 4), 264.6, 1155.6, 529.4, -0.1);
  wall([[272, 1153.6, 530, 536.7], [281, 1152.4, 530, 536.7], [290, 1151, 530, 536.7]], 0.6, mats.stone); // terrace step in the lawn
  put(box(1.6, 0.15, 11, mats.concrete), 284, 1148.6, 535.6, 0.1);

  // Trees: two big evergreens behind the apse, cypresses and shrubs in the courts and the garden.
  for (const [x, y, foot, h] of [[317.6, 1187, 549, 9], [314.8, 1189.2, 549, 8], [303, 1167, 547, 8], [308, 1168, 547, 6.5], [297, 1166, 547, 5.5], [294, 1164, 547, 6], [300.6, 1164.6, 547, 5],
    [272.6, 1156, 535.4, 9], [277, 1155.6, 535.4, 7.5], [288, 1154.4, 535.4, 8], [293, 1150, 535.4, 6], [274, 1147.4, 535.4, 7], [280, 1146, 535.4, 6], [291, 1144.4, 535.4, 7], [258.6, 1158, 529.2, 6], [265, 1152.6, 529.2, 7]])
    put(kit.cypress(h), x, y, foot);
  for (const [x, y, foot, r] of [[292.6, 1166.6, 547, 1.6], [305.4, 1165, 547, 1.8], [310, 1167, 547, 1.5], [282, 1156, 535.4, 1.6], [296, 1146, 535.4, 1.5], [287, 1146.4, 535.4, 1.3], [261, 1153.6, 529.2, 1.4]])
    put(kit.dome(r, mats.cypress, 7, 3), x, y, foot);
  for (const [x, y] of [[302, 1155.6], [308.6, 1155], [320.6, 1149.6], [323.6, 1155.6], [303, 1142]]) put(group(kit.drum(0.5, 0.9, 8, mats.brick), at(kit.dome(0.7, mats.cypress, 6, 2), 0, 0, 0.9)), x, y, 544.7); // planted jars

  // ── Access: the paved path on the ledge of the neighbouring rock, the footbridge, the stair up the east face.
  const deck = 521.4, road = [[369.5, 1247.7], [366.5, 1233.7], [367.5, 1226.7], [372.5, 1217.7], [370.5, 1210.7], [364.5, 1204.7], [357.5, 1200.7], [350.5, 1198.7], [343.5, 1196.7], [338, 1194]];
  {
    const p = [];
    road.forEach(([x, y], i) => {
      const [a, b] = road[Math.max(0, i - 1)], n = i ? Math.ceil(Math.hypot(x - a, y - b) / 2) : 1;
      for (let k = i ? 1 : n; k <= n; k++) p.push([a + ((x - a) * k) / n, b + ((y - b) * k) / n]);
    });
    wall(p.map(([x, y], i) => { const f = Math.max(0, 1 - (p.length - 1 - i) / 6), h = G(x, y) + 0.3; return [x, y, h - 3, h + (deck - h) * f]; }), 2.8, mats.concrete); // levels out to the bridge
  }
  const path = [[333.4, 1186.4], [337, 1177], [338, 1170.6], [336, 1164.2], [333.6, 1167], [333.2, 1173], [331.4, 1180.4], [328.4, 1175.4], [325.6, 1170.6]], sill = 543.4;
  {
    const [a, b] = [road[road.length - 1], path[0]], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    put(kit.bridge(len + 1, 2, mats.timber, 1), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, deck, Math.atan2(b[1] - a[1], b[0] - a[0]));
    const d = [0];
    for (let i = 1; i < path.length; i++) d.push(d[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
    const level = d[2], ys = d.map((s) => deck + ((sill - deck) * Math.max(0, s - level)) / (d[d.length - 1] - level)); // flat along the ledge, then up
    for (let i = 1; i < path.length; i++) {
      const [x0, y0] = path[i - 1], [x1, y1] = path[i], run = d[i] - d[i - 1], rise = Math.max(0.05, ys[i] - ys[i - 1]), t = Math.atan2(y1 - y0, x1 - x0);
      const foot = Math.min(G(x0, y0), G(x1, y1), ys[i - 1]) - 1.5;
      put(kit.stairs(run, rise, 2.2, Math.max(1, Math.round(rise / 0.35)), mats.stone, ys[i - 1] - foot), x0, y0, ys[i - 1], t);
      const nx = -Math.sin(t) * 1.1, ny = Math.cos(t) * 1.1;
      for (const s of [-1, 1]) wall([[x0 + s * nx, y0 + s * ny, ys[i - 1] - 1, ys[i - 1] + 1], [x1 + s * nx, y1 + s * ny, ys[i] - 1, ys[i] + 1]], 0.3, mats.stone);
      put(box(2.4, ys[i] - foot, 2.4, mats.stone), x1, y1, foot, t);
    }
  }

  return g;
}
