"""
Tách font viết tay thành từng nét bút (đường tâm + độ dày) để trang chào NFC viết ra từng nét.
Kết quả: src/data/greetingHandwriting.json. Chỉ chạy lại khi đổi font hoặc thêm ký tự.

  pip install fonttools scikit-image numpy scipy
  python scripts/build-handwriting-strokes.py MoonDance-Regular.ttf

Font Moon Dance (SIL OFL): https://github.com/google/fonts/tree/main/ofl/moondance
"""
import json
import math
import sys
import unicodedata
from multiprocessing import Pool
from pathlib import Path

import numpy as np
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from scipy import ndimage
from skimage.draw import polygon2mask
from skimage.measure import approximate_polygon
from skimage.morphology import skeletonize

OUT = Path(__file__).resolve().parent.parent / 'src/data/greetingHandwriting.json'
EM = 1000  # mọi toạ độ trong JSON quy về em 1000
PX = 0.5   # điểm ảnh trên mỗi đơn vị em khi tìm đường tâm
PAD = 8

vowels = 'aăâeêioôơuưy'
CHARS = set(map(chr, range(0x21, 0x7F))) | set('đĐ’‘“”–—…·')
CHARS |= {chr(c) for c in range(0xC0, 0x100) if chr(c).isalpha()}
for v in vowels:
    for tone in ('', '\u0300', '\u0301', '\u0303', '\u0309', '\u0323'):
        for ch in (v, v.upper()):
            CHARS.add(unicodedata.normalize('NFC', ch + tone))


def flatten(rec):
    """Đường viền → danh sách đa giác."""
    polys, cur = [], []
    for op, pts in rec:
        if op == 'moveTo':
            cur = [pts[0]]
        elif op == 'lineTo':
            cur.append(pts[0])
        elif op == 'curveTo':
            p0 = cur[-1]
            for t in np.linspace(0, 1, 13)[1:]:
                u = 1 - t
                cur.append(tuple(u**3 * p0[k] + 3 * u * u * t * pts[0][k] + 3 * u * t * t * pts[1][k] + t**3 * pts[2][k] for k in (0, 1)))
        elif op == 'qCurveTo':
            p0, off, end = cur[-1], list(pts[:-1]), pts[-1]
            segs = [(off[i], ((off[i][0] + off[i + 1][0]) / 2, (off[i][1] + off[i + 1][1]) / 2) if i < len(off) - 1 else end) for i in range(len(off))]
            for c, e in segs or [(end, end)]:
                for t in np.linspace(0, 1, 9)[1:]:
                    u = 1 - t
                    cur.append(tuple(u * u * p0[k] + 2 * u * t * c[k] + t * t * e[k] for k in (0, 1)))
                p0 = e
        elif op in ('closePath', 'endPath') and len(cur) > 2:
            polys.append(cur)
            cur = []
    return polys


def raster(polys):
    pts = np.array([p for poly in polys for p in poly])
    x0, y0 = pts[:, 0].min() - PAD / PX, pts[:, 1].max() + PAD / PX
    w = int((pts[:, 0].max() - x0) * PX) + PAD + 1
    h = int((y0 - pts[:, 1].min()) * PX) + PAD + 1
    wind = np.zeros((h, w), int)  # quy tắc nonzero: các nét chồng nhau vẫn liền
    for poly in polys:
        rc = np.array([((y0 - y) * PX, (x - x0) * PX) for x, y in poly])
        area = np.sum(rc[:, 1] * np.roll(rc[:, 0], -1) - rc[:, 0] * np.roll(rc[:, 1], -1))
        wind += polygon2mask((h, w), rc) * (1 if area > 0 else -1)
    return wind != 0, x0, y0


def neighbours(p, S):
    r, c = p
    out = [(r + dr, c + dc) for dr, dc in ((0, 1), (1, 0), (0, -1), (-1, 0)) if (r + dr, c + dc) in S]
    for dr, dc in ((1, 1), (1, -1), (-1, 1), (-1, -1)):
        q = (r + dr, c + dc)
        if q in S and (r + dr, c) not in S and (r, c + dc) not in S:
            out.append(q)
    return out


