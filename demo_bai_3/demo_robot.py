"""Minh họa rút gọn theo ý tưởng đồng thuận Laplacian của Liu & Miah.
https://doi.org/10.3390/robotics15010004
Đội hình theo độ lệch và lực đẩy là lựa chọn riêng cho demo.
Cài bằng python3 -m pip install numpy matplotlib rồi chạy python3 demo_robot.py.
"""
from pathlib import Path
import matplotlib.pyplot as plt
import numpy as np

DT = 0.02
TIME = np.arange(601) * DT
GAPS = [(0.4, 1.4), (3., 4.)]
SAFE, TOL = 0.6, 0.05  # mét
OFFSETS = np.array([[-1., 0.], [1., 0.], [0., np.sqrt(3)]])
START = np.array([[1., 0.2], [-1., -0.2], [0., 2.5]])
PAIRS = np.triu_indices(3, 1)


def simulate(outage, repulsion):
    p = START.copy()
    path, error, separation = [], [], []
    for t in TIME:
        path.append(p.copy())
        diff = p[:, None] - p[None, :]
        dist = np.linalg.norm(diff, axis=2)
        separation.append(dist[PAIRS].min())
        q = p - OFFSETS
        dq = q[:, None] - q[None, :]
        error.append(np.linalg.norm(dq[PAIRS], axis=1).max())

        # Khi kết nối, mỗi robot nhận dữ liệu từ hai robot còn lại.
        offline = outage and any(lo <= t < hi for lo, hi in GAPS)
        v = np.zeros_like(p) if offline else -dq.sum(axis=1) / len(p)
        # Giả sử cảm biến cục bộ đo được vị trí tương đối trong 1 m
        # ngay cả khi mất liên lạc. Lực đẩy không bảo đảm an toàn tổng quát.
        if repulsion:
            np.fill_diagonal(dist, np.inf)
            gain = 5 * np.maximum(0, 1 - dist) / np.maximum(dist, 1e-9)
            v += (gain[:, :, None] * diff).sum(axis=1)
        p += DT * v
    return np.array(path), np.array(error), np.array(separation)


def main():
    cases = [(False, True, 'Liên tục, có lực đẩy', '#087e83'),
             (True, False, 'Gián đoạn, không lực đẩy', '#c04429'),
             (True, True, 'Gián đoạn, có lực đẩy', '#4255bd')]
    fig, (xy, err, sep) = plt.subplots(1, 3, figsize=(13, 4.6), layout='constrained')
    for outage, repel, label, color in cases:
        path, error, distance = simulate(outage, repel)
        last = np.flatnonzero(error > TOL)
        idx = last[-1] + 1 if last.size else 0
        settled = f'{TIME[idx]:.2f} s' if idx < len(TIME) else 'chưa hội tụ'
        print(f'{label} | d_min = {distance.min():.3f} m | vào ngưỡng = {settled}')
        style = '--' if not repel else '-'
        err.plot(TIME, error, style, color=color, label=label, lw=2)
        sep.plot(TIME, distance, style, color=color, lw=2)
        if outage and repel:
            for i, track in enumerate(path.transpose(1, 0, 2)):
                line, = xy.plot(*track.T, lw=2, label=f'Robot {i + 1}')
                xy.scatter(*track[0], marker='o', color=line.get_color())
                xy.scatter(*track[-1], marker='X', color=line.get_color(), s=80)
    xy.set(aspect='equal', title='Gián đoạn, có lực đẩy', xlabel='x (m)   •  tròn = đầu, X = cuối', ylabel='y (m)')
    xy.legend(loc='upper left', fontsize=8)
    err.set(title='Sai số đội hình lớn nhất (m)', xlabel='Thời gian (s)')
    err.axhline(TOL, color='#555', ls=':')
    err.legend(fontsize=8)
    sep.set(title='Khoảng cách gần nhất (m)', xlabel='Thời gian (s)')
    sep.axhline(SAFE, color='#555', ls=':', label=f'Ngưỡng {SAFE} m')
    for ax in (err, sep):
        ax.set_xlim(0, TIME[-1])
        ax.set_ylim(bottom=0)
        for i, (lo, hi) in enumerate(GAPS):
            ax.axvspan(lo, hi, color='#e7ae31', alpha=.22,
                       label='Mất liên lạc ở hai ca gián đoạn' if i == 0 else None)
    sep.legend(loc='lower right', fontsize=8)
    for ax in (xy, err, sep):
        ax.grid(alpha=.18)
    fig.savefig(Path(__file__).with_suffix('.png'), dpi=130)
    if plt.get_backend().lower() != 'agg':
        plt.show()


if __name__ == '__main__':
    main()
