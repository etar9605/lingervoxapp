"""The bare figure as one solid, its skeleton, and what stays visible of it."""
import numpy as np
from geo import *
CHIN = 1.455
D = unit(A(.643, -.766, 0)); SH = A(.114, 1.374, -.012); PN = A(-.766, -.643, 0); ZF = A(0, 0, 1)
EL = SH + D * .232 + A(0, 0, -.004); WR = EL + unit(D + A(0, 0, .10)) * .208; HD = unit(WR - EL)
HZ = unit(ZF - HD * (ZF @ HD)); HN = unit(np.cross(HD, HZ)); HN = HN if HN @ PN > 0 else -HN
H = lambda l, z, n: WR + HD * l + HZ * z + HN * n
HIP, KNEE, ANK, TOE, TIP = A(.080, .900, 0), A(.073, .500, .012), A(.066, .118, -.022), A(.073, .026, .085), A(.076, .016, .142)
def finger(z, L, curl, l0=.083):
    p = [H(l0, z, 0)]; a = curl * .6; s = z * .12
    for k in (.44, .31, .25): p.append(p[-1] + (HD * np.cos(a) + HN * np.sin(a) + HZ * s) * L * k); a += curl
    return p
FING = {"index": finger(.0255, .070, .20), "middle": finger(.0085, .078, .22), "ring": finger(-.0085, .072, .26), "little": finger(-.0245, .057, .30)}
THUMB = [H(.020, .018, .006), H(.045, .036, .012), H(.071, .046, .017), H(.094, .049, .020)]
BONES = {"hips": (A(0, .93, 0), A(0, 1.03, 0), None), "spine": (A(0, 1.03, 0), A(0, 1.16, -.004), "hips"), "chest": (A(0, 1.16, -.004), A(0, 1.27, -.008), "spine"), "upperChest": (A(0, 1.27, -.008), A(0, 1.405, -.014), "chest"),
         "neck": (A(0, 1.405, -.014), A(0, 1.485, .002), "upperChest"), "head": (A(0, 1.485, .002), A(0, 1.68, .002), "neck"),
         "shoulder.L": (A(.022, 1.385, -.006), SH, "upperChest"), "upperArm.L": (SH, EL, "shoulder.L"), "lowerArm.L": (EL, WR, "upperArm.L"), "hand.L": (WR, H(.083, 0, 0), "lowerArm.L"),
         "upperLeg.L": (HIP, KNEE, "hips"), "lowerLeg.L": (KNEE, ANK, "upperLeg.L"), "foot.L": (ANK, TOE, "lowerLeg.L"), "toes.L": (TOE, TIP, "foot.L")}
SEG = ("Proximal", "Intermediate", "Distal")
for n, p in FING.items():
    for i in range(3): BONES[f"{n}{SEG[i]}.L"] = (p[i], p[i + 1], "hand.L" if i == 0 else f"{n}{SEG[i-1]}.L")
for i, q in enumerate(("Metacarpal", "Proximal", "Distal")): BONES[f"thumb{q}.L"] = (THUMB[i], THUMB[i + 1], "hand.L" if i == 0 else f"thumb{('Metacarpal','Proximal','Distal')[i-1]}.L")
M1 = A(-1, 1, 1)
for n in [k for k in BONES if k.endswith(".L")]: a, b, p = BONES[n]; BONES[n[:-2] + ".R"] = (a * M1, b * M1, p[:-2] + ".R" if p.endswith(".L") else p)

# height, half width, front, back, middle z
TR = np.array([[.84, .120, .075, .095, 0], [.89, .150, .088, .112, 0], [.935, .158, .092, .114, 0], [1.00, .143, .090, .094, 0], [1.07, .100, .078, .070, 0], [1.125, .0805, .073, .062, 0], [1.16, .0800, .073, .062, 0], [1.21, .0865, .078, .070, 0], [1.26, .0930, .080, .078, -.003],
               [1.32, .0975, .076, .080, -.006], [1.36, .1030, .062, .074, -.008], [1.385, .0960, .050, .068, -.011], [1.402, .075, .042, .057, -.012], [1.420, .0450, .034, .043, -.012], [1.445, .0325, .0300, .0330, -.008], [1.49, .0305, .0300, .0320, .000], [1.53, .0305, .0300, .0320, .004]])
