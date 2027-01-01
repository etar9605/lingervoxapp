"""The dress, shoes, small metal things and the two swords. Angles go round the body from the front (0) toward her left (+)."""
import numpy as np
from geo import *
import body as B
from body import H, HD, HZ, HN, WR, D, SH, EL, ANK
DEG = np.pi / 180
def hug(a, y, off):
    """A point `off` above the trunk, looking out from its middle at angle a."""
    a, y = np.broadcast_arrays(np.asarray(a, float), np.asarray(y, float)); off = np.broadcast_to(off, a.shape); d = np.stack([np.sin(a), 0 * a, np.cos(a)], -1); c = np.stack([0 * a, y, table(B.TR, y)[..., 3]], -1); r = np.full(a.shape, .10)
    for _ in range(22): r = np.clip(r - .8 * (B.torso(c + d * r[:, None], cloth=True) - off), .01, .3)
    return c + d * r[:, None]
SKT = np.array([[.70, .150, .124, .140], [.76, .156, .124, .136], [.82, .166, .121, .132], [.88, .176, .114, .127], [.94, .176, .105, .120], [1.00, .162, .098, .102], [1.075, .136, .089, .085], [1.13, .0945, .0775, .0680], [1.158, .0830, .0745, .0640], [1.178, .0816, .0730, .0635]])
def skirt(a, y, off):
    a, y = np.broadcast_arrays(np.asarray(a, float), np.asarray(y, float)); w, f, b = np.moveaxis(table(SKT, y), -1, 0); s, c = np.sin(a), np.cos(a); e = 2 / 2.2; p = lambda q: np.sign(q) * np.abs(q) ** e; d = np.where(c > 0, f, b); return np.stack([p(s) * (w + off), y, p(c) * (d + off)], -1)
TOPL = lambda a: 1.338 + .006 * np.cos(a * 2) - .006 * np.exp(-(a / .16) ** 2)
def legs_follow(V, much=.8):
    """A short skirt swings with the thighs, but less than they do."""
    y = V[:, 1]; k = much * ss(1.03 - y, 0, .16); l = ss(V[:, 0], -.07, .07); W = {"hips": 1 - k, "upperLeg.L": k * l, "upperLeg.R": k * (1 - l)}; s = ss(y, 1.02, 1.11); W = {n: w * (1 - s) for n, w in W.items()}; W["spine"] = s; return W
NT = 7   # chains in the long skirt
TA = np.linspace(40, 320, NT) * DEG
def train(a, v, off=0.):
    """The long skirt: from the waist, out and down to the floor, open in front, higher behind."""
    sa = (a / DEG + 180) % 360 - 180; d = np.abs(sa); a = (sa + np.sign(sa) * 30 * np.clip(1 - d / 180, 0, 1) * (1 - ss(v, 0, .8))) * DEG; hem = table([[38, .018], [60, .065], [90, .175], [130, .215], [180, .235]], d)[..., 0] + np.where(sa < 0, .050, 0) * (1 - ss(d, 70, 120)) * ss(d, 36, 50) + np.where(sa < 0, .022, 0) * (1 - ss(d, 70, 120)); y = mix(1.160, hem, v); top = skirt(a, np.maximum(y, .93), .003 + off); s, c = np.sin(a), np.cos(a); f = ss(v, .05, 1.1) ** .92
    wide = np.stack([s * .505 + .042 - (1 - ss(d, 42, 88)) * np.where(sa > 0, .095, .062), y, c * .30 - .085], -1); P = mix(top, wide, f[..., None]); P[..., 1] = y; P = P + np.stack([s, 0 * a, c], -1) * (.016 * ss(v, .02, .16))[..., None]; am = .078 * ss(v, .04, 1) ** 1.05; w = np.sin(a * 11.5 + .9 * np.sin(a * 2)) ; fold = am * (w * .55 + .45 * (1 - 2 * np.abs(np.sin(a * 5.75 + 1.1)) ** .7)); n = np.stack([s, 0 * a, c], -1); return P + n * (fold + off)[..., None]
