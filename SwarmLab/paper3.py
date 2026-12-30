"""Mô phỏng 2D theo Liu & Miah, Robotics 15(1), 4, DOI 10.3390/robotics15010004.

Các đại lượng đo trong simulate_paper() hoàn toàn độc lập với hai bảng số liệu
công bố. Trục x sang phải, y hướng xuống. Đơn vị m, s và rad.
"""
from bisect import bisect_right
from functools import lru_cache
from heapq import heappop, heappush
from math import atan2, cos, dist, hypot, pi, sin
from random import Random

DT = 0.05
LINKS = ((0, 1), (1, 2), (2, 0), (2, 1))  # Hình 3c, nguồn -> đích
PAIRS = ((0, 1), (0, 2), (1, 2))
TRIALS = [(0, 0)] + [(p, t) for p in (10, 15, 20) for t in (.1, .5, 1.)]
TRIALS += [(0, 0), (20, .5)]  # Hai cấu hình thử nghiệm Romi của mục 7.
# Bảng 4 và 5, dữ liệu tham chiếu CC BY 4.0: t_f, e trung bình, e cực đại.
PUBLISHED = (
    (143.85, .055, .070), (143.90, .055, .069), (143.90, .055, .071),
    (143.95, .056, .075), (143.80, .055, .071), (144.00, .056, .071),
    (143.95, .059, .082), (143.85, .056, .072), (144.10, .056, .078),
    (145.50, .064, .099), (54.90, .069, .046), (56.20, .074, .132)
)
# Kích thước ước lệ từ bố cục Hình 8, xoay 90 độ cho màn hình ngang.
WALLS = ((0, 6.30, 4.6, 6.48), (4.42, .62, 4.6, 6.48),
         (4.42, .62, 15.4, .8), (15.22, .62, 15.4, 9.4),
         (0, 9.22, 8.25, 9.4), (8.07, 3.9, 8.25, 9.4),
         (8.07, 3.9, 9.55, 4.08), (9.37, 3.9, 9.55, 9.4))
WAREHOUSE = dict(size=(16., 10.), walls=WALLS, start=(1., 7.9), goal=(12.3, 7.7),
                 lead=1., half=.57, radius=.28, eps=.78, speed=.13, tolerance=.045)
TRACK = dict(size=(3.65, 2.15), walls=((1.52, 1.23, 2.05, 1.31),),
             start=(.30, 1.47), goal=(2.82, 1.47),
             lead=.46, half=.20, radius=.075, eps=.23, speed=.057, tolerance=.02)


def free(x, y):
    """Dành chỗ cho robot trinh sát phía trước và hai robot chở hàng hai bên."""
    if not (.5 <= x <= 14.6 and 1. <= y <= 9.):
        return False
    # Biên đội hình tính từ tâm hàng, có cộng khoảng dự phòng.
    return not any(left-1.52 <= x <= right+.52 and top-1.04 <= y <= bottom+1.04
                   for left, top, right, bottom in WALLS)


def visible(a, b):
    steps = int(dist(a, b)/.025)+1
    return all(free(a[0]+(b[0]-a[0])*k/steps, a[1]+(b[1]-a[1])*k/steps)
               for k in range(steps+1))


@lru_cache(maxsize=1)
def astar():
    """A* trên lưới 8 hướng, chi phí tích lũy và ước lượng Euclid."""
    def cell(p):
        return tuple(round(v*10) for v in p)

    def point(c):
        return c[0]/10, c[1]/10

    start, end = cell(WAREHOUSE['start']), cell(WAREHOUSE['goal'])
    queue = [(dist(start, end), 0., start)]
    costs, previous = {start: 0.}, {start: None}
    directions = [(x, y) for x in (-1, 0, 1) for y in (-1, 0, 1) if x or y]
    while queue:
        _, cost, node = heappop(queue)
        if cost > costs[node]:
            continue
        if node == end:
            break
        x, y = node
        for dx, dy in directions:
            dest = x+dx, y+dy
            candidate = cost+hypot(dx, dy)
            if candidate >= costs.get(dest, float('inf')) or not free(*point(dest)):
                continue
            if dx and dy and not (free((x+dx)/10, y/10) and free(x/10, (y+dy)/10)):
                continue
            costs[dest], previous[dest] = candidate, node
            heappush(queue, (candidate+dist(dest, end), candidate, dest))
    if end not in previous:
        raise RuntimeError("Không có đường đủ rộng cho đội hình.")
    path = []
    while node is not None:
        path.append(point(node))
        node = previous[node]
    path.reverse()
    # Chỉ bỏ các điểm trung gian khi đoạn thẳng vẫn đủ khoảng trống.
    out, pos = [path[0]], 0
    while pos < len(path)-1:
        pos = next(j for j in range(len(path)-1, pos, -1) if visible(out[-1], path[j]))
        out.append(path[pos])
    return tuple(out)


