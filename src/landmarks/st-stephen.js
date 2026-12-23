// St Stephen (Agios Stefanos, nunnery) on the broad rock directly above Kalampaka — reference sheet section 1.
// Ranges of rough stone along the edge, joined into one ring: the long north range over the drop, the gate wing with the
// arched door at its corner, a lower block beside it, the east and south wings, and two west wings with recessed corners.
// Inside stand St Charalambos (1798; long, ochre, with a big pink drum and two small ones over its east end) and a square
// block with a lantern. South of them lie the gardens, a newer cross-shaped chapel and bare rock out to the pavilion.
// Visitors cross a short stone bridge over the cleft; path and service road run on to the public road (OSM).
// Places and roof heights are read from the imagery, as map metres and metres above the sea (the map's own outline lies
// some 10 m too far north-west). The ground under the roofs is set in tools/build_google.py (HIDDEN).

export function build(kit, site) {
  const { mats, at, group, box } = kit;
  const g = group();
  const { put, mass, onFace, onEnd, rows, chimney, gallery, G, slab, rim, strip } = kit.onMap(g, site);
  const uv = (pts) => pts.map(([x, y]) => [x - site.x, y - site.y]);
  // Point s metres along the back wall of a mass from its middle, `inside` metres in.
  const back = ([x, y, , d, , , t], s, inside) => [x - s * Math.cos(t) - (d / 2 - inside) * Math.sin(t), y - s * Math.sin(t) + (d / 2 - inside) * Math.cos(t)];

  // ── Courts and gardens: the level ground between the buildings.
  slab([[1016, -573], [1041, -574], [1041, -594], [1033, -594], [1024, -584], [1016, -580]], 520, 528.2, mats.concrete);
  slab([[1041, -574], [1052, -574], [1060, -584], [1054, -594], [1041, -594]], 518, 526.9, mats.concrete);
  const garden = [[1009, -588], [1025, -597], [1030, -601], [1034, -603], [1034, -610], [1021, -609], [1013, -607.6], [1008, -604]];
  slab(garden, 521, 528, mats.stone);
  slab(garden, 528, 528.15, mats.concrete);
  const lawns = [[[1013, -593.4], [1021.6, -599], [1017.8, -605.4], [1010.4, -601.6]], [[1025, -604], [1032, -606], [1032, -614], [1027, -613]],
    [[1035, -611.6], [1047, -611.6], [1049, -618], [1047, -626], [1038, -622.6], [1034, -617]]];
  for (const l of lawns) slab(l, 526, 528.9, mats.garden);
  for (const l of lawns) for (let i = 0; i < l.length; i++) { // clipped hedges round the lawns
    const [a, b] = l[i], [c, d] = l[(i + 1) % l.length], n = Math.hypot(c - a, d - b);
    put(box(n - 1.6, 1.1, 0.8, mats.cypress), (a + c) / 2, (b + d) / 2, 528.7, Math.atan2(d - b, c - a));
  }
  put(group(kit.drum(1.4, 0.7, 8, mats.stone), at(kit.dome(1, mats.garden, 8, 3), 0, 0, 0.6)), 1015.8, -599.4, 528.9);

  // ── North range over the drop, a timber gallery along its court side.
  const north = [1032.5, -568.3, 36, 13, 506, 532, -0.06];
  mass(...north, 2.3, mats.tile);
  rows(north, 1, [[10, 3.3, 0, 528.4, 0.95, 1.7], [2, 4.5, -5, 523.4, 0.35, 1.5], [1, 1, 9, 524, 0.35, 1.5]]);
  rows(north, 0, [[9, 3.4, -2, 529.2, 0.9, 1.7]]);
  onFace(gallery(18, 1.6, 2.8, 7), north[0], north[1], north[3], north[6], 0, -3, 529);
  onFace(at(kit.hipRoof(18, 1.8, 0.4, mats.tile, 0.2), 0, -0.9), north[0], north[1], north[3], north[6], 0, -3, 531.8);
  onEnd(kit.windows(1, 1, 1.3, 1.9), north, -1, 528.2, 2.6);
  onEnd(kit.windows(1, 1, 1.4, 1.5), north, -1, 523.4, -0.5);
  for (const s of [-14, -8, -2, 4, 10]) chimney(...back(north, s, 1.6), 531.5, 534.6);

  // ── Gate wing: three storeys of small arched windows; the door opens onto the bridge.
  const T = -0.58, gate = [1055.7, -572.8, 20, 11, 506, 532, T];
  mass(...gate, 2.4, mats.tile);
  rows(gate, 1, [...[-7.9, -4.1, 0.2, 2, 5.2, 7.8].map((s) => [1, 1, s, 528.9, 0.75, 1.3]), ...[-7.5, -4.6, -1.8, 1.2, 7].map((s) => [1, 1, s, 526, 0.75, 1.4])]);
  for (const s of [-6, -3.4, -0.4, 2.1, 5.4, 6.7]) chimney(...back(gate, s, 1.2), 531.5, 535.2);
  const door = back(gate, 4.3, 0), out = [Math.sin(-T), Math.cos(T)];
  onFace(group(at(kit.arcade(2.9, 3.6, 1, mats.ashlar, 0.3), 0, -0.05), kit.windows(1, 1, 1.9, 2.9, mats.dark, 0.12)), gate[0], gate[1], gate[3], T, 1, 4.3, 522.7);
  { // the bridge: one stone arch, a paved deck, parapets
    const mid = [door[0] + 4.7 * out[0], door[1] + 4.7 * out[1]], turn = T + Math.PI / 2;
    put(kit.arcade(9.6, 7, 1, mats.stone, 3), ...mid, 515.6, turn);
    put(box(9.6, 0.15, 3, mats.concrete), ...mid, 522.6, turn);
    for (const s of [-1.35, 1.35]) put(box(9.6, 1, 0.3, mats.stone), mid[0] - s * Math.sin(turn), mid[1] + s * Math.cos(turn), 522.7, turn);
    strip([...uv([[door[0] + 9 * out[0], door[1] + 9 * out[1]]]), [33, 33], [40, 32.9], [46.9, 33.1], [55.9, 35.9], [65, 39.6], [75.7, 43.9], [85, 50.5], [94.1, 57]], 3.2, mats.concrete);
  }
  const lowEast = [1070.2, -582.8, 13, 9, 506, 527.2, -0.73];
  mass(...lowEast, 1.9, mats.tile);
  rows(lowEast, 1, [[3, 3.8, 0, 525, 0.8, 1.2]]);

  // ── East and south wings, and the lower wing on the south-east edge.
  const east = [1058, -590.6, 19, 12, 514, 533.2, 1.08], south = [1046.6, -600.3, 24, 14, 520, 533.2, -0.1], edge = [1059.5, -609.8, 17, 8, 506, 531.8, -0.45];
  mass(...east, 2.6, mats.tile);
  rows(east, 0, [[5, 3.3, 0, 530, 0.8, 1.4], [5, 3.3, 0, 526.8, 0.8, 1.3]]);
  rows(east, 1, [[4, 3.3, 1, 530, 0.8, 1.4], [3, 3.3, 1, 527, 0.8, 1.3]]);
  mass(...south, 2.8, mats.tile);
  rows(south, 0, [[6, 3.4, -1, 530, 0.8, 1.4]]);
  onFace(gallery(9, 1.5, 2.6, 4), south[0], south[1], south[3], south[6], 0, -5, 529.6);
  onFace(at(kit.hipRoof(9, 1.7, 0.5, mats.tile, 0.2), 0, -0.85), south[0], south[1], south[3], south[6], 0, -5, 532.2);
  onEnd(kit.windows(3, 3.4, 0.8, 1.4), south, -1, 530);
  mass(...edge, 2.2, mats.tile);
  rows(edge, 0, [[4, 3.4, 0, 529.2]]);
  rows(edge, 1, [[3, 3.4, 3, 529.2]]);
  onEnd(kit.windows(2, 3, 0.8, 1.3), edge, 1, 529.2);
  for (const [x, y] of [[1041, -603], [1049, -598], [1056, -597], [1061, -588], [1055, -586], [1056, -609]]) chimney(x, y, 532, y < -608 ? 535.6 : 537);
  { // square block with a lantern on its roof
    const b = [1039.4, -593.2, 7.6, 7, 524, 535.2, -0.53];
    mass(...b, 1.9, mats.tile);
    rows(b, 1, [[2, 2.6, 0, 532.6, 0.9, 1.6]]);
    rows(b, 0, [[2, 2.6, 0, 533.2, 0.8, 1.2]]);
    put(group(kit.drum(1, 2.2, 8, mats.brick), at(kit.drumWindows(1, 8, 0.4, 1.2), 0, 0, 0.6), at(kit.cone(1.35, 0.7, 8, mats.tile), 0, 0, 2.2), at(kit.cross(0.7), 0, 0, 2.8)), b[0], b[1], 536.4, b[6]);
  }

  // ── West wings: the taller one steps back from the north range, the lower one opens to its garden with an arcade.
  const west = [1010.3, -577.2, 17, 12.5, 508, 531.6, 1.02], low = [1005.8, -591, 18, 10.5, 504, 530.6, -1.1];
  mass(...west, 2.6, mats.tile);
  rows(west, 1, [[3, 4.6, -1, 528.6, 0.95, 1.5], [3, 4.6, -1, 525.2, 0.95, 1.5]]);
  onEnd(kit.windows(2, 3, 0.7, 1.5), west, 1, 528.6, 2);
  chimney(1013.4, -565.6, 520, 535.6);
  chimney(1013.4, -568.6, 520, 535.4);
  chimney(1009, -581, 532, 536);
  mass(...low, 2, mats.tile);
  rows(low, 0, [[4, 3.4, -1.5, 528, 0.9, 1.5], [2, 3.4, 1, 524.4, 1, 1.3]]);
  onEnd(kit.windows(2, 3.4, 0.9, 1.5), low, 1, 528);
  onFace(group(at(kit.arcade(14, 2.5, 5, mats.stone, 0.5), 0, -0.2), kit.windows(1, 1, 13, 2, mats.dark, 0.02)), low[0], low[1], low[3], low[6], 1, -1, 528.1);
  chimney(1007.2, -594, 531.5, 534.4);

  // ── St Charalambos (1798): ochre ashlar, side choirs, three pink drums with white arches and tile eaves.
  {
    const C = -0.58, church = [1024, -589.4, 20, 10, 522, 535.3, C];
    const along = (s, v) => [church[0] + s * Math.cos(C) - v * Math.sin(C), church[1] + s * Math.sin(C) + v * Math.cos(C)];
    mass(...church, 2.5, mats.tile, mats.ashlar, true);
    put(box(20.2, 0.35, 10.2, mats.brick), church[0], church[1], 534.9, C);
    put(kit.apse(2.9, 8, mats.ashlar), ...along(10, 0), 526, C);
    for (const v of [-1, 1]) put(kit.apse(2.6, 8.8, mats.ashlar), ...along(1.4, 5 * v), 526, C + (v * Math.PI) / 2);
    for (const side of [0, 1]) rows(church, side, [[1, 1, side ? 6 : -6, 530.8, 0.6, 2], [1, 1, side ? -6.5 : 6.5, 531.4, 0.5, 1.6]]);
    onEnd(kit.windows(1, 1, 1.6, 2.8, mats.timber, 0.1), church, -1, 528.2);
    onEnd(kit.windows(1, 1, 0.6, 1.6), church, -1, 533);
    const drum = (s, v, r, foot, h, sides) => put(group(kit.drum(r, h, sides, mats.pink),
      at(kit.drumWindows(r, sides, r * 0.52, h * 0.66, mats.white), 0, 0, h * 0.3), at(kit.drumWindows(r + 0.08, sides, r * 0.4, h * 0.6, mats.pink), 0, 0, h * 0.3),
      at(kit.drumWindows(r + 0.16, sides, r * 0.13, h * 0.38), 0, 0, h * 0.38), at(kit.drum(r + 0.18, 0.28, sides, mats.white), 0, 0, h - 0.28),
      at(kit.cone(r + 0.5, r * 0.62, sides, mats.tile), 0, 0, h), at(kit.cross(r * 0.5), 0, 0, h + r * 0.55)), ...along(s, v), foot, C);
    drum(1.4, 0, 2.2, 536.8, 4.4, 8);
    for (const v of [-2.7, 2.7]) drum(7.2, v, 1.15, 535.8, 3.8, 8);
  }

  // ── Garden chapel: a small cross of ochre stone with an arched porch toward the gardens.
  {
    const K = -0.94, nave = [1056.4, -626.6, 10, 5.4, 526, 532.4, K];
    mass(...nave, 1.7, mats.tile, mats.ashlar, true);
    mass(nave[0], nave[1], 7.6, 4, 526, 531.8, K + Math.PI / 2, 1.4, mats.tile, mats.ashlar, true);
    put(kit.apse(1.7, 5, mats.ashlar), nave[0] + 5 * Math.cos(K), nave[1] + 5 * Math.sin(K), 526.5, K);
    onEnd(group(at(kit.arcade(5.8, 2.7, 3, mats.brick, 0.4), 0, -2.6), at(box(5.8, 0.5, 3, mats.stone), 0, -1.4, -0.5), at(kit.gableRoof(3.2, 6, 1.1, mats.tile, 0.3, mats.ashlar), 0, -1.4, 2.7, Math.PI / 2),
      kit.windows(1, 1, 1.3, 2.3, mats.timber)), nave, -1, 528.9);
    rows(nave, 0, [[2, 6.6, 0, 530, 0.5, 1.2]]);
    rows(nave, 1, [[2, 6.6, 0, 530, 0.5, 1.2]]);
    put(kit.cross(1), nave[0], nave[1], 534.1, K);
  }

  // ── Pavilion on the bare rock at the southern tip, and the walks to it.
  put(group(box(6, 1.6, 5, mats.stone), ...[[-2.6, -2.1], [2.6, -2.1], [2.6, 2.1], [-2.6, 2.1]].map(([a, b]) => at(box(0.3, 2.6, 0.3, mats.timber), a, b, 1.6)), at(kit.hipRoof(5.8, 4.8, 1.1, mats.tile, 0.4), 0, 0, 4.2)), 1056.6, -646.4, 527, 0.1);
  strip(uv([[1033.4, -606], [1033.4, -617], [1037, -625], [1046, -628.4], [1051.4, -623]]), 1.9, mats.concrete, 0.25);
  strip(uv([[1051.4, -623], [1050.4, -630], [1053, -637], [1055, -643.4]]), 1.8, mats.concrete, 0.2);

  // ── Walls along the edges of the gardens.
  rim([[1007, -604.6], [1012, -608.8], [1020, -611], [1025, -613.6], [1027, -618.6], [1033, -622.4], [1037, -626]], 1);
  rim([[1066.4, -615], [1062.8, -619], [1062, -628], [1062, -640], [1061.4, -644]], 1);

  // ── Planting: tall cypresses and firs by the gardens, a tree in the court.
  for (const [x, y, h] of [[1033, -612, 9], [1035.6, -623, 11], [1043.6, -624.6, 9.5], [1030, -604, 8], [1049.6, -615, 7], [1036, -586, 7.5], [1050, -633, 6], [1012, -606.4, 5], [1025.4, -610.6, 7]])
    put(kit.cypress(h), x, y, G(x, y) - 0.3);
  for (const [x, y, r] of [[1030.4, -610, 2.4], [1028.6, -616.4, 2], [1041, -619.6, 2.2], [1048, -629.6, 1.5], [1022.4, -605.6, 1.7], [1047, -580, 1.6], [1009.4, -605, 1.3], [1060, -637, 1.4], [1064, -616.4, 1.6]])
    put(group(kit.drum(0.18, 1.5, 5, mats.timber), at(kit.dome(r, mats.cypress, 7, 3), 0, 0, 1), at(box(r, 0.1, r, mats.cypress), 0, 0, 0.95)), x, y, G(x, y) - 0.2);

  return g;
}
