"""Head, eyes, lashes, brows and mouth. Inside this file x and y are in millimetres from the middle of the chin."""
import numpy as np
from geo import *
from body import CHIN
from scipy.spatial import Delaunay
HEAD = np.array([[11, 2, 77, 66, 74, 2], [13.5, 13, 81.5, 48, 66, 2.05], [19, 25, 83.5, 24, 52, 2.15], [30, 38.5, 83.5, -8, 32, 2.25], [44, 51, 83, -40, 15, 2.4], [62, 60.5, 82, -68, 5, 2.5], [85, 67.5, 81.5, -86, 0, 2.55], [110, 72, 85, -96, -4, 2.45], [140, 75, 87, -100, -8, 2.3], [170, 72, 77, -94, -8, 2.1], [200, 56, 53, -73, -8, 2], [218, 30, 20, -42, -8, 2], [225, 2, -6, -11, -8, 2]], float)
EX, EY = 34.5, 84.; MY = 37.5
def skull(y, a, off=0.):
    """A point of the head at height y, turned a from the front, off mm above the skin. Metres out."""
    y, a = np.broadcast_arrays(np.asarray(y, float), np.asarray(a, float)); w, f, b, m, sq = np.moveaxis(table(HEAD, y), -1, 0); s, c = np.sin(a), np.cos(a); e = 2 / sq; p = lambda q: np.sign(q) * np.abs(q) ** e; k = np.where(c > 0, f - m, m - b)
    o = np.stack([p(s) * w, y, m + p(c) * k], -1); n = unit(np.stack([s, np.clip((y - 105) / 120, -1, 1) ** 3 * 1.2, c], -1)); return (o + n * np.asarray(off)[..., None]) * .001 + A(0, CHIN, 0)
def relief(x, y):
    """Nose, lips and the hollow of the eyes on the front of the face."""
    n = 10.5 * np.exp(-(x / 5.2) ** 2) * np.where(y < 56, np.exp(-((y - 56) / 3.2) ** 2), np.clip(1 - (y - 56) / 36, 0, 1) ** 1.6) + 1.2 * np.exp(-(x / 9) ** 2) * np.exp(-((y - 56) / 6) ** 2)
    l = 1.5 * np.exp(-(x / 8.5) ** 2 - ((y - MY - 3.0) / 2.6) ** 2) + 1.9 * np.exp(-(x / 7.5) ** 2 - ((y - MY + 3.4) / 2.9) ** 2) - .9 * np.exp(-(x / 10) ** 2 - ((y - MY) / 1.3) ** 2) - .7 * np.exp(-((np.abs(x) - 12) / 2.6) ** 2 - ((y - MY - .6) / 2.4) ** 2)
    e = -1.5 * np.exp(-((np.abs(x) - 20) / 9) ** 2 - ((y - 92) / 12) ** 2); return n + l + e
def surf(x, y):
    """Depth of the front of the face, in mm."""
    w, f, b, m, sq = np.moveaxis(table(HEAD, y), -1, 0); k = np.clip(np.abs(x) / w, 0, .9995); return m + (f - m) * (1 - k ** sq) ** (1 / sq) + relief(x, y)
# the opening of the eye, from the inner corner s=0 to the outer s=1; px outward, py up from the middle of the eye
PX = lambda s: -17.5 + 36. * s
def upper(px): s = np.clip((px + 17.5) / 36, 0, 1); return -2.2 + 4.4 * s + 12.3 * (4 * s * (1 - s)) ** .56 * (1.06 - .16 * s)
def lower(px): s = np.clip((px + 17.5) / 36, 0, 1); return -2.2 + 4.4 * s - 11.2 * (4 * s * (1 - s)) ** .60
def shut(px, smile=0.): s = np.clip((px + 17.5) / 36, 0, 1); q = 4 * s * (1 - s); return -2.2 + 4.0 * s - 6.6 * q * (1 - smile) + 6.5 * q * smile
def lids(x, y, up, lo, smile=0.):
    """Moves the skin round the eyes: up, lo from 0 (open) to 1 (shut). Returns the change in y."""
    px, py = np.abs(x) - EX, y - EY; side = ss(px, -21, -15) * (1 - ss(px, 17, 25)); U, L, C = upper(px), lower(px), shut(px, smile)
    a = np.where(py >= (U + L) / 2, (C - U) * up * np.exp(-np.clip(py - U, 0, 99) ** 2 / 95.), 0); b = np.where(py < (U + L) / 2, (C - L) * lo * np.exp(-np.clip(L - py, 0, 99) ** 2 / 70.), 0); return (a + b) * side