def line_track():
    # Đường dẫn định trước vòng qua vật cản, phỏng theo Hình 10b và 12.
    return [(.30+2.52*k/100, 1.47-.83*sin(pi*min(1., k/40, (100-k)/38)/2)**2) for k in range(101)]


def angle(theta):
    return (theta+pi) % (2*pi) - pi


def clamp(v, limit):
    return max(-limit, min(limit, v))


def interpolate(route, lengths, travel):
    i = min(bisect_right(lengths, travel)-1, len(route)-2)
    a, b = route[i:i+2]
    t = min(1., (travel-lengths[i])/(lengths[i+1]-lengths[i]))
    return (a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, atan2(b[1]-a[1], b[0]-a[0]))


def advance(q, velocity, elapsed=DT):
    return (q[0]+velocity[0]*elapsed, q[1]+velocity[1]*elapsed, angle(q[2]+velocity[2]*elapsed))


def drive(q, desired, romi):
    """Đổi vận tốc thành tốc độ bánh, rồi suy ngược vận tốc từ encoder lý tưởng."""
    vx, vy, w = desired
    c, s = cos(q[2]), sin(q[2])
    if romi:
        # Bám hướng của vận tốc yêu cầu trên đế vi sai.
        speed = hypot(vx, vy)
        turn = angle(atan2(vy, vx)-q[2]) if speed > .002 else 0.
        v, omega = min(.16, speed)*max(0., cos(turn)), clamp(6*turn, 3.)
        radius, axle = .035, .14
        left, right = (v-omega*axle/2)/radius, (v+omega*axle/2)/radius
        v = radius*(left+right)/2
        return v*c, v*s, radius*(right-left)/axle
    # Mecanum (5), (6), thành phần ngang và dọc theo hệ trục thân xe.
    scale = .36/max(.36, hypot(vx, vy))
    x, y = (-s*vx+c*vy)*scale, (c*vx+s*vy)*scale
    r, arm = .048, .38
    rot = clamp(w, 2.)*arm
    fl, fr = (-x+y-rot)/r, (x+y+rot)/r
    bl, br = (x+y-rot)/r, (-x+y+rot)/r
    x = r*(-fl+fr+bl-br)/4
    y = r*(fl+fr+bl+br)/4
    return c*y-s*x, s*y+c*x, r*(-fl+fr-bl+br)/(4*arm)


def message_round(caches, poses, commands, links, tick):
    """Một bước nhảy mỗi chu kỳ. Chỉ ghi đè khi bản tin có dấu thời gian mới hơn."""
    for i, cache in enumerate(caches):
        cache[i] = (tick, poses[i], commands[i])
    packets = [cache.copy() for cache in caches]
    for (src, dst), up in zip(LINKS, links):
        if up:
            for j, packet in enumerate(packets[src]):
                if packet[0] > caches[dst][j][0]:
                    caches[dst][j] = packet


def dropout_schedule(number, ticks):
    p, duration = TRIALS[number-1]
    ticks_down = round(duration/DT)
    rng = Random(42)
    until = [0]*len(LINKS)
    for tick in range(ticks):
        # Trao đổi trạng thái ban đầu trước lần xét ngắt đầu tiên ở giây 0,5.
        if tick and tick % round(.5/DT) == 0:
            draws = [rng.random() for _ in LINKS]
            for j, (_, dst) in enumerate(LINKS):
                draw = draws[dst] if number > 10 else draws[j]
                if draw < p/100 and tick >= until[j]:
                    until[j] = tick+ticks_down
        yield tuple(tick >= stop for stop in until)


def fallback(cache, i, tick, pose, previous, epsilon):
    """Thuật toán 1. Bản tin cũ chỉ được dùng để dự đoán và kiểm tra an toàn."""
    nearest = float('inf')
    for j, (stamp, last, speed) in enumerate(cache):
        if i != j:
            estimate = advance(last, speed, (tick-stamp)*DT)
            nearest = min(nearest, dist(estimate[:2], pose[:2]))
    if nearest < epsilon:
        return (0., 0., 0.), 'stop', nearest
    return previous, 'predict', nearest


