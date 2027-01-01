"""Shapes from numbers. Metres, Y up, the figure faces +Z, +X is her left. A Part is a mesh with its own uv, bone weights, shape keys and paint."""
import numpy as np
from scipy.spatial import cKDTree
TAU = 2 * np.pi
A = lambda *x: np.array(x, float)
def ss(x, a, b): t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t): return a + (b - a) * t
def unit(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
def curve(p, t):
    """Catmull-Rom through p (n,3) at t (m,)."""
    p = np.asarray(p, float); t = np.atleast_1d(np.asarray(t, float)); n = len(p) - 1; x = np.clip(t, 0, 1) * n; i = np.minimum(x.astype(int), n - 1); f = (x - i)[:, None]
    a, b, c, d = p[np.maximum(i - 1, 0)], p[i], p[i + 1], p[np.minimum(i + 2, n)]
    return a * (-.5 * f**3 + f**2 - .5 * f) + b * (1.5 * f**3 - 2.5 * f**2 + 1) + c * (-1.5 * f**3 + 2 * f**2 + .5 * f) + d * (.5 * f**3 - .5 * f**2)
def table(rows, x):
    """Rows [where, values...] eased between neighbours (monotone-ish Hermite). Returns (..., k)."""
    from scipy.interpolate import PchipInterpolator
    r = np.asarray(rows, float); return PchipInterpolator(r[:, 0], r[:, 1:], axis=0)(np.clip(x, r[0, 0], r[-1, 0]))

class Part:
    def __init__(s, name, mat, V, F, UV, size=(.1, .1), paint=None, W=None, grid=None):
        s.name, s.mat, s.V, s.F, s.UV, s.size, s.paint, s.W, s.keys, s.grid, s.N = name, mat, np.asarray(V, float), np.asarray(F, int), np.asarray(UV, float), size, paint, W or {}, {}, grid, None
    def normals(s):
        if s.N is not None: return s.N
        k = np.round(s.V * 2e5).astype(np.int64); _, inv = np.unique(k, axis=0, return_inverse=True); inv = inv.ravel(); n = np.zeros((inv.max() + 1, 3))
        for q in ((0, 1, 2), (0, 2, 3)):
            f = s.F[s.F[:, q[2]] >= 0]; a, b, c = (s.V[f[:, j]] for j in q); m = np.cross(b - a, c - a)
            for j in q: np.add.at(n, inv[f[:, j]], m)
        s.N = unit(n)[inv]; return s.N
    def tris(s): q = s.F[s.F[:, 3] >= 0]; return np.vstack([s.F[:, :3], q[:, [0, 2, 3]]])
    def mirror(s, name=None):
        sw = lambda b: b[:-2] + {".L": ".R", ".R": ".L"}[b[-2:]] if b[-2:] in (".L", ".R") else b; F = s.F[:, ::-1].copy(); t = F[:, 0] < 0; F[t] = np.c_[F[t][:, 1:], F[t][:, :1]]; V = s.V * [-1, 1, 1]
        o = Part(name or s.name.replace(".L", ".R"), s.mat, V, F, s.UV, s.size, s.paint, {sw(b): w for b, w in s.W.items()}, s.grid); o.N = None if s.N is None else s.N * [-1, 1, 1]
        o.keys = {k: d * [-1, 1, 1] for k, d in s.keys.items()}; o.mirrored = True; return o

def sheet(name, mat, f, nu, nv, size, paint=None, closed=False, thick=0, W=None):
    """f(u, v) -> (n,3). u x v is the front. With thick, a back and edges are added behind it."""
    v, u = np.meshgrid(np.linspace(0, 1, nv + 1), np.linspace(0, 1, nu + 1), indexing="ij"); u, v = u.ravel(), v.ravel(); P = f(np.where(closed & (u == 1), 0, u) if closed else u, v)
    w = nu + 1; k = (np.arange(nv)[:, None] * w + np.arange(nu)).ravel(); F = np.c_[k, k + 1, k + w + 1, k + w]; UV = np.c_[u, v]
    p = Part(name, mat, P, F, UV, size, paint, W, (nu, nv)); p.back = np.zeros(len(P))
    if thick:
        n = p.normals(); p.N = None; B = P - n * thick; m = len(P); E = []
        rim = [np.arange(w), nv * w + np.arange(w)[::-1]] + ([] if closed else [(np.arange(nv + 1) * w)[::-1], np.arange(nv + 1) * w + nu])
        for e in rim: E.append(np.c_[e[1:], e[:-1], e[:-1] + m, e[1:] + m])
        p = Part(name, mat, np.vstack([P, B]), np.vstack([F, F[:, ::-1] + m] + E), np.vstack([UV, UV]), size, paint, W, (nu, nv)); p.back = np.r_[np.zeros(m), np.ones(m)]
    return p
def frames(P, face):
    """Along, side and out for every point of a line; `face` (n,3) is the way the flat side looks."""
    t = unit(np.gradient(P, axis=0)); o = face - (face * t).sum(1, keepdims=True) * t; o = unit(o); return t, np.cross(t, o), o
def lock(name, mat, pts, width, deep, face, steps=28, K=14, ridges=3, ridge=.18, twist=None, paint=None, size=None, W=None, phase=0., back=.55, hugr=None):
    """A lock of hair: a lens across with ridges on its outside, ending in a point. face: (3,) or f(P)->(n,3)."""
    t = np.linspace(0, 1, steps + 1); P = curve(pts, t); fc = face(P) if callable(face) else np.tile(np.asarray(face, float), (len(P), 1)); al, sd, out = frames(P, fc)
    if twist is not None: q = twist(t)[:, None]; sd, out = sd * np.cos(q) + out * np.sin(q), out * np.cos(q) - sd * np.sin(q)
    a = np.linspace(0, TAU, K + 1); c, s = np.cos(a), np.sin(a); w = np.maximum(width(t), 2e-4)[:, None] / 2; d = np.maximum(deep(t), 1e-4)[:, None] / 2
    bump = 1 + ridge * np.cos(c * np.pi * ridges + phase) * (s > 0); h = s * np.where(s > 0, bump, back)
    V = P[:, None] + sd[:, None] * (c * w)[..., None] + out[:, None] * (h * d - (0 if hugr is None else (c * w) ** 2 / (2 * hugr)))[..., None]; n = K + 1; k = (np.arange(steps)[:, None] * n + np.arange(K)).ravel()
    L = np.linalg.norm(np.diff(P, axis=0), axis=1).sum(); UV = np.stack([np.tile(a / TAU, (len(t), 1)), np.tile(t[:, None], (1, n))], -1).reshape(-1, 2)
    p = Part(name, mat, V.reshape(-1, 3), np.c_[k, k + n, k + n + 1, k + 1][:, ::-1], UV, size or (max(.012, float(w.max()) * 2.4), L), paint, W, (K, steps))
    # the front of the lens must look outward
    nn = p.normals(); g = (nn.reshape(len(t), n, 3) * out[:, None]).sum(-1)[:, n // 4].mean()
    if g < 0: p.F = p.F[:, ::-1]; p.N = None
    p.line = P; return p
def tube(name, mat, pts, r, steps=24, K=12, flat=1., face=(0.3, .1, .95), paint=None, W=None, closed=False, size=None):
    t = np.linspace(0, 1, steps + 1); P = curve(pts, t); fc = face(P) if callable(face) else np.tile(np.asarray(face, float), (len(P), 1)); al, sd, out = frames(P, fc)
    R = np.broadcast_to(r(t) if callable(r) else r, t.shape).astype(float).copy()
    if not closed: P = np.vstack([P[:1], P, P[-1:]]); sd = np.vstack([sd[:1], sd, sd[-1:]]); out = np.vstack([out[:1], out, out[-1:]]); R = np.r_[1e-5, R, 1e-5]
    a = np.linspace(0, TAU, K + 1); V = P[:, None] + sd[:, None] * (np.cos(a) * R[:, None])[..., None] + out[:, None] * (np.sin(a) * R[:, None] * flat)[..., None]
    n, m = K + 1, len(P); k = (np.arange(m - 1)[:, None] * n + np.arange(K)).ravel(); UV = np.stack([np.tile(a / TAU, (m, 1)), np.tile(np.linspace(0, 1, m)[:, None], (1, n))], -1).reshape(-1, 2)
    p = Part(name, mat, V.reshape(-1, 3), np.c_[k, k + 1, k + n + 1, k + n], UV, size or (float(R.max()) * 4, np.linalg.norm(np.diff(P, axis=0), axis=1).sum()), paint, W, (K, m - 1)); p.line = P
    c = np.repeat(P, n, 0)
    if ((p.normals() * (p.V - c)).sum() < 0): p.F = p.F[:, ::-1]; p.N = None
    return p
def ball(name, mat, c, r, K=14, paint=None, W=None, axis=None):
    a = np.linspace(0, TAU, K + 1); b = np.linspace(0, np.pi, K // 2 + 1); V = np.stack([np.outer(np.sin(b), np.cos(a)), np.tile(np.cos(b)[:, None], (1, K + 1)), np.outer(np.sin(b), np.sin(a))], -1).reshape(-1, 3) * r
    if axis is not None:
        y = unit(np.asarray(axis, float)); x = unit(np.cross(y, [.1, .2, .97])); V = V @ np.array([x, y, np.cross(x, y)])
    n = K + 1; k = (np.arange(K // 2)[:, None] * n + np.arange(K)).ravel(); UV = np.stack(np.meshgrid(a / TAU, b / np.pi), -1).reshape(-1, 2); p = Part(name, mat, V + c, np.c_[k, k + 1, k + n + 1, k + n], UV, (np.max(r) * 3, np.max(r) * 2), paint, W)
    if ((p.normals() * V).sum() < 0): p.F = p.F[:, ::-1]; p.N = None
    return p

# ---- solids given as distances: functions of (n,3)
def melt(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * .25
def bone(p, a, b, ra, rb): a, b = np.asarray(a, float), np.asarray(b, float); d = b - a; t = np.clip(((p - a) @ d) / (d @ d), 0, 1); return np.linalg.norm(p - a - t[:, None] * d, axis=1) - mix(ra, rb, t)
def egg(p, c, r): r = np.asarray(r, float); q = (p - c) / r; l = np.linalg.norm(q, axis=1); g = np.linalg.norm(q / r, axis=1); return np.where(l < 1e-6, -r.min(), l * (l - 1) / np.maximum(g, 1e-9))
def grad(f, p, e=4e-4): I = np.eye(3) * e; return np.stack([f(p + I[i]) - f(p - I[i]) for i in range(3)], -1) / (2 * e)
def settle(f, p, off=0., it=6, limit=.02):
    for _ in range(it): g = grad(f, p); l = np.linalg.norm(g, axis=1, keepdims=True); p = p - g / np.maximum(l * l, .2) * np.clip(f(p) - off, -limit, limit)[:, None]
    return p
def carve(f, lo, hi, cell, faces=None):
    """Mesh of f < 0: sampled only near the skin, thinned to `faces` triangles, points settled back on it."""
    from skimage.measure import marching_cubes; import fast_simplification as fs
    lo, hi = np.asarray(lo, float), np.asarray(hi, float); n = np.ceil((hi - lo) / cell).astype(int) + 1; c = 4; m = n // c + 2
    G = np.stack(np.meshgrid(*[np.arange(k) for k in m], indexing="ij"), -1).reshape(-1, 3); co = f(lo + (G + .5) * c * cell).reshape(m); near = np.abs(co) < c * cell * 1.9
    D = np.repeat(np.repeat(np.repeat(co, c, 0), c, 1), c, 2)[:n[0], :n[1], :n[2]]; M = np.repeat(np.repeat(np.repeat(near, c, 0), c, 1), c, 2)[:n[0], :n[1], :n[2]]; I = np.argwhere(M); D[M] = np.concatenate([f(lo + q * cell) for q in np.array_split(I, max(1, len(I) // 200000))])
    V, F, _, _ = marching_cubes(D, 0., spacing=(cell,) * 3); V += lo; V = settle(f, V, it=2, limit=cell)
    if faces and len(F) > faces: V, F = fs.simplify(V.astype(np.float32), F.astype(np.int32), 1 - faces / len(F)); V = settle(f, V.astype(float), it=2, limit=cell)
    a, b, d = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]; N = unit(grad(f, V))
    if (np.cross(b - a, d - a) * N[F[:, 0]]).sum() < 0: F = F[:, ::-1]
    return V, F, N
