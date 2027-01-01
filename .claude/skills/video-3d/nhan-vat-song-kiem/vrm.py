"""model.pkl -> model.vrm (VRM 1.0: glTF with a humanoid, expressions, toon materials and springs). The arms are raised to a T, as the format asks."""
import numpy as np, json, struct, io, pickle, sys
from PIL import Image
from geo import *
M = pickle.load(open("model.pkl", "rb")); bones, names, img = M["bones"], M["names"], M["img"]; J = {n: i for i, n in enumerate(names)}
def rot(a, b): a, b = unit(a), unit(b); v = np.cross(a, b); c = a @ b; k = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + k + k @ k / (1 + c)
R = {}; O = {}
for n in names:
    a, b, p = bones[n]; r = R[p] if p else np.eye(3); o = O[p] + R[p] @ (a - bones[p][0]) if p else a.copy()
    if n.startswith("upperArm"): g = 1 if n.endswith("L") else -1; r = rot(b - a, A(g, 0, 0))
    if n.startswith("lowerArm") or n.startswith("hand."): g = 1 if n.endswith("L") else -1; r = rot(R["upperArm" + n[-2:]] @ (b - a), A(g, 0, 0)) @ R["upperArm" + n[-2:]]
    R[n], O[n] = r, o
RM, H0, O1 = np.stack([R[n] for n in names]), np.stack([bones[n][0] for n in names]), np.stack([O[n] for n in names])
def tpose(o):
    V, N = np.zeros_like(o["V"]), np.zeros_like(o["N"])
    for k in range(4): j, w = o["J"][:, k], o["W"][:, k:k + 1]; V += w * (np.einsum("nij,nj->ni", RM[j], o["V"] - H0[j]) + O1[j]); N += w * np.einsum("nij,nj->ni", RM[j], o["N"])
    return V, unit(N)
buf = bytearray(); views, accs = [], []
def view(b, target=None): 
    while len(buf) % 4: buf.append(0)
    v = {"buffer": 0, "byteOffset": len(buf), "byteLength": len(b)}; buf.extend(b); views.append(v | ({"target": target} if target else {})); return len(views) - 1
def acc(a, kind, ct, target=None, mm=False, norm=False):
    a = np.ascontiguousarray(a); d = {"bufferView": view(a.tobytes(), target), "componentType": ct, "count": len(a), "type": kind}
    if mm: d["min"], d["max"] = a.min(0).tolist(), a.max(0).tolist()
    accs.append(d); return len(accs) - 1
f4 = lambda a: a.astype(np.float32); images, textures, mats = [], [], []
def tex(a, kind="PNG"): b = io.BytesIO(); Image.fromarray(a).save(b, kind, **({"quality": 95, "subsampling": 0} if kind == "JPEG" else {"optimize": False, "compress_level": 6})); images.append({"bufferView": view(b.getvalue()), "mimeType": "image/" + kind.lower()}); textures.append({"source": len(images) - 1, "sampler": 0}); return len(textures) - 1
def matcap(f, n=256): y, x = np.mgrid[1:-1:n * 1j, -1:1:n * 1j]; r = np.hypot(x, y); z = np.sqrt(np.clip(1 - r * r, 0, 1)); return (np.clip(f(x, y, z), 0, 1)[..., None] * [255, 255, 255]).astype(np.uint8)
CAP = {"metal": matcap(lambda x, y, z: .75 * np.exp(-((x + .35) ** 2 + (y - .45) ** 2) / .035) + .30 * np.exp(-((y - .05 - .2 * x) / .10) ** 2) + .25 * ss(1 - z, .55, .8)), "hair": matcap(lambda x, y, z: .16 * np.exp(-((y - .42) / .13) ** 2) + .05 * ss(1 - z, .6, .9)), "cloth": matcap(lambda x, y, z: .07 * np.exp(-((x + .35) ** 2 + (y - .5) ** 2) / .16) + .05 * ss(1 - z, .55, .95))}
# shift, hardness, outline mm, outline colour, rim
LOOK = {"skin": (-.10, .86, .9, (.42, .16, .15), .10), "face": (-.32, .90, .9, (.42, .16, .15), .0), "eye": (-1, .9, 0, (0, 0, 0), 0), "lash": (-1, .9, 0, (0, 0, 0), 0), "mouth": (-1, .9, 0, (0, 0, 0), 0), "hair": (-.06, .88, .75, (.27, .29, .48), .18), "cloth": (-.05, .84, 1.1, (.012, .010, .022), .12), "metal": (-.08, .90, .7, (.05, .035, .05), .2)}
MI = {}
for m in ("skin", "face", "eye", "lash", "mouth", "hair", "cloth", "metal"):
    base, shade, nm = img[m]; kind = "JPEG"; bt, st = tex(base, kind), tex(shade, kind); sh, to, ow, oc, rim = LOOK[m]
    x = {"specVersion": "1.0", "shadeColorFactor": [1, 1, 1], "shadeMultiplyTexture": {"index": st}, "shadingShiftFactor": sh, "shadingToonyFactor": to, "giEqualizationFactor": .9, "outlineWidthMode": "worldCoordinates" if ow else "none", "outlineWidthFactor": ow * .001, "outlineColorFactor": oc, "outlineLightingMixFactor": 0, "parametricRimColorFactor": [rim * .9, rim * .95, rim * 1.1], "parametricRimFresnelPowerFactor": 4.5, "parametricRimLiftFactor": 0, "rimLightingMixFactor": .8}
    if m in CAP: x["matcapTexture"] = {"index": tex(CAP[m])}; x["matcapFactor"] = [1, 1, 1]
    d = {"name": m, "pbrMetallicRoughness": {"baseColorTexture": {"index": bt}, "metallicFactor": .9 if m == "metal" else 0, "roughnessFactor": .35 if m == "metal" else .5 if m == "hair" else .8}, "doubleSided": m in ("face", "lash", "hair"), "extensions": {"VRMC_materials_mtoon": x}}
    if m == 'face': x['outlineWidthMultiplyTexture'] = {'index': tex(nm)}; nm = None
    if nm is not None: d["normalTexture"] = {"index": tex(nm), "scale": 1}
    MI[m] = len(mats); mats.append(d)