CH = {f"train{i+1}_": (np.array([train(np.array([TA[i]]), np.array([v]))[0] for v in (.10, .34, .58, .80, 1.0)]), "hips") for i in range(NT)}
def train_weights(u, v):
    x = np.clip(u, 0, 1) * (NT - 1); W = {}; h = 1 - ss(v, .06, .24)
    k = np.array([.10, .34, .58, .80, 1.0]); m = (k[:-1] + k[1:]) / 2
    for i in range(NT):
        wi = np.clip(1 - np.abs(x - i), 0, 1)
        for j in range(4):
            if j == 0: t = 1 - ss(v, m[0], m[1])
            elif j == 3: t = ss(v, m[2], m[3])
            else: t = ss(v, m[j - 1], m[j]) * (1 - ss(v, m[j], m[j + 1]))
            W[f"train{i+1}_{j+1}"] = wi * t * (1 - h)
    W["hips"] = h * (1 - ss(v, 0, .03) * 0); return W
def outward(p, c=None):
    """Turns a sheet so its front looks away from the body's axis."""
    n = len(p.V) if not p.back.any() else int((p.back == 0).sum()); V = p.V[:n]; q = V - (A(0, 0, 0) if c is None else c); q = q * A(1, 0, 1) if c is None else q
    if (p.normals()[:n] * q).sum() < 0: raise ValueError(p.name + " looks inward")
    return p
