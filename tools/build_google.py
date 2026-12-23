"""Derives the measured model from the stitched Google grid (tools/google_grid.py) and writes private/, which the
page needs: private/google.json (wall height and roof kind per mapped building, buildings the map lacks, trees, the river),
private/ground.bin (a ground class per 2 m cell), private/heights.* (terrain and rocks on a 4 m grid) and
private/rocks.bin (what the 4 m grid misses on the rocks, on a 1 m grid).
private/ is in the repository: commit it together with the change that rebuilt it.

Usage: python3 -I tools/build_google.py
"""
import itertools, json, math, os, struct, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import geo, google_grid as gg

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W, H, HW, HH = gg.W, gg.H, -geo.X0, -geo.Y0  # HW, HH: metres from the block's west and south edges to the origin


def cells(p, dx=0.0, dy=0.0):
    """Grid offsets (j·W + i) of the cells whose centres lie inside flat ring p moved by (dx, dy)."""
    xs = [v + dx + HW - 0.5 for v in p[0::2]]; ys = [v + dy + HH - 0.5 for v in p[1::2]]  # in cell-index units
    out = []
    for j in range(max(0, math.ceil(min(ys))), min(H - 1, math.floor(max(ys))) + 1):
        cuts = sorted(xs[k] + (j - ys[k]) * (xs[k - 1] - xs[k]) / (ys[k - 1] - ys[k])
                      for k in range(len(xs)) if (ys[k] > j) != (ys[k - 1] > j))
        for a, b in zip(cuts[0::2], cuts[1::2]):
            out.extend(range(j * W + max(0, math.ceil(a)), j * W + min(W - 1, math.floor(b)) + 1))
    return out


def best_shift(rings, mask):
    """Whole-metre shift of the map that best covers Google's building mask (the two are a few metres apart)."""
    score = lambda d: sum(mask[o] for p in rings for o in cells(p, *d))
    best = max(((dx, dy) for dx in range(-12, 13, 3) for dy in range(-12, 13, 3)), key=score)
    return max(((best[0] + dx, best[1] + dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1)), key=score)


def is_tile(rgb, o):  # terracotta: clearly more red than green, and far more than blue
    r, g, b = rgb[3 * o], rgb[3 * o + 1], rgb[3 * o + 2]
    return r > 90 and r - g > 12 and r - b > 30


