// Great Meteoron (Metamorphosis) on Platys Lithos — reference sheet section 1.
// The buildings crowd the south-east end of the broad rock and step down its edge: the church with its twelve-sided dome
// and the old infirmary at the top of the court, the long hall and the square kitchen block with a lantern beside it, the
// refectory with the domed hearth to the south, and along the drop the big stone house with a gallery at its foot, the net
// tower, the north range and the cells with the glazed bay, out to the guest house and the cable car's shed.
// Visitors come through a tunnel under the tower, climb the cliff to the south-east, turn back up to the tower's foot and
// reach the porch behind it in two more flights. The rest of the rock is open ground with a chapel and farm buildings.
// Places and roof heights are read from the imagery, as map metres and metres above the sea (the map's own outline lies
// some 8 m too far north-west). The ground under the roofs is set in tools/build_google.py (HIDDEN).

export function build(kit, site) {
  const { mats, at, group, box } = kit;
  const g = group();
  const { put, mass, onFace, onEnd, rows, chimney, gallery, G, slab, rim, strip } = kit.onMap(g, site);
  const uv = (pts) => pts.map(([x, y]) => [x - site.x, y - site.y]);
  const lantern = (x, y, foot, r, h, turn) => put(group(kit.drum(r, h, 8, mats.ashlar), at(kit.drumWindows(r, 8, r * 0.4, h * 0.5), 0, 0, h * 0.25),
    at(kit.cone(r + 0.35, r * 0.7, 8, mats.tile), 0, 0, h), at(kit.cross(0.7), 0, 0, h + r * 0.6)), x, y, foot, turn);

  // ── Courts and lanes between the buildings, the walled garden and the entrance terrace.
  slab([[-24, 1333], [4, 1327.5], [-2, 1316], [-12, 1311], [-24, 1312]], 578, 588.4, mats.concrete);
  slab([[-12, 1312], [-3, 1318], [6, 1303], [6, 1297], [-13, 1300]], 578, 586.8, mats.concrete);
  slab([[-13, 1298.5], [2, 1303.4], [6.4, 1298], [-12.6, 1290]], 580, 589.1, mats.garden);
  slab([[12, 1303], [20, 1304], [22, 1295], [13, 1295]], 575, 583.4, mats.concrete);
  slab([[13, 1286], [30, 1283], [29, 1271], [23.6, 1265], [19, 1270], [13, 1272]], 574, 584, mats.concrete);
  put(group(box(2.2, 1.6, 2.2, mats.stone), at(kit.arcade(2.2, 1.5, 1, mats.ashlar, 2.2), 0, 0, 1.6), at(kit.gableRoof(2.4, 2.4, 0.8, mats.tile, 0.3, mats.ashlar), 0, 0, 3.1)), 22.5, 1269.5, 584, 0.4);

  // ── Church of the Transfiguration: ochre stone and brick, side choirs, a twelve-sided drum.
  {
    const C = -0.6, church = [-22.6, 1319.1, 26, 12, 582, 594.2, C];
    const along = (s, v) => [church[0] + s * Math.cos(C) - v * Math.sin(C), church[1] + s * Math.sin(C) + v * Math.cos(C)];
    mass(...church, 2.7, mats.tile, mats.ashlar);
    put(box(26.2, 0.35, 12.2, mats.brick), church[0], church[1], 593.7, C);
    put(box(26.2, 0.3, 12.2, mats.brick), church[0], church[1], 591, C);
    put(kit.apse(3.4, 9.6, mats.ashlar), ...along(13, 0), 582, C);
    for (const v of [-1, 1]) put(kit.apse(3, 9.6, mats.ashlar), ...along(5.4, 6 * v), 582, C + (v * Math.PI) / 2);
    for (const side of [0, 1]) rows(church, side, [[3, 4, side ? 6 : -6, 590.2, 0.7, 2]]);
    onEnd(kit.windows(1, 1, 1.8, 2.8, mats.timber, 0.1), church, 1, 588.5, 4.4);
    put(group(box(6.6, 1.6, 6.6, mats.ashlar), at(kit.drum(3, 4, 12, mats.ashlar), 0, 0, 1.6), at(kit.drum(3.08, 0.3, 12, mats.brick), 0, 0, 1.9), at(kit.drumWindows(3, 12, 0.7, 2.1), 0, 0, 2.7),
      at(kit.drum(3.15, 0.3, 12, mats.brick), 0, 0, 5.3), at(kit.cone(3.6, 1.5, 12, mats.tile), 0, 0, 5.6), at(kit.cross(1.3), 0, 0, 6.9)), ...along(5.2, 0), 595.2, C);
  }
  const infirmary = [-17.6, 1306.2, 13.5, 6.5, 580, 590.3, -0.65];
  mass(...infirmary, 1.8, mats.tile);
  rows(infirmary, 1, [[4, 3, 0, 587.9, 0.8, 1.3]]);
  rows(infirmary, 0, [[3, 3.6, 0, 588.2, 0.7, 1.1]]);
  mass(-15.6, 1296.6, 4.4, 4.6, 580, 591, -0.6, 1.1, mats.tile);

  // ── Long hall, and beside it the kitchen block with a lantern, the cross in front and a low room over the boulder.
  const hall = [6.6, 1311.6, 25, 12.6, 576, 590.7, -1], block = [12, 1322.5, 9, 9, 570, 592.4, -0.85], room = [18, 1313.6, 8.4, 5, 572, 588.2, -0.95];
  mass(...hall, 3.5, mats.tile);
  rows(hall, 0, [[6, 3.6, 0, 588.3, 0.8, 1.4]]);
  onFace(gallery(18, 1.7, 2.7, 6), hall[0], hall[1], hall[3], hall[6], 0, 0, 587.6);
  mass(...block, 1.7, mats.tile);
  rows(block, 1, [[2, 4, 0, 586.8, 0.8, 1.9]]);
  lantern(block[0], block[1], 593.6, 1.15, 2, block[6]);
  mass(...room, 1.2, mats.tile);
  rows(room, 1, [[2, 3.6, 0, 586, 1.1, 1.3]]);
  put(kit.cross(4, mats.white), 18.6, 1319.4, G(18.6, 1319.4), block[6]);
  put(group(box(5, 0.3, 6, mats.timber), at(kit.gableRoof(6, 5.4, 1.6, mats.tile, 0.5, mats.timber), 0, 0, 3),   // the winch porch looks out to the north-east
    ...[-2.9, 2.9].flatMap((a) => [-2.5, 2.5].map((b) => at(box(0.22, 3, 0.22, mats.timber), a, b))), at(box(0.12, 1, 5, mats.timber), 2.9, 0, 0.2), at(box(0.3, 3, 5, mats.dark), -2.6, 0)), 11.6, 1329, 585, 0.6);

  // ── The big stone house on the edge: a stair turret, a pale buttress, a lantern, and a roofed gallery along its foot.
  {
    const house = [24.35, 1308.1, 18, 10.5, 560, 586.9, -0.82], [x, y, , d, , , t] = house, face = (o, s, h) => onFace(o, x, y, d, t, 1, s, h);
    mass(...house, 2.6, mats.tile);
    rows(house, 1, [[1, 1, -3.7, 583.6, 0.9, 1.7], [2, 3.4, 4.4, 580.7, 0.9, 1.1], [2, 3.2, 4.2, 583.8, 0.25, 0.8]]);
    onEnd(kit.windows(2, 4, 0.8, 1.4), house, 1, 583.4);
    lantern(22.6, 1310.6, 587.8, 1.05, 2.1, t);
    face(group(at(box(5.8, 23, 2.8, mats.stone), 0, -1.4), at(kit.hipRoof(5.8, 2.8, 0.9, mats.tile, 0.3), 0, -1.4, 23)), -5.2, 560.4);
    face(at(box(4.6, 20, 5.6, mats.stone), 0, -2.8), -4.6, 560);
    face(group(at(box(16, 16, 4, mats.stone), 0, -2), at(box(16, 3.2, 0.3, mats.stone), 0, -0.1, 16), at(kit.windows(4, 3.6, 1, 1.9, mats.dark, 0.3), 0, 0, 16), at(gallery(16, 4, 3, 7), 0, 0, 16),
      at(kit.hipRoof(16, 4.4, 1.2, mats.tile, 0.3), 0, -2, 19)), 5.6, 560);
  }

  // ── South house, gate hut, refectory with the domed hearth, and the red-roofed store.
  const south = [21.7, 1290.6, 14.5, 11.5, 568, 586, 0.15], hut = [33, 1285, 11, 6, 568, 582.8, 1.45];
  mass(...south, 2.3, mats.tile);
  rows(south, 0, [[3, 4, 0, 583.6, 0.9, 1.4]]);
  onEnd(kit.windows(2, 4, 0.9, 1.4), south, 1, 583.4);
  mass(...hut, 1.3, mats.tile);
  rows(hut, 0, [[2, 4, 0, 580.6, 0.8, 1.2]]);
  const refectory = [-2.9, 1287.6, 27, 9.2, 575, 594, 0.4];
  mass(...refectory, 2.8, mats.tile);
  rows(refectory, 0, [[6, 3.8, 0, 590.6, 0.8, 1.8]]);
  rows(refectory, 1, [[5, 4.2, 0, 591, 0.8, 1.6]]);
  onEnd(kit.windows(2, 3.4, 0.9, 1.4), refectory, 1, 591.4);
  chimney(6, 1289, 594, 598);
  put(group(box(7, 13, 7, mats.stone), at(kit.dome(3.4, mats.tile, 8, 3), 0, 0, 13), at(kit.drum(0.8, 1.3, 8, mats.stone), 0, 0, 16), at(kit.cone(1.1, 0.7, 8, mats.tile), 0, 0, 17.3)), -19.7, 1286.8, 583, 0.4);
  mass(-32.4, 1286.4, 13.5, 9.5, 584, 594.7, -0.12, 1.2, mats.tile);

  // ── Net tower on the cliff: winch loggia toward the ravine with the net below it, lower roofs and the porch behind.
  {
    const T = 1.25, tower = [24.3, 1335.6, 9, 7, 538, 581.3, T], back = [20.5, 1327.6, 9, 6, 556, 581.2, T];
    mass(...tower, 2.2, mats.tile, mats.stone, true);
    onEnd(group(gallery(6.8, 2.2, 2.8, 3), kit.windows(1, 1, 6, 2.5, mats.dark, 0.08), at(kit.gableRoof(2.8, 7, 2.2, mats.tile, 0.6, mats.timber), 0, -1.2, 2.8, Math.PI / 2),
      at(kit.cone(0.5, 1.7, 6, mats.dark), 0, -1.4, 0.2)), tower, 1, 578.5);
    for (const h of [575, 570.4, 565.8, 560.4]) onEnd(kit.windows(1, 1, 0.9, 1.4), tower, 1, h, 0.6);
    rows(tower, 0, [[1, 1, 0.6, 574.6, 0.6, 1.4], [1, 1, 1.4, 569, 0.6, 1.4]]);
    mass(...back, 2, mats.tile);
    onFace(group(kit.windows(1, 1, 4, 2.2, mats.dark, 0.1), at(kit.hipRoof(5.4, 2, 0.6, mats.tile, 0.2), 0, -1, 2.5), ...[-2.5, 2.5].map((a) => at(box(0.2, 2.5, 0.2, mats.timber), a, -1.8))), back[0], back[1], back[3], T, 0, -0.6, 579);
    mass(15.4, 1326, 6, 5, 570, 583.6, -0.85, 1.4, mats.tile);
    put(group(at(kit.arcade(3.4, 3.4, 1, mats.ashlar, 1), 0, 0), kit.windows(1, 1, 2, 2.8, mats.dark, 0.3)), 30.4, 1337.4, G(31.4, 1338.4) - 0.2, 2.4); // tunnel mouth
  }

  // ── The climb: each flight a paved ramp between stone parapets, walled down to the rock.
  {
    const flight = (pts, w = 2.6) => {
      const p = [];
      for (let i = 1; i < pts.length; i++) for (let k = i > 1 ? 1 : 0, n = Math.ceil(Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) / 2); k <= n; k++) p.push(pts[i - 1].map((a, j) => a + ((pts[i][j] - a) * k) / n));
      const path = (side, up) => p.map(([x, y, h], i) => {
        const a = p[Math.max(i - 1, 0)], b = p[Math.min(i + 1, p.length - 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), qx = x - (side * w * (b[1] - a[1])) / 2 / l, qy = y + (side * w * (b[0] - a[0])) / 2 / l;
        return [qx - site.x, qy - site.y, Math.min(G(qx, qy) - 1.5, h - 2) - site.base, h + up - site.base];
      });
      g.add(kit.wall(path(0, 0), w, mats.concrete), kit.wall(path(-1, 1), 0.5, mats.stone), kit.wall(path(1, 1), 0.5, mats.stone));
    };
    flight([[57, 1304.4, 549], [52, 1310.5, 554], [44, 1319.5, 560.8], [36, 1327, 565], [31, 1331.6, 567.2]]);
    flight([[30.4, 1329.6, 567.4], [37, 1320.6, 572.6]]);
    flight([[36.6, 1319, 572.8], [24.4, 1325.6, 579]]);
  }

  // ── North range over the drop, a low wing joining it to the tower, the willow in the corner.
  const north = [-11.4, 1332.7, 27.5, 8.5, 560, 588.6, -0.62], link = [8, 1328.6, 17, 6, 558, 584.6, 0.03];
  mass(...north, 1.9, mats.tile);
  rows(north, 1, [[8, 3.2, 0, 585.7, 0.8, 1.5], [7, 3.4, 0.6, 582, 0.7, 1.2], [4, 4.6, 1, 578.2, 0.5, 1.3]]);
  mass(...link, 1.3, mats.tile);
  rows(link, 1, [[3, 4.4, -2, 580.6, 0.8, 1.5]]);

  // ── Cells with the glazed bay at their north end, the low wing with galleries, the guest house, the cable car's shed.
  {
    const cells = [-30.7, 1339.2, 20.5, 12.5, 570, 593.3, -1.1], [x, y, , d, , , t] = cells;
    mass(...cells, 2.1, mats.tile);
    rows(cells, 1, [[4, 3.4, -3.4, 590.4, 0.9, 1.5], [4, 3.4, -3.4, 586.8, 0.8, 1.4], [3, 1.7, 7.2, 586.4, 0.8, 1.6]]);
    rows(cells, 0, [[5, 3.6, 0, 590.6, 0.8, 1.3]]);
    onFace(group(at(box(5.6, 4.4, 1.3, mats.stone), 0, -0.65), at(kit.windows(3, 1.75, 1.5, 1.9), 0, -1.3, 1.7), at(kit.gableRoof(1.8, 5.8, 1.3, mats.tile, 0.5, mats.pink), 0, -0.7, 4.4, Math.PI / 2)), x, y, d, t, 1, 7.2, 589);
    for (const [a, b] of [[-29.6, 1348], [-27.4, 1343.6], [-25.2, 1339.4], [-23.4, 1335.6], [-36.4, 1339], [-34.6, 1335.6]]) chimney(a, b, 593.4, 596.4);
    mass(-29.4, 1330.4, 11, 6, 580, 592.8, -0.6, 1.4, mats.tile);
    const low = [-38.6, 1354.2, 10, 7.4, 572, 589.8, -1.2], guest = [-47.3, 1367, 15, 6.6, 576, 594, -1.12];
    mass(...low, 1.8, mats.tileLight);
    onFace(group(gallery(9.4, 1.8, 2.6, 4), kit.windows(3, 2.8, 1, 1.9), at(kit.hipRoof(9.4, 2, 0.5, mats.tileLight, 0.3), 0, -0.9, 2.6)), low[0], low[1], low[3], low[6], 1, 0, 586.6);
    for (const [a, b] of [[-38, 1357], [-36.6, 1352.6]]) chimney(a, b, 589.8, 593);
    mass(...guest, 1.8, mats.tile);
    rows(guest, 1, [[3, 2.5, -2, 591.4, 0.8, 1.2], [3, 2.5, -2, 588.4, 0.8, 1.1, mats.timber]]);
    onFace(group(gallery(3.6, 1.2, 2.6, 1), kit.windows(1, 1, 2.6, 2.2), at(kit.hipRoof(3.8, 1.5, 0.5, mats.tile, 0.2), 0, -0.6, 2.6)), guest[0], guest[1], guest[3], guest[6], 1, 5.6, 590.8);
    rows(guest, 0, [[4, 3, 0, 591.6, 0.8, 1.2]]);
    chimney(-49.4, 1370.6, 594, 597);
    put(group(box(6, 9, 4, mats.stone), at(box(5.4, 3, 0.3, mats.dark), 0, -1.6, 9), ...[-2.6, 0, 2.6].map((a) => at(box(0.8, 3, 0.8, mats.stone), a, 1.6, 9)), at(kit.hipRoof(6, 4, 1.2, mats.tileLight, 0.5), 0, 0, 12)), -39.6, 1366.8, 573, guest[6]);
  }
  { // the cable car, half way over the ravine
    const ends = [[-38, 1367.6, 584.4], [18, 1372.2, 572], [33, 1373.4, 566]];
    for (const v of [-0.9, 0.9]) g.add(kit.wall(ends.map(([x, y, h]) => [x - site.x, y + v - site.y, h - site.base - 0.12, h - site.base]), 0.12, mats.charcoal));
    put(group(box(3.4, 1.4, 2, mats.concrete), ...[-1.5, 1.5].map((a) => at(box(0.12, 2.6, 0.12, mats.charcoal), a, 0, 0.6))), 18, 1372.2, 569, 0.08);
  }

  // ── Belfry and the low house beside it, the garden terrace, the chapel, the huts and farm buildings on the plateau.
  put(group(kit.drum(2.3, 3, 6, mats.stone), at(kit.drum(2.1, 4.4, 6, mats.pink), 0, 0, 3), at(kit.drumWindows(2.1, 6, 1.25, 3), 0, 0, 3.4), at(kit.cone(2.6, 0.9, 6, mats.tile), 0, 0, 7.4), at(kit.cross(0.8), 0, 0, 8.2)), -42.4, 1328.2, 591.6, 0.2);
  mass(-41.8, 1323.6, 9, 4.6, 584, 594.6, -0.1, 1, mats.tile);
  mass(-52.3, 1354.5, 5, 4, 590, 596.6, -1.2, 0.8, mats.tile);
  mass(-51.6, 1313.4, 7.5, 6, 590, 599.8, -0.3, 1.5, mats.tile);
  strip(uv([[-61, 1325.6], [-58, 1319], [-56, 1310]]), 5, mats.concrete, 0.2);
  const chapel = [-74.2, 1314.3, 10.5, 6.8, 590, 599.8, -0.45];
  mass(...chapel, 1.7, mats.tile, mats.stone, true);
  put(kit.apse(2, 8.8, mats.stone), chapel[0] + 5.25 * Math.cos(chapel[6]), chapel[1] + 5.25 * Math.sin(chapel[6]), 590, chapel[6]);
  onEnd(kit.windows(1, 1, 1.2, 2.1, mats.timber), chapel, -1, 597.6);
  rows(chapel, 0, [[2, 4, 0, 598, 0.5, 1.1]]);
  mass(-70.2, 1363.8, 3, 3, 594, 601, 0, 0.8, mats.tile);
  mass(-116.5, 1411.5, 4.6, 3.6, 586, 595.2, -0.5, 0.8, mats.tile);
  for (const m of [[-160.5, 1438, 14, 8.6, 580, 592.4, -0.1], [-145.6, 1434.4, 13.5, 6, 580, 592, -0.35], [-154.8, 1401, 14.5, 8.6, 590, 600.8, 0.28]]) {
    mass(...m, 1.6, mats.tile);
    rows(m, 0, [[3, 4, 0, m[5] - 2.2, 0.8, 1.2]]);
  }
  strip(uv([[-41.4, 1336], [-43.6, 1344.7], [-48.4, 1356], [-55.4, 1369.7], [-62.7, 1379.7], [-69.3, 1387.2], [-79.3, 1391.3], [-89.3, 1394.7], [-102.7, 1398.8], [-112.7, 1403.8],
    [-122.7, 1408.8], [-134.3, 1413.8], [-147.7, 1417.2], [-161, 1416.3], [-179.3, 1410.5]]), 2.6, mats.concrete, 0.2);
  strip(uv([[-118, 1409.7], [-134.3, 1426.3], [-142.7, 1430], [-154, 1430]]), 2.4, mats.concrete, 0.2);

  // ── From the parking on the service road down to the saddle and the tunnel (OSM).
  strip([[214, -4], [194, -9], [185, -8], [176, -2]], 5, mats.concrete);
  strip([[176, -2], [171, -2], [159, 5], [161, -1], [165, -9], [164, -11], [162, -11], [157, -5], [145, 1], [140, 1], [138, -1], [130, -11], [121, -22.4]], 2.6, mats.concrete);

  // ── Wall round the entrance terrace, and planting.
  rim([[30, 1282], [29.6, 1271], [23.8, 1264.4], [18.6, 1269.4]], 1, 585);
  const tree = (x, y, r, top, m = mats.leaf) => {
    const e = G(x, y) - 0.3, h = top - e;
    put(group(kit.drum(0.3, h - r, 5, mats.timber), at(kit.cone(r * 0.95, -r * 0.7, 8, m), 0, 0, h - r * 0.9), at(kit.dome(r, m, 8, 3), 0, 0, h - r)), x, y, e);
  };
  for (const t of [[6.4, 1335, 4.4, 585.6], [-3.6, 1279.4, 4.2, 596], [3.6, 1275.4, 4.6, 596.4], [8.4, 1282, 3.4, 593], [-6, 1300.2, 2.4, 596], [0.4, 1300.6, 2.2, 595], [38, 1303, 3.6, 588.5], [39.6, 1296.4, 3.2, 587],
    [35, 1292.6, 2.6, 587.4], [33.6, 1317, 1.7, 578.6], [-50.6, 1342.4, 3.4, 603], [-65, 1305.4, 4.2, 606], [-34.6, 1318, 1.6, 595]]) tree(...t);
  for (const [x, y, h] of [[-10, 1295, 6], [4, 1299.6, 5], [16, 1300.6, 5], [-47.6, 1319.6, 6], [-60, 1316, 7], [27, 1280.6, 5], [14.6, 1274, 6]]) put(kit.cypress(h), x, y, G(x, y) - 0.3);

  return g;
}
