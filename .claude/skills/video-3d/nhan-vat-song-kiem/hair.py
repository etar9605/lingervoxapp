"""Hair: a shell, clumps combed over it, two loose braids tied in red and the long tails below them. Left side first, the right is made alike with its own chance."""
import numpy as np
from geo import *
from body import CHIN
from face import skull
CROWN = (223, .0)
T0 = A(.165, 1.168, -.112)
BRAID = np.array([[.084, 1.556, -.066], [.128, 1.496, -.090], [.160, 1.412, -.112], [.182, 1.322, -.122], [.180, 1.236, -.120], T0])
BR = lambda t: table([[0, .034], [.18, .050], [.45, .066], [.68, .071], [.86, .058], [1, .021]], t)[..., 0]
TG = np.array([[[.175, 1.030, -.135], [.275, .878, -.205], [.345, .720, -.235], [.375, .630, -.240], [.390, .570, -.240]], [[.183, 1.030, -.130], [.300, .878, -.135], [.434, .685, -.130], [.560, .490, -.110], [.605, .355, -.080]], [[.210, 1.050, -.125], [.415, .975, -.120], [.595, .840, -.100], [.636, .724, -.070], [.570, .647, -.030]]])   # inner, main and outer run of a tail, measured on the drawing
_TR = None
def clear(P, gap):
    """Keeps hair on the outside of the long skirt."""
    global _TR
    if _TR is None:
        import cloth as Cl; from scipy.spatial import cKDTree; a, v = np.meshgrid(np.linspace(40, 320, 260) * np.pi / 180, np.linspace(.05, 1, 70)); S = Cl.train(a, v); n = np.cross(np.gradient(S, axis=1), np.gradient(S, axis=0)); o = S - S.mean(1, keepdims=True); n = n * np.sign((n * o).sum(-1, keepdims=True)); _TR = (cKDTree(S.reshape(-1, 3)), S.reshape(-1, 3), unit(n.reshape(-1, 3)))
    t, S, n = _TR; P = P.copy()
    for _ in range(5): d, i = t.query(P); s = ((P - S[i]) * n[i]).sum(-1); m = (s < gap) & (d < .16); P[m] += n[i][m] * (gap - s[m])[:, None]
    return P
def tail(q, dz=0., drop=0.):
    k = np.clip(q / .6, None, 1) if q < .6 else (q - .6) / .4; G = mix(TG[0], TG[1], k) if q < .6 else mix(TG[1], TG[2], min(k, 1)) + max(0, q - 1) * A(.10, .03, 0); G = G.copy(); t = np.linspace(.2, 1, 5); G[:, 2] += dz * t; G[:, 1] -= drop * t ** 2
    return np.vstack([T0, clear(curve(np.vstack([T0, G]), np.linspace(.12, 1, 7)), .045)])
# chains of bones: name -> points
CHAINS = {"braid": (curve(BRAID, [0, .3, .6, 1]), "head"), "tail": (curve(tail(.5), [0, .17, .34, .51, .70, 1]), "braid3"), "side": (np.array([[.070, CHIN + .085, .050], [.072, CHIN + .035, .062], [.050, CHIN - .020, .078]]), "head"), "back": (np.array([[.088, CHIN + .060, .012], [.094, CHIN + .005, .020], [.090, CHIN - .060, .030]]), "head")}
AHOGE = np.array([[-.012, CHIN + .229, .004], [-.030, CHIN + .252, .006], [-.026, CHIN + .276, .010], [-.004, CHIN + .290, .016], [.022, CHIN + .283, .020]])
def chain(base, n, t, sd=".L", top="head", grip=0.):
    """Weights along a chain of n bones for t in 0..1; before `grip` the root still holds on to `top`."""
    x = np.clip(t, 0, 1) * n; i = np.clip(x - .5, 0, n - 1); lo = np.floor(i).astype(int); f = ss(i - lo, .1, .9); W = {f"{base}{k+1}{sd}": np.where(lo == k, 1 - f, 0) + np.where(lo + 1 == k, f, 0) for k in range(n)}
    if grip: h = 1 - ss(t, 0, grip); W = {k: w * (1 - h) for k, w in W.items()}; W[top] = h
    return W