def measure(p, dsm, rgb, mask, dx, dy):
    """[wall height in metres, 1 if tiled else 0] for a footprint, or None when the imagery does not show it."""
    inside = cells(p, dx, dy)
    if len(inside) < 12 or 2 * sum(mask[o] for o in inside) < len(inside): return None
    i0, i1 = int(min(p[0::2]) + dx + HW) - 6, int(max(p[0::2]) + dx + HW) + 6
    j0, j1 = int(min(p[1::2]) + dy + HH) - 6, int(max(p[1::2]) + dy + HH) + 6
    around = sorted(v for j in range(max(0, j0), min(H, j1 + 1)) for i in range(max(0, i0), min(W, i1 + 1))
                    if not mask[j * W + i] and (v := dsm[j * W + i]) == v)
    roof = sorted(v for o in inside if (v := dsm[o]) == v)
    if len(around) < 10 or len(roof) < 12: return None
    wall = roof[len(roof) // 4] - around[len(around) // 4]  # lower quartiles: roof near its edge, open ground nearby
    if not 2.2 <= wall <= 30: return None
    return [round(wall, 1), int(sum(is_tile(rgb, o) for o in inside) >= 0.4 * len(inside))]


C = 16  # m: cell of the coarse bare-ground estimate


def ground_model(dsm):
    """Bare-ground estimate: lowest surface in each 16 m cell. Returns (ground(i, j) by bilinear interpolation
    between cell centres, slope(i, j) in m per m). It sits low on slopes, so callers add slope to their thresholds."""
    gw, gh = -(-W // C), -(-H // C)
    rows = [[min(dsm[j * W + a:j * W + min(W, a + C)]) for a in range(0, W, C)] for j in range(H)]
    g = [[min(r[ci] for r in rows[cj * C:cj * C + C]) for ci in range(gw)] for cj in range(gh)]

    def ground(i, j):
        u, v = min(max((i + 0.5) / C - 0.5, 0), gw - 1.001), min(max((j + 0.5) / C - 0.5, 0), gh - 1.001)
        a, b = int(u), int(v); fu, fv = u - a, v - b
        return (g[b][a] * (1 - fu) + g[b][a + 1] * fu) * (1 - fv) + (g[b + 1][a] * (1 - fu) + g[b + 1][a + 1] * fu) * fv

    def slope(i, j):
        a, b = min(max(i // C, 1), gw - 2), min(max(j // C, 1), gh - 2)
        return math.hypot(g[b][a + 1] - g[b][a - 1], g[b + 1][a] - g[b - 1][a]) / (2 * C)
    return ground, slope


GRASS, CANOPY, DRY, GREY = 1, 2, 3, 4  # ground classes; 0 = unknown (shadow, roof): the page keeps its own ground


def classify(dsm, rgb, mask, ground, slope):
    """Ground class per 2 m cell (row 0 south) and the height above ground of every canopy cell."""
    cw, ch = W // 2, H // 2
    cls, tall = bytearray(cw * ch), {}
    for J in range(ch):
        for I in range(cw):
            o = 2 * J * W + 2 * I
            if mask[o]: continue
            r, g, b = rgb[3 * o], rgb[3 * o + 1], rgb[3 * o + 2]
            mx, mn = max(r, g, b), min(r, g, b)
            green = 2 * g - r - b > 10 and r <= g + 8
            if mx < 55 or green:  # vegetation, or shadow where only the height can tell
                s = slope(2 * I, 2 * J)
                h = dsm[o] - ground(2 * I, 2 * J) if s < 0.7 else 0
                if h > 3 + 10 * s and h < 40:
                    cls[J * cw + I] = CANOPY; tall[J * cw + I] = h
                elif mx >= 55:
                    cls[J * cw + I] = GRASS
            elif mx - mn < 22: cls[J * cw + I] = GREY
            elif r > g + 8 and r - b > 25: cls[J * cw + I] = DRY
    return cls, tall


def woodland(rgb, w, bare):
    """1 per 2 m cell under closed forest, else 0. There the ground is hidden, so height cannot tell, but from above woods
    are darker than meadows and rougher than fields. Deep shadow is wood too, as in the gullies between the rocks, except
    on the `bare` cells (rocks and settlements). `rgb` has rows of w metres."""
    cw, ch = w // 2, len(rgb) // (6 * w)
    def smooth(rows, r=2):  # mean of the 10 m square around each cell
        n = 2 * r + 1
        def run(v):
            c = [0, *itertools.accumulate([v[0]] * r + list(v) + [v[-1]] * r)]
            return [(c[i + n] - c[i]) / n for i in range(len(v))]
        return [*zip(*map(run, zip(*map(run, rows))))]
    lum, green = [], []
    for J in range(ch):
        o = 6 * J * w
        r, g, b = ([(p + q) / 2 for p, q in zip(rgb[o + c:o + 3 * w:6], rgb[o + 3 * w + c:o + 6 * w:6])] for c in range(3))
        lum.append([(x + y + z) / 3 for x, y, z in zip(r, g, b)])
        green.append([2 * y - x - z for x, y, z in zip(r, g, b)])
    square = smooth([[v * v for v in row] for row in lum])
    out = bytearray(cw * ch)
    for J, (ls, gs, qs) in enumerate(zip(smooth(lum), smooth(green), square)):
        for I in range(cw):
            if ls[I] < 78 and gs[I] > 8 and qs[I] - ls[I] ** 2 > 81 or ls[I] < 60 and gs[I] <= 8 and not bare[J * cw + I]: out[J * cw + I] = 1
    return out


def trees(tall, wood, dsm, rgb, sites, dx, dy):
    """Flat [x, y, scale, kind] list in map metres (kind 1 = cypress). In the open: the tallest canopy cell of each 6 m square.
    In the woods (`wood`), where single crowns do not show: one tree on some wooded cell of each 8 m square, of varied
    height. Scale 1 is the page's 6.4 m broadleaf or 10 m cypress."""
    cw, B, F = W // 2, 3, 4  # squares of 3 and 4 cells of 2 m
    top, thick = {}, {}
    for k, h in tall.items():
        if wood[k]: continue
        key = (k % cw // B, k // cw // B)
        if h > top.get(key, (0, 0))[0]: top[key] = (h, k)
    for k, v in enumerate(wood):
        if v: thick.setdefault((k % cw // F, k // cw // F), []).append(k)
    out = []
    def add(k, scale, cyp):
        x, y = 2 * (k % cw) + 0.5 - HW - dx, 2 * (k // cw) + 0.5 - HH - dy
        if not any(inside(x, y, s) for s in sites): out.extend((round(x, 1), round(y, 1), round(scale, 2), int(cyp)))
    for _, (h, k) in sorted(top.items()):
        i, j = 2 * (k % cw), 2 * (k // cw)
        o = j * W + i
        falls = sum(1 for a, b in ((3, 0), (-3, 0), (0, 3), (0, -3))
                    if 0 <= i + a < W and 0 <= j + b < H and dsm[o] - dsm[o + b * W + a] > 0.6 * h)
        cyp = h >= 8 and falls >= 2 and max(rgb[3 * o:3 * o + 3]) < 90  # tall, narrow and dark
        add(k, min(1.6, max(0.6, h / (10 if cyp else 6.4))), cyp)
    for (a, b), ks in sorted(thick.items()):
        if len(ks) < F * F / 3: continue
        mix = (a * 73856093 ^ b * 19349663) % 1000003  # scatters the choice evenly, and the same on every run
        add(ks[mix % len(ks)], 0.8 + 0.5 * (mix % 101) / 100, False)
    return out


def river(dsm, rgb, w, bed, dx, dy):
    """Flat [x, y, width] list in map metres down the middle of the river, every 7 to 10 m from its upper end to its lower one.
    `bed`: grid offsets of the mapped gravel bed. The river is the largest dark patch on its low ground: wet, it is darker than
    the gravel either side of it. (The map's own river line is up to 100 m off: the channel moves with every flood.)"""
    bed = {o for o in bed if dsm[o] == dsm[o]}
    if not bed: return []
    h, S = len(dsm) // w, 2  # S: m per cell
    cw, ch = w // S, h // S
    low = min(dsm[o] for o in bed) + 3
    lum = lambda I, J: sum(rgb[3 * (S * J * w + S * I):3 * (S * J * w + S * I) + 3]) / 3
    def dark(I, J):
        around = [lum(a, b) for b in range(max(0, J - 2), min(ch, J + 3)) for a in range(max(0, I - 2), min(cw, I + 3))]
        return sum(around) < 120 * len(around)
    left = {(o % w // S, o // w // S) for o in bed if dsm[o] < low}
    left = {c for c in left if dark(*c)}
    def spread(start, free):  # steps from the start to every cell of its patch
        steps, queue = {start: 0}, [start]
        for I, J in queue:
            for c in ((I - 1, J), (I + 1, J), (I, J - 1), (I, J + 1)):
                if c in free and c not in steps: steps[c] = steps[I, J] + 1; queue.append(c)
        return steps
    wet = {}
    while left:
        patch = spread(min(left), left)
        left -= patch.keys()
        if len(patch) > len(wet): wet = patch
    if len(wet) < 500: return []  # a puddle, not a river
    wet = spread(max(wet, key=wet.get), wet)  # from one end of the patch to the other
    rows = [[] for _ in range(max(wet.values()) // 5 + 1)]
    for c, n in wet.items(): rows[n // 5].append(c)
    mid = [(S * sum(I for I, _ in r) / len(r) + 0.5, S * sum(J for _, J in r) / len(r) + 0.5) for r in rows]
    wide = [len(rows[k]) * S * S * 2 / math.dist(mid[k - 1], mid[k + 1]) for k in range(1, len(mid) - 1)]
    near = lambda v, k, n=3: v[max(0, k - n):k + n + 1]
    out = [[*(sum(c) / len(near(mid, k)) for c in zip(*near(mid, k))), sorted(near(wide, k, 8))[len(near(wide, k, 8)) // 2]]  # 8: past the side pools
           for k in range(3, len(wide) - 3)]
    level = lambda r: sum(dsm[S * (J * w + I)] for I, J in r) / len(r)
    if level(rows[3]) < level(rows[-4]): out.reverse()  # water runs downhill
    for end, nxt in ((0, 3), (-1, -4)):  # carried on past the block's edge, where the page cuts it off
        (x, y, wd), (u, v, _) = out[end], out[nxt]
        k = 60 / math.dist((x, y), (u, v))
        out.insert(0 if end == 0 else len(out), [x + (x - u) * k, y + (y - v) * k, wd])
    return [round(v, 1) for x, y, wd in out for v in (x - HW - dx, y - HH - dy, wd)]


def inside(x, y, p):  # even-odd ray cast on a flat ring
    hit = False
    for k in range(0, len(p), 2):
        x0, y0, x1, y1 = p[k], p[k + 1], p[k - 2], p[k - 1]
        if (y0 > y) != (y1 > y) and x < x0 + (y - y0) * (x1 - x0) / (y1 - y0): hit = not hit
    return hit


def extra_buildings(rings, rocks, dsm, rgb, mask, dx, dy):
    """Buildings in Google's mask that the map lacks, as [wall height, tiled, x0, y0, … x3, y3] rectangles in map
    metres. Long runs of joined houses are cut into ~13 m lengths so each gets its own roof."""
    free = bytearray(mask)
    for p in rings:
        for o in cells(p, dx, dy):
            for q in (o, o - 1, o + 1, o - W, o + W):
                if 0 <= q < W * H: free[q] = 0
    core = bytearray(W * H)  # eroded by 1 m: drops the slivers left where map and mask disagree by a cell
    for o in range(W + 1, W * H - W - 1):
        if free[o] and free[o - 1] and free[o + 1] and free[o - W] and free[o + W]: core[o] = 1
    out = []
    for start in range(W * H):
        if not core[start]: continue
        core[start] = 0; stack, pts = [start], []
        while stack:
            o = stack.pop(); pts.append((o % W, o // W))
            for q in (o - 1, o + 1, o - W, o + W):
                if core[q]: core[q] = 0; stack.append(q)
        if len(pts) < 25: continue
        some = pts[::max(1, len(pts) // 300)]

        def box(deg, ps):
            c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
            us, vs = [i * c + j * s for i, j in ps], [j * c - i * s for i, j in ps]
            return min(us), max(us), min(vs), max(vs), c, s
        deg = min(range(0, 90, 5), key=lambda d: (lambda u0, u1, v0, v1, c, s: (u1 - u0) * (v1 - v0))(*box(d, some)))
        u0, u1, v0, v1, c, s = box(deg, pts)
        if v1 - v0 > u1 - u0:  # make u the long axis
            deg += 90; u0, u1, v0, v1, c, s = box(deg, pts)
        n = max(1, round((u1 - u0) / 13)) if u1 - u0 > 20 else 1
        for k in range(n):
            a, b = u0 + (u1 - u0) * k / n, u0 + (u1 - u0) * (k + 1) / n
            part = [(i, j) for i, j in pts if a <= i * c + j * s <= b]
            if len(part) < 20: continue
            pu0, pu1, pv0, pv1, _, _ = box(deg, part)
            if len(part) < 0.45 * (pu1 - pu0 + 1) * (pv1 - pv0 + 1): continue  # too far from a rectangle
            ring = []
            for u, v in ((pu0 - 1, pv0 - 1), (pu1 + 1, pv0 - 1), (pu1 + 1, pv1 + 1), (pu0 - 1, pv1 + 1)):  # 1 m back out
                ring += [round(u * c - v * s + 0.5 - HW - dx, 1), round(u * s + v * c + 0.5 - HH - dy, 1)]
            if any(inside(sum(ring[0::2]) / 4, sum(ring[1::2]) / 4, r) for r in rocks): continue  # the mask also marks bare rock
            m = measure(ring, dsm, rgb, mask, dx, dy)
            if m: out.append(m + ring)
    return out


# These cover the top of their rock, so the surface model shows roofs and crowns where the ground should be.
# Set by hand from the roofs' place in the imagery and photos of the walls: [outline, ground height at its west and east end,
# whether to fill up to it as well: False where the outline reaches past the cliff edge].
# Where outlines overlap, the later one counts.
ROUSSANOU, VARLAAM, NICHOLAS, TRINITY, STEPHEN, METEORON = 433488106, 634421149, 379737941, 379736577, 379736573, 534903882
HIDDEN = [
    [[434, 780.5, 440, 776.5, 447.5, 776.8, 453, 781, 459, 784.5, 466, 787.5, 469, 792, 467, 798.5, 462, 802.5, 453, 798.5, 445, 794.5, 436, 789, 433, 785], 475.5, 479.5, True],  # the rock
    [[456.5, 781.5, 480.5, 761.5, 488, 770, 465, 789], 454, 454, True],  # under the nuns' building at its foot: front range,
    [[464, 788.5, 487, 769.5, 491, 774, 485, 784, 478, 791], 460, 460, True],  # back range
    [[486, 770.5, 501, 771, 501, 780, 486, 779], 464, 464, True],  # and east wing
    [[470, 801, 478, 801, 480, 805, 478, 810, 471, 810, 469, 805], 478.5, 478.5, True],  # under the round terrace
    [[246, 1186, 246, 1174, 253, 1167, 262, 1160, 268, 1157, 290.5, 1156, 292, 1160, 303, 1160, 313, 1163, 325, 1174, 326, 1182, 322, 1192, 320, 1201, 286, 1201, 250, 1198], 544.5, 548.5, False],  # Varlaam: the summit under the buildings
    [[291, 1158, 304, 1159, 313.5, 1163, 313, 1171, 291, 1170], 546.5, 546.5, False],  # upper court
    [[300, 1138.5, 315, 1138.5, 323, 1146, 326.5, 1153, 328, 1162, 314, 1162, 304, 1159, 296.5, 1156], 544, 544, False],  # south terrace
    [[312.5, 1173, 319, 1160, 328, 1163, 322, 1176], 543, 543, False],  # under the gate building
    [[310, 1196, 317, 1196, 317, 1205, 310, 1205], 540, 540, False],  # under the net tower
    [[269, 1157, 290, 1155.5, 296, 1154, 297.5, 1146, 297, 1142, 275, 1144, 270, 1148, 268.5, 1153], 534.5, 535.5, False],  # garden
    [[-170.5, 1032, -168, 1029.5, -151, 1023.5, -147, 1024.5, -145, 1034, -164, 1037, -170, 1037], 410, 400, False],  # St Nicholas: south end,
    [[-164, 1034, -146, 1031, -143, 1042, -159.5, 1046], 411, 394, False],  # middle
    [[-158.5, 1041, -143.5, 1038, -141, 1051, -151, 1054, -153, 1046, -159, 1046], 410, 389, False],  # and north end
    [[-169, 1037.5, -163.5, 1036.5, -162, 1043, -168, 1044], 417.5, 417.5, False],  # under the tree beside it
    [[-165, 1048.5, -157, 1048.5, -157, 1056, -165, 1056], 421, 421, False],  # under the belfry
    [[769, -146, 784, -141, 800, -131, 808, -136, 813, -148, 806, -158, 798, -160, 790, -157, 772, -157], 528, 528, False],  # Holy Trinity: under the long range and the old church,
    [[774, -154, 792, -154, 791.5, -178, 774, -177], 529.5, 529.5, False],  # the new church,
    [[799, -121, 812, -121, 820, -141, 819, -149, 811, -149, 806, -140, 800, -131], 525, 522.8, False],  # the arcaded range,
    [[766, -145, 776, -145, 776, -137, 766, -137], 528, 528, False],  # the chapel
    [[713, -176, 722, -176, 722, -188, 713, -188], 528.5, 528.5, False],  # and the hut
    [[1013.5, -560, 1050, -561.5, 1067.5, -573, 1078, -583, 1077, -592, 1066, -592, 1050, -577, 1013.5, -577], 521, 521.5, False],  # St Stephen: under the north range and the gate wing,
    [[1015, -567, 1022, -577, 1013, -589, 1013, -603, 1003, -602, 996, -583, 1007, -567], 524, 526.5, False],  # the west wings,
    [[1011, -586, 1019, -577.5, 1036, -590, 1030, -601], 527.5, 527.5, False],  # the church,
    [[1034, -588, 1052, -590, 1054, -582, 1067, -583, 1068, -600, 1058, -606, 1036, -611, 1033, -600], 527, 526, False],  # the south and east wings,
    [[1019, -577, 1050, -576, 1057, -585, 1050, -592, 1034, -590], 527.4, 525.6, False],  # its two courts,
    [[1009, -589, 1023, -598, 1019, -608, 1008, -604], 527.4, 527.4, False],  # the west garden,
    [[1026, -602, 1036, -603, 1036, -610.5, 1050, -611, 1050, -620, 1046, -627, 1037, -623, 1027, -614], 528.1, 528.1, False],  # the tree and the lawn south of it,
    [[1050, -602, 1053, -601, 1072, -610, 1069, -619, 1050, -611], 525, 524, False],  # the wing on the south-east edge,
    [[1048, -621, 1056, -617, 1065, -629, 1058, -636], 529, 528, False],  # the garden chapel
    [[1052, -643, 1062, -643, 1062, -651, 1052, -651], 528, 527, False],  # and the pavilion
    [[-53.7, 1372.2, -47.5, 1375.3, -40.9, 1361.8, -47.1, 1358.7], 588, 587, False],  # Great Meteoron: under the guest house,
    [[-42, 1371, -35.5, 1371, -35.5, 1363.5, -41, 1363.5], 584, 578, False],  # the cable car's shed,
    [[-44, 1357, -36, 1361, -33, 1352, -40.5, 1347.5], 588, 584, False],  # the low wing with the galleries,
    [[-40.5, 1348, -30, 1352, -20.5, 1333, -22, 1329, -37, 1329.5], 588, 582, False],  # the house with the glazed bay,
    [[-37, 1329, -22, 1331, 3, 1324, 0, 1310, -12, 1305, -23.5, 1312, -36, 1320.5], 588, 586, False],  # the church and the lanes beside it,
    [[-22, 1344.5, 3.5, 1328.5, -2.7, 1321.8, -20.5, 1333.5], 577, 577, False],  # the north range,
    [[-5, 1319, 6.5, 1327, 17, 1329, 23, 1318, 19.5, 1303, 7, 1298], 586, 585, False],  # the long hall and the kitchen block,
    [[6.5, 1331.5, 17, 1332, 24, 1326, 23, 1320, 15, 1328.5], 582, 578, False],  # the winch porch and the low roofs by the tower,
    [[20, 1319, 28, 1314.5, 35.5, 1305, 28.5, 1296, 17.5, 1303.5], 578, 574, False],  # the big stone house on the edge
    [[19, 1325, 23, 1327, 36, 1309, 31.5, 1307.5], 577.5, 574.5, False],  # and the gallery along its foot,
    [[13.5, 1299, 20, 1302.5, 30, 1298, 31, 1285, 14.5, 1283], 583, 581.5, False],  # the south house,
    [[29, 1291, 36, 1291, 37, 1279, 30, 1279], 581, 580, False],  # the gate hut,
    [[-17, 1281, -14, 1289, 8, 1297.5, 12, 1291, 3, 1284, -11, 1278], 590, 586, False],  # the refectory,
    [[-14, 1299, 4, 1306, 9, 1298, -14, 1288.5], 589, 587, False],  # its garden,
    [[-7, 1283, 9, 1289, 13, 1284, 9, 1270, -5, 1270], 587.5, 584, False],  # the big trees south of it,
    [[-24.5, 1291, -15.5, 1291, -15.5, 1282.5, -24.5, 1282.5], 592.5, 591, False],  # the old hearth,
    [[-40, 1291, -25, 1291, -25, 1281, -40, 1281], 592.5, 592.5, False],  # the red-roofed store,
    [[-25, 1312, -12.5, 1303, -13.5, 1294, -23, 1301], 588.5, 587, False],  # the old infirmary,
    [[-47.5, 1331, -37.5, 1331, -36.5, 1321, -46.5, 1321], 593.5, 592, False],  # the belfry,
    [[-56, 1317.5, -47.5, 1317.5, -47.5, 1309, -56, 1309], 598, 597, False],  # the small house on the garden terrace,
    [[-81, 1321, -68, 1321, -68, 1307.5, -81, 1307.5], 597.5, 597.5, False],  # the chapel on the plateau,
    [[-2, 1339.5, 15, 1339, 17, 1331, 3, 1329.5, -2, 1333], 577, 577, False],  # the willow,
    [[6, 1377, 28, 1377, 28, 1367.5, 6, 1367.5], 533, 543, False],  # the cable car's cabin, caught over the ravine,
    [[16.5, 1334, 24, 1336, 27, 1328, 20, 1324.5], 571, 566, False],  # the net tower,
    [[19, 1342, 28, 1342, 30.5, 1334, 23, 1332], 556, 553, False],  # with its foot on the cliff,
    [[-168, 1442.5, -156, 1444.5, -138.5, 1437.5, -138.5, 1431, -154, 1430.5, -167, 1433], 590, 589, False],  # the barn
    [[-163.5, 1405, -148, 1408, -146, 1400, -160.5, 1394], 597.5, 598.5, False],  # and the store at the far end
]
# What is bare stone there: the rock with its faces, and the ridge the visitors cross. The page paints it like the mapped rocks.
ROUSSANOU_ROCK = [428, 780, 433, 773, 448, 770, 457, 779, 468, 784, 480, 790, 492, 781, 506, 782, 506, 800, 490, 803, 481, 811, 468, 812, 455, 806, 443, 800, 429, 792]
TRINITY_ROCK = [786, -182, 800, -172, 812, -158, 822, -146, 838, -134, 832, -118, 812, -118, 806, -150, 786, -160]  # Holy Trinity's south-east edge, outside the mapped outline
NOT_BUILT = [(517, 734)]  # a paved terrace below Roussanou that the mask takes for a house


def uncover(dsm, dx, dy):
    """Puts the HIDDEN ground into the surface model, in place of the roofs measured there."""
    for p, west, east, fill in HIDDEN:
        x0, x1 = min(p[0::2]), max(p[0::2])
        for o in cells(p, dx, dy):
            h = west + (east - west) * min(1, max(0, (o % W - HW - dx - x0) / (x1 - x0)))
            if fill or dsm[o] > h: dsm[o] = h


STEP = 4  # m between terrain samples


def cutout(cls, rings, dx, dy):
    """1 m cells that are not ground: roofs and crowns, with a 2 m margin."""
    cw, gone = W // 2, bytearray(W * H)
    for p in rings:
        for o in cells(p, dx, dy):
            i, j = o % W, o // W
            for b in range(max(0, j - 2), min(H, j + 3)): gone[b * W + max(0, i - 2):b * W + min(W, i + 3)] = b'\x01' * (min(W, i + 3) - max(0, i - 2))
    for k, c in enumerate(cls):
        if c != CANOPY: continue
        i, j = 2 * (k % cw), 2 * (k // cw)
        for b in range(max(0, j - 1), min(H, j + 3)): gone[b * W + max(0, i - 1):b * W + min(W, i + 3)] = b'\x01' * (min(W, i + 3) - max(0, i - 1))
    return gone


def terrain(dsm, gone, rings, sites, dx, dy):
    """Bare ground and rock on a 4 m grid in map metres, rows south to north: the surface model with buildings
    and tree crowns (`gone`) cut out and the gaps filled from their edges. The mapped buildings of each monastery
    site get a level platform, because the models stand on one. Returns (nx, ny, heights, the nodes that were
    levelled or smoothed for buildings)."""
    nx, ny = W // STEP + 1, H // STEP + 1
    out, holes, built, flat = [None] * (nx * ny), [], set(), set()
    for p in rings:  # nodes on or within two steps of a building: smoothed at the end so houses stand on even ground
        for o in cells(p, dx, dy)[::3]:
            i, j = round((o % W - dx) / STEP), round((o // W - dy) / STEP)
            built.update(b * nx + a for b in range(max(0, j - 2), min(ny, j + 3)) for a in range(max(0, i - 2), min(nx, i + 3)))
    for j in range(ny):
        b0, b1 = max(0, STEP * j + dy - 2), min(H, STEP * j + dy + 2)
        for i in range(nx):
            a0, a1 = max(0, STEP * i + dx - 2), min(W, STEP * i + dx + 2)
            v = sorted(dsm[b * W + a] for b in range(b0, b1) for a in range(a0, a1) if not gone[b * W + a])
            if v: out[j * nx + i] = v[len(v) // 2]
            else: holes.append(j * nx + i)
    for site in sites:  # level platform under the monastery's mapped buildings (8 m margin), at the ground level around them
        inn = set()
        for p in rings:
            if not inside(sum(p[0::2]) / (len(p) // 2), sum(p[1::2]) / (len(p) // 2), site): continue
            for o in cells(p)[::3]:
                i, j = round(o % W / STEP), round(o // W / STEP)
                inn.update(b * nx + a for b in range(max(0, j - 2), min(ny, j + 3)) for a in range(max(0, i - 2), min(nx, i + 3))
                           if inside(a * STEP - HW, b * STEP - HH, site))
        v = sorted(out[k] for k in inn if out[k] is not None)
        if not v: continue
        level = v[len(v) // 2]
        for k in inn:  # the top only: cliff sides well below it stay as measured
            if out[k] is None or out[k] > level - 8: out[k] = level; flat.add(k)
    holes = [k for k in holes if out[k] is None]
    while holes:  # grow inward from the edges of each gap
        fill = {}
        for k in holes:
            i, j = k % nx, k // nx
            v = [out[b * nx + a] for b in (j - 1, j, j + 1) for a in (i - 1, i, i + 1)
                 if 0 <= a < nx and 0 <= b < ny and out[b * nx + a] is not None]
            if v: fill[k] = sum(v) / len(v)
        assert fill, 'gap with no edge'
        for k, v in fill.items(): out[k] = v
        holes = [k for k in holes if k not in fill]
    around = lambda src, k: [src[b * nx + a] for b in range(max(0, k // nx - 1), min(ny, k // nx + 2))
                             for a in range(max(0, k % nx - 1), min(nx, k % nx + 2))]
    low = list(out)  # lower quartile of each 3 x 3 drops cars, sheds and roof edges the cut-out missed, then a mean
    for k in built: v = sorted(around(out, k)); low[k] = v[len(v) // 4]
    for k in built: v = around(low, k); out[k] = sum(v) / len(v)
    return nx, ny, out, built | flat


def opened(vals, w, r):
    """The surface (rows of w cells) without anything narrower than 2r + 1 cells: lowest, then highest, value of the square around each cell."""
    rows = [vals[o:o + w] for o in range(0, len(vals), w)]
    for f in (min, max):
        rows = [[*map(f, *(q[k:k + w] for k in range(2 * r + 1)))] for q in ([v[0]] * r + list(v) + [v[-1]] * r for v in rows)]
        q = [rows[0]] * r + rows + [rows[-1]] * r
        rows = [[*map(f, *q[j:j + 2 * r + 1])] for j in range(len(rows))]
    return [v for row in rows for v in row]


CANOPY_H = 4  # m: how far the measured surface of the woods stands above the roads through them (median)


def bare_ground(hs, nx, rocks, stone, town, share):
    """Terrain nodes without what the cut-out missed (brown trees, roof edges, trains): clumps up to 6 nodes across that
    stand over 1 m clear, and in `town` anything under 28 m wide. `rocks` nodes stay, and so do `stone` clumps on a hillside. Under woods (`share` of each node
    that is wooded) the surface measured is the canopy, so the ground is evened out and set CANOPY_H lower."""
    broad = opened(hs, nx, 3)
    moved = {k for k in town - rocks if hs[k] - broad[k] > 2}
    hs = [broad[k] if k in moved else v for k, v in enumerate(hs)]
    base, out = opened(hs, nx, 2), list(hs)
    todo = {k for k, (a, b) in enumerate(zip(hs, base)) if a - b > 1 and k not in rocks}
    while todo:
        clump = [todo.pop()]
        for k in clump:
            near = todo & {k - 1, k + 1, k - nx - 1, k - nx, k - nx + 1, k + nx - 1, k + nx, k + nx + 1}
            todo -= near; clump += near
        cols = [k % nx for k in clump]
        if max(cols) - min(cols) > 5 or max(clump) // nx - min(clump) // nx > 5: continue  # a ridge or a bank
        top = max(clump, key=lambda k: hs[k] - base[k])
        ends = [base[k] for k in (top - 3, top + 3, top - 3 * nx, top + 3 * nx) if 0 <= k < len(hs)]
        if top in stone and max(ends) - min(ends) > 6: continue
        for k in clump: out[k] = base[k]
        moved.update(clump)
    soft = [k for k in range(len(hs)) if (k in moved or share[k] > 0) and k not in rocks and 0 < k % nx < nx - 1 and nx <= k < len(hs) - nx]
    for _ in range(2):
        new = [sum(sum(out[k + b * nx - 1:k + b * nx + 2]) for b in (-1, 0, 1)) / 9 for k in soft]
        for k, v in zip(soft, new): out[k] = v
    return [v if k in rocks else v - CANOPY_H * share[k] for k, v in enumerate(out)]


def without_trees(dsm, rgb, w, r=3, proud=1.5, tallest=12, dark=160):
    """The surface (rows of w cells) without the trees on steep ground, which the canopy class misses: clumps under 2r + 1
    cells wide that stand `proud` to `tallest` m clear of it. Anything taller is a pinnacle or the corner of a cliff,
    unless it is as dark as a crown (red + green + blue under `dark`): then it is trees on the edge of a cliff."""
    base = opened(dsm, w, r)
    out, todo = list(dsm), {k for k, (a, b) in enumerate(zip(dsm, base)) if a - b > proud}
    while todo:
        clump = [todo.pop()]
        for k in clump:
            near = todo & {k - 1, k + 1, k - w - 1, k - w, k - w + 1, k + w - 1, k + w, k + w + 1}
            todo -= near; clump += near
        if max(dsm[k] - base[k] for k in clump) < tallest or sum(sum(rgb[3 * k:3 * k + 3]) for k in clump) < dark * len(clump):
            for k in clump: out[k] = base[k]
    return out


def rock_detail(dsm, gone, rocks, fixed, nx, ny, hs, dx, dy):
    """What the 4 m grid misses on the rocks: per 4 m cell of rock, the measured 1 m surface minus the drawn one.
    Returns {cell (index of its south-west node): 16 differences in m, rows south to north}. The difference fades
    to nothing at the edge of the rock and around buildings (`fixed` nodes), so the two grids meet without a gap."""
    S = STEP
    cell = {(o // W // S) * nx + o % W // S for p in rocks for o in cells(p)}
    cell = {k + b * nx + a for k in cell for a in (-1, 0, 1) for b in (-1, 0, 1)}  # one cell more, to fade out in
    cell = {k for k in cell if 0 <= k < (ny - 1) * nx and k % nx < nx - 1 and not fixed & {k, k + 1, k + nx, k + nx + 1}}
    full = lambda k: float({k, k - 1, k - nx, k - nx - 1} <= cell)  # 1 on nodes inside the patch, 0 on its edge
    diff = {}
    for k in cell:
        i, j = k % nx, k // nx
        h00, h10, h01, h11 = hs[k], hs[k + 1], hs[k + nx], hs[k + nx + 1]
        for b in range(S):
            for a in range(S):
                u, v, x, y = a / S, b / S, S * i + a, S * j + b
                near = [dsm[q * W + p] for q in (y + dy - 1, y + dy) for p in (x + dx - 1, x + dx)
                        if 0 <= p < W and 0 <= q < H and not gone[q * W + p]]
                if near: diff[y * (W + 1) + x] = sum(near) / len(near) - ((h00 * (1 - u) + h10 * u) * (1 - v) + (h01 * (1 - u) + h11 * u) * v)
    out = {}
    for k in sorted(cell):
        i, j = k % nx, k // nx
        w00, w10, w01, w11 = full(k), full(k + 1), full(k + nx), full(k + nx + 1)
        # Under a crown nothing was measured: the cell's mean difference keeps the tree's foot level with the rock around it.
        ids = [(S * j + b) * (W + 1) + S * i + a for b in range(S) for a in range(S)]
        known = [diff[o] for o in ids if o in diff]
        mean = sum(known) / len(known) if known else 0
        out[k] = [diff.get(o, mean) * ((w00 * (1 - a / S) + w10 * a / S) * (1 - b / S) + (w01 * (1 - a / S) + w11 * a / S) * b / S)
                  for o, (b, a) in zip(ids, ((b, a) for b in range(S) for a in range(S)))]
    return out


def main():
    dsm, rgb, mask = gg.load()
    with open(os.path.join(ROOT, 'data', 'osm.json')) as f: osm = json.load(f)
    rings = [b['p'] for b in osm['buildings']]
    area = lambda p: abs(sum(p[i] * p[(i + 3) % len(p)] - p[(i + 2) % len(p)] * p[i + 1] for i in range(0, len(p), 2))) / 2
    dx, dy = best_shift([p for p in rings if 60 < area(p) < 600][::4], mask)
    out = [measure(p, dsm, rgb, mask, dx, dy) for p in rings]
    got = [v for v in out if v]
    print(f'shift {dx},{dy} m; measured {len(got)} of {len(out)} buildings; tiled {sum(v[1] for v in got)}; '
          f'median wall {sorted(v[0] for v in got)[len(got) // 2]} m', flush=True)
    extra = extra_buildings(rings, [r['p'] for r in osm['rocks']], dsm, rgb, mask, dx, dy)
    extra = [e for e in extra if not any(inside(x, y, e[2:]) for x, y in NOT_BUILT)]
    print(f'{len(extra)} buildings added from the mask', flush=True)
    ground, slope = ground_model(dsm)
    cls, tall = classify(dsm, rgb, mask, ground, slope)
    print('ground classes (unknown, grass, canopy, dry, grey):', [cls.count(k) for k in range(5)], flush=True)
    sites = [p['o'] for p in osm['places'] if p['k'] in ('monastery', 'landmark') and p.get('o') and p['id'] != ROUSSANOU]  # models bring their own trees
    cw, bare = W // 2, bytearray(mask[2 * J * W + 2 * I] for J in range(H // 2) for I in range(W // 2))
    for p in [r['p'] for r in osm['rocks']] + [c['p'] for c in osm['cover'] if c['k'] == 'residential']:
        for o in cells(p, dx, dy): bare[o // W // 2 * cw + o % W // 2] = 1
    wood = woodland(rgb, W, bare)
    print(f'{sum(wood) * 4 / 1e4:.0f} ha of woods', flush=True)
    for o in (o for p in rings + [e[2:] for e in extra] + [h[0] for h in HIDDEN] for o in cells(p, dx, dy)):  # none through a roof
        k = o // W // 2 * cw + o % W // 2
        wood[k] = 0; tall.pop(k, None)
    tr = trees(tall, wood, dsm, rgb, sites, dx, dy)
    print(f'{len(tr) // 4} trees, {sum(tr[3::4])} of them cypresses')
    water = river(dsm, rgb, W, [o for c in osm['cover'] if c['k'] == 'gravel' for o in cells(c['p'], dx, dy)], dx, dy)
    print(f'river: {len(water) // 3} points, {min(water[2::3], default=0)} to {max(water[2::3], default=0)} m wide')
    uncover(dsm, dx, dy)
    by_hand = [p['o'] for p in osm['places'] if p['id'] in (ROUSSANOU, VARLAAM, NICHOLAS, TRINITY, STEPHEN, METEORON)]
    monasteries = [p['o'] for p in osm['places'] if p['k'] == 'monastery' and p.get('o') and p['o'] not in by_hand]
    built = [p for p in rings + [e[2:] for e in extra] if not any(inside(sum(p[0::2]) / (len(p) // 2), sum(p[1::2]) / (len(p) // 2), q) for q in by_hand)]
    outlines = [r['p'] for r in osm['rocks']] + [ROUSSANOU_ROCK, TRINITY_ROCK]
    gone = cutout(cls, built, dx, dy)
    nx, ny, hs, fixed = terrain(dsm, gone, built, monasteries, dx, dy)
    print(f'terrain {nx} x {ny}, {min(hs):.1f} to {max(hs):.1f} m', flush=True)
    at = lambda i, j: min(H // 2 - 1, max(0, (STEP * j + dy) // 2)) * cw + min(cw - 1, max(0, (STEP * i + dx) // 2))
    near = [[k for a in (-1, 0, 1) for b in (-1, 0, 1) if 0 <= (k := at(i, j) + b * cw + a) < len(cls)] for j in range(ny) for i in range(nx)]
    share = [sum(wood[c] for c in n) / len(n) for n in near]
    stone = {k for k, n in enumerate(near) if 2 * sum(cls[c] == GREY for c in n) > len(n)}
    nodes = lambda ps: {q for p in ps for o in cells(p) for k in (o // W // STEP * nx + o % W // STEP,) for q in (k, k + 1, k + nx, k + nx + 1)}
    rocks, town = nodes(outlines), nodes(c['p'] for c in osm['cover'] if c['k'] == 'residential')
    hs = bare_ground(hs, nx, rocks, stone, town, share)
    for k, v in enumerate(wood):
        if v: cls[k] = CANOPY  # only now: the cut-out above would have left no ground to measure between the trees
    fine = rock_detail(without_trees(dsm, rgb, W), gone, outlines, fixed, nx, ny, hs, dx, dy)
    print(f'{len(fine)} rock cells refined to 1 m', flush=True)
    os.makedirs(os.path.join(ROOT, 'private'), exist_ok=True)
    with open(os.path.join(ROOT, 'private', 'heights.bin'), 'wb') as f: f.write(struct.pack(f'<{len(hs)}H', *(round(v * 10) for v in hs)))
    with open(os.path.join(ROOT, 'private', 'rocks.bin'), 'wb') as f:  # all cell numbers (uint32), then 16 differences each (int16, dm)
        f.write(struct.pack(f'<{len(fine)}I', *fine) + struct.pack(f'<{16 * len(fine)}h', *(round(v * 10) for d in fine.values() for v in d)))
    with open(os.path.join(ROOT, 'private', 'heights.json'), 'w') as f:  # the real needle is in the data
        json.dump({'nx': nx, 'ny': ny, 'step': STEP, 'x0': -HW, 'y0': -HH, 'unit': 0.1, 'min': round(min(hs), 1), 'max': round(max(hs), 1), 'needles': []}, f)
    with open(os.path.join(ROOT, 'private', 'ground.bin'), 'wb') as f: f.write(cls)
    tmp = os.path.join(ROOT, 'private', 'google.json.tmp')
    with open(tmp, 'w') as f:  # buildings: parallel to data/osm.json's list, null where there is no measurement
        json.dump({'imagery': '2015-11-04', 'rocks': [ROUSSANOU_ROCK, TRINITY_ROCK], 'shift': [dx, dy], 'buildings': out, 'extra': extra, 'trees': tr, 'river': water,
                   'ground': {'w': W // 2, 'h': H // 2, 'cell': 2}}, f, separators=(',', ':'))
    os.replace(tmp, os.path.join(ROOT, 'private', 'google.json'))


# self-check: a 4 x 3 m rectangle at the block's south-west corner covers 12 cell centres
assert len(cells([-HW, -HH, -HW + 4, -HH, -HW + 4, -HH + 3, -HW, -HH + 3])) == 12
assert inside(1, 1, [0, 0, 2, 0, 2, 2, 0, 2]) and not inside(3, 1, [0, 0, 2, 0, 2, 2, 0, 2])

if __name__ == '__main__':
    main()
