import os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import geo, build_osm, build_google as bg


class GeoTest(unittest.TestCase):
    def test_origin(self):
        self.assertEqual(geo.to_xy(39.7145, 21.6265), (0.0, 0.0))

    def test_great_meteoron(self):
        x, y = geo.to_xy(39.7275, 21.6248)
        self.assertAlmostEqual(x, -145.4, delta=0.5); self.assertAlmostEqual(y, 1445.5, delta=0.5)

    def test_corner_inside_block(self):
        x, y = geo.to_xy(39.731, 21.648)
        self.assertTrue(1838 < x <= 1840 and 1833 < y <= 1836)

    def test_new_corner_inside_block(self):  # SE corner of the extension strips
        x, y = geo.to_xy(39.6966, 21.6546)
        self.assertTrue(x >= geo.X1 and y <= geo.Y0)
        self.assertEqual((geo.NX, geo.NY), (531, 478))
        self.assertEqual((geo.X0 + (geo.NX - 1) * geo.STEP, geo.Y0 + (geo.NY - 1) * geo.STEP), (geo.X1, geo.Y1))

    def test_clip_ring_straddling_east_edge(self):
        r = geo.clip_ring([(2350, 0), (2450, 0), (2450, 50), (2350, 50)])
        self.assertEqual(sorted(r), [(2350, 0), (2350, 50), (2400, 0), (2400, 50)])

    def test_clip_ring_straddling_west_and_south_edges(self):
        r = geo.clip_ring([(-1900, -2000), (-1800, -2000), (-1800, -1900), (-1900, -1900)])
        self.assertEqual(sorted(r), [(-1840, -1980), (-1840, -1900), (-1800, -1980), (-1800, -1900)])

    def test_clip_ring_outside(self):
        self.assertEqual(geo.clip_ring([(2500, 0), (2600, 0), (2600, 50)]), [])

    def test_clip_line_south_edge(self):
        self.assertEqual(geo.clip_line([(0, -2100), (0, 0)]), [[(0.0, -1980.0), (0, 0)]])

    def test_clip_line_splits(self):
        self.assertEqual(len(geo.clip_line([(-1900, 0), (0, 0), (0, 1900), (0, 0)])), 2)

    def test_degenerate_ring_dropped(self):
        self.assertEqual(geo.clip_ring([(0, 0), (0, 0), (5, 5)]), [])


class OsmMappingTest(unittest.TestCase):
    def test_cover_kinds(self):
        k = build_osm.cover_kind
        self.assertEqual(k({"amenity": "school"}), "school")
        self.assertEqual(k({"amenity": "kindergarten"}), "school")
        self.assertEqual(k({"place": "square"}), "square")
        self.assertEqual(k({"highway": "pedestrian", "area": "yes"}), "square")
        self.assertEqual(k({"amenity": "parking"}), "parking")
        self.assertEqual(k({"leisure": "pitch", "sport": "basketball"}), "pitch")
        self.assertEqual(k({"leisure": "park"}), "park")
        self.assertEqual(k({"leisure": "garden"}), "garden")
        self.assertEqual(k({"landuse": "cemetery"}), "cemetery")
        self.assertEqual(k({"leisure": "swimming_pool"}), "pool")
        self.assertEqual(k({"landuse": "grass"}), "grass")          # unchanged
        self.assertEqual(k({"natural": "wood"}), "wood")            # unchanged
        self.assertIsNone(k({"building": "yes"}))

    def test_road_surface(self):
        s = build_osm.road_surface
        self.assertEqual(s({"surface": "paving_stones"}), "pavers")
        self.assertEqual(s({"surface": "sett"}), "pavers")
        self.assertEqual(s({"surface": "dirt"}), "unpaved")
        self.assertIsNone(s({"surface": "asphalt"}))
        self.assertIsNone(s({}))


class RiverTest(unittest.TestCase):
    def test_follows_the_dark_channel_downhill(self):
        w, h = 400, 200  # pale gravel falling to the west, with a 20 m wide dark channel along y = 100
        dsm = [200 + i / 200 for _ in range(h) for i in range(w)]
        rgb = bytes(90 if 90 <= j < 110 else 170 for j in range(h) for _ in range(3 * w))
        r = bg.river(dsm, rgb, w, range(w * h), 0, 0)
        xs, ys = [v + bg.HW for v in r[0::3]], [v + bg.HH for v in r[1::3]]
        self.assertEqual(xs, sorted(xs, reverse=True))
        self.assertTrue(xs[0] > w and xs[-1] < 0)  # runs off both edges
        for y, wide in zip(ys, r[2::3]):
            self.assertAlmostEqual(y, 100, delta=2)
            self.assertAlmostEqual(wide, 20, delta=4)

    def test_dry_ground_has_none(self):
        self.assertEqual(bg.river([200.0] * 10000, bytes([170] * 30000), 100, range(10000), 0, 0), [])