nodes = []; 
for n in names: a = bones[n]; p = a[2]; l = O[n] - O[p] if p else O[n]; l = l; nodes.append({"name": n, "translation": l.tolist()})
for i, n in enumerate(names):
    k = [J[c] for c in names if bones[c][2] == n]
    if k: nodes[i]["children"] = k
ib = np.tile(np.eye(4), (len(names), 1, 1)); ib[:, :3, 3] = -O1; ib = acc(f4(ib.transpose(0, 2, 1).reshape(-1, 16)), "MAT4", 5126); tip = []
skins = [{"inverseBindMatrices": ib, "joints": list(range(len(names))), "skeleton": 0}]; meshes = []; top = [0]; keys = {}
for g, prims in M["meshes"].items():
    P = []; allk = [k for k in ("blink", "blinkLeft", "blinkRight", "aa", "ih", "ou", "ee", "oh", "happy", "angry", "sad", "relaxed", "surprised")] if g == "Face" else []
    for m, o in prims:
        V, N = tpose(o); d = {"attributes": {"POSITION": acc(f4(V), "VEC3", 5126, 34962, True), "NORMAL": acc(f4(N), "VEC3", 5126, 34962), "TEXCOORD_0": acc(f4(o["T"]), "VEC2", 5126, 34962), "JOINTS_0": acc(o["J"].astype(np.uint16), "VEC4", 5123, 34962), "WEIGHTS_0": acc(f4(o["W"]), "VEC4", 5126, 34962)}, "indices": acc(o["F"].astype(np.uint32).ravel(), "SCALAR", 5125, 34963), "material": MI[m]}
        if allk: d["targets"] = [{"POSITION": acc(f4(o["K"].get(k, np.zeros_like(V))), "VEC3", 5126, 34962, True)} for k in allk]
        P.append(d)
    e = {"name": g, "primitives": P}
    if allk: e["extras"] = {"targetNames": allk}; e["weights"] = [0] * len(allk)
    meshes.append(e); nodes.append({"name": g, "mesh": len(meshes) - 1, "skin": 0}); top.append(len(nodes) - 1); keys[g] = len(nodes) - 1
V = {"hips": "hips", "spine": "spine", "chest": "chest", "upperChest": "upperChest", "neck": "neck", "head": "head"}
for s, w in ((".L", "left"), (".R", "right")):
    for n in names:
        if n.endswith(s) and n[:-2] in ("eye", "shoulder", "upperArm", "lowerArm", "hand", "upperLeg", "lowerLeg", "foot", "toes") or (n.endswith(s) and n.startswith(("thumb", "index", "middle", "ring", "little"))): V[w + n[0].upper() + n[1:-2]] = n