def control(i, cache, tick, incoming, previous, integral, scout_ref, offsets, cfg, romi):
    q = cache[i][1]
    stamp, scout, speed = cache[0]
    # R2 nhận dữ liệu R0 qua R1. Cho phép trễ chuyển tiếp một bước.
    if not incoming or tick-stamp > (1 if i == 2 else 0):
        if romi:
            # Giữ tốc độ hai bánh. Vận tốc tịnh tiến luôn dọc theo trục xe.
            v = hypot(*previous[:2])
            previous = v*cos(q[2]), v*sin(q[2]), previous[2]
        return fallback(cache, i, tick, q, previous, cfg['eps'])
    if i == 0:
        ref = scout_ref
    else:
        x, y, theta = advance(scout, speed, (tick-stamp)*DT)
        ref = x+offsets[i][0], y+offsets[i][1], theta
    delta = (ref[0]-q[0], ref[1]-q[1], angle(ref[2]-q[2]))
    desired = []
    for j, e in enumerate(delta):
        integral[j] = clamp(integral[j]+e*DT, .30)
        kp, ki = (3., .06) if j == 2 else (.88, .009)
        desired.append(kp*e+ki*integral[j])
    return drive(q, desired, romi), 'pi', None


def formation(poses, desired):
    errors = [abs(dist(poses[i][:2], poses[j][:2])-d) for (i, j), d in zip(PAIRS, desired)]
    return errors, sum(errors)/sum(desired)


def simulate_paper(number=9):
    if number not in range(1, 13):
        raise ValueError('Số thí nghiệm phải từ 1 đến 12.')
    romi = number > 10
    cfg, route = (TRACK, line_track()) if romi else (WAREHOUSE, astar())
    lengths = [0.]
    for a, b in zip(route, route[1:]):
        lengths.append(lengths[-1]+dist(a, b))
    lead, half = cfg['lead'], cfg['half']
    offsets = [(0., 0.), (-lead, -half), (-lead, half)]
    poses = [(route[0][0]+lead+x, route[0][1]+y, 0.) for x, y in offsets]
    desired = [dist(offsets[i], offsets[j]) for i, j in PAIRS]
    commands = [(0., 0., 0.)]*3
    initial = [(0, q, commands[i]) for i, q in enumerate(poses)]
    caches = [initial.copy() for _ in poses]
    integrals = [[0., 0., 0.] for _ in poses]
    travel, frames, errors = 0., [], []
    limit = round((lengths[-1]/cfg['speed']+45)/DT)
    finished = False
    for tick, links in enumerate(dropout_schedule(number, limit)):
        message_round(caches, poses, commands, links, tick)
        x, y, theta = interpolate(route, lengths, travel)
        ref = (x+lead, y, theta)
        step = [control(i, caches[i], tick, any(ok and dst == i for (_, dst), ok in zip(LINKS, links)),
                        commands[i], integrals[i], ref, offsets, cfg, romi) for i in range(3)]
        commands, modes, predicted = zip(*step)
        cargo = [(poses[1][j]+poses[2][j])/2 for j in (0, 1)]
        pairs, error = formation(poses, desired)
        errors.append(error)
        frames.append(dict(p=[[round(v, 5) for v in q] for q in poses], links=links, modes=modes,
                           predicted=[round(d, 6) if d is not None else None for d in predicted],
                           cargo=[round(v, 5) for v in cargo], pair=[round(v, 6) for v in pairs],
                           error=round(error, 6)))
        if dist(cargo, cfg['goal']) <= cfg['tolerance']:
            finished = True
            break
        poses = [advance(q, command) for q, command in zip(poses, commands)]
        if modes[0] != 'stop' and dist(poses[0][:2], ref[:2]) < .35:
            travel = min(lengths[-1], travel+cfg['speed']*DT)
    # Tính trên K mẫu trước khi đến đích, điểm cuối dùng để hiển thị.
    samples = errors[:-1]
    stats = dict(time=round(tick*DT, 2) if finished else None,
                 mean=sum(samples)/len(samples), peak=max(samples),
                 worst=samples.index(max(samples)),
                 fallback=sum('predict' in f['modes'] or 'stop' in f['modes'] for f in frames[:-1])*DT,
                 stops=sum('stop' in f['modes'] for f in frames[:-1])*DT)
    return dict(number=number, romi=romi, dt=DT, config=cfg, path=route, targets=desired, edges=LINKS,
                trial=TRIALS[number-1], frames=frames, summary=stats)


@lru_cache(maxsize=2)
def baseline(romi):
    """Lượt đối chứng cùng loại robot, luôn có kết nối."""
    number = 11 if romi else 1
    return dict(number=number, **simulate_paper(number)['summary'])


@lru_cache(maxsize=1)
def experiments():
    return [dict(number=k, trial=trial, published=PUBLISHED[k-1], summary=simulate_paper(k)['summary'])
            for k, trial in enumerate(TRIALS, 1)]
