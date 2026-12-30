"""Kiểm tra mô hình vận chuyển và xử lý gián đoạn trong demo bài báo 3."""
import unittest
from math import dist, hypot

from paper3 import (DT, LINKS, PAIRS, TRIALS, WAREHOUSE, astar, baseline, dropout_schedule,
                    fallback, message_round, simulate_paper, visible)


class TransportTests(unittest.TestCase):
    def test_path_around_partitions(self):
        path = astar()
        self.assertEqual(path[0], WAREHOUSE['start'])
        self.assertEqual(path[-1], WAREHOUSE['goal'])
        self.assertFalse(visible(path[0], path[-1]))
        self.assertTrue(all(visible(a, b) for a, b in zip(path, path[1:])))

    def test_forwarding_and_stale_messages(self):
        poses = [(i, 0., 0.) for i in range(3)]
        commands = [(0., 0., 0.)]*3
        caches = [[(0, q, commands[i]) for i, q in enumerate(poses)] for _ in poses]
        for tick, connected in enumerate([True, False, True], 1):
            links = [connected, True, True, True]
            message_round(caches, poses, commands, links, tick)
            # R0 → R1 → R2 mất một bước chuyển tiếp. R1 giữ dấu thời gian khi mất tin.
            self.assertEqual([c[0][0] for c in caches], [[1, 1, 0], [2, 1, 1], [3, 3, 1]][tick-1])

    def test_prediction_holds_command_or_stops(self):
        q = (0., 0., 0.)
        previous = (.12, 0., 0.)
        # Hàng xóm cách 1 m khi nhận tin, tiếp tục tiến lại gần với tốc độ 0,3 m/s.
        cache = [(0, q, previous), (0, (1., 0., 0.), (-.3, 0., 0.)),
                 (0, (0., 2., 0.), (0., 0., 0.))]
        cmd, mode, d = fallback(cache, 0, round(.5/DT), q, previous, .78)
        self.assertEqual((cmd, mode), (previous, 'predict'))
        self.assertAlmostEqual(d, .85)
        cmd, mode, d = fallback(cache, 0, round(1/DT), q, previous, .78)
        self.assertEqual((cmd, mode), ((0., 0., 0.), 'stop'))
        self.assertAlmostEqual(d, .70)

    def test_network_schedules(self):
        for number, (p, duration) in enumerate(TRIALS, 1):
            with self.subTest(number=number):
                schedule = list(dropout_schedule(number, 400))
                self.assertEqual(schedule, list(dropout_schedule(number, 400)))
                self.assertTrue(all(schedule[0]))
                self.assertEqual(any(not all(s) for s in schedule), p > 0)
                if number > 10:  # R1 nhận hoặc từ chối cả hai luồng tin đến cùng lúc.
                    self.assertTrue(all(row[0] == row[3] for row in schedule))
                if p:
                    length = round(duration/DT)
                    for j in range(len(LINKS)):
                        for k in range(1, len(schedule)):
                            if schedule[k-1][j] and not schedule[k][j]:
                                self.assertEqual(k % round(.5/DT), 0)
                                self.assertTrue(all(not s[j] for s in schedule[k:k+length]))

    def test_trial_9_recovers_after_link_loss(self):
        frames = simulate_paper(9)['frames']
        k = next(i for i, f in enumerate(frames) if not f['links'][1])
        self.assertEqual(frames[k]['modes'][2], 'predict')
        self.assertIsNotNone(frames[k]['predicted'][2])
        self.assertEqual(frames[k+round(.5/DT)]['modes'][2], 'pi')

    def test_delivery_clearances_and_error(self):
        for number in range(1, 13):
            with self.subTest(number=number):
                run = simulate_paper(number)
                cfg, stats = run['config'], run['summary']
                frames = run['frames']
                self.assertEqual(run['romi'], number > 10)
                if number in (1, 11):
                    self.assertEqual(baseline(run['romi']), dict(number=number, **stats))
                self.assertEqual(stats['time'], round((len(frames)-1)*DT, 2))
                self.assertLessEqual(dist(frames[-1]['cargo'], cfg['goal']), cfg['tolerance'])
                self.assertEqual(stats['fallback'] > 0, run['trial'][0] > 0)
                self.assertEqual(frames[0]['error'], 0.)
                initial = [dist(frames[0]['p'][i][:2], frames[0]['p'][j][:2]) for i, j in PAIRS]
                for frame in frames:
                    poses = frame['p']
                    distances = [dist(poses[i][:2], poses[j][:2]) for i, j in PAIRS]
                    self.assertGreater(min(distances), 2*cfg['radius'])
                    error = sum(abs(a-b) for a, b in zip(distances, initial))/sum(initial)
                    self.assertAlmostEqual(error, frame['error'], delta=.00005)
                    for x, y, *_ in [*poses, frame['cargo']]:
                        for left, top, right, bottom in cfg['walls']:
                            gap = hypot(max(left-x, 0, x-right), max(top-y, 0, y-bottom))
                            self.assertGreater(gap, cfg['radius'])
                errors = [f['error'] for f in frames[:-1]]
                self.assertAlmostEqual(stats['mean'], sum(errors)/len(errors), places=6)
                self.assertAlmostEqual(stats['peak'], max(errors), places=6)
                self.assertEqual(errors[stats['worst']], max(errors))

    def test_unknown_trial(self):
        for n in [0, 13]:
            with self.assertRaises(ValueError):
                simulate_paper(n)


if __name__ == '__main__':
    unittest.main()