MOUTH = 12.5
def lipline(x): return MY + 2.6 * (np.abs(x) / MOUTH) ** 2 * .9 - .7 * np.exp(-(x / 2.6) ** 2)
# name: wider, opening down, opening up, corners up, lips forward
SHAPES = {"aa": (-.5, 13, 1.5, 0, 0), "ih": (2.0, 5, 1.2, .6, 0), "ou": (-5.5, 6, 1.5, -.3, 3.0), "ee": (2.5, 6.5, 2.0, .8, 0), "oh": (-4.0, 11, 2, 0, 2.0), "happy": (2.5, 7.0, .5, 2.6, 0), "sad": (-1.5, 0, 0, -3.4, 0), "angry": (-1.0, 0, 0, -2.6, 0), "surprised": (-4.5, 8, 2, 0, .5), "relaxed": (1.0, 0, 0, 1.6, 0)}
def mouth(x, y, k):
    wide, dn, up, cor, fwd = SHAPES[k]; dx, dy = x, y - lipline(x); q = np.clip(1 - (x / (MOUTH + .02)) ** 2, 0, 1) ** .72; low = dy < 0; r = np.hypot(dx / 15, dy / 13); f = np.exp(-r ** 4 * .55)
    my = np.where(low, -dn * q * np.exp(-(np.clip(-dy, 0, 99) / 15) ** 2), up * q * np.exp(-(np.clip(dy, 0, 99) / 8) ** 2)) + cor * np.clip(np.abs(x) / MOUTH, 0, 1.2) ** 2 * np.exp(-((np.abs(x) - MOUTH) / 9) ** 2 * (np.abs(x) > MOUTH)) * np.exp(-(dy / 9) ** 2)
    return wide * x / MOUTH * f * (np.abs(x) < 30), my, fwd * f
def face_move(x, y, k):
    """What an expression does to skin at x, y: dx, dy, dz in mm."""
    dx, dy, dz = np.zeros_like(x), np.zeros_like(x), np.zeros_like(x); E = {"blink": (1, 1, 0), "happy": (1, 1, 1), "relaxed": (.45, .25, 0), "sad": (.28, .1, 0), "angry": (.22, .22, 0), "surprised": (-.14, -.08, 0)}
    if k in ("blink", "blinkLeft", "blinkRight"): dy = lids(x, y, 1, 1) * (1 if k == "blink" else (x > 0) if k == "blinkLeft" else (x < 0))
    elif k in E: u, l, s = E[k]; dy = lids(x, y, u, l, s)
    if k in SHAPES: a, b, c = mouth(x, y, k); dx, dy, dz = dx + a, dy + b, dz + c
    return dx, dy, dz
KEYS = ["blink", "blinkLeft", "blinkRight", "aa", "ih", "ou", "ee", "oh", "happy", "angry", "sad", "relaxed", "surprised"]
def brow_move(k): return {"happy": (2.0, 0), "angry": (-3.0, -5.5), "sad": (1.0, 3.5), "surprised": (4.5, 0), "relaxed": (.8, .5)}.get(k, (0, 0))   # lift, inner end lift

def on_face(x, y, off=0.): return np.stack([x, y, surf(x, y) + off], -1) * .001 + A(0, CHIN, 0)
def keyed(p, x, y, off, drop=0.):
    """Shape keys for a part that lies on the face at x, y."""
    b = on_face(x, y, off)
    for k in KEYS: dx, dy, dz = face_move(x, y, k); p.keys[k] = on_face(x + dx, y + dy, off + dz) - b
