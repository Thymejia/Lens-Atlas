#!/usr/bin/env python3
"""成片滚动位移离线校验：裁手机屏幕 → SSD 位移搜索 → 与设计曲线比对
数据源：timing.json（录制时由演示稿结构推导）+ crops.json（各页屏幕稳定态坐标）
用法: python3 verify_scroll.py <video> [页号...]
"""
import sys, json, subprocess, numpy as np

HERE = '/root/.codebuddy/artifact/2f8a7d30-9c21-4f0b-1d8a-b0f48e43f000'
T = json.load(open(f'{HERE}/timing.json'))
C = json.load(open(f'{HERE}/crops.json'))
DUR = T['DUR']
STARTS = [sum(DUR[:i]) / 1000 for i in range(len(DUR))]
ROLL = T['rollPages']
FPS = 10
OFF = 0.35          # 采样起点相对本页起点的偏移，设计曲线需换算

video = sys.argv[1]


def grab(t0, tdur, box):
    x, y, w, h = box
    raw = subprocess.run(
        ['ffmpeg', '-v', 'error', '-ss', str(t0), '-t', str(tdur), '-i', video,
         '-vf', f'crop={w}:{h}:{x}:{y},fps={FPS}', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'],
        capture_output=True).stdout
    n = len(raw) // (w * h)
    return np.frombuffer(raw[:n * w * h], dtype=np.uint8).reshape(n, h, w).astype(np.float32)


def best_shift(a, b, maxs=32):
    best, bs = None, 0
    for d in range(-maxs, maxs + 1):
        if d >= 0:
            aa, bb = a[d:], b[:a.shape[0] - d]
        else:
            aa, bb = a[:a.shape[0] + d], b[-d:]
        if aa.shape[0] < 80:
            continue
        e = float(np.mean((aa - bb) ** 2))
        if best is None or e < best:
            best, bs = e, d
    return bs


def check(page):
    idx = page - 1
    pi = T['pageInfo'][idx]
    sdist, sdur, delay = pi['dist'], pi['dur'], pi['delay']
    t0 = STARTS[idx]
    l, tp, w, h = C[str(page)]
    box = (l + 4, tp + 30, w - 8, h - 52)          # 避开上下 mask 渐变带
    frames = grab(t0 + OFF, min(DUR[idx] / 1000 - 0.5, 0.9 * sdur / 1000 + 2.5), box)
    n = len(frames)
    disp = [0.0]
    for i in range(1, n):
        d = best_shift(frames[i - 1], frames[i])
        disp.append(disp[-1] + (d if abs(d) <= 32 else 0))

    delay_s, dur_s = delay / 1000.0, sdur / 1000.0     # 设计值是毫秒，比较用秒

    def design(t):
        tt = t + OFF
        return 0.0 if tt < delay_s else min(sdist, (tt - delay_s) / (0.9 * dur_s) * sdist)

    print(f'--- 第 {page} 页｜起始 {t0:.1f}s｜距离 {sdist:.0f}px｜滚动段 {0.9*sdur/1000:.1f}s'
          f'｜延迟 {delay/1000:.1f}s｜采样 {n} 帧｜裁剪 {box}')
    print('   时间(s) | 实测 | 设计 | 偏差')
    worst = 0
    for i in range(0, n, max(1, n // 12)):
        t = i / FPS
        e = abs(disp[i] - design(t))
        worst = max(worst, e)
        print(f'   {t:7.2f} | {disp[i]:5.0f} | {design(t):5.0f} | {e:5.0f}')
    tail = disp[-5:]
    stable = max(tail) - min(tail) <= 4
    print(f'   末段位移 {tail[-1]:.0f}px｜最大偏差 {worst:.0f}px ({worst/sdist*100:.1f}%)｜'
          f'{"到底停住 ✓" if stable else "仍在动/有回跳 ✗"}')
    return worst, stable


pages = [int(x) for x in sys.argv[2:]] or ROLL
for pg in pages:
    check(pg)
