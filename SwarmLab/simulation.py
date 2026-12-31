"""Đồng thuận đội hình trên đồ thị vô hướng chuyển mạch, đơn vị m và s."""
from math import cos, sin, pi, hypot, radians # Tính toán lượng giác , toạ độ và khoảng cách 
from random import Random # Mô phỏng hiện tượng mất gói tin ngẫu nhiên

FPS, DURATION = 20, 24
SUBSTEPS = 2
DT = 1 / (FPS * SUBSTEPS)
SAFE, SENSE, TOL = 0.80, 1.25, 0.10
MAX_SPEED, K, REPULSION = 1.25, 0.22, 3.5
WINDOWS = ((0, 4), (8, 12), (16, 20))
SEED = 42

### File tính toán - Thuật toán đồng thuận - Mô phỏng - tính toán các chỉ số đánh giá

def geometry(n):
    """Chuẩn bị ba dữ liệu ban đầu cho n robot.

    start là vị trí xuất phát, offsets là vị trí được giao so với tâm đội hình.
    Mỗi cặp (i, j) trong danh sách liên kết cho biết hai robot có thể trao đổi
    trực tiếp khi mạng hoạt động bình thường. Chỉ số 0 ứng với R1.
    """
    angles = [(i - 1) * 2 * pi / n - pi / 3 for i in range(n)]
    if n == 6:
        start = [(-2.9, -2.15), (2.25, -2.45), (5.3, .15),
                 (2.85, 2.25), (-2.10, 2.45), (-5.35, -.25)]
    else:
        start = [(5.3 * cos(a), 2.45 * sin(a)) for a in angles]
    # Điều khiển đội hình (Formation Control).
    # Mỗi robot có một vị trí r_i trên đường tròn bán kính 2,32 m tính từ tâm chung. 
    # Các góc cách đều tạo thành đa giác đều, còn vị trí tâm chung có thể thay đổi.
    # Tâm ảo của robot i là p_i - r_i. Khi các tâm trùng nhau, đội hình đã đúng.
    offsets = [(2.32 * cos(a + radians(139)), 2.32 * sin(a + radians(139))) for a in angles]
    # Lý thuyết đồ thị (Graph Theory). Mỗi robot là một đỉnh, mỗi cặp (i, j)
    # là một cạnh liên lạc hai chiều. ring nối thành vòng kín, chords thêm
    # đường nối tắt để một số robot trao đổi trực tiếp với nhau.
    ring = [(i, (i + 1) % n) for i in range(n)]
    chords = [(i, (i + 2) % n) for i in range(0, n, 2)]
    return start, offsets, ring + (chords[:1] if n == 4 else chords)


def outage(t):
    """Tìm đợt DoS tại giây t, trả về chỉ số từ 0 hoặc None nếu ngoài lịch.

    Ví dụ, đợt đầu tính từ giây 0 đến trước giây 4. Đúng giây 4, đợt này đã kết thúc.
    """
    return next((k for k, (a, b) in enumerate(WINDOWS) if a <= t < b), None)


