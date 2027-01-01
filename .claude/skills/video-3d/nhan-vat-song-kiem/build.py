"""Puts the parts together: atlas, light in the folds, textures, bones. Writes model.npz (A-pose data) and model.vrm (T-pose, as the format asks)."""
import numpy as np, json, struct, io, sys, time
from numba import njit, prange
from PIL import Image
from scipy import ndimage
import body as B, face as Fc, hair as Hr, cloth as Cl, paint as Pn
from geo import *
FAST = "fast" in sys.argv; t0 = time.time(); say = lambda *a: print(f"{time.time()-t0:5.1f}s", *a, flush=True)
SIZE = {"skin": 2048, "face": 2048, "eye": 1024, "lash": 256, "hair": 4096, "cloth": 4096, "metal": 1024, "mouth": 256}
if FAST: SIZE = {k: max(256, v // 2) for k, v in SIZE.items()}
parts = B.parts(Pn.skin) + Fc.head(Pn.face) + Fc.lashes(Pn.lash, None, Pn.lash) + Fc.eyes(Pn.iris, Pn.white, None) + Fc.inside(None, None, None) + Hr.build(Pn.hair); cl, GRIP = Cl.build(); parts += cl
# folded-over triangles would show as dark specks of outline: pull their corners level with their neighbours
from scipy.sparse import coo_matrix
def level(p, rounds=25, smooth=0):
    T = p.tris(); n = len(p.V); a = np.r_[T[:, 0], T[:, 1], T[:, 2]]; b = np.r_[T[:, 1], T[:, 2], T[:, 0]]; M = coo_matrix((np.ones(2 * len(a)), (np.r_[a, b], np.r_[b, a])), (n, n)).tocsr(); M.data[:] = 1; deg = np.maximum(np.asarray(M.sum(1)).ravel(), 1)[:, None]
    for i in range(smooth): p.V = p.V + (M @ p.V / deg - p.V) * (.5 if i % 2 == 0 else -.52)
    if smooth: p.N = None
    c = 0
    for _ in range(rounds):
        N = p.normals(); g = np.cross(p.V[T[:, 1]] - p.V[T[:, 0]], p.V[T[:, 2]] - p.V[T[:, 0]]); bad = (unit(g) * N[T].mean(1)).sum(1) < .15; bad &= np.linalg.norm(g, axis=1) > 1e-12; c = c or int(bad.sum())
        if not bad.any(): break
        m = np.unique(T[bad]); p.V[m] = (M @ p.V / deg)[m]
    return c, int(bad.sum())
for p in parts:
    if p.name.startswith("shoe"): say(p.name, level(p, 0 + 1, 24))
# skin hidden under cloth sinks out of its way
import trimesh
from trimesh.ray.ray_pyembree import RayMeshIntersector
cv = [p for p in cl if p.name.startswith(("yoke", "bodice", "collar", "waist", "shoe"))]; co = np.cumsum([0] + [len(p.V) for p in cv]); ri = RayMeshIntersector(trimesh.Trimesh(np.vstack([p.V for p in cv]), np.vstack([p.tris() + o for p, o in zip(cv, co)]), process=False))
for p in parts:
    if p.mat == "skin":
        n = p.normals(); o = p.V + n * .016; _, r, loc = ri.intersects_id(o, -n, multiple_hits=False, return_locations=True); d = np.full(len(n), -1.); d[r] = np.linalg.norm(loc - o[r], axis=1) - .016; m = (d > -.006) & (d < .012); p.V[m] -= n[m] * (np.maximum(d[m], -.006) + .006)[:, None]
def patch(p, most=14):
    """Closes small holes that thinning the mesh has left."""
    T = p.tris(); _, w = np.unique(np.round(p.V * 1e6).astype(np.int64), axis=0, return_inverse=True); w = w.ravel(); T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]; E = {(w[a], w[b]): (a, b) for t in T for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0]))}; nx = {}
    for (a, b), (x, y) in E.items():
        if (b, a) not in E: nx.setdefault(b, []).append((a, y))
    new = []; done = set(); sizes = []
    for s in list(nx):
        if s in done: continue
        loop, c = [], s
        while c in nx and c not in done: done.add(c); loop.append(nx[c][0][1]); c = nx[c][0][0]
        if c == s: sizes.append(len(loop)); new += [[loop[0], loop[i], loop[i + 1]] for i in range(1, len(loop) - 1)] if 3 <= len(loop) <= most else []
    if new: p.F = np.vstack([np.c_[T, np.full(len(T), -1)], np.c_[np.array(new), np.full(len(new), -1)]])
    return sorted(sizes)
for p in parts:
    if p.mat == "skin" or p.name == "face" or p.name.startswith("shoe"): say(p.name, "holes by size", patch(p))