def head(paint):
    # points on the unrolled skin: X = half-width-wise angle, y = height
    ang = lambda x, y: np.arcsin(np.clip(np.abs(x) / table(HEAD, y)[..., 0], 0, 1) ** (table(HEAD, y)[..., 4] / 2)) * np.sign(x); R = 75.; P, hole = [], []
    s = (1 - np.cos(np.linspace(0, np.pi, 34))) / 2
    for g in (1, -1):
        px = np.r_[PX(s), PX(s[1:-1][::-1])]; py = np.r_[upper(PX(s)), lower(PX(s[1:-1][::-1]))]; c = A(.5, .5); ring = np.stack([px, py], 1); hole.append(np.stack([(ring[:, 0] + EX) * g, ring[:, 1] + EY], 1)); n = unit(ring - c)
        for d in (0, 1.1, 2.6, 4.6, 7.2): q = ring + unit(ring - c) * d * A(1, 1); P.append(np.stack([(q[:, 0] + EX) * g, q[:, 1] + EY], 1))
    xm = MOUTH * np.sin(np.linspace(-np.pi / 2, np.pi / 2, 23)); up = np.stack([xm, lipline(xm) + .16 * (1 - (xm / MOUTH) ** 2) + 1e-4], 1); dn = np.stack([xm[1:-1][::-1], lipline(xm[1:-1][::-1]) - .16 * (1 - (xm[1:-1][::-1] / MOUTH) ** 2)], 1); lip = np.vstack([up, dn]); hole.append(lip)
    for d in (0, .9, 2.0, 3.6, 5.6): q = lip.copy(); u = np.arange(len(lip)) < len(up); e = 1 + d / MOUTH * .7; q[:, 0] *= e; q[:, 1] += np.where(u, d, -d) * np.sqrt(np.clip(1 - (lip[:, 0] / (MOUTH * 1.02)) ** 2, .0, 1)); P.append(q)
    near = np.vstack(P); from scipy.spatial import cKDTree; tr = cKDTree(near); G = []
    for y in np.r_[11.3, 11.8, 12.4, 13.1, 14, 15, 16.2, 17.6, 19.2, 21, 23, np.arange(25.3, 130, 3.1), np.arange(131, 225, 7.)]:
        w = table(HEAD, y)[0]; step = 3.3 if y < 130 else 8; m = max(4, int(w * 1.5 / step)); xs = np.sin(np.linspace(-1, 1, 2 * m + 1) * np.pi / 2) * w; G.append(np.stack([xs, np.full_like(xs, y)], 1))
    G = np.vstack(G); G = G[tr.query(G)[0] > 2.3]; front = np.vstack([near, G]); _, iu = np.unique(np.round(front, 3), axis=0, return_index=True); front = front[np.sort(iu)]
    U = np.stack([ang(front[:, 0], front[:, 1]) * R, front[:, 1]], 1); B = []
    for y in np.r_[11.3, 12.4, 14, 16.2, 19.2, 23, np.arange(28, 130, 6.), np.arange(131, 225, 7.)]:
        for a in np.r_[np.linspace(np.pi / 2, np.pi, 9)[1:], -np.linspace(np.pi / 2, np.pi, 9)[1:]]: B.append([a * R, y])
    Q = np.vstack([U, B]); 
    def gape(x, y): d = y - lipline(x); k = np.sqrt(np.clip(1 - (x / (MOUTH * 1.002)) ** 2, 0, 1)); return y + np.sign(d) * 3.5 * k * np.exp(-np.abs(d) / 6) * (np.abs(d) < 30)   # the lips are parted while the net is laid, so none of it crosses them
    Qt = Q.copy(); Qt[:len(front), 1] = gape(front[:, 0], front[:, 1]); T = Delaunay(Qt).simplices
    from skimage.measure import points_in_poly
    for i, h in enumerate(hole): T = T[~points_in_poly(Qt[T].mean(1), np.stack([ang(h[:, 0], h[:, 1]) * R, gape(h[:, 0], h[:, 1]) if i == 2 else h[:, 1]], 1))]
    from scipy.spatial import cKDTree as KD
    for h in hole: on = np.zeros(len(Q), bool); on[:len(front)] = KD(h).query(front)[0] < 2e-3; T = T[~on[T].all(1)]   # nothing may bridge an opening
    a = Q[:, 0] / R; V = skull(Q[:, 1], a); nf = len(front); V[:nf] = on_face(front[:, 0], front[:, 1]); edge = np.abs(a[:nf]) > 1.45; V[:nf][edge] = skull(front[edge, 1], a[:nf][edge])
    e1, e2 = Q[T[:, 1]] - Q[T[:, 0]], Q[T[:, 2]] - Q[T[:, 0]]; area = e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]; T = T[np.abs(area) > 1e-3]; area = area[np.abs(area) > 1e-3]; T[area < 0] = T[area < 0][:, ::-1]
    p = Part("face", "face", V, np.c_[T, np.full(len(T), -1)], np.stack([.5 + Q[:, 0] / R / TAU * .98, (225 - Q[:, 1]) / 214 * .98 + .01], 1), (1, 1), paint, {"head": np.ones(len(V))}); x = np.r_[front[:, 0], np.zeros(len(B))]; y = Q[:, 1]
    for k in KEYS: dx, dy, dz = (d[:nf] for d in face_move(x, y, k)); K = np.zeros_like(V); K[:nf] = on_face(front[:, 0] + dx, front[:, 1] + dy, dz) - on_face(front[:, 0], front[:, 1]); K[:nf][edge] = 0; p.keys[k] = K
    # normals of a smoother face, so that light never breaks up on it
    n = p.normals().copy(); eggn = unit((V - A(0, CHIN + .095, -.012)) * A(1, .55, 1.0)); k = (.72 * ss(V[:, 2], .01, .05))[:, None]; p.N = unit(mix(n, eggn, k)); p.XY = np.stack([x, y], 1); out = [p]
    # rims of the lids and of the lips, going inward
    for i, h in enumerate(hole):
        h = np.vstack([h, h[:1]]); m = len(h); back = (4.5, 2.2) if i < 2 else (5., 3.); rows = [(h[:, 0], h[:, 1], 0.)] + [(h[:, 0], h[:, 1], -back[0] * t) for t in (.35, 1)]
        V = np.vstack([on_face(x, y, o) for x, y, o in rows]); k = (np.arange(2)[:, None] * m + np.arange(m - 1)).ravel(); q = Part(f"rim{i}", "face", V, np.c_[k, k + 1, k + m + 1, k + m], np.zeros((len(V), 2)) + [[.5, .5]], (.02, .02), None, {"head": np.ones(len(V))}); q.flatcolor = (.90, .62, .58) if i < 2 else (.37, .09, .11); X = np.tile(h[:, 0], 3); Y = np.tile(h[:, 1], 3); O = np.repeat([r[2] for r in rows], m); keyed(q, X, Y, O)
        nn = q.normals(); c = V.mean(0); 
        if ((c - V) * nn).sum() < 0: q.F = q.F[:, ::-1]; q.N = None
        out.append(q)
    return out
