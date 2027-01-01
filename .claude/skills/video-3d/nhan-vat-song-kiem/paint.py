"""What every spot of the skin, hair, cloth and metal looks like. d holds u, v (place on the part), P, N (place and way it faces), ao. Returns lit colour, shaded colour and, for cloth, a height in mm. Colours are sRGB 0..1."""
import numpy as np
from geo import *
from body import CHIN, H, HD, HN, KNEE, EL, SH, FING, THUMB, half
import face as Fc
C = lambda *c: np.array(c, float)
def lay(a, b, k): return a + (np.asarray(b) - a) * np.asarray(k)[..., None]
def line(d, w, soft=.5): return 1 - ss(np.abs(d), w, w + soft)
_r = np.random.default_rng(5); _T = _r.random((64, 4096))
def n1(x, s=0): """Smooth noise along a line.""" ; i = np.floor(x).astype(int); f = x - i; f = f * f * (3 - 2 * f); s = np.asarray(s).astype(int) % 64; return mix(_T[s, i % 4096], _T[s, (i + 1) % 4096], f)
def n3(P, k): q = P * k; return (np.sin(q[:, 0] * 1.7 + 2 * np.sin(q[:, 1] * 1.1)) + np.sin(q[:, 1] * 1.9 + 2 * np.sin(q[:, 2] * 1.3)) + np.sin(q[:, 2] * 1.6 + 2 * np.sin(q[:, 0] * .9))) / 6 + .5
SKIN, SKINS = C(1., .925, .890), C(.955, .760, .760)
def warm(c, s, k, t=(1., .66, .62)): k = np.clip(k, 0, 1); return lay(c, c * C(*t), k), lay(s, s * C(1, .86, .86), k)
def skin(d, p):
    P = half(d["P"]); n = len(P); c, s = np.tile(SKIN, (n, 1)), np.tile(SKINS, (n, 1)); g = lambda q, r, k: k * np.exp(-((P - q) ** 2).sum(1) / r ** 2)
    k = g(KNEE + A(0, 0, .035), .045, .30) + g(EL + A(.005, -.01, -.03), .035, .28) + g(SH + A(.03, .025, 0), .045, .20) + .16 * ss(P[:, 1], 1.34, 1.40) * ss(P[:, 2], .02, .05) * 0
    for q in list(FING.values()) + [THUMB]: k = np.maximum(k, g(q[-1], .012, .42)); k = np.maximum(k, g(q[1] - HN * .006, .007, .22))
    k += .30 * (1 - ss(P[:, 1], .05, .13)) * (P[:, 0] < .12); c, s = warm(c, s, k)
    for nme, q in list(FING.items()) + [("thumb", THUMB)]:   # nails
        a = unit(q[3] - q[2]); dn = -unit(np.cross(a, np.cross(HN, a))) if nme != "thumb" else unit(np.cross(a, HD) * -1 + A(0, 0, .6)); sd = np.cross(a, dn); r = P - (q[3] + a * -.0012); al, si, up = r @ a, r @ sd, (d["Nh"] @ dn); w = .0044 if nme not in ("little", "thumb") else .0039 if nme == "little" else .0052; e = np.sqrt((si / w) ** 2 + ((al) / (w * 1.35)) ** 2); m = (1 - ss(e, .86, 1.0)) * ss(up, .25, .45) * (np.linalg.norm(r, axis=1) < .012); c = lay(c, C(1., .80, .80), m * .85); s = lay(s, C(.95, .66, .70), m * .85); m2 = line(e - 1, .03, .12) * ss(up, .25, .45) * (np.linalg.norm(r, axis=1) < .012); c = lay(c, C(.86, .56, .54), m2 * .55)
    c = lay(c, c * C(1, .80, .78), (1 - d["ao"]) * .55); s = lay(s, s * C(.93, .80, .82), (1 - d["ao"]) * .5); return c, s, None