class RockTest(unittest.TestCase):
    def test_trees_go_and_rock_stays(self):
        one = lambda h: [0] * 24 + [h] + [0] * 24  # a 7 x 7 surface with one narrow thing on it
        grey, green = bytes([110] * 147), bytes([30, 43, 68] * 49)
        self.assertEqual(bg.without_trees(one(9), grey, 7, 1), [0] * 49)
        self.assertEqual(bg.without_trees(one(14), grey, 7, 1), one(14))  # a pinnacle
        self.assertEqual(bg.without_trees(one(14), green, 7, 1), [0] * 49)  # a tree on a cliff's edge
        block = [9 * (i % 7 > 2) for i in range(49)]
        self.assertEqual(bg.without_trees(block, grey, 7, 1), block)

    def test_rock_detail(self):
        was = bg.W, bg.H, bg.HW, bg.HH
        bg.W, bg.H, bg.HW, bg.HH = 40, 40, 0, 0
        try:  # flat rock 2 m above the drawn grid, 16 m square, in the middle of a 40 m block
            args = [2.0] * 1600, bytearray(1600), [[12, 12, 28, 12, 28, 28, 12, 28]]
            fine = bg.rock_detail(*args, set(), 11, 11, [0.0] * 121, 0, 0)
            self.assertEqual(len(fine), 36)                              # 4 x 4 cells of rock and a ring to fade out in
            self.assertEqual(fine[4 * 11 + 4], [2.0] * 16)               # inside: the whole difference
            self.assertEqual(fine[2 * 11 + 4][:4], [0.0] * 4)            # nothing on the outer edge
            self.assertNotIn(4 * 11 + 4, bg.rock_detail(*args, {4 * 11 + 4}, 11, 11, [0.0] * 121, 0, 0))  # levelled for a building
        finally:
            bg.W, bg.H, bg.HW, bg.HH = was


class ForestTest(unittest.TestCase):
    def test_woods_are_dark_and_rough(self):
        w = h = 80  # four 40 m quarters: smooth meadow, forest, deep shadow, the same shadow on bare rock
        def px(i, j):
            if j < 40: return (70, 110, 50) if i < 40 else ((20, 45, 15) if (i // 2 + j // 2) % 2 else (80, 100, 40))
            return (15, 20, 35)
        rgb = bytes(v for j in range(h) for i in range(w) for v in px(i, j))
        wood = bg.woodland(rgb, w, bytes(int(I >= 20 and J >= 20) for J in range(40) for I in range(40)))
        self.assertEqual([wood[J * 40 + I] for I, J in ((10, 10), (30, 10), (10, 30), (30, 30))], [0, 1, 1, 0])

    def test_bare_ground(self):
        n, at = 40, lambda i, j: j * 40 + i
        slope = [0.5 * (k % n) for k in range(n * n)]
        def run(bump, **kw):
            hs = list(slope)
            for k in bump: hs[k] += 9
            args = {'rocks': set(), 'stone': set(), 'town': set(), 'share': [0] * n * n, **kw}
            return bg.bare_ground(hs, n, *(args[a] for a in ('rocks', 'stone', 'town', 'share')))
        tree = [at(20 + a, 20 + b) for a in (0, 1) for b in (0, 1)]
        self.assertAlmostEqual(run(tree)[tree[0]], slope[tree[0]], delta=1.5)          # a missed tree goes
        self.assertEqual(run(tree, rocks=set(tree))[tree[0]], slope[tree[0]] + 9)      # a mapped rock stays
        roof = [at(15 + a, 20 + b) for a in range(12) for b in range(5)]
        self.assertGreater(run(roof)[at(20, 22)], slope[at(20, 22)] + 7)               # a long bank stays, but not in town
        self.assertAlmostEqual(run(roof, town=set(range(n * n)))[at(20, 22)], slope[at(20, 22)], delta=3)
        self.assertAlmostEqual(run([], share=[1] * n * n)[at(20, 20)], slope[at(20, 20)] - bg.CANOPY_H, delta=0.01)

    def test_hidden_rock(self):
        dsm = [0.0] * (bg.W * bg.H)
        bg.uncover(dsm, 0, 0)
        near = lambda x, y: next(dsm[o] for o in bg.cells([x, y, x + 2, y, x + 2, y + 2, x, y + 2], 0, 0))
        self.assertGreater(near(450, 787) - near(472, 774), 20)  # the old monastery's rock stands over the nuns' building
        self.assertEqual(near(400, 787), 0)                      # nothing else moves
        self.assertEqual(near(280, 1175), 0)                     # Varlaam's outlines reach past the cliff: they only lower
        dsm = [600.0] * (bg.W * bg.H)
        bg.uncover(dsm, 0, 0)
        self.assertGreater(near(280, 1175) - near(280, 1148), 8)  # its garden lies below the summit
        self.assertGreater(near(-166, 1033) - near(-147, 1046), 10)  # St Nicholas hangs down the east side of its rock
        self.assertGreater(near(785, -165) - near(812, -132), 5)  # Holy Trinity's arcade opens a storey below its church
        self.assertGreater(near(1022, -589) - near(1050, -570), 5)  # St Stephen's gate is a storey and a half below its court
        self.assertGreater(near(-20, 1318) - near(24, 1338), 25)  # Great Meteoron's net tower stands on the cliff far below its church


if __name__ == "__main__":
    unittest.main()
