// St Nicholas Anapafsas — reference sheet section 1.
// One long stone block with a low tiled roof, no courtyard: its west side leans on the top of the rock, its east side
// hangs down the cliff, ever deeper toward the north, where the path arrives at its foot. Timber: a loggia at the west
// end of the south front, a small porch low on the east front, stacked galleries at the north-east corner.
// The church's dome does not show above the roof. West of the block lies a walled terrace with two flags; north-west
// of it a knob of rock stands higher than the roof and carries the belfry, an arched stone kiosk.
// Places and roof heights are read from the imagery, as map metres and metres above the sea; the rock under the
// roofs is set in tools/build_google.py (HIDDEN).
// Access follows the mapped route: from the Kastraki road by the parking, the path and flights of steps climb
// north round the rock, then west, and the last paved flight rises to the door at the foot of the east front.

export function build(kit, site) {
  const { mats, at, group, box } = kit;
  const g = group();
  const add = (...o) => { for (const x of o) g.add(x); };
  const { put, mass, onFace, onEnd, rows, chimney, gallery } = kit.onMap(g, site);
  const G = site.ground, H = (x, y) => G(x - site.x, y - site.y) + site.base;

  // ── The block: main part, west arm with the loggia, lower north end.
  const T = -0.3, C = Math.cos(T), S = Math.sin(T);
  const main = [-154.7, 1036.5, 13, 17, 386, 415.1, T], arm = [-164.6, 1034.2, 7.4, 6.6, 402, 415.1, T], north = [-149, 1047, 6.6, 7, 384, 412.6, T];
  mass(...main, 2.1, mats.tile);
  mass(...arm, 1.2, mats.tile);
  mass(...north, 1.3, mats.tile);
  chimney(-159.4, 1033.4, 414.5, 418);

  // South front: few, scattered windows; the loggia over the terrace end.
  rows(main, 0, [[2, 1.7, -2.6, 413, 0.5, 0.8], [2, 3, 2.6, 412.9, 0.5, 0.8], [1, 1, -2.4, 410.4, 0.8, 1.3], [1, 1, 1.4, 409, 0.5, 0.8], [1, 1, -3.8, 407.6, 0.7, 1.2], [1, 1, 3.6, 406.2, 0.5, 0.8]]);
  onFace(group(kit.windows(1, 1, 6.2, 2.6, mats.dark), at(gallery(6.6, 1.1, 2.9, 3), 0, -0.05)), arm[0], arm[1], arm[3], T, 0, -0.2, 411.9);
  rows(arm, 0, [[3, 1.7, 0, 409.8, 0.5, 0.8]]);

  // East front: s runs from south (−) to north (+).
  const east = (n, gap, s, h, w = 0.6, t = 1) => onEnd(kit.windows(n, gap, w, t, mats.dark, 0.1), main, 1, h, s);
  east(3, 2.4, -5, 412.7); east(3, 2.6, -3.6, 409.4); east(2, 4, 3.4, 408.6); east(2, 5, 1.6, 404.6, 0.5, 0.8);
  const roofed = (len, depth, bays) => group(kit.windows(3, len / 3, 1.1, 1.8), gallery(len, depth, 2.5, bays), at(kit.hipRoof(len, depth, 0.5, mats.tile, 0.35), 0, -depth / 2, 2.5));
  onEnd(roofed(7.4, 1.5, 4), main, 1, 412, 4.4);
  onEnd(roofed(6.8, 1.6, 4), north, 1, 409.4, 0);
  onEnd(roofed(4.4, 1.3, 2), north, 1, 405.8, 0.8);
  onFace(roofed(5.6, 1.4, 3), north[0], north[1], north[3], T, 1, 0, 409.4);
  onEnd(group( // porch on a stone base
    at(box(3.6, 15, 2.8, mats.stone), 0, -1.4, -15), at(gallery(3.6, 2.8, 2.5, 2), 0, 0), at(kit.windows(1, 1, 1.1, 2, mats.dark), 0, 0),
    at(kit.hipRoof(3.6, 2.8, 0.9, mats.tileDark, 0.5), 0, -1.4, 2.5),
  ), main, 1, 402.4, -5.6);

  // ── Door at the foot of the east front.
  const s = 5.4, door = [main[0] + 8.4 * C - s * S, main[1] + 8.4 * S + s * C], E = H(...door) + 0.5;
  put(box(3.4, 6, 3.4, mats.stone), ...door, E - 6, T);
  onEnd(group(kit.windows(1, 1, 1.4, 2.4, mats.timber, 0.12), kit.windows(1, 1, 1.9, 2.8), at(kit.hipRoof(3, 1.5, 0.6, mats.tile, 0.2), 0, -0.75, 3.1)), main, 1, E, s);

  // ── Terrace on the west summit: a rough parapet along the rim, two flags.
  const rim = [[-168.8, 1036.6], [-173, 1036.2], [-177, 1036.8], [-181, 1038.6], [-183, 1041], [-183.6, 1044], [-183.4, 1046.4], [-181.5, 1048.6], [-177.5, 1050]];
  add(kit.wall(rim.map(([x, y]) => [x - site.x, y - site.y, H(x, y) - 4 - site.base, 419.3 - site.base]), 0.7, mats.stone));
  for (const [x, y, m] of [[-181.8, 1044, mats.blueTrim], [-180.8, 1041.6, mats.ochre]])
    put(group(kit.drum(0.07, 6, 5, mats.white), at(box(1.6, 1, 0.05, m), 0.85, 0, 4.9)), x, y, H(x, y));

  // ── Belfry on the knob: an arch on each side under a low pyramid roof.
  {
    const o = group(at(box(3.4, 3, 3.4, mats.stone), 0, 0, -2.6), at(kit.hipRoof(3, 3, 1.1, mats.tile, 0.35), 0, 0, 3.8), at(kit.cross(0.8), 0, 0, 4.8), at(kit.cone(0.45, 0.8, 8, mats.dark), 0, 0, 2.3));
    for (let i = 0; i < 4; i++) { const t = (i * Math.PI) / 2; o.add(at(kit.arcade(3, 3.4, 1, mats.stone, 0.5), 1.25 * Math.sin(t), -1.25 * Math.cos(t), 0.4, t)); }
    put(o, -161.2, 1052, H(-161.2, 1052), 0.2);
  }

  // Shrubs and small trees between the block, the terrace and the knob.
  for (const [x, y, r] of [[-166.2, 1040.4, 2], [-163.8, 1042, 1.5], [-170.4, 1041, 1.2], [-180, 1046.6, 1.1]]) put(kit.dome(r, mats.cypress, 7, 3), x, y, H(x, y) - 0.2);
  for (const [x, y, h] of [[-176, 1040, 4], [-165, 1045.4, 5]]) put(kit.cypress(h), x, y, H(x, y) - 0.3);

  // ── Access route (OSM): paved strips where the path is gentle, solid stair flights where it is mapped as steps.
  const densify = (pts, step) => {
    const out = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = pts[i - 1], [c, d] = pts[i], n = Math.max(1, Math.round(Math.hypot(c - a, d - b) / step));
      for (let k = 1; k <= n; k++) out.push([a + ((c - a) * k) / n, b + ((d - b) * k) / n]);
    }
    return out;
  };
  const strip = (pts, width = 2.6, lift = 0.15) => {
    const p = densify(pts, 2.5);
    add(kit.wall(p.map(([u, v], i) => {
      const [a, b] = p[Math.max(i - 1, 0)], [c, d] = p[Math.min(i + 1, p.length - 1)];
      const l = Math.hypot(c - a, d - b) || 1, nu = (-(d - b) / l) * width / 2, nv = ((c - a) / l) * width / 2;
      const hs = [G(u, v), G(u + nu, v + nv), G(u - nu, v - nv)];
      return [u, v, Math.min(...hs) - 0.4, Math.max(...hs) + lift];
    }), width, mats.concrete));
  };
  // Straight flights between mapped step vertices, climbing whichever way the ground rises, solid down to the ground.
  const flight = (p, q, yq = null, width = 2.4) => {
    let [a, b] = [p, q], ya = G(...a) + 0.15, yb = yq ?? G(...b) + 0.15;
    if (yb < ya) [a, b, ya, yb] = [b, a, yb, ya];
    const du = b[0] - a[0], dv = b[1] - a[1], run = Math.hypot(du, dv), rise = yb - ya;
    let dip = 0;
    for (let t = 0.1; t < 1; t += 0.1) dip = Math.max(dip, ya + rise * t - G(a[0] + du * t, a[1] + dv * t));
    const steps = Math.min(40, Math.max(2, Math.round(Math.max(run / 0.9, rise / 0.4))));
    add(at(kit.stairs(run, rise, width, steps, mats.concrete, dip + 1.5), ...a, ya, Math.atan2(dv, du)));
  };
  const flights = (pts) => { for (let i = 1; i < pts.length; i++) flight(pts[i - 1], pts[i]); };

  strip([[21, -116], [19, -104], [14, -102], [11, -99], [11, -96], [12, -93], [15, -91], [24, -90], [28, -89]]);
  flights([[28, -89], [33, -82], [34, -76], [33, -75], [36, -72], [32, -66], [27, -64], [28, -60], [18, -56]]);
  strip([[18, -56], [23, -55], [31, -52], [39, -50], [44, -47], [50, -41], [54, -33], [56, -24], [57, -14]]);
  flights([[57, -14], [54, 3], [40, 18]]);
  strip([[40, 18], [36, 19], [33, 18], [30, 15], [25, 12], [16.5, 7]]);
  flight([16.5, 7], [door[0] - site.x, door[1] - site.y], E - site.base);

  return g;
}