def face(d, p):
    x, y = d["P"][:, 0] * 1000, (d["P"][:, 1] - CHIN) * 1000; fr = ss(d["P"][:, 2], .015, .035); n = len(x); c, s = np.tile(SKIN, (n, 1)), np.tile(SKINS, (n, 1)); ax = np.abs(x); px, py = ax - Fc.EX, y - Fc.EY
    c, s = warm(c, s, fr * (.42 * np.exp(-((ax - 42) / 15) ** 2 - ((y - 62) / 9) ** 2) + .16 * np.exp(-(x / 5) ** 2 - ((y - 55) / 5) ** 2) + .10 * np.exp(-(x / 12) ** 2 - ((y - 2) / 9) ** 2)))
    U, L = Fc.upper(px), Fc.lower(px); near = (px > -21) & (px < 27)
    c = lay(c, C(.97, .62, .58), fr * near * .55 * np.exp(-((py - np.where(py > 0, U, L)) / 3.4) ** 2) * ss(px, -8, 14) * (1 - ss(px, 19, 27)))          # red shadow at the outer corner
    c = lay(c, C(.70, .36, .34), fr * line(py - U - 5.0 - .05 * px, .24, .5) * ss(px, -13, -4) * (1 - ss(px, 13, 20)) * .75)                        # fold of the lid
    c = lay(c, C(1., .97, .95), fr * .5 * np.exp(-((px + 2) / 11) ** 2 - ((py - L + 4.4) / 1.6) ** 2)); c = lay(c, C(.93, .66, .62), fr * line(py - L + 6.6, .2, .9) * np.exp(-((px - 0) / 8) ** 2) * .35)
    c = lay(c, C(.90, .58, .54), fr * np.exp(-((ax - 1.9) / 1.3) ** 2 - ((y - 53.4) / .9) ** 2) * .75); c = lay(c, C(1, .99, .98), fr * np.exp(-((x + .3) / 1.0) ** 2 - ((y - 58.6) / 2.1) ** 2) * .75)
    l = Fc.lipline(x); m = np.clip(1 - (x / Fc.MOUTH) ** 2, 0, 1); c = lay(c, C(.97, .66, .65), fr * .62 * np.exp(-((y - l + 2.6 * np.sqrt(m)) / 2.3) ** 2) * ss(m, .12, .7)); c = lay(c, C(.97, .74, .72), fr * .45 * np.exp(-((y - l - 1.5) / 1.3) ** 2) * ss(m, .1, .8))
    c = lay(c, C(1, .93, .92), fr * .6 * np.exp(-((x + 1.2) / 2.6) ** 2 - ((y - l + 3.2) / .7) ** 2)); c = lay(c, C(.52, .20, .20), fr * line(y - l, mix(.16, .42, m), .5) * (ax < Fc.MOUTH + .8) * .9); c = lay(c, C(.60, .28, .27), fr * np.exp(-((ax - Fc.MOUTH - .4) / .9) ** 2 - ((y - l - .1) / .8) ** 2) * .6); c = lay(c, C(.86, .58, .55), fr * line(y - l + 7.2, .15, .9) * np.exp(-(x / 3.2) ** 2) * .5)
    s = s * (c / SKIN) ** .8; c = lay(c, c * C(1, .84, .82), (1 - d["ao"]) * .35 * (1 - fr * .6)); return c, s, None
def iris(d, p):
    X, Y = (d["u"] - .5) / .48, -(d["v"] - .5) / .48; r = np.hypot(X, Y); a = np.arctan2(X, Y); h = (Y + 1) / 2
    c = lay(np.tile(C(.74, .86, .98), (len(X), 1)), C(.36, .52, .80), ss(h, .08, .36)); c = lay(c, C(.17, .25, .50), ss(h, .34, .62)); c = lay(c, C(.07, .09, .23), ss(h, .58, .92))
    ray = .5 + .5 * np.sin(a * 23 + 2 * np.sin(a * 7)); c = lay(c, c * 1.22 + .03, ray * ss(r, .36, .6) * (1 - ss(r, .78, .92)) * .55); c = lay(c, C(.60, .78, .98), line(r - .62 - .02 * np.sin(a * 11), .012, .05) * (1 - ss(h, .3, .62)) * .8)
    c = lay(c, C(.035, .04, .12), 1 - ss(np.hypot(X, (Y - .03) * .92), .30, .36)); c = lay(c, C(.34, .46, .80), line(np.hypot(X, (Y - .03) * .92) - .40, .008, .03) * .6); c = lay(c, C(.05, .06, .17), ss(r, .84, .93)); c = lay(c, C(.95, .98, 1.), .65 * np.exp(-((X) / .42) ** 2 - ((Y + .68) / .12) ** 2)); c = lay(c, c * C(.50, .50, .66), ss(h, .70, .88) * .7); return c, c * C(.86, .86, .94), None
