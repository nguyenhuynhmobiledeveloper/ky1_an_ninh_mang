import unittest
from math import dist
from simulation import DURATION, FPS, MAX_SPEED, SAFE, TOL, geometry, simulate, network


class SimulationTests(unittest.TestCase):
    def test_graph(self):
        for n in (4, 6, 8, 10):
            p, offsets, edges = geometry(n)
            self.assertEqual(len(p), n)
            self.assertEqual(len(offsets), n)
            self.assertEqual(len(set(map(frozenset, edges))), len(edges))
            self.assertTrue(all(0 <= i < n and 0 <= j < n and i != j for i, j in edges))

    def test_outage_boundaries(self):
        edges = geometry(6)[2]
        for second, target in [(0, 1), (4, None), (8, 3), (12, None), (16, 5), (20, None)]:
            states = network(edges, 6, 0, True, second * FPS)
            self.assertEqual(states, [2 if target in e else 0 for e in edges])

    def test_no_signal(self):
        result = simulate(loss=100, dos=False, safety=False)
        self.assertIsNone(result['summary']['settled'])
        self.assertEqual(result['summary']['availability'], 0)
        self.assertTrue(all(f['p'] == result['frames'][0]['p'] for f in result['frames']))

    def test_reproducibility(self):
        self.assertEqual(simulate(loss=30), simulate(loss=30))

    def test_default_comparison(self):
        protected, plain = simulate(), simulate(safety=False)
        self.assertEqual([f['links'] for f in protected['frames']], [f['links'] for f in plain['frames']])
        self.assertLess(plain['summary']['minimum'], SAFE)
        self.assertGreater(protected['summary']['minimum'], SAFE)
        self.assertEqual(len(protected['frames']), DURATION * FPS + 1)
        for run in [protected, plain, simulate(dos=False)]:
            settled = run['summary']['settled']
            self.assertIsNotNone(settled)
            self.assertEqual(max(f['t'] for f in run['frames'] if f['error'] > TOL), round(settled-1/FPS, 2))
            for a, b in zip(run['frames'], run['frames'][1:]):
                for start, end in zip(a['p'], b['p']):
                    self.assertLessEqual(dist(start, end), MAX_SPEED/FPS + .00002)

    def test_invalid_settings(self):
        for args in ((5, 0), (6, -1), (6, 101)):
            with self.assertRaises(ValueError):
                simulate(*args)


if __name__ == "__main__":
    unittest.main()