def build(paint):
    out = []; rng = np.random.default_rng(7); R = lambda a, b: rng.uniform(a, b); MID = A(0, CHIN + .112, -.006); away = lambda P: P - MID; beside = lambda P: (P - MID) * A(1, .12, 1)
    def L(name, pts, w, d, W=None, face=away, **k):
        k.setdefault("phase", R(0, 6)); w_ = w if callable(w) else (lambda t: w * (.62 + .5 * np.sin(np.pi * np.clip(t * .80 + .12, 0, 1))) * np.clip(1 - t ** 3.2, 0, 1) ** .75); d_ = d if callable(d) else (lambda t: d * np.clip(1 - t ** 4, 0, 1) ** .6 * (1 - .35 * t)); p = lock(name, "hair", pts, w_, d_, face, paint=paint, **k); p.W = W if isinstance(W, dict) else W(p) if W else {"head": np.ones(len(p.V))}; p.seed = R(0, 1); out.append(p); return p
    S = lambda rows: np.array([skull(y, a, o) for y, a, o in rows])
    # the shell, open round the face
    def cap(u, v): g = mix(.50, 1.28, ss(v, .28, .50)) + .75 * ss(v, .62, .92); a = mix(g, TAU - g, u); return skull(mix(226, 22, v), a, 8 + 4 * ss(v, 0, .2))
    c = sheet("hair_cap", "hair", lambda u, v: cap(1 - u, v), 60, 40, (.42, .24), paint); c.W = {"head": np.ones(len(c.V))}; c.seed = .5; c.iscap = True
    if (c.normals() * (c.V - MID)).sum() < 0: c.F = c.F[:, ::-1]; c.N = None
    out.append(c)
    # fringe: where it ends round the face, at what height, how wide; straight and choppy, parted from the side locks
    for i, (a, y, w, ln) in enumerate([(-.66, 138, 20, -.02), (-.51, 132, 25, .00), (-.35, 120, 28, .05), (-.19, 106, 30, .08), (-.03, 108, 30, .09), (.13, 103, 29, .08), (.29, 113, 28, .06), (.44, 125, 25, .03), (.58, 136, 20, .03)]):
        o = 5.0 * (i % 2); L(f"bang{i}", S([(226, a * .2 - .05, 15), (214, a * .60 - .05, 20 + o), (188, a * .86 - .03, 24 + o), (152, a * .98, 23 + o), (124, a + ln * .4, 17 + o), (y, a + ln, 10 + o)]), w * .00128, .0095, steps=28, K=16, ridges=3, ridge=.17, hugr=.10)
    for i, (a, y, l) in enumerate([(-.43, 115, .05), (.05, 101, .07), (.37, 112, .03), (-.60, 124, -.02)]): L(f"bangthin{i}", S([(214, a * .6, 24), (180, a * .9, 28), (140, a, 26), (y, a + l, 13)]), .0072, .0042, K=10, ridges=1, steps=20, hugr=.10)
    for g, sd in ((1, ".L"), (-1, ".R")):
        m = A(g, 1, 1); SS = lambda rows: np.array([skull(y, a, o) for y, a, o in rows]) * m; sgn = lambda P: P * m; n0 = len(out)
        side = lambda p: chain("side", 2, (CHIN + .090 - p.V[:, 1]) / .115, sd, "head", .45); bk = lambda p: chain("back", 2, (CHIN + .070 - p.V[:, 1]) / .14, sd, "head", .45)
        # the big lock that frames the face, curving in under the jaw, and those behind it
        end = A(.030, CHIN - .010, .092) if g < 0 else A(.044, CHIN + .002, .088)
        L("frame1" + sd, np.vstack([SS([(226, .22, 16), (214, .58, 24), (186, .80, 33), (147, .93, 35), (104, 1.00, 31)]) * m, [[.0880, CHIN + .066, .048], [.0850, CHIN + .034, .060], [.0660, CHIN + .006, .078], end]]) * m, lambda t: .064 * (.36 + .68 * np.sin(np.pi * np.clip(t * .88 + .06, 0, 1))) * np.clip(1 - t ** 3, 0, 1) ** .8, .016, side, steps=46, K=20, ridges=4, ridge=.14, hugr=.085, face=beside)
        L("frame2" + sd, np.vstack([SS([(225, .50, 15), (207, .96, 25), (173, 1.24, 31), (126, 1.38, 30), (86, 1.40, 26)]) * m, [[.0985, CHIN + .040, .034], [.0960, CHIN + .010, .048], [.0800, CHIN - .016, .064], [.0670, CHIN - .020, .071]]]) * m, .058, .016, side, steps=44, K=18, ridges=3, ridge=.15, hugr=.085, face=beside)
        L("frame3" + sd, np.vstack([SS([(225, .95, 12), (201, 1.44, 22), (161, 1.70, 27), (111, 1.76, 27)]) * m, [[.1060, CHIN + .060, .010], [.1100, CHIN + .018, .018], [.1000, CHIN - .018, .036], [.0880, CHIN - .034, .044]]]) * m, .058, .016, bk, steps=42, K=18, ridges=3, ridge=.15, hugr=.085, face=beside)
        L("frame4" + sd, np.vstack([SS([(190, .74, 38), (150, .92, 40), (105, .99, 35)]) * m, [[.0760, CHIN + .060, .064], [.0700, CHIN + .020, .076], [.0560, CHIN + .004, .084]]]) * m, .0085, .005, side, steps=26, K=10, ridges=1, hugr=.085, face=beside)
        # combed back from the crown and from the parting to where the braid begins
        G = (36, 2.28)
        for i in range(6):
            a0 = mix(1.50, 2.95, i / 5); t = np.linspace(0, 1, 7); rows = [(mix(224, G[0], k ** 1.15), a0 * ss(k, -.35, .22) * (1 - ss(k, .25, 1)) + mix(a0, G[1] + .25 * (i / 5 - .5), ss(k, .25, 1)) * ss(k, .25, 1), 13 + 15 * np.sin(np.pi * min(1, k * 1.1)) + 2 * (i % 2)) for k in t]; rows = [(y, max(a, .2), o) for y, a, o in rows]; L(f"comb{i}" + sd, SS(rows), lambda t: .050 * (.50 + .55 * np.sin(np.pi * np.clip(t * .9 + .05, 0, 1))) * (1 - .55 * ss(t, .6, 1)), .0150, steps=34, K=16, ridges=3, ridge=.16, hugr=.10)
        for i in range(5):
            y0 = mix(200, 66, i / 4); t = np.linspace(0, 1, 6); L(f"part{i}" + sd, SS([(mix(y0, G[0] - 4 + i * 1.5, k ** 1.25) + 6 * np.sin(np.pi * k), mix(3.13, G[1] + .06, k ** .9), 10 + 14 * np.sin(np.pi * min(1, k + .12)) + 2 * (i % 2)) for k in t]), lambda t: .040 * (.45 + .6 * np.sin(np.pi * np.clip(t * .85 + .08, 0, 1))) * (1 - .4 * ss(t, .6, 1)), .0115, steps=24, K=14, ridges=3, ridge=.22, hugr=.10)
        # the braid: three fat strands over one another, each with thinner hair lying on it
        tt = np.linspace(0, 1, 60); C = curve(BRAID, tt); face = A(.35, 0, 1.); al, sdv, ov = frames(C, np.tile(unit(face), (60, 1))); r = BR(tt); cyc = 1.38
        brw = lambda p: chain("braid", 3, p.UV[:, 1], sd, "head", .22)
        for k in range(3):
            th = TAU * (cyc * tt + k / 3) + .4; st = C + sdv * (np.sin(th) * r * .56)[:, None] + ov * (np.sin(2 * th) * r * .36)[:, None]; f = lambda P, q=st, c=C: unit((curve(q, np.linspace(0, 1, len(P))) - curve(c, np.linspace(0, 1, len(P)))) + unit(face) * .012)
            L(f"strand{k}" + sd, sgn(st), lambda t: BR(t) * 1.42, lambda t: BR(t) * 1.10, brw, face=lambda P, f=f: f(P) * m, steps=84, K=26, ridges=4, ridge=.11, back=1.)
            for j in (1,):
                q = (j - 1) * .62 + R(-.1, .1); rr = np.interp(tt, tt, r); ff = f(tt); sdd = unit(np.cross(al, ff)); a0, a1 = .03 + .10 * j, .99 - .10 * ((j + k) % 3); s2 = st + ff * (rr * (.46 + .05 * np.cos(tt * 19 + j)))[:, None] * np.cos(q) + sdd * (rr * .60)[:, None] * np.sin(q); s2 = curve(s2, np.linspace(a0, a1, 40)); p = L(f"over{k}{j}" + sd, sgn(s2), lambda t: .024 * np.sin(np.pi * np.clip(t, .02, 1)) ** .5 * (1 - .3 * t), .0065, None, face=lambda P, f=f, a0=a0, a1=a1: f(P) * m, steps=44, K=10, ridges=1, ridge=.1); p.W = chain("braid", 3, mix(a0, a1, p.UV[:, 1]), sd, "head", .22)
        for i in range(6):   # short ends that have slipped out
            k = R(.1, .9); b = curve(C, [k])[0]; d = unit(A(R(.2, 1), R(-.9, -.1), R(-.3, .9))); L(f"slip{i}" + sd, sgn(np.array([b + d * BR(k) * .5, b + d * (BR(k) + .018), b + d * (BR(k) + .030) + A(0, -.03, 0), b + d * (BR(k) + .012) + A(0, -.07, 0)])), .0075, .0038, lambda p, k=k: chain("braid", 3, np.full(len(p.V), k), sd, "head", .22), K=8, ridges=1, steps=18, face=A(.3 * g, 0, 1))
        # the tails: broad ribbons that swing out and curl at the end
        tw = lambda p: chain("tail", 5, p.UV[:, 1], sd)
        for i in range(8):
            q = -.05 + 1.15 * (i / 4 if i < 5 else (i - 4.5) / 3); lay = 0 if i < 5 else 1; dz = R(-.02, .02) + (-.065 if lay else .015); cv = tail(q + R(-.05, .05), dz, (-.04, .05, .0, .03, .0, .05, -.05, .03)[i]); cv[1:, 0] += R(-.01, .01); cv[0] += A((q - .5) * .018, .006, -.012 * lay + .006); cu = (.25, -.2, .3, .5, 1.5, .3, -.3, .5)[i]; W0 = (.125, .135, .130, .125, .085, .13, .12, .11)[i]
            L(f"tail{i}" + sd, sgn(cv), lambda t, W0=W0: W0 * table([[0, .22], [.10, .36], [.35, .78], [.58, 1.0], [.78, .74], [.92, .30], [1, .02]], t)[..., 0], lambda t: .0135 * np.clip(1 - t ** 5, 0, 1) ** .6, tw, face=A(-.15 * g, .1, 1.), twist=lambda t, cu=cu, g=g: g * (cu * ss(t, .25, .8) + 0.5 * ss(t, .80, 1) * np.sign(cu)), steps=56, K=20, ridges=5, ridge=.10)
        for i in range(9):
            q = R(-.1, 1.3); cv = tail(q, R(-.07, .06), R(-.16, .12)); cv[4:] += A(R(-.03, .05), R(-.02, .03), 0); L(f"wisp{i}" + sd, sgn(cv), lambda t: .0050 * np.sin(np.pi * np.clip(t * .94 + .04, 0, 1)) ** .6, .003, tw, face=A(0, 0, 1.), K=6, ridges=0, steps=40)
        for i, (k, e1, e2, e3) in enumerate([(.02, A(.075, .020, .03), A(.110, -.045, .05), A(.060, -.115, .03)), (.30, A(.085, .015, .02), A(.120, -.060, .03), A(.045, -.110, .03)), (.55, A(.095, .010, -.01), A(.130, -.075, 0), A(.060, -.135, .01))]):   # loops of loose hair standing off the braid
            b = curve(C, [k])[0]; L(f"loop{i}" + sd, sgn(np.array([b, b + e1, b + e2, b + e3])), lambda t: .0042 * np.sin(np.pi * np.clip(t * .9 + .08, 0, 1)) ** .5, .0026, lambda p, k=k: chain("braid", 3, np.full(len(p.V), k), sd, "head", .22), face=A(0, 0, 1.), K=6, ridges=0, steps=30)
        # the red tie
        def band(u, v): a = u * TAU; rr = .0225 + .0045 * np.sin(np.pi * v) + .0010 * np.sin(a * 9 + v * 3); ax = unit(A(.03, -1, -.03)); x = unit(np.cross(ax, A(0, 0, 1))); z = np.cross(x, ax); return sgn(T0 + ax * ((v - .5) * .030)[:, None] + x * (np.cos(a) * rr)[:, None] + z * (np.sin(a) * rr)[:, None])
        b = sheet("tie" + sd, "cloth", band, 40, 8, (.15, .03), None, closed=True); b.kind = "red"; b.W = {f"braid3{sd}": np.ones(len(b.V))}; c = T0 * m
        if ((b.V - c) * b.normals()).sum() < 0: b.F = b.F[:, ::-1]; b.N = None
        out.append(b)
    for p in out:
        if p.name.startswith(("tail", "wisp")): m = A(1 if p.name.endswith(".L") else -1, 1, 1); p.V = clear(p.V * m, .004) * m; p.N = None
    ah = lambda p: {"head": 1 - ss(p.UV[:, 1], 0, .2), "ahoge1": ss(p.UV[:, 1], 0, .2) * (1 - ss(p.UV[:, 1], .4, .65)), "ahoge2": ss(p.UV[:, 1], .4, .65)}
    L("ahoge", AHOGE, lambda t: .0150 * table([[0, .30], [.3, .55], [.75, 1], [1, .05]], t)[..., 0], .0048, ah, face=A(-.25, .55, .8), ridges=2, K=14, steps=34); q = AHOGE.copy(); q[3:] += A(.004, .007, 0); q[4] += A(-.004, .010, 0); L("ahoge_b", q, lambda t: .0105 * table([[0, .30], [.3, .55], [.75, 1], [1, .05]], t)[..., 0], .0042, ah, face=A(-.25, .55, .8), ridges=1, K=12, steps=30)
    return out