def strip(name, mat, xs, lo, hi, off, n=3, paint=None, thick=1.0, keys=True, hiback=0., bow=True):
    """A band on the face between two curves (each (m,2)), standing off the skin; off and hiback in mm."""
    m = len(lo); t = np.linspace(0, 1, n); X = np.stack([mix(lo[:, 0], hi[:, 0], k) for k in t]); Y = np.stack([mix(lo[:, 1], hi[:, 1], k) for k in t]); O = np.stack([np.full(m, off + hiback * k) for k in t]) if np.ndim(off) == 0 else np.stack([off + hiback * k for k in t]); x, y, o = X.ravel(), Y.ravel(), O.ravel(); V = on_face(x, y, o)
    k = (np.arange(n - 1)[:, None] * m + np.arange(m - 1)).ravel(); F = np.c_[k, k + 1, k + m + 1, k + m]; p = Part(name, mat, V, F, np.stack([np.tile(np.linspace(0, 1, m), n), np.repeat(t, m)], 1), (.04, .008), paint, {"head": np.ones(len(V))})
    if p.normals()[:, 2].mean() < 0: p.F = p.F[:, ::-1]; p.N = None
    p.xyo = (x, y, o); return p
def lashes(paint, pcrease, pbrow):
    out = []
    for g, sd in ((1, ".L"), (-1, ".R")):
        s = np.linspace(-.02, 1.05, 44); px = PX(s); U = upper(px); wide = 1.0 + 3.1 * ss(s, .0, .55) * (1 - .55 * ss(s, .86, 1.05)); flick = 3.2 * ss(s, .88, 1.05)
        lo = np.stack([px, U - .5 + flick * .55], 1); hi = np.stack([px + 1.2 * ss(s, .8, 1.05), U + wide + flick], 1); q = lambda c: np.stack([(c[:, 0] + EX) * g, c[:, 1] + EY], 1)
        def put(p, ref):   # lashes ride on the lid: they move as the lid's edge at their own px does
            x, y, o = p.xyo; rx, ry = (ref[:, 0] + EX) * g, ref[:, 1] + EY; b = on_face(x, y, o)
            for k in KEYS:
                dx, dy, dz = face_move(rx, ry, k); shutness = np.clip(np.abs(dy) / 14, 0, 1) * (np.sign(ref[:, 1]) > 0); h = y - ry; p.keys[k] = on_face(x, y + dy - h * 1.25 * shutness * (1 if k not in ("happy",) else .25), o + dz) - b
            out.append(p)
        p = strip("lash_up" + sd, "lash", s, q(lo), q(hi), .55, 4, paint, hiback=1.6); x = np.abs(p.xyo[0]) - EX; put(p, np.stack([np.clip(x, -17.4, 18.4), upper(x)], 1))
        # single points along the lid, longer toward the outer corner
        for i, (c, ln, lean) in enumerate([(-9, 3.0, -2.2), (-3.5, 3.4, -1.2), (3, 3.9, .6), (8.5, 4.6, 2.2), (12.5, 5.6, 4.0), (16.0, 6.4, 5.8), (18.6, 5.6, 6.6)]):
            b = upper(np.array([c]))[0] + (1.3 + 1.4 * ss(c, -12, 6)) + (2.0 if c > 16 else 0); w = 1.35; t = np.linspace(0, 1, 6); mid = np.stack([c + lean * t ** 1.3, b + ln * t], 1); ww = w * (1 - t) ** .8; nrm = A(ln, -lean) / np.hypot(ln, lean); p = strip(f"lash{i}" + sd, "lash", t, q(mid - nrm * ww[:, None]), q(mid + nrm * ww[:, None]), .8 + 2.6 * t, 2, paint); put(p, np.stack([np.full(len(p.V), min(c, 18.)), np.full(len(p.V), upper(np.array([min(c, 18.)]))[0])], 1))
        s = np.linspace(.16, 1.02, 30); px = PX(s); L = lower(px); w = .25 + .95 * np.sin(np.pi * np.clip((s - .16) / .86, 0, 1)) ** .7; p = strip("lash_low" + sd, "lash", s, q(np.stack([px, L - w], 1)), q(np.stack([px, L + .15], 1)), .35, 2, paint); x = np.abs(p.xyo[0]) - EX; put(p, np.stack([x, lower(x)], 1))
        for c, ln, lean in ((11, 2.3, 1.6), (14.5, 2.6, 2.4)):
            b = lower(np.array([c]))[0] - .4; t = np.linspace(0, 1, 4); mid = np.stack([c + lean * t, b - ln * t], 1); ww = .6 * (1 - t); p = strip(f"lashl{c}" + sd, "lash", t, q(mid - A(1, 0) * ww[:, None]), q(mid + A(1, 0) * ww[:, None]), .5 + t, 2, paint); put(p, np.stack([np.full(len(p.V), c), np.full(len(p.V), lower(np.array([float(c)]))[0])], 1))
        # the brow: thin, its inner end raised as in the drawing
        s = np.linspace(0, 1, 22); bx = -13 + 29 * s; by = 29.5 + 2.2 * np.sin(np.pi * s * .8) - 6.6 * s ** 1.5; w = 1.5 * (1 - s ** 2.2) ** .8 * (.55 + .45 * ss(s, 0, .18)) + .12; p = strip("brow" + sd, "lash", s, q(np.stack([bx, by - w], 1)), q(np.stack([bx, by + w], 1)), .8, 3, pbrow); x, y, o = p.xyo; b = on_face(x, y, o); t = (np.abs(x) - EX + 13) / 29
        for k in KEYS: l, i = brow_move(k); p.keys[k] = on_face(x, y + l + i * (1 - t) * 1.2 - i * .2, o) - b
        out.append(p)
    return out