def white(d, p): k = ss(d["v"], .22, .46); c = lay(np.tile(C(.66, .68, .82), (len(k), 1)), C(.965, .965, .985), k); c = lay(c, C(.93, .74, .74), ss(np.abs(d["u"] - .5), .36, .5) * .6); return c, c * C(.90, .88, .94), None
def hair(d, p):
    u, v, P = d["u"], d["v"], d["P"]; n = len(u); pid = d["pid"]; L = d["L"]; y = (P[:, 1] - CHIN) * 1000; face = np.sin(u * TAU)
    st = n1(u * 46 + n1(v * 5, pid) * 2.0, pid + 1); fine = n1(u * 150 + n1(v * 7, pid + 9) * 3, pid + 2); c = np.tile(C(.945, .950, .990), (n, 1)); dark = C(.735, .760, .905)
    c = lay(c, dark, ss(st, .60, .90) * .50 * ss(v, .0, .10)); c = lay(c, C(1, 1, 1), ss(fine, .62, .95) * .40); c = lay(c, C(.80, .82, .94), ss(np.abs(np.cos(u * TAU)), .80, 1) * .55); c = lay(c, dark, (face < -.05) * .55)
    low = ss(-P[:, 1], -1.02, -.45); c = lay(c, C(.80, .865, .985), low * .50 * (1 - .5 * st)); c = lay(c, C(.70, .74, .93), low * ss(v, .72, .97) * .35)
    br = ((P[:, 1] < CHIN + .03) & (P[:, 1] > 1.14) & (np.abs(P[:, 0]) > .09)); c = lay(c, C(.66, .69, .87), br * ss(n1(v * 9 + st, pid + 5), .50, .85) * .38)
    zig = 5 * np.sin(u * TAU * 2 + pid) + 7 * (fine - .5) + 6 * (st - .5); hl = (1 - ss(np.abs(y - 168 + zig), 6, 11)) * (P[:, 2] > -.05) * (face > 0); c = lay(c, C(1, 1, 1), hl * .9); c = lay(c, C(.80, .83, .95), (1 - ss(np.abs(y - 150 + zig), 4, 10)) * (P[:, 2] > -.05) * (face > 0) * .35)
    und = ss(n1(u * 5 + v * 3, pid + 21) * .6 + n1(v * 6 + u * 2, pid + 22) * .6, .62, .74) * ss(v, .1, .3); c = lay(c, C(.79, .80, .935), und * .55)
    k = (1 - d["ao"]); c = lay(c, C(.70, .715, .885), ss(k, .12, .52) * .85); c = lay(c, C(.47, .48, .70), ss(k, .45, .95) * .9); s = c * C(.765, .785, .925); return c, s, None