def torso(p, bust=True, cloth=False):
    w, f, b, m = table(TR, p[:, 1]).T; z = p[:, 2] - m; d = np.where(z > 0, f, b); e = 2.25; k = (np.abs(p[:, 0] / w) ** e + np.abs(z / d) ** e) ** (1 / e); r = np.hypot(p[:, 0], z); o = np.where(k > 1e-4, (k - 1) * r / np.maximum(k, 1e-4), -np.minimum(w, d))
    o = np.maximum(o, np.maximum(.84 - p[:, 1], p[:, 1] - 1.53))
    if bust:
        x = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1); o = melt(o, egg(x, A(.042, 1.283, .048), (.044, .054, .054)), .045)
        if cloth: return melt(o, egg(p, A(0, 1.285, .050), (.073, .058, .0535)), .03)   # cloth spans the middle
        o = melt(o, bone(x, A(.018, 1.377, .035), A(.106, 1.392, .006), .0056, .0056), .022)   # collar bones
    return o
def arm(p, hand=False):
    o = bone(p, SH + A(-.012, .004, 0), SH + D * .05, .0345, .0315); o = melt(o, bone(p, SH + D * .03, EL, .0312, .0225), .025); o = melt(o, bone(p, EL, EL + (WR - EL) * .30, .0225, .0245), .015); o = melt(o, bone(p, EL + (WR - EL) * .25, WR + HD * .004, .0245, .0165), .015)
    if not hand: return o
    q = np.stack([(p - WR) @ HD, (p - WR) @ HZ, (p - WR) @ HN * 1.45], 1); pl = melt(bone(q, A(.004, .004, 0), A(.072, .0205, 0), .0178, .0155), bone(q, A(.004, -.004, 0), A(.070, -.0195, 0), .0172, .0145), .018); o = melt(o, pl, .016)
    t = THUMB; th = melt(bone(p, t[0], t[1], .0135, .0096), melt(bone(p, t[1], t[2], .0090, .0078), bone(p, t[2], t[3], .0078, .0052), .003), .005); o = melt(o, th, .014); f = np.full(len(p), 9.)
    for n, c in FING.items():
        r = {"index": .0071, "middle": .0074, "ring": .0070, "little": .0062}[n]; g = melt(melt(bone(p, c[0] - HD * .012, c[1], r * 1.10, r * .98), bone(p, c[1], c[2], r * 1.0, r * .88), .0025), bone(p, c[2], c[3], r * .90, r * .58), .0025); f = np.minimum(f, g)
    return melt(o, f, .008)
# height, middle x, half width, front z, back z: full at the top, an even taper to the knee, a flat shin and a soft calf, as on anime game bodies
LEG = np.array([[.100, .0660, .0205, .004, -.044], [.130, .0660, .0215, .004, -.045], [.175, .0670, .0240, .006, -.050], [.233, .0690, .0295, .011, -.057], [.290, .0705, .0360, .016, -.063], [.347, .0720, .0410, .0225, -.0655], [.404, .0725, .0420, .030, -.062], [.454, .0728, .0405, .041, -.051], [.500, .0730, .0405, .053, -.042],
                [.540, .0740, .0420, .058, -.041], [.600, .0750, .0460, .064, -.045], [.660, .0765, .0525, .070, -.054], [.720, .0775, .0590, .074, -.064], [.780, .0785, .0640, .077, -.070], [.840, .0790, .0670, .077, -.074], [.920, .0790, .0690, .074, -.076]])
def leg(p, foot=True):
    x, w, f, b = table(LEG, p[:, 1]).T; m = (f + b) / 2; d = (f - b) / 2; u, v = p[:, 0] - x, p[:, 2] - m; k = np.hypot(u / w, v / d); r = np.hypot(u, v); o = np.where(k > 1e-4, (k - 1) * r / np.maximum(k, 1e-4), -np.minimum(w, d)); o = np.maximum(o, np.maximum(.110 - p[:, 1], p[:, 1] - .92))
    if not foot: return o
    o = melt(o, bone(p, ANK + A(0, .004, 0), A(.066, .088, -.038), .0250, .0240), .02); o = melt(o, bone(p, A(.066, .088, -.038), A(.071, .040, .070), .0230, .0200), .02); o = melt(o, bone(p, ANK + A(0, .002, .012), A(.070, .046, .068), .0235, .0160), .03)
    q = p * A(1, 1.5, 1); s = A(1, 1.5, 1); o = melt(o, melt(bone(q, A(.062, .038, .068) * s, A(.068, .024, .124) * s, .0255, .0165), bone(q, A(.088, .034, .060) * s, A(.084, .024, .112) * s, .0225, .0160), .012), .02); return o
def half(p): return np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)
def body(p, bust=True): q = half(p); return melt(melt(torso(p, bust), arm(q), .035), leg(q), .03)

def skin(V, names, tau=.014):
    """Bone weights from how near each bone is."""
    d = np.stack([bone(V, BONES[n][0], BONES[n][1], 0, 0) for n in names], 1); w = np.exp(-(d - d.min(1, keepdims=True)) / tau); k = np.sort(w, 1)[:, -4:][:, :1]; w = np.where(w < np.maximum(k, .015), 0, w); w /= w.sum(1, keepdims=True); return {n: w[:, i] for i, n in enumerate(names)}