IR = 12.9   # half width of the iris
def eyes(piris, pwhite, pshine):
    out = []
    for g, sd in ((1, ".L"), (-1, ".R")):
        n, m = 25, 17; X, Y = np.meshgrid(np.linspace(-20.5, 21.5, n), np.linspace(-14.5, 15, m)); x = (X.ravel() + EX) * g; y = Y.ravel() + EY; r = (X.ravel() / 21) ** 2 + (Y.ravel() / 15) ** 2; V = np.stack([x, y, np.minimum(surf(x, np.full_like(y, EY)), surf(x, y)) - 4.2 - 1.6 * np.clip(1 - r, 0, 1)], 1) * .001 + A(0, CHIN, 0); k = (np.arange(m - 1)[:, None] * n + np.arange(n - 1)).ravel(); F = np.c_[k, k + 1, k + n + 1, k + n]; F = F if g > 0 else F[:, ::-1]
        p = Part("eyewhite" + sd, "eye", V, F, np.stack([(X.ravel() + 20.5) / 42, (15 - Y.ravel()) / 29.5], 1), (.04, .03), pwhite, {"head": np.ones(len(V))}); p.N = np.tile(unit(A(.25 * g, 0, 1)), (len(V), 1)); out.append(p)
        rr = np.linspace(0, 1, 9); aa = np.linspace(0, TAU, 41); RR, AA = np.meshgrid(rr, aa, indexing="ij"); dx, dy = RR * np.sin(AA) * IR, RR * np.cos(AA) * IR * 1.14; cx, cy = -.6, .6; x = (dx + cx + EX) * g; y = dy + cy + EY; z = surf(x, np.full_like(y, EY)) - 2.9 - 1.1 * (1 - RR ** 2); V = (np.stack([x, y, z], -1) * .001 + A(0, CHIN, 0)).reshape(-1, 3); k = (np.arange(8)[:, None] * 41 + np.arange(40)).ravel(); F = np.c_[k, k + 41, k + 42, k + 1]; F = F if g < 0 else F[:, ::-1]
        uv = np.stack([.5 + dx * g / IR * .48, .5 - dy / IR / 1.14 * .48], -1).reshape(-1, 2); p = Part("iris" + sd, "eye", V, F, uv, (.040, .040), piris, {"eye" + sd: np.ones(len(V))}); p.N = np.tile(unit(A(.2 * g, 0, 1)), (len(V), 1))
        if Part("", "", V, F, uv).normals()[:, 2].mean() < 0: p.F = p.F[:, ::-1]
        out.append(p)
        for j, (hx, hy, a, b) in enumerate(((-4.2, 6.0, 2.9, 3.5), (4.6, -5.6, 1.6, 1.9), (1.2, -8.4, .8, .9))):   # lights sit on the same side in both eyes
            t = np.linspace(0, TAU, 21); a, b = a * .74, b * .70; x = (cx + EX) * g + hx + np.r_[0, np.cos(t) * a]; y = EY + cy + hy + np.r_[0, np.sin(t) * b]; V = np.stack([x, y, surf(np.full_like(x, (cx + EX) * g + hx), np.full_like(y, EY)) - 1.9], 1) * .001 + A(0, CHIN, 0); F = np.c_[np.zeros(20, int), np.arange(1, 21), np.arange(2, 22), np.full(20, -1)]; p = Part(f"shine{j}" + sd, "eye", V, F, np.stack([.5 + np.r_[0, np.cos(t)] * .4, .5 + np.r_[0, np.sin(t)] * .4], 1), (.006, .006), pshine, {"eye" + sd: np.ones(len(V))}); p.N = np.tile(A(0, 0, 1.), (len(V), 1)); out.append(p)
    return out