BLK, BLKS = C(.232, .214, .240), C(.140, .126, .165); WHT, WHTS = C(.965, .965, .985), C(.745, .755, .890); GOLDT = C(.86, .62, .40)
def cloth(d, p):
    u, v, P, k = d["u"], d["v"], d["P"], d["kind"]; n = len(u); a = np.arctan2(P[:, 0], P[:, 2]) / DEG; y = P[:, 1]; W, Hh = d["size"]; U, V_ = u * W * 1000, v * Hh * 1000; eU, eV = np.minimum(U, W * 1000 - U), np.minimum(V_, Hh * 1000 - V_); edge = np.minimum(eU, eV); weave = np.sin((U + V_) * 5.5) * .5 + .5; h = weave * .018; x = P[:, 0] * 1000
    wh = k in ("white", "flap"); c, s = np.tile(WHT if wh else BLK, (n, 1)), np.tile(WHTS if wh else BLKS, (n, 1)); hem = edge
    def seam(q, w=.55, dep=.30, on=1.):
        nonlocal c, s, h; m = line(q, w, .6) * on; c = lay(c, c * (.80 if wh else .45), m * .8); s = lay(s, s * .6, m * .7); h = h - m * dep
    def stitch(q, along, on=1.): nonlocal c, h; m = line(q, .28, .3) * (np.sin(along * 1.9) > -.3) * on; c = lay(c, c * (.86 if wh else 1.55) + (0 if wh else .03), m * .6); h = h + m * .10
    if k == "red": c[:], s[:] = C(.66, .10, .12), C(.36, .04, .09); c = lay(c, C(.90, .34, .32), np.exp(-((v - .35) / .12) ** 2) * .5); h = h + .5 * np.sin(u * TAU * 9 + v * 3)
    elif k == "shoe": c[:], s[:] = C(.135, .130, .155), C(.070, .065, .095); c = lay(c, C(.40, .40, .48), .55 * np.exp(-((P[:, 2] - .128) / .018) ** 2) * ss(d["N"][:, 1], .55, .9)); h = h * 0
    elif k == "ribbon": c[:], s[:] = C(.17, .16, .20), C(.09, .085, .12); c = lay(c, C(.34, .33, .40), .5 * line(v * 0 + np.abs(np.sin(u * TAU)) - 1, .02, .10)); h = h + .1 * np.sin(u * TAU * 8)
    elif k == "bodice":
        fr = np.abs(a) < 95; q = 26 + 9 * ss(y, 1.20, 1.33); ql = -36 - 6 * ss(y, 1.20, 1.33); mm = lambda t: (a - t) * DEG * 95
        for t in (q, ql): seam(mm(t), .5, .35, fr); stitch(mm(t) - 2.4, y * 1000, fr); stitch(mm(t) + 2.4, y * 1000, fr)
        seam(mm(-4), .45, .3, (y < 1.318)); stitch(mm(-4) - 2.0, y * 1000, y < 1.318)
        for t, yy, l in ((q, 1.252, 15), (ql, 1.256, 11)): m = np.exp(-((y - yy) * 1000 / 2.2) ** 2) * np.clip(1 - np.abs(mm(t)) / l, 0, 1); c = lay(c, c * .40, m * .9); h = h - m * .9            # the little darts
        for yy in (1.248, 1.186): m = line((y - yy) * 1000, .5, .6) * (np.abs(mm(-4) ) < 46) * (np.abs(mm(-4)) > 38.5) ; c = lay(c, c * .4, m)
        c = lay(c, C(.325, .290, .325), .45 * np.exp(-((a - 8) / 30) ** 2) * ss(y, 1.13, 1.2)); h = h + .5 * np.exp(-((y - 1.145) / .010) ** 2) * np.sin(a * .55) * .5
    elif k in ("yoke", "collar"):
        seam(edge - 2.6, .3, .25); stitch(edge - 4.6, U + V_)
        if k == "yoke": c = lay(c, C(.30, .275, .315), .4 * ss(y, 1.37, 1.41))
    elif k == "waist": c *= .72; s *= .8; seam(edge - 1.5, .3, .2)
    elif k == "flap": m = (1 - ss(edge, 1.9, 2.3)) * (v > .10); c = lay(c, GOLDT, m); s = lay(s, GOLDT * C(.70, .56, .62), m); ln = line(edge - 2.35, .18, .25) * (v > .10); c = lay(c, C(.50, .32, .24), ln * .8); c = lay(c, C(.82, .84, .94), .45 * ss(n1(u * 9 + v * 2, 3), .5, .9)); h = h + m * .25
    elif k == "white":
        c = lay(c, C(.815, .83, .935), .55 * ss(n1(u * 11, 7 if W < .18 else 11), .55, .9) * ss(v, .06, .4)); seam(edge - 2.2, .22, .2); stitch(edge - 3.4, U + V_); c = lay(c, C(.84, .85, .94), .35 * ss(v, .55, 1))
    elif k == "inner": c *= .80; s *= .85; e = V_.max() - V_; m = line(e - 9, .5, .5); c = lay(c, c * 1.5, m * .5); dots = ((np.hypot((U % 9) - 4.5, (e - 4.6)) < 1.25)); c = lay(c, C(.05, .05, .07), dots * .9); h = h - dots * .4
    elif k == "wrap":
        c = lay(c, C(.215, .218, .262), ss(v, .1, .9) * .8); seam(edge - 5, .3, .25); stitch(edge - 7.2, U + V_); q = np.exp(-((v - .085) / .028) ** 2) * ss(1 - u, .30, .55); w = np.sin((1 - u) * 26 + v * 60); c = lay(c, c * .45, q * ss(w, .1, .8) * .75); h = h + q * w * 1.1
    elif k == "train": c = lay(c, C(.20, .195, .235), ss(v, 0, .8)); seam(edge - 7, .35, .25); stitch(edge - 9.5, U + V_); c = lay(c, C(.30, .295, .35), (1 - ss(edge, 0, 1.6)) * .6)
    k_ = 1 - d["ao"]; c = lay(c, c * (C(.72, .73, .88) if wh else C(.55, .53, .66)), np.clip(k_ * 1.1 - .08, 0, .9)); return c, s * (.55 + .45 * d["ao"])[:, None], h