TRUNK = ["hips", "spine", "chest", "upperChest", "neck"]
def trunk_weights(V, pull=1.):
    """By height, so that left and right agree; the shoulders take over toward the arm."""
    y = V[:, 1]; c = [("hips", 1.03), ("spine", 1.16), ("chest", 1.27), ("upperChest", 1.41), ("neck", 9)]; W, left = {}, np.ones(len(V))
    for n, top in c: k = 1 - ss(y, top - .035, top + .035); W[n] = left * k; left = left * (1 - k)
    for s, g in (("L", 1), ("R", -1)):
        x = V[:, 0] * g; q = V * A(g, 1, 1) - SH; t = q @ D; a = ss(t, -.035, .045) * (1 - ss(np.linalg.norm(q - t[:, None] * D, axis=1), .048, .085)) * (x > 0) * pull; h = .55 * ss(x, .045, .125) * ss(y, 1.25, 1.36)
        for n in W: W[n] = W[n] * (1 - h)
        W["shoulder." + s] = h
        for n in W: W[n] = W[n] * (1 - a)
        W["upperArm." + s] = a
    return W
def leg_weights(V, W=None):
    """Hips hand over to the thigh across the groin, then knee and ankle."""
    o = W or {"hips": np.ones(len(V))}
    for s, g in (("L", 1), ("R", -1)):
        x = V[:, 0] * g; t = ss(x, -.012, .012) * (1 - ss(V[:, 1], .84, .955)); k = 1 - ss(V[:, 1], .465, .535); f = 1 - ss(V[:, 1] - V[:, 2] * .35, .088, .138); e = ss(V[:, 2], .060, .105) * f
        for n in list(o): o[n] = o[n] * (1 - t)
        o["upperLeg." + s] = t * (1 - k); o["lowerLeg." + s] = t * k * (1 - f); o["foot." + s] = t * f * (1 - e); o["toes." + s] = t * f * e
    return o
def arm_weights(V):
    l = (V - SH) @ D; e = (EL - SH) @ D; w = (V - WR) @ HD; W = {}; a = ss(l, e - .035, e + .035); h = ss(w, -.022, .022); up = ss(l, -.035, .045)
    W["upperArm.L"] = (1 - a) * up; W["shoulder.L"] = 1 - up; W["lowerArm.L"] = a * (1 - h); F = [n for n in BONES if n.endswith(".L") and ("imal" in n or "mediate" in n or "distal" in n.lower() or "carpal" in n)]; K = skin(V, ["hand.L"] + F, .0032)
    for n, k in K.items(): W[n] = k * h
    return W

def rows_trim(V, F, N, keep): k = keep(V); F = F[k[F].all(1)]; u, i = np.unique(F, return_inverse=True); return V[u], i.reshape(-1, 3), N[u]
def parts(paint):
    out = []; f3 = lambda F: np.c_[F, np.full(len(F), -1)]
    # the chest, neck and shoulders, down to where the dress covers her
    V, F, N = carve(lambda p: body(p), (-.24, 1.20, -.13), (.24, 1.53, .13), .0032, 15000); V, F, N = rows_trim(V, F, N, lambda V: (V[:, 1] > 1.235) & ((half(V) - SH) @ D < .102) & (V[:, 1] < 1.522)); p = Part("skin_chest", "skin", V, f3(F), np.zeros((len(V), 2)), (.5, .5), paint); p.N = N; p.W = trunk_weights(V); out.append(p)
    V, F, N = carve(lambda p: melt(arm(p, True), torso(p), .035), np.minimum(SH, H(.18, 0, 0)) - A(.06, .05, .07), np.maximum(SH, H(.18, 0, 0)) + A(.09, .06, .10), .0019, 17000); V, F, N = rows_trim(V, F, N, lambda V: ((V - SH) @ D > .060) & ((np.linalg.norm(V - SH - ((V - SH) @ D)[:, None] * D, axis=1) < .060) | (V[:, 0] > .25))); p = Part("skin_arm.L", "skin", V, f3(F), np.zeros((len(V), 2)), (.5, .5), paint); p.N = N; p.W = arm_weights(V); out += [p, p.mirror()]
    V, F, N = carve(lambda p: melt(leg(p), np.maximum(torso(p, False), .84 - p[:, 1]), .03), (-.004, .004, -.13), (.19, .87, .17), .0030, 15000); V, F, N = rows_trim(V, F, N, lambda V: V[:, 1] < .865); p = Part("skin_leg.L", "skin", V, f3(F), np.zeros((len(V), 2)), (.5, .5), paint); p.N = N; p.W = leg_weights(V); out += [p, p.mirror()]
    return out