def build():
    out = []; on = lambda p, kind, W=None: (setattr(p, "kind", kind), setattr(p, "W", W(p) if callable(W) else W or (B.trunk_weights(p.V) if p.mat == 'cloth' else B.trunk_weights(np.tile(p.V.mean(0), (len(p.V), 1))))), out.append(p), p)[-1]
    flip = lambda f: (lambda u, v: f(1 - u, v)); mid = lambda p: half(p)
    # bodice; a runs round her, u x v must look outward so u goes from left to right
    def bod(u, v): a = (.5 - u) * TAU; l = np.where(a > 0, a, 0); bot = 1.152 - .072 * ss(a, 14 * DEG, 62 * DEG) - .030 * ss(np.abs(a), 1.7, 2.9) * (a < 0) + .042 * ss(a, 1.6, 3.14); y = mix(TOPL(a), bot, v); P = hug(a, y, .0042 + .0034 * ss(v, .8, 1)); return mix(P, skirt(a, y, .0075), ss(1.168 - y, 0, .022)[..., None])
    on(outward(sheet("bodice", "cloth", bod, 128, 34, (.68, .24), closed=True, thick=.0022)), "bodice")
    # neck piece: from the collar to an edge that leaves the breastbone bare
    edge = np.array([[.0035, 1.418, .030], [.019, 1.397, .050], [.041, 1.373, .068], [.064, 1.351, .072], [.080, 1.339, .060], [.0850, 1.350, .038], [.0850, 1.376, .014], [.0850, 1.402, -.012], [.0850, 1.382, -.040], [.089, 1.340, -.058], [.080, 1.322, -.082], [.045, 1.318, -.092], [0, 1.317, -.094]])
    ring = lambda t: np.stack([np.sin(t * np.pi) * .0475, np.full_like(t, 1.428) + .006 * t, -.008 + np.cos(t * np.pi) * .0425], -1); solid = lambda p: melt(B.torso(p, cloth=True), B.arm(B.half(p)), .035)
    for g, sd in ((1, ".L"), (-1, ".R")):
        def yoke(u, v):
            i, o = ring(u), curve(edge, u); P = mix(i, o, v[:, None]); P = settle(solid, P, .0085, it=14, limit=.03); P[:, 0] = np.where(u >= .9999, 0, P[:, 0]); return P * A(g, 1, 1)
        on(sheet("yoke" + sd, "cloth", (lambda u, v: yoke(u, v)) if g < 0 else flip(yoke), 84, 30, (.34, .13), thick=.0022), "yoke", lambda p: B.trunk_weights(p.V, .45))
        def collar(u, v): a = mix(4.5 * DEG, np.pi, u); up = .0420 * (1 - .62 * (1 - ss(u, 0, .17)) ** 2) + .003 * u; y = 1.4225 + .007 * u + (1 - v) * up; r = .0400 - .0012 * (1 - v) + .0020 * np.exp(-((v - 0) / .1) ** 2); return np.stack([np.sin(a) * r, y, -.007 + np.cos(a) * (r - .0045) + .004 * (1 - v)], -1) * A(g, 1, 1)
        on(outward(sheet("collar" + sd, "cloth", collar if g < 0 else flip(collar), 56, 12, (.17, .045), thick=.0024), A(0, 1.44, -.007)), "collar")
    # the white turned-down collar: one broad flap, one short, a fold of ribbon between
    def flap(a0, a1, deep, lean=0., lift=.0): 
        def f(u, v): a = mix(a1, a0, u) * DEG; k = 1 - u; dp = table(deep, k)[..., 0]; y = TOPL(a) + .0035 - v * dp + .004 * np.sin(np.pi * v) * 0; off = .0070 + .0075 * np.sin(np.pi * np.clip(v * .62 + .04, 0, 1)) + lift - .0055 * np.exp(-(v / .10) ** 2); return hug(a + lean * v * DEG, y, off)
        return f
    on(outward(sheet("flap_wide", "cloth", flap(-13, 72, [[0, .060], [.10, .056], [.4, .038], [.7, .021], [1, .004]], lean=6), 70, 14, (.16, .06), thick=.0020)), "flap")
    on(outward(sheet("flap_short", "cloth", flap(-68, -25, [[0, .020], [.25, .040], [.7, .034], [1, .016]], lean=-5), 36, 14, (.08, .05), thick=.0020)), "flap")
    for i, (a, l, ln, lf) in enumerate(((-21, .040, -10, .0035), (-16.5, .034, 7, .0055), (-26, .030, -16, .0015))): on(outward(sheet(f"ribbon{i}", "cloth", lambda u, v: hug((a + ln * v + (.5 - u) * (5.5 + 5 * v)) * DEG, TOPL(a * DEG) + .004 - v * l - .006 * u * v, .0085 + lf + .003 * np.sin(u * np.pi) + .004 * np.sin(np.pi * v)), 8, 14, (.02, .045), thick=.0015)), "flap")
    # skirts, from the inside out
    def inner(u, v): a = (.5 - u) * TAU; h = .866 + .0035 * np.abs(np.sin(a * 16)); y = mix(1.155, h, v); return skirt(a, y, -.0075 + .003 * v + .003 * v * np.sin(a * 14))
    on(outward(sheet("skirt_inner", "cloth", inner, 192, 14, (.95, .26), closed=True, thick=.0015)), "inner", lambda p: legs_follow(p.V))
    def pleats(u, v):   # three knife pleats, each hem a step higher
        k = (1 - u) * 3; i = np.clip(np.floor(k), 0, 2); f = k - i; a = mix(mix(13, 37, 1 - u), mix(-16, 38, 1 - u), ss(v, 0, 1) * .4 + v * .6) * DEG; h = A(.772, .782, .812)[i.astype(int)] + .010 * f; y = mix(1.154, h, v); return skirt(a, y, -.0035 + v * (.005 + .013 * (1 - f) ** 1.0 * ss(f, 0, .07)) + .002 * i)
    on(outward(sheet("pleats", "cloth", pleats, 90, 28, (.20, .36), thick=.0018)), "white", lambda p: legs_follow(p.V))
    def wing(u, v): k = 1 - u; a = mix(mix(37, 50, k), mix(50, 98, k), v ** .85) * DEG; h = table([[0, .800], [.18, .806], [.7, .862], [1, .905]], k)[..., 0]; y = mix(1.147, h, v); return skirt(a, y, .000 + v * (.008 + .007 * np.sin(k * np.pi * 2.2 + .5)))
    on(outward(sheet("wing", "cloth", wing, 50, 30, (.16, .32), thick=.0018)), "white", lambda p: legs_follow(p.V))
    def wrap(u, v): k = 1 - u; a = mix(-118, mix(30, -11, v ** 1.1), k) * DEG; h = table([[0, .872], [.30, .858], [.62, .815], [1, .768]], k)[..., 0]; y = mix(1.160, h, v); pinch = .0028 * np.exp(-((v - .07) / .05) ** 2) * np.sin(k * 30 + v * 40) * ss(k, .3, .6); return skirt(a, y, .0010 + .0035 * ss(v, 0, .08) + v * .010 + .007 * v * np.sin(k * 7.5 + .6) + pinch)
    on(outward(sheet("wrap", "cloth", wrap, 64, 32, (.38, .36), thick=.0022)), "wrap", lambda p: legs_follow(p.V))
    p = sheet("train", "cloth", lambda u, v: train(mix(TA[-1] + .03, TA[0] - .03, u), v), 200, 44, (1.15, 1.10), thick=.0026); on(outward(p), "train", lambda p: train_weights(1 - p.UV[:, 0], p.UV[:, 1]))
    # waist seam, buttons, jewels, chain
    w = on(sheet("waist", "cloth", lambda u, v: hug((.5 - u) * TAU, mix(1.164, 1.148, v) - .0015, .0052 + .0012 * np.sin(np.pi * v) - .0045 * ss((.5 - u) * TAU, .05, .35)) * A(1, 1, 1), 110, 5, (.6, .016), closed=True), "waist")
    def stud(name, a, y, r, kind, off=.007, flat=.6, W=None): P = hug(np.array([a]), np.array([y]), off)[0]; n = unit(grad(lambda p: B.torso(p, cloth=True), P[None], .004))[0]; q = ball(name, "metal", P, A(r, r * flat, r), 18, axis=n); on(q, kind, W); return q
    for i, (x, y) in enumerate(((-33, 1.248), (1, 1.248), (-42, 1.186), (-8, 1.186))): stud(f"button{i}", x * DEG, y, .0050, "gold", .0064); stud(f"buttonrim{i}", x * DEG, y, .0059, "gold", .0050, .30)
    stud("flapgem", 73 * DEG, 1.338, .0055, "gem_blue", .010, .8)
    c = A(0, 1.4150, .0365); nn = unit(A(0, .35, 1.)); on(ball("clasp", "metal", c, A(.0052, .0034, .0052), 16, axis=nn), "gem_violet"); 
    for x in (-.0105, .0105): on(ball("clasp_side", "metal", c + A(x, .0012, -.0012), .0030, 12), "gold"); on(ball("clasp_pearl", "metal", c + A(x * 1.62, .0024, -.0032), .0019, 10), "pearl")
    P = skirt(37 * DEG, 1.078, .012); on(ball("skirtbutton", "metal", P, A(.0062, .0062, .0045), 16), "gold", lambda p: legs_follow(p.V)); on(tube("skirtchain", "metal", np.array([skirt(35 * DEG, 1.152, .0115), skirt(36 * DEG, 1.12, .0125), P]), .0009, 10, 6), "gold", lambda p: legs_follow(p.V))
    a = np.linspace(0, TAU, 41); cen = SH + D * .072; x = unit(np.cross(D, ZF := A(0, 0, 1))); z = np.cross(x, D); q = cen + x * np.cos(a)[:, None] * .036 + z * np.sin(a)[:, None] * .036 + D * (.004 * np.cos(a))[:, None]; q = settle(lambda p: melt(B.arm(p), B.torso(p), .035), q, .0016, 12); aw = lambda p: {"upperArm.L": np.ones(len(p.V))}; on(tube("armcord", "metal", q, .0009, 80, 6), "black", aw)
    for i in range(40): on(ball(f"bead{i}", "metal", q[i], .0017 if i % 3 else .0023, 8), "black" if i % 3 else "silver", aw)
    # shoes
    def sole(p):
        q = p * A(1, 1.25, 1); k = A(1, 1.25, 1); toe = melt(bone(q, A(.073, .030, .085) * k, A(.079, .0185, .158) * k, .0300, .0085), bone(q, A(.088, .032, .070) * k, A(.081, .0185, .150) * k, .0230, .0085), .01); return melt(B.leg(p), toe, .012)
    TOPS = [[-.09, .104], [-.055, .099], [-.030, .078], [.000, .056], [.035, .040], [.062, .034], [.080, .040], [.092, .060], [.11, .12], [.2, .2]]
    def shoe(p):
        s = sole(p); o = s - .0034; o = np.maximum(o, (p[:, 1] - table(TOPS, p[:, 2])[..., 0]) * .8); o = np.where(p[:, 2] > .02, o, o); sl = np.maximum(s - .0050, p[:, 1] - table([[-.09, .070], [-.045, .064], [0, .040], [.04, .013], [.06, .0085], [.2, .0085]], p[:, 2])[..., 0]); o = np.minimum(o, sl)
        h = bone(p * A(1, 1, 1), A(.066, .070, -.050), A(.066, -.004, -.066), .0205, .0088); o = melt(o, np.maximum(h, p[:, 1] - .078), .010); return np.maximum(o, .0005 - p[:, 1])
    V, F, N = carve(shoe, (.02, -.004, -.10), (.13, .125, .185), .0015, 9000); p = Part("shoe.L", "cloth", V, np.c_[F, np.full(len(F), -1)], np.zeros((len(V), 2)), (.3, .3)); p.N = N; p.back = np.zeros(len(V)); p.solid = True; sw = lambda p: B.leg_weights(p.V, {"hips": np.zeros(len(p.V))}) ; on(p, "shoe", sw)
    # a bound edge round the opening of the shoe, found from both sides at the height of the cut
    z = np.linspace(-.085, .095, 260); y = table(TOPS, z)[..., 0]; E = []
    for g in (-1, 1):
        x = np.full(260, .072 + .055 * g)
        for _ in range(60): x = x - g * (sole(np.stack([x, y, z], 1)) - .0034) * .7
        E.append(x)
    ok = (E[1] - E[0] > .004) & (np.abs(sole(np.stack([E[0], y, z], 1)) - .0034) < 6e-4) & (np.abs(sole(np.stack([E[1], y, z], 1)) - .0034) < 6e-4); i = np.flatnonzero(ok); i = i[::max(1, len(i) // 30)]
    q = np.vstack([np.stack([E[0][i], y[i], z[i]], 1), np.stack([E[1][i], y[i], z[i]], 1)[::-1]]); q = np.vstack([q, q[:1]]); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; t = np.linspace(0, d[-1], 73); q = np.stack([np.interp(t, d, q[:, j]) for j in range(3)], 1)
    for _ in range(3): q[:-1] = (np.roll(q[:-1], 1, 0) + 2 * q[:-1] + np.roll(q[:-1], -1, 0)) / 4; q[-1] = q[0]
    fl = lambda p: B.leg(p); s1 = len(out); on(tube("trim_edge.L", "cloth", q, .0026, 110, 8, face=A(.05, 1, .1)), "ribbon", sw); nf = lambda P: unit(grad(fl, P)); s0 = len(out)
    def rib(name, pts, r=.0052): P = settle(fl, curve(np.array(pts), np.linspace(0, 1, 40)), .0016, 14, .03); on(tube(name + ".L", "cloth", P, lambda t: r, 48, 10, .24, nf), "ribbon", sw)
    rib("strap1", [(.040, .036, .066), (.052, .066, .056), (.074, .078, .044), (.095, .060, .030), (.101, .040, .016)])
    rib("strap2", [(.036, .042, .030), (.046, .080, .020), (.066, .108, .012), (.088, .138, -.006), (.088, .160, -.034), (.066, .168, -.050), (.044, .172, -.030)])
    rib("strap3", [(.100, .044, .004), (.092, .080, .006), (.070, .110, .012), (.048, .136, -.004), (.042, .158, -.030), (.062, .168, -.050), (.088, .172, -.030)])
    a = np.linspace(0, TAU, 25); q = settle(fl, A(.067, .174, -.022) + np.stack([np.sin(a) * .035, 0 * a, np.cos(a) * .035], 1), .0018, 14); on(tube("strap4.L", "cloth", q, .0052, 48, 10, .24, nf), "ribbon", sw)
    k = A(.097, .172, -.040); ow = unit(A(.8, 0, -.5)); tn = unit(np.cross(ow, A(0, 1, 0))); K1 = lambda c, x, y, o=0.: c + tn * x + A(0, 1, 0) * y + ow * o; on(ball("knot.L", "cloth", K1(k, 0, 0, .004), A(.0068, .0062, .0068), 12), "ribbon", sw)
    for sg in (1, -1):
        on(tube(f"bow{sg}.L", "cloth", np.array([K1(k, 0, 0, .004), K1(k, .020 * sg, .012, .012), K1(k, .036 * sg, .006, .010), K1(k, .032 * sg, -.006, .006), K1(k, .014 * sg, -.004, .004), K1(k, 0, 0, .004)]), lambda t: .0060 * (.55 + .5 * np.sin(np.pi * t)), 36, 10, .2, lambda P: unit(np.cross(np.gradient(P, axis=0), ow))), "ribbon", sw)
        on(tube(f"bowend{sg}.L", "cloth", np.array([K1(k, 0, 0, .003), K1(k, .010 * sg, -.022, .012), K1(k, .020 * sg, -.050, .010), K1(k, .018 * sg, -.072, .016)]), lambda t: .0045 + .0022 * t, 20, 10, .22, ow), "ribbon", sw)
    for p in out[s1:] + [q for q in out if q.name == "shoe.L"]: m = p.mirror(); m.kind = p.kind; m.back = getattr(p, "back", np.zeros(len(p.V))); out.append(m); 
    # a sword, made standing in the left hand; the other is its mirror
    O = H(.066, 0, .0215); X = unit(HZ + HD * .16); Y = unit(HD - X * (HD @ X)); Zs = np.cross(X, Y)
    def blade(u, v):
        s = .050 + v * .755; w = .0132 - .0030 * v; tip = ss(v, .945, 1); th = .0034 * (1 - .25 * v); a = u * TAU; prof = np.array([[1, 0], [.25, 1], [-.72, .82], [-1, .30], [-1, -.30], [-.72, -.82], [.25, -1], [1, 0]]); q = np.stack([np.interp(u, np.linspace(0, 1, 8), prof[:, i]) for i in (0, 1)], 1); cv = -.016 * (v - .15) ** 2 * 1.2
        y = q[:, 0] * w; y = np.where(tip > 0, mix(y, -w * .92, tip * (q[:, 0] + 1) / 2), y); return O + X * s[:, None] + Y * (y + cv)[:, None] + Zs * (q[:, 1] * th * (1 - .85 * tip))[:, None]
    wp = lambda p: {"weapon.L": np.ones(len(p.V))}; n0 = len(out); p = sheet("blade.L", "metal", blade, 28, 70, (.06, .76), closed=True); p.back = np.zeros(len(p.V)); c = O + X * .4 + Y * 0
    if ((p.V - p.V.reshape(71, 29, 3).mean(1).repeat(29, 0)) * p.normals()).sum() < 0: p.F = p.F[:, ::-1]; p.N = None
    on(p, "blade", wp); hx = lambda s, y=0.: O + X * s + Y * y; nz = lambda P: np.tile(Zs, (len(P), 1)); nrm = lambda P: np.tile(Y, (len(P), 1))
    on(tube("habaki.L", "metal", np.array([hx(.036), hx(.046), hx(.062)]), lambda t: .0142, 6, 16, .42, nz), "gold", wp); on(tube("guard.L", "metal", np.array([hx(.029), hx(.0325), hx(.036)]), lambda t: .0185, 4, 24, .62, nz), "iron", wp)
    on(tube("grip.L", "metal", np.array([hx(.030), hx(-.05, -.001), hx(-.14, -.003), hx(-.190, -.006)]), lambda t: .0128 - .0012 * np.sin(np.pi * t), 60, 18, .72, nz, size=(.08, .22)), "grip", wp); on(tube("pommel.L", "metal", np.array([hx(-.186, -.006), hx(-.196, -.0065), hx(-.203, -.007)]), lambda t: .0140, 6, 18, .74, nz), "gold", wp)
    for p in out[n0:]: m = p.mirror(); m.kind = p.kind; out.append(m)
    return out, (O, O + X * .2)