DEG = np.pi / 180
MET = {"gold": (C(.97, .80, .36), C(.60, .38, .16)), "silver": (C(.80, .82, .88), C(.42, .43, .55)), "gem_blue": (C(.55, .74, .93), C(.18, .28, .58)), "gem_violet": (C(.45, .32, .78), C(.16, .08, .36)), "pearl": (C(.97, .94, .95), C(.72, .66, .76)), "black": (C(.12, .11, .14), C(.05, .05, .07)), "iron": (C(.26, .25, .30), C(.11, .10, .15))}
def metal(d, p):
    u, v, k = d["u"], d["v"], d["kind"]; n = len(u)
    if k in MET: c, s = (np.tile(q, (n, 1)) for q in MET[k]); return (lay(c, C(1, 1, 1), .5 * np.exp(-((v - .28) / .10) ** 2)) if k.startswith("gem") else c), s, None
    if k == "grip":
        W = d["size"]; a = u * TAU; q = v * 15; d1, d2 = (q + u * 2) % 1, (q - u * 2) % 1; wr = np.minimum(np.abs(d1 - .5), np.abs(d2 - .5)); c = lay(np.tile(C(.66, .64, .66), (n, 1)), C(.10, .095, .115), 1 - ss(wr, .30, .34)); c = lay(c, C(.22, .21, .25), line(wr - .20, .01, .05) * .7); return c, c * .5, (1 - ss(wr, .30, .34)) * .6
    e = np.abs(u - .5) * 2; back = e < .22; ham = .62 + .030 * np.sin(v * 150) + .018 * np.sin(v * 67 + 1); ed = ss(e, ham, ham + .02); c = lay(np.tile(C(.64, .65, .71), (n, 1)), C(.90, .91, .95), ed); c = lay(c, C(.99, .99, 1.), ss(e, .90, .97)); c = lay(c, C(.50, .50, .57), line(e - .40, .012, .02) * .9); c = lay(c, C(.97, .97, 1), .5 * np.exp(-((v - .30) / .06) ** 2) + .45 * np.exp(-((v - .74) / .05) ** 2)); c = lay(c, C(.55, .54, .60), back * .6); return c, c * C(.62, .62, .74), None
LASH = {"lash": (C(.115, .085, .130), C(.07, .05, .09)), "brow": (C(.215, .195, .255), C(.15, .13, .2))}
def lash(d, p):
    P = half(d["P"]); px = P[:, 0] * 1000 - Fc.EX; c = np.tile(LASH["lash"][0], (len(px), 1)); c = lay(c, C(.60, .17, .17), ss(px, 9, 19) * .80); b = d["isbrow"]; c = lay(c, LASH["brow"][0], b * 1.); return c, c * .8, None