ex = {}; PRE = ["happy", "angry", "sad", "relaxed", "surprised", "aa", "ih", "ou", "ee", "oh", "blink", "blinkLeft", "blinkRight"]
for k in PRE: ex[k] = {"morphTargetBinds": [{"node": keys["Face"], "index": ["blink", "blinkLeft", "blinkRight", "aa", "ih", "ou", "ee", "oh", "happy", "angry", "sad", "relaxed", "surprised"].index(k), "weight": 1}], "isBinary": False, **({"overrideBlink": "block"} if k == "happy" else {})}
# springs; every chain gets an end joint so its last bone can swing too
cols = []; 
def col(n, c, r, t=None): s = {"offset": c, "radius": r}; cols.append({"node": J[n], "shape": {"capsule": {**s, "tail": t}} if t else {"sphere": s}}); return len(cols) - 1
legs = [col("upperLeg" + s, [0, 0, 0], .082, [0, -.36, 0]) for s in (".L", ".R")] + [col("lowerLeg" + s, [0, 0, 0], .045, [0, -.32, 0]) for s in (".L", ".R")]; tr = [col("upperChest", [0, 0, 0], .085), col("chest", [0, 0, 0], .085), col("hips", [0, .02, -.01], .125)]; arms = [col("upperArm" + s, [0, 0, 0], .040, [.22 * g, 0, 0]) for s, g in ((".L", 1), (".R", -1))]
CG = [{"name": "legs", "colliders": legs}, {"name": "trunk", "colliders": tr}, {"name": "arms", "colliders": arms}]; springs = []
def chainof(first): c = [first]; 
def spring(name, L, stiff, drag, grav, r, groups):
    e = {"name": L[-1] + "_end", "translation": (RM[J[L[-1]]] @ (bones[L[-1]][1] - bones[L[-1]][0])).tolist()}; nodes.append(e); nodes[J[L[-1]]].setdefault("children", []).append(len(nodes) - 1); js = [{"node": J[n], "stiffness": stiff * (1 - .35 * i / len(L)), "dragForce": drag, "gravityPower": grav, "gravityDir": [0, -1, 0], "hitRadius": r} for i, n in enumerate(L)] + [{"node": len(nodes) - 1}]; springs.append({"name": name, "joints": js, "colliderGroups": groups})
for s in (".L", ".R"):
    spring("hair" + s, [f"braid{i}{s}" for i in (1, 2, 3)] + [f"tail{i}{s}" for i in range(1, 6)], 1.6, .45, .02, .03, [0, 1]); spring("side" + s, [f"side{i}{s}" for i in (1, 2)], 1.4, .45, 0, .008, []); spring("back" + s, [f"back{i}{s}" for i in (1, 2)], 1.3, .45, 0, .008, [])
spring("ahoge", ["ahoge1", "ahoge2"], 1.5, .35, 0, .005, [])
for i in range(1, 8): spring(f"train{i}", [f"train{i}_{j}" for j in range(1, 5)], 1.5, .5, .03, .02, [0])
G = {"asset": {"version": "2.0", "generator": "python"}, "scene": 0, "scenes": [{"nodes": top}], "nodes": nodes, "meshes": meshes, "skins": skins, "materials": mats, "textures": textures, "images": images, "samplers": [{"magFilter": 9729, "minFilter": 9987, "wrapS": 33071, "wrapT": 33071}], "accessors": accs, "bufferViews": views, "buffers": [{"byteLength": 0}], "extensionsUsed": ["VRMC_vrm", "VRMC_materials_mtoon", "VRMC_springBone"],
     "extensions": {"VRMC_vrm": {"specVersion": "1.0", "meta": {"name": "Song Kiem", "version": "1.0", "authors": ["Character owner"], "licenseUrl": "https://vrm.dev/licenses/1.0/", "avatarPermission": "onlyAuthor", "commercialUsage": "personalNonProfit", "modification": "prohibited", "allowRedistribution": False, "creditNotation": "required"}, "humanoid": {"humanBones": {k: {"node": J[n]} for k, n in V.items()}}, "expressions": {"preset": ex}, "lookAt": {"type": "bone", "offsetFromHeadBone": [0, .055, .06], "rangeMapHorizontalInner": {"inputMaxValue": 90, "outputScale": 9}, "rangeMapHorizontalOuter": {"inputMaxValue": 90, "outputScale": 9}, "rangeMapVerticalDown": {"inputMaxValue": 90, "outputScale": 7}, "rangeMapVerticalUp": {"inputMaxValue": 90, "outputScale": 7}}},
                    "VRMC_springBone": {"specVersion": "1.0", "colliders": cols, "colliderGroups": CG, "springs": springs}}}
while len(buf) % 4: buf.append(0)
G["buffers"][0]["byteLength"] = len(buf); j = json.dumps(G, separators=(",", ":")).encode(); j += b" " * (-len(j) % 4); open(sys.argv[1] if len(sys.argv) > 1 else "view/site/model.vrm", "wb").write(struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(j) + 8 + len(buf)) + struct.pack("<II", len(j), 0x4E4F534A) + j + struct.pack("<II", len(buf), 0x004E4942) + bytes(buf)); print("vrm", round(len(buf) / 1e6, 1), "MB")
json.dump({s: unit(O["weapon" + s] * 0 + RM[J["hand" + s]] @ (bones["weapon" + s][1] - bones["weapon" + s][0])).tolist() for s in (".L", ".R")}, open("view/site/blade.json", "w"))