def network(edges, n, loss, dos, tick):
    """Xác định trạng thái từng liên kết tại mẫu số tick, tức giây tick / FPS.

    Kết quả giữ nguyên thứ tự của edges. Mã 0 là liên lạc được, 1 là mất gói
    ngẫu nhiên, 2 là bị chặn do DoS. Chỉ liên kết có mã 0 góp phần vào đồng thuận.
    """
    # Mất gói ngẫu nhiên (Random Packet Loss). 
    # Mỗi cạnh được lấy mẫu với xác suất mất gói loss/100. 
    # Dùng lại cùng seed trong mỗi khoảng 0,5 s để giữ nguyên trạng thái các cạnh và tái lập kết quả khi chạy lại.
    rng = Random(SEED + tick // (FPS // 2))
    # Từ chối dịch vụ (DoS). 
    # Trong từng khoảng WINDOWS, cô lập một robot bằng cách đánh dấu mọi cạnh đi qua nó là 2, ưu tiên hơn trạng thái mất gói.
    # Với 6 robot, các chỉ số 1, 3, 5 lần lượt tương ứng với R2, R4, R6.
    block = outage(tick / FPS) if dos else None
    target = (2 * block + 1) % n if block is not None else None
    states = []
    for edge in edges:
        dropout = rng.random() < loss / 100
        states.append(2 if target in edge else int(dropout))
    return states


def evaluate(p, offsets, edges, states, safety):
    """Tính vận tốc và hai chỉ số tại vị trí hiện tại, trước khi robot di chuyển.

    Trả về vận tốc từng robot (m/s), sai số đồng thuận (m) và khoảng cách
    gần nhất (m). Sai số đo giữa hai tâm ảo xa nhau nhất, còn khoảng cách
    an toàn được kiểm tra giữa hai robot thật sự ở gần nhau nhất trong mô hình.
    """
    n = len(p)
    # Đồng thuận phân tán (Distributed Consensus). 
    # Mỗi robot tự suy ra tâm q_i từ vị trí thực p_i và độ lệch r_i. 
    # Robot điều chỉnh theo tâm của các hàng xóm còn liên lạc để cả nhóm thống nhất tâm và giữ đội hình.
    q = [(x - a, y - b) for (x, y), (a, b) in zip(p, offsets)]
    v = [[0., 0.] for _ in p]

    def add_pair(i, j, x, y):
        """Cộng (x, y) vào vận tốc của i và trừ cùng lượng đó khỏi vận tốc của j.

        Hai robot điều chỉnh theo hai hướng ngược nhau. Cả bước đồng thuận
        và bước đẩy hai robot ra xa đều dùng phép cập nhật này trên danh sách v.
        """
        v[i][0] += x
        v[i][1] += y
        v[j][0] -= x
        v[j][1] -= y

    # Ma trận Laplacian L(t) = D(t) - A(t), với A là ma trận kề và D là ma trận đường chéo chứa số hàng xóm đang kết nối của từng robot.
    # Mỗi cạnh đóng góp K(q_j - q_i) cho i và lượng đối dấu cho j.
    # Tổng các đóng góp bằng -K L(t) q, nên không cần tạo ma trận trong bộ nhớ.
    for (i, j), state in zip(edges, states):
        if state == 0:
            add_pair(i, j, K * (q[j][0] - q[i][0]), K * (q[j][1] - q[i][1]))

    err, nearest = 0., float('inf')
    for i, (x, y) in enumerate(p):
        for j in range(i):
            err = max(err, hypot(q[i][0] - q[j][0], q[i][1] - q[j][1]))
            dx, dy = x - p[j][0], y - p[j][1]
            d = hypot(dx, dy)
            nearest = min(nearest, d)
            # Lực đẩy nhân tạo (Artificial Repulsive Force).
            # Khi d < 1,25 m, thêm vận tốc ngược chiều cho hai robot để chúng tách ra trước ngưỡng an toàn 0,80 m.
            # Càng gần, lực đẩy càng mạnh. Nếu d = 0, chọn trục x làm hướng tách để tránh chia cho 0.
            # Cảm biến tương đối vẫn hoạt động khi mất liên lạc vô tuyến.
            if safety and d < SENSE:
                gain = REPULSION * (SENSE - d)
                add_pair(i, j, gain * dx / d if d else gain, gain * dy / d if d else 0)
    for i, (vx, vy) in enumerate(v):
        scale = MAX_SPEED / max(MAX_SPEED, hypot(vx, vy))
        v[i] = (vx * scale, vy * scale)
    return v, err, nearest


def simulate(n=6, loss=0, dos=True, safety=True):
    """Chạy trọn một lượt với n robot, tỷ lệ mất gói loss (%) và hai tùy chọn.

    dos bật lịch ngắt liên lạc, safety bật tránh va chạm. Giao diện dùng frames
    để phát lại từng thời điểm và summary để so sánh kết quả giữa các lượt.
    """
    if n not in (4, 6, 8, 10) or not 0 <= loss <= 100:
        raise ValueError("Cần 4, 6, 8 hoặc 10 robot và tỷ lệ mất gói từ 0 đến 100.")
    p, offsets, edges = geometry(n)
    frames = []
    for tick in range(DURATION * FPS + 1):
        # Đồ thị chuyển mạch (Switching Topology). 
        # Danh sách cạnh cố định, nhưng mỗi thời điểm chỉ các cạnh có trạng thái 0 tham gia đồng thuận.
        # Khi liên kết mất hoặc phục hồi, tập hàng xóm và L(t) thay đổi theo.
        states = network(edges, n, loss, dos, tick)
        for step in range(SUBSTEPS):
            v, err, d = evaluate(p, offsets, edges, states, safety)
            if step == 0:
                frames.append(dict(t=tick / FPS, p=[[round(x, 5), round(y, 5)] for x, y in p],
                                   links=states, error=round(err, 5), distance=round(d, 5)))
            # Euler tiến (Forward Euler). Dùng vận tốc hiện tại để ước tính vị trí kế tiếp của mọi robot theo p(t + DT) = p(t) + DT * v(t).
            # Hai bước 0,025 s giữa các mẫu cho phép tính lại vận tốc giữa chừng.
            p = [(x + DT * vx, y + DT * vy) for (x, y), (vx, vy) in zip(p, v)]
    # Mốc hội tụ là mẫu ngay sau lần cuối sai số vượt ngưỡng. Nếu mẫu cuối
    # vẫn vượt ngưỡng thì lượt này chưa hội tụ và settled nhận giá trị None.
    last = max((k for k, f in enumerate(frames) if f['error'] > TOL), default=-1)
    # Mẫu cuối chỉ đánh dấu thời điểm kết thúc, nên không cộng thêm thời gian
    # khi tính số giây vi phạm (unsafe) và tỷ lệ liên kết hoạt động (availability).
    summary = dict(minimum=min(f['distance'] for f in frames),
                   settled=frames[last + 1]['t'] if last + 1 < len(frames) else None,
                   final=frames[-1]['error'],
                   unsafe=sum(f['distance'] < SAFE for f in frames[:-1]) / FPS,
                   availability=sum(f['links'].count(0) for f in frames[:-1]) /
                   (len(edges) * (len(frames) - 1)))
    return dict(frames=frames, summary=summary, edges=edges, duration=DURATION, fps=FPS,
                safe=SAFE, sense=SENSE, tol=TOL, windows=WINDOWS if dos else [], n=n, loss=loss,
                dos=dos, safety=safety)