def trace(comp, dist, base):
    """Một mảng mực liền → các nét bút: đi từ đầu nét trái-trên, tới ngã rẽ thì đi tiếp hướng thẳng nhất."""
    S = set(zip(*np.nonzero(skeletonize(comp))))
    if not S:
        return []
    nb = {p: neighbours(p, S) for p in S}
    # bỏ các gai ngắn do độ dày nét tạo ra
    for p in [p for p in S if len(nb[p]) == 1]:
        path, prev = [p], None
        while len(path) < 200:
            nxt = [q for q in nb[path[-1]] if q != prev and q in S]
            if len(nxt) != 1:
                break
            prev = path[-1]
            path.append(nxt[0])
        if len(nb[path[-1]]) > 2 and len(path) < dist[path[-1]] * 1.6 + 2:
            S -= set(path[:-1])
    nb = {p: neighbours(p, S) for p in S}
    used, strokes = set(), []
    edge = lambda a, b: (a, b) if a < b else (b, a)
    free = lambda p: [q for q in nb[p] if edge(p, q) not in used]
    while True:
        open_pts = [p for p in S if free(p)]
        if not open_pts:
            break
        ends = [p for p in open_pts if len(free(p)) % 2 == 1] or open_pts
        start = min(ends, key=lambda p: p[1] + 0.55 * p[0])
        path = [start]
        while True:
            cand = free(path[-1])
            if not cand:
                break
            if len(cand) > 1 and len(path) > 1:
                back = path[max(0, len(path) - 9)]
                d = (path[-1][0] - back[0], path[-1][1] - back[1])

                def straight(q):
                    end, prev = q, path[-1]
                    for _ in range(8):
                        n = [k for k in nb[end] if k != prev and edge(end, k) not in used]
                        if not n:
                            break
                        prev, end = end, n[0]
                    e = (end[0] - path[-1][0], end[1] - path[-1][1])
                    return (d[0] * e[0] + d[1] * e[1]) / (math.hypot(*d) * math.hypot(*e) + 1e-6)
                nxt = max(cand, key=straight)
            else:
                nxt = cand[0]
            used.add(edge(path[-1], nxt))
            path.append(nxt)
        if len(path) > 3 or not strokes:
            strokes.append(path)
    if not strokes:
        return [[next(iter(S))]]
    # như người viết: kéo từ trên xuống (trừ N, M, A, Z), nét trái-trên trước
    height = max(p[0] for p in S) - min(p[0] for p in S)
    if base not in 'NMAZz/':
        strokes = [s[::-1] if s[0][0] - s[-1][0] > 0.35 * height else s for s in strokes]
    return sorted(strokes, key=lambda s: s[0][0] + s[0][1])


def load(path):
    global font, gs, cmap
    font = TTFont(path)
    gs, cmap = font.getGlyphSet(), font.getBestCmap()


def glyph(ch):
    k = EM / font['head'].unitsPerEm
    name = cmap[ord(ch)]
    svg = SVGPathPen(gs, ntos=lambda v: str(round(v)))
    gs[name].draw(TransformPen(svg, (k, 0, 0, -k, 0, 0)))
    rec = DecomposingRecordingPen(gs)
    gs[name].draw(TransformPen(rec, (k, 0, 0, k, 0, 0)))
    mask, x0, y0 = raster(flatten(rec.value))
    dist = ndimage.distance_transform_edt(mask)
    labels, n = ndimage.label(mask, np.ones((3, 3)))
    sizes = ndimage.sum(mask, labels, range(1, n + 1))
    # thân chữ trước, dấu sau (từ trái sang)
    main = int(np.argmax(sizes)) + 1
    order = [main] + sorted((i for i in range(1, n + 1) if i != main), key=lambda i: np.nonzero(labels == i)[1].min())
    strokes = []
    for i in order:
        if sizes[i - 1] < 6:
            continue
        for path in trace(labels == i, dist, unicodedata.normalize('NFD', ch)[0]):
            pts = np.array(path, float)
            if len(pts) > 6:
                sm = ndimage.uniform_filter1d(pts, 5, axis=0, mode='nearest')
                sm[0], sm[-1] = pts[0], pts[-1]
                pts = sm
            keep = approximate_polygon(pts, 0.8) if len(pts) > 2 else pts
            flat = []
            for r, c in keep:
                rad = dist[min(dist.shape[0] - 1, round(r)), min(dist.shape[1] - 1, round(c))]
                flat += [round((c + 0.5) / PX + x0), round((r + 0.5) / PX - y0), round(rad / PX * 2)]
            strokes.append(flat)
    return {'w': round(font['hmtx'][name][0] * k), 'd': svg.getCommands(), 's': strokes}


def main():
    load(sys.argv[1])
    chars = [ch for ch in sorted(CHARS) if ord(ch) in cmap]
    with Pool(initializer=load, initargs=(sys.argv[1],)) as pool:
        glyphs = dict(zip(chars, pool.map(glyph, chars)))
    missing = ''.join(sorted(c for c in CHARS if ord(c) not in cmap))
    k = EM / font['head'].unitsPerEm
    data = {'space': round(font['hmtx'][cmap[32]][0] * k), 'ascent': round(font['hhea'].ascent * k),
            'descent': round(-font['hhea'].descent * k), 'glyphs': glyphs}
    assert all(g['s'] for g in glyphs.values()), 'có chữ không tách được nét'
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(len(glyphs), 'chữ,', OUT.stat().st_size // 1024, 'KB, font thiếu:', missing or 'không')


if __name__ == '__main__':
    main()