for p in parts:
    if p.mat == "skin": say(p.name, "folded, left:", level(p))
f = parts[[p.name for p in parts].index("face")]; T = f.tris(); g = unit(np.cross(f.V[T[:, 1]] - f.V[T[:, 0]], f.V[T[:, 2]] - f.V[T[:, 0]])); q = (g * f.normals()[T].mean(1)).sum(1) < .3; say("face folds", q.sum(), np.round((f.V[T[q]].mean(1) - [0, 1.455, 0]) * 1000)[:24].tolist())
for p in parts:
    if getattr(p, "flatcolor", None) is not None: p.mat = "mouth"
for p in parts: p.back = getattr(p, "back", np.zeros(len(p.V))); p.kind = getattr(p, "kind", ""); p.mirrored = getattr(p, "mirrored", False)
say(len(parts), "parts", sum(len(p.tris()) for p in parts), "triangles")

def unwrap(p):
    """Flattens a carved part with Blender and splits it where the pieces part."""
    import bpy
    m = bpy.data.meshes.new("t"); m.from_pydata(p.V.tolist(), [], p.F[:, :3].tolist()); o = bpy.data.objects.new("t", m); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.004); bpy.ops.object.mode_set(mode="OBJECT")
    uv = np.zeros(len(m.loops) * 2); m.uv_layers.active.data.foreach_get("uv", uv); uv = uv.reshape(-1, 2); vi = p.F[:, :3].ravel(); key = np.c_[vi, np.round(uv * 1e5)].astype(np.int64); _, i, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); s = vi[i]; p.normals()
    p.V, p.N, p.UV, p.back = p.V[s], p.N[s], uv[i], p.back[s]; p.W = {k: w[s] for k, w in p.W.items()}; p.F = np.c_[inv.reshape(-1, 3), np.full(len(inv) // 3, -1)]; bpy.data.objects.remove(o)
twin = {}
for p in parts:
    if p.mat == "skin" or getattr(p, "solid", False) or p.name.startswith("shoe"):
        q = twin.get(p.name.replace(".R", ".L")) if p.mirrored else None
        if q is not None: m = q.mirror(); m.kind, m.back, m.solid = q.kind, q.back, True; p.__dict__.update({k: v for k, v in m.__dict__.items() if k != "name"}); continue
        unwrap(p); twin[p.name] = p; a = p.V[p.F[:, 0]], p.V[p.F[:, 1]], p.V[p.F[:, 2]]; ar = np.linalg.norm(np.cross(a[1] - a[0], a[2] - a[0]), axis=1).sum() / 2; p.size = (np.sqrt(ar * 1.5),) * 2; p.solid = True
say("unwrapped")

# how open each point is to the sky of light round it
occ = [p for p in parts if not (p.name.startswith(("wisp", "blade", "grip", "guard", "habaki", "pommel")))]; off = np.cumsum([0] + [len(p.V) for p in occ]); scene = trimesh.Trimesh(np.vstack([p.V for p in occ]), np.vstack([p.tris() + o for p, o in zip(occ, off)]), process=False); ray = RayMeshIntersector(scene); rng = np.random.default_rng(1); K = 12 if FAST else 40
g = unit(rng.normal(size=(K, 3)))
for p in parts:
    n = p.normals(); hit = np.zeros(len(n)); far = .11 if p.mat in ("hair", "cloth") else .07
    for d in g: q = unit(n + d * .96); o = p.V + n * .0012; idx_tri, idx_ray, loc = ray.intersects_id(o, q, multiple_hits=False, return_locations=True); l = np.linalg.norm(loc - o[idx_ray], axis=1); hit[idx_ray] += np.clip(1 - l / far, 0, 1)
    p.ao = 1 - hit / K
    _, inv = np.unique(np.round(p.V * 2e5).astype(np.int64), axis=0, return_inverse=True); inv = inv.ravel(); p.ao = (np.bincount(inv, p.ao) / np.bincount(inv))[inv]
say("shade in folds")

def pack(rects, pad):
    """Shelves, tallest first; returns scale and places so that all fit in the unit square."""
    o = np.argsort([-h for w, h in rects]); lo, hi = .05, 60.
    def go(s):
        x = y = sh = 0; at = [None] * len(rects)
        for i in o:
            w, h = rects[i][0] * s + 2 * pad, rects[i][1] * s + 2 * pad
            if w > 1: return None
            if x + w > 1: x, y, sh = 0, y + sh, 0
            if y + h > 1: return None
            at[i] = (x + pad, y + pad); x += w; sh = max(sh, h)
        return at
    for _ in range(40): m = (lo + hi) / 2; lo, hi = (m, hi) if go(m) else (lo, m)
    return lo, go(lo)
mats = list(SIZE); by = {m: [p for p in parts if p.mat == m] for m in mats}
for m in mats:
    px = SIZE[m]; L = by[m]; own = [p for p in L if not p.mirrored]
    if m == "face":
        for p in L: p.tex = p.UV
        continue
    if m == "mouth":
        for i, p in enumerate(L): p.tex = np.tile([(i + .5) / len(L), .5], (len(p.V), 1))
        continue
    if m == "lash":
        for p in L: p.tex = np.stack([(np.abs(p.V[:, 0]) * 1000 - 10) / 60, np.full(len(p.V), .75 if p.name.startswith("brow") else .25)], 1)
        continue
    rot = [p.size[1] > p.size[0] * 1.0 and m != "hair" and False for p in own]
    s, at = pack([p.size for p in own], 4 / px)
    for p, (x, y) in zip(own, at): p.rect = (x, y, p.size[0] * s, p.size[1] * s); p.tex = np.stack([x + p.UV[:, 0] * p.size[0] * s, y + p.UV[:, 1] * p.size[1] * s], 1)
    nm = {p.name: p for p in own}; cnt = {}
    for p in L:
        if p.mirrored: c = p.name.replace(".R", ".L"); p.rect, p.tex = nm[c].rect, nm[c].tex
    say(m, len(own), f"{px*s/1000:.2f} px/mm")

@njit(cache=True)
def raster(T, uv, at, pid, px, out, idx):
    for k in range(len(T)):
        a, b, c = T[k]; x0, y0, x1, y1, x2, y2 = uv[a, 0] * px - .5, uv[a, 1] * px - .5, uv[b, 0] * px - .5, uv[b, 1] * px - .5, uv[c, 0] * px - .5, uv[c, 1] * px - .5; det = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2)
        for q in (a, b, c):   # slivers still get their colour
            x, y = min(px - 1, int(uv[q, 0] * px)), min(px - 1, int(uv[q, 1] * px))
            if idx[y, x] < 0: idx[y, x] = pid; out[y, x] = at[q]
        if abs(det) < 1e-12: continue
        for y in range(max(0, int(np.floor(min(y0, y1, y2)))), min(px - 1, int(np.ceil(max(y0, y1, y2)))) + 1):
            for x in range(max(0, int(np.floor(min(x0, x1, x2)))), min(px - 1, int(np.ceil(max(x0, x1, x2)))) + 1):
                l0 = ((y1 - y2) * (x - x2) + (x2 - x1) * (y - y2)) / det; l1 = ((y2 - y0) * (x - x2) + (x0 - x2) * (y - y2)) / det; l2 = 1 - l0 - l1
                if l0 > -.02 and l1 > -.02 and l2 > -.02:
                    idx[y, x] = pid
                    for j in range(at.shape[1]): out[y, x, j] = l0 * at[a, j] + l1 * at[b, j] + l2 * at[c, j]
img = {}
for m in mats:
    px = SIZE[m]; idx = np.full((px, px), -1, np.int32); buf = np.zeros((px, px, 9), np.float32); L = by[m]; base = np.zeros((px, px, 3), np.float32); shade = base.copy(); hgt = np.zeros((px, px), np.float32); nrm = None
    if m == "lash":
        x = np.tile((np.arange(px) + .5) / px, px); yy = np.repeat((np.arange(px) + .5) / px, px); c, s, _ = Pn.lash({"P": np.stack([(x * 60 + 10) / 1000, 0 * x, 0 * x], 1), "isbrow": yy > .5}, None); img[m] = (c.reshape(px, px, 3), s.reshape(px, px, 3), None); continue
    if m == "mouth":
        for i, p in enumerate(L): base[:, int(px * i / len(L)):] = p.flatcolor
        img[m] = (base, base * .8, None); continue
    for i, p in enumerate(L):
        if p.mirrored: continue
        T = p.tris(); T = T[~(p.back[T] > .5).any(1)] if p.back.any() else T; at = np.c_[p.V, p.normals(), p.UV, p.ao].astype(np.float32); raster(T, p.tex.astype(np.float64), at, i, px, buf, idx)
    for i, p in enumerate(L):
        w = np.nonzero(idx == i) if not hasattr(p, "rect") else None
        if w is None: x, y, a, b = p.rect; x0, y0, x1, y1 = [int(q) for q in (max(0, x * px - 3), max(0, y * px - 3), min(px, (x + a) * px + 4), min(px, (y + b) * px + 4))]; w = np.nonzero(idx[y0:y1, x0:x1] == i); w = (w[0] + y0, w[1] + x0)
        if not len(w[0]): continue
        q = buf[w].astype(float); d = {"P": q[:, :3], "N": unit(q[:, 3:6]), "u": q[:, 6], "v": q[:, 7], "ao": np.clip(q[:, 8], 0, 1), "kind": p.kind, "size": p.size, "pid": i, "L": p.size[1]}; d["Nh"] = d["N"]
        fn = p.paint or {"cloth": Pn.cloth, "metal": Pn.metal}.get(m)
        if fn is None: base[w] = 1; shade[w] = 1; continue
        c, s, h = fn(d, p); base[w], shade[w] = c, s
        if h is not None: hgt[w] = h
    full = idx >= 0
    mm = None
    if m == "face": mm = np.ones((px, px, 3)); q = idx >= 0; ny = ndimage.gaussian_filter(np.where(q, buf[..., 4], 0), 3); nz = ndimage.gaussian_filter(np.where(q, buf[..., 5], 0), 3); mm[...] = (1 - ss(-ny, .60, .80))[..., None]
    if m in ("cloth", "metal"):
        s = by[m][0].rect[2] / by[m][0].size[0] * px / 1000   # pixels a millimetre
        gy, gx = np.gradient(hgt); ok = ndimage.binary_erosion(full, iterations=2); nx, ny = -gx * s * ok, gy * s * ok; z = 1 / np.sqrt(nx ** 2 + ny ** 2 + 1); mm = np.stack([nx * z, ny * z, z], -1) * .5 + .5
    ii = ndimage.distance_transform_edt(~full, return_distances=False, return_indices=True); base, shade = base[ii[0], ii[1]], shade[ii[0], ii[1]]; img[m] = (np.clip(base, 0, 1), np.clip(shade, 0, 1), mm)
say("painted")

# bones
bones = {k: (a, b, p) for k, (a, b, p) in B.BONES.items()}
for g, sd in ((1, ".L"), (-1, ".R")):
    f = A(g, 1, 1); e = A(Fc.EX * .001 * g, B.CHIN + Fc.EY * .001, .035); bones["eye" + sd] = (e, e + A(0, 0, .03), "head")
    for n, (P, top) in Hr.CHAINS.items():
        for i in range(len(P) - 1): bones[f"{n}{i+1}{sd}"] = (P[i] * f, P[i + 1] * f, (top + sd if top != "head" else top) if i == 0 else f"{n}{i}{sd}")
    bones["weapon" + sd] = (GRIP[0] * f, GRIP[1] * f, "hand" + sd)
bones["ahoge1"] = (Hr.AHOGE[0], Hr.AHOGE[2], "head"); bones["ahoge2"] = (Hr.AHOGE[2], Hr.AHOGE[4], "ahoge1")
for n, (P, top) in Cl.CH.items():
    for i in range(len(P) - 1): bones[f"{n}{i+1}"] = (P[i], P[i + 1], top if i == 0 else f"{n}{i}")
names = []; 
def walk(n): names.append(n); [walk(k) for k, v in bones.items() if v[2] == n]
walk("hips"); assert len(names) == len(bones); J = {n: i for i, n in enumerate(names)}; say(len(names), "bones")

def joined(L):
    o = {}; off = np.cumsum([0] + [len(p.V) for p in L]); o["V"] = np.vstack([p.V for p in L]); o["N"] = np.vstack([p.normals() for p in L]); o["T"] = np.vstack([p.tex for p in L]); o["F"] = np.vstack([p.tris() + k for p, k in zip(L, off)]); W = np.zeros((len(o["V"]), len(names)), np.float32)
    for p, k in zip(L, off):
        for n, w in p.W.items(): W[k:k + len(p.V), J[n]] = w
    i = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, i, 1); w /= w.sum(1, keepdims=True); i[w < 1e-4] = 0; w[w < 1e-4] = 0; w /= w.sum(1, keepdims=True); o["J"], o["W"] = i, w; o["K"] = {}
    for k in Fc.KEYS:
        d = np.zeros_like(o["V"]); any_ = False
        for p, q in zip(L, off):
            if k in p.keys: d[q:q + len(p.V)] = p.keys[k]; any_ = True
        if any_: o["K"][k] = d
    return o
GROUP = {"Face": ["face", "lash", "eye", "mouth"], "Body": ["skin"], "Hair": ["hair"], "Outfit": ["cloth", "metal"]}; WEAPON = ("blade", "habaki", "guard", "grip", "pommel")
meshes = {g: [(m, joined([p for p in by[m] if not p.name.startswith(WEAPON)])) for m in ms] for g, ms in GROUP.items()}; meshes["Katana"] = [("metal", joined([p for p in by["metal"] if p.name.startswith(WEAPON)]))]
say("triangles", {g: sum(len(o["F"]) for _, o in v) for g, v in meshes.items()})
import pickle; pickle.dump({"meshes": meshes, "bones": bones, "names": names, "img": {k: tuple(None if q is None else (q * 255 + .5).astype(np.uint8) for q in v) for k, v in img.items()}}, open("model.pkl", "wb"))
say("saved")