def inside(pmouth, pteeth, ptongue):
    """Hollow of the mouth, upper teeth and tongue, unseen until she speaks."""
    def bag(u, v): a = (u - .5) * np.pi; r = np.cos((v - .5) * np.pi * .96); x = np.sin(a) * 19 * r; y = MY - 3 + (v - .5) * 30; return np.stack([x, y, 76 - 5.5 - np.cos(a) * 27 * r], 1) * .001 + A(0, CHIN, 0)
    h = lambda p: setattr(p, "W", {"head": np.ones(len(p.V))}) or p; b = h(sheet("mouthbag", "face", lambda u, v: bag(1 - u, v), 20, 14, (.03, .02), pmouth)); b.flatcolor = (.34, .08, .10)
    if (b.normals()[:, 2].mean()) < 0: b.F = b.F[:, ::-1]; b.N = None
    def teeth(u, v): a = (u - .5) * 2.0; return np.stack([np.sin(a) * 13, MY + 4.6 - v * 4.0, 60 + np.cos(a) * 15.5], 1) * .001 + A(0, CHIN, 0)
    t = h(sheet("teeth", "face", teeth, 18, 2, (.02, .006), pteeth)); t.flatcolor = (.96, .94, .94)
    if t.normals()[:, 2].mean() < 0: t.F = t.F[:, ::-1]; t.N = None
    o = h(ball("tongue", "face", A(0, CHIN + (MY - 11) * .001, .063), A(.0095, .0042, .0125), 16)); o.flatcolor = (.80, .36, .38); o.keys = {k: np.tile(A(0, -.003 if k in ("aa", "oh") else 0, 0), (len(o.V), 1)) for k in ("aa", "oh")}; return [b, t, o]
