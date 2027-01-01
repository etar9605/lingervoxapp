import * as T from "three";
const Q = (x, y, z) => new T.Quaternion().setFromEuler(new T.Euler(x, y, z, "XYZ"));
const POSE = {
  a: { leftUpperArm: [0, 0, -.90], rightUpperArm: [0, 0, .90] },
  draw: { spine: [0, -.03, .045], chest: [0, -.05, -.12], neck: [.0, .08, -.09], head: [-.01, .08, .13], leftUpperArm: [.06, .10, -1.26], rightUpperArm: [.06, -.10, 1.38], leftLowerArm: [0, -.16, .11], rightLowerArm: [0, .20, -.21], leftUpperLeg: [.16, 0, -.075], rightUpperLeg: [-.16, 0, .114], rightLowerLeg: [.10, 0, .05], rightFoot: [0, -.22, 0], leftLowerLeg: [.22, 0, 0], leftFoot: [-.05, 0, 0], hips: [0, -.10, 0] } };
for (const s of ["left", "right"]) { const g = s === "left" ? 1 : -1; for (const f of ["Index", "Middle", "Ring", "Little"]) { POSE.draw[s + f + "Proximal"] = [0, 0, -1.25 * g]; POSE.draw[s + f + "Intermediate"] = [0, 0, -1.25 * g]; POSE.draw[s + f + "Distal"] = [0, 0, -.75 * g]; } POSE.draw[s + "ThumbMetacarpal"] = [.5, .5 * g, 0]; POSE.draw[s + "ThumbProximal"] = [0, .55 * g, 0]; POSE.draw[s + "ThumbDistal"] = [0, .6 * g, 0]; }
let BL; export const setBlades = (b) => { BL = b; };
export function setPose(vrm, pose) {
    for (const n in vrm.humanoid.humanBones) { const b = vrm.humanoid.getNormalizedBoneNode(n), e = POSE[pose]?.[n]; b.quaternion.copy(e ? Q(...e) : Q(0, 0, 0)); }
    vrm.scene.traverse((o) => { if (o.name.startsWith("Katana")) o.visible = pose === "draw"; });
    for (const [sd, bn, d] of [[".L", "leftHand", [.05, -1, .62]], [".R", "rightHand", [-.78, -.665, .28]]]) { // swords as in the drawing: the wrist gives some, the grip the rest
      const wp = vrm.scene.getObjectByName("weapon" + sd) ?? vrm.scene.getObjectByName("weapon" + sd.slice(1)), hd = vrm.humanoid.getRawBoneNode(bn); wp.quaternion.identity(); if (pose !== "draw") continue; vrm.humanoid.update(); vrm.scene.updateMatrixWorld(true);
      wp.userData.b ??= wp.children.length ? null : 0; const q0 = hd.getWorldQuaternion(new T.Quaternion()), b = new T.Vector3(...BL[sd]), D = new T.Vector3(...d).normalize(), cur = b.clone().applyQuaternion(q0), full = new T.Quaternion().setFromUnitVectors(cur, D), loc = q0.clone().invert().multiply(full).multiply(q0), nb = vrm.humanoid.getNormalizedBoneNode(bn), part = new T.Quaternion().slerp(loc, .35); nb.quaternion.multiply(part); wp.quaternion.copy(part.clone().invert().multiply(loc)); }
}
