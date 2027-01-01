// The star weaver: every part is worked out from tables in millimetres or metres. Faces +Z, feet at y = 0, 1.62 m tall.
import * as T from "three";
import { TAU, V, bone, carve, clamp, curve, lerp, light, lock, melt, part, sheet, ss, star, table, toon, tube, tubeAt } from "./kit.js";
const CHIN = 1.385, mm = 0.001;

/* ---------- head: height over the chin, half width, front, back, where it is widest, how square (mm) ---------- */
const HEAD = [[11, 1, 77, 70, 74, 2], [14, 13, 82, 50, 64, 2.1], [20, 26, 84, 24, 50, 2.2], [32, 40, 84, -8, 30, 2.3], [46, 52, 83, -42, 14, 2.45], [63, 61, 82, -70, 5, 2.55], [85, 68, 81, -88, 0, 2.6], [110, 72, 85, -98, -4, 2.5], [140, 75, 87, -102, -8, 2.3], [170, 72, 77, -96, -8, 2.1], [200, 56, 53, -74, -8, 2], [218, 30, 20, -42, -8, 2], [225, 1, -7, -10, -8, 2]];
/** A point of the skull at `y` mm over the chin, turned `a` from the front, `off` mm above the skin. */
function skull(y, a, off = 0) {
    const [w, f, b, m, sq] = table(HEAD, y), s = Math.sin(a), c = Math.cos(a), e = 2 / sq, p = (q) => Math.sign(q) * Math.abs(q) ** e, k = Math.cos(a) > 0 ? f - m : m - b;
    const o = V(p(s) * w, y, m + p(c) * k), n = V(s, clamp((y - 105) / 120, -1, 1) ** 3 * 1.2, c).normalize(); return o.addScaledVector(n, off).multiplyScalar(mm);
}

const FACE = `
uniform float uShut; uniform float uSmile; uniform vec2 uLook;
float oval(vec2 p, vec2 s) { float k = length(p / s); return k < 0.01 ? -min(s.x, s.y) : k * (k - 1.0) / length(p / (s * s)); }
float seg(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0)); }
float spark4(vec2 p, float r) { p = abs(p); return (pow(pow(p.x, 0.55) + pow(p.y, 0.55), 1.818) - r); }
// p in mm from the middle of the eye, x to the outer corner. Colours here are linear.
vec3 eye(vec3 skin, vec2 p, float side, vec2 slant) {
  float s = clamp((p.x + 16.5) / 36.0, 0.0, 1.0), arch = pow(4.0 * s * (1.0 - s), 0.52), seam = -6.5 + 0.013 * p.x * p.x + s * 1.5;
  float up = mix(-3.0 + 4.6 * s + 13.0 * arch * (1.05 - 0.22 * s), seam, uShut), low = mix(-3.0 + 4.6 * s - 9.6 * pow(4.0 * s * (1.0 - s), 0.62) + uSmile * 1.2 * arch, seam, uShut);
  float hole = max(max(p.y - up, low - p.y), max(-16.5 - p.x, p.x - 19.5));
  vec3 ball = mix(vec3(0.93, 0.94, 0.98), vec3(0.50, 0.50, 0.70), smoothstep(5.5, 3.5, up - p.y));
  vec2 q = vec2(p.x * side, p.y) - uLook - slant * vec2(1.1, 0.9) - vec2(0.0, 0.2), f = q - slant * vec2(-3.0, -2.2);
  float rim = oval(q, vec2(10.6, 13.2));
  float h = clamp((q.y + 13.0) / 24.0, 0.0, 1.0);
  vec3 iris = mix(vec3(0.16, 0.72, 0.95), vec3(0.14, 0.20, 0.74), smoothstep(0.10, 0.55, h)); iris = mix(iris, vec3(0.055, 0.035, 0.26), smoothstep(0.50, 0.88, h));
  float ray = atan(q.x, q.y); iris *= 0.90 + 0.16 * smoothstep(0.0, 0.5, sin(ray * 17.0) * sin(ray * 7.0 + 1.0)) * smoothstep(0.75, 0.2, h);
  iris = mix(iris, vec3(0.50, 0.95, 1.0), fill(abs(oval(q + vec2(0.0, 1.2), vec2(7.6, 9.4))) - 0.45) * smoothstep(0.55, 0.25, h) * 0.8);
  iris = mix(iris, vec3(0.020, 0.015, 0.10), fill(oval(q + vec2(0.0, 0.4), vec2(3.7, 4.9))));
  iris = mix(iris, vec3(1.0, 0.86, 0.50), fill(spark4(q + vec2(0.0, 0.4), 3.3)));           // a gold star in the pupil
  iris = mix(iris, vec3(0.030, 0.020, 0.14), smoothstep(-1.5, -0.8, rim));
  iris *= mix(vec3(1.0), vec3(0.42, 0.40, 0.60), smoothstep(5.0, 3.0, up - p.y));
  ball = mix(ball, iris, fill(rim));
  float tw = 0.5 + 0.5 * sin(uTime * 3.1 + side);
  float li = max(fill(oval(f - vec2(-4.6, 5.4), vec2(3.0, 3.5))), max(fill(oval(f - vec2(4.9, -6.2), vec2(1.7, 2.0))), fill(length(f - vec2(2.0, -8.6)) - 0.7 - 0.5 * tw)));
  ball = mix(ball, vec3(1.25), li);
  vec3 c = mix(skin, ball, fill(hole) * smoothstep(1.0, 0.85, uShut));
  // Lower lid, fold over the eye, lashes.
  float lw = step(-15.0, p.x) * step(p.x, 19.0) * smoothstep(-14.0, 4.0, p.x);
  c = mix(c, vec3(0.30, 0.13, 0.15), fill(abs(p.y - low + 0.2) - 0.42) * lw * 0.85 * (1.0 - uShut));
  c = mix(c, vec3(0.45, 0.20, 0.20), fill(abs(p.y - up - 4.6 - 0.05 * p.x * (1.0 - uShut)) - 0.33) * smoothstep(-11.0, -3.0, p.x) * smoothstep(19.0, 12.0, p.x) * (1.0 - 0.7 * uShut));
  float thick = mix(1.0, 3.9, smoothstep(-15.0, 8.0, p.x)) * smoothstep(26.0, 16.5, p.x) * mix(1.0, 0.62, uShut), flick = 0.30 * max(0.0, p.x - 15.0) * (1.0 - 1.9 * uShut);
  float lash = max(max(p.y - up - thick - flick, up - 0.5 + flick * 0.75 - p.y), max(-17.2 - p.x, p.x - 25.5));
  float tuft = min(seg(p, vec2(15.0, up + 1.0), vec2(24.5, mix(10.2, -12.0, uShut))) - mix(1.5, 0.15, clamp((p.x - 15.0) / 9.5, 0.0, 1.0)), seg(p, vec2(12.0, up + 2.0), vec2(20.0, mix(14.6, -13.2, uShut))) - mix(1.4, 0.15, clamp((p.x - 12.0) / 8.0, 0.0, 1.0)));
  tuft = min(tuft, seg(p, vec2(14.5, low + 0.5), vec2(20.5, low - 2.6)) - 0.45 + 2.0 * uShut);
  c = mix(c, vec3(0.022, 0.014, 0.050), max(fill(lash), fill(tuft)));
  return c;
}`;
const FACE_PAINT = `
  vec2 m = vec2(vP.x, vP.y - ${CHIN.toFixed(3)}) * 1000.0; float front = smoothstep(0.02, 0.045, vP.z);
  vec3 vo = transpose(mat3(uTurn)) * v; vec2 slant = clamp(vec2(vo.x, vo.y) / max(vo.z, 0.3), -1.0, 1.0);
  c = mix(c, c * vec3(1.0, 0.66, 0.64), front * 0.50 * exp(-pow(length((vec2(abs(m.x), m.y) - vec2(42.0, 62.0)) / vec2(13.0, 7.0)), 2.0)));
  float sl = abs(m.x) - 41.0; c = mix(c, c * vec3(1.0, 0.50, 0.48), front * 0.5 * fill(max(abs(fract((sl + (m.y - 60.0) * 0.5) / 4.6) - 0.5) * 4.6 - 0.42, max(abs(m.y - 60.0) - 2.4, abs(sl) - 6.5))));
  // Shade the fringe and the jaw throw, with a clean edge.
  float fr = 121.0 - 5.0 * abs(sin(m.x * 0.115 + 0.8)) + 0.0045 * m.x * m.x * -1.0; c = mix(c, c * vec3(0.90, 0.68, 0.76), smoothstep(-0.5, 0.5, m.y - fr) * front);
  c = mix(c, c * vec3(0.90, 0.68, 0.76), smoothstep(-0.8, 0.8, abs(m.x + slant.x * 4.0) - 55.5 - 0.05 * (m.y - 60.0)) * front * smoothstep(20.0, 40.0, m.y));
  // Nose and mouth.
  vec2 no = m - vec2(slant.x * 1.5, 60.5); c = mix(c, vec3(0.62, 0.25, 0.22), front * fill(seg(no, vec2(-0.9, -1.0), vec2(1.3, -0.3)) - 0.55) * 0.85);
  c = mix(c, vec3(1.0, 0.90, 0.84), front * fill(oval(no - vec2(-0.2, 4.0), vec2(0.9, 1.7))) * 0.8);
  vec2 mo = m - vec2(0.0, 39.5); float wide = 9.5 + 2.0 * uSmile, line = mo.y - uSmile * 0.034 * mo.x * mo.x + 0.55 * cos(mo.x * 0.62) + uSmile * 0.7;
  c = mix(c, vec3(0.40, 0.10, 0.12), front * fill(max(abs(line) - mix(0.62, 0.30, abs(mo.x) / wide), abs(mo.x) - wide)));
  c = mix(c, c * vec3(1.0, 0.60, 0.58), front * 0.55 * fill(oval(mo + vec2(0.0, 3.6), vec2(4.6, 1.3))));
  // Eyes and brows.
  float side = sign(m.x); vec2 e = vec2(abs(m.x) - 32.5, m.y - 83.0) / 1.14;
  if (front > 0.5 && abs(e.x) < 30.0 && abs(e.y) < 26.0) c = eye(c, e, side, slant);
  vec2 b = vec2(abs(m.x) - 32.0, m.y - 112.5 + 1.5 * uShut); float by = 0.10 * b.x - 0.011 * b.x * b.x + 2.4; c = mix(c, vec3(0.16, 0.17, 0.36), front * 0.9 * fill(max(abs(b.y - by) - mix(1.35, 0.35, smoothstep(-8.0, 18.0, b.x)), max(-15.0 - b.x, b.x - 18.0))));
  open = 0.95;`;

export function makeGirl() {
    const root = new T.Group(), head = new T.Group(), redo = [], face = { uShut: { value: 0 }, uSmile: { value: 0.5 }, uLook: { value: new T.Vector2() }, uTurn: { value: new T.Matrix4() } };
    head.position.set(0, 1.352, 0.0); head.scale.setScalar(1.055); const inHead = new T.Group(); inHead.position.set(0, -1.365, 0); head.add(inHead); root.add(head);
    const H = (o) => { inHead.add(o); return o; }, B = (o, live) => { root.add(o); if (live) { redo.push(o.userData.redo); } return o; };
    const SKIN = { shade: [0.94, 0.75, 0.79], soft: 0.08, rim: 0.5 }, skin = toon(0xffe2d2, SKIN);
    const gold = toon(0xe9b650, { shade: [0.66, 0.42, 0.34], shine: 1.3 }), white = toon(0xe2e0f0, { shade: [0.62, 0.62, 0.88], inner: 0x35428f });
    const navy = toon(0x2f3c94, { shade: [0.46, 0.42, 0.62], inner: 0x6f7fd8 });

    /* head and face */
    const egg = sheet(96, 110, (u, v) => {
        const a = u * TAU, y = 11 + 214 * (v < 0.5 ? v * v * 2 * 0.9 + v * 0.1 : 1 - ((1 - v) ** 2 * 2 * 0.9 + (1 - v) * 0.1)), p = skull(y, a);
        const x = p.x * 1000, nose = Math.cos(a) > 0 ? 10 * Math.exp(-((x / 5.5) ** 2)) * (y < 60 ? Math.exp(-(((y - 60) / 3.4) ** 2)) : Math.max(0, 1 - (y - 60) / 33) ** 1.5) : 0, lips = Math.cos(a) > 0 ? 1.8 * Math.exp(-((x / 9) ** 2) - ((y - 39) / 5) ** 2) : 0;
        p.z += (nose + lips) * mm; p.y += CHIN; return p;
    }, toon(0xffe2d2, { ...SKIN, flat: true, rim: 0.25, line: 0.8, frag: `uniform mat4 uTurn;` + FACE, paint: FACE_PAINT, uniforms: face }), { closed: true });
    H(egg);
    B(tube([V(0, 1.25, -0.022), V(0, 1.32, -0.014), V(0, 1.425, 0.004)], 14, 28, (t) => lerp(0.043, 0.032, ss(t, 0, 0.55)), toon(0xffe2d2, { ...SKIN, paint: "open = mix(0.6, -0.5, smoothstep(1.330, 1.345, vP.y + 0.25 * vP.z));" })));

    /* hair */
    const sway = `float k = uv.y * uv.y * smoothstep(1.50, 1.05, position.y) ; p.x += k * (0.030 * sin(uTime * 1.7 + position.y * 5.0 + uPhase) + 0.018 * sin(uTime * 2.9 + uPhase * 2.0)) + k * 0.030; p.z += k * 0.022 * sin(uTime * 2.1 + position.y * 6.0 + uPhase * 1.7);`;
    const hair = (phase, tone = 0) => toon(0xc3cdf2, { shade: [0.50, 0.48, 0.80], inner: 0x6470bd, soft: 0.05, head: "uniform float uPhase;", move: sway, line: 0.9, uniforms: { uPhase: { value: phase } }, paint: `
      float low = smoothstep(1.34, 0.86, vP.y); c = mix(c, vec3(0.16, 0.26, 0.78), low * 0.85); c *= ${(1 + tone).toFixed(3)};
      float deep = smoothstep(0.1, 0.5, n.z) * smoothstep(0.005, -0.035, vP.z) * step(vP.y, 1.53); open -= 1.6 * deep; c *= 1.0 - 0.35 * deep; // hair behind the neck lies in shade
      float ends = vUv.x * 6.2832, strand = sin(ends * 3.0 + sin(vUv.y * 4.0) * 0.8); c *= 1.0 - 0.13 * smoothstep(0.80, 0.94, strand) * smoothstep(0.05, 0.2, vUv.y);
      float yy = (vP.y - ${CHIN}) * 1000.0 - dot(v, vec3(0.0, 1.0, 0.0)) * 14.0, zig = 5.0 * sin(ends * 2.0 + uPhase * 3.0) + 3.0 * sin(ends * 5.0);
      float band = smoothstep(-1.2, 1.2, 6.0 - abs(yy - 178.0 + zig)) * smoothstep(0.2, 0.6, n.z * 0.7 + 0.5); c = mix(c, vec3(0.90, 0.95, 1.05), band * 0.75);` });
    const outward = (p) => V(p.x, (p.y - CHIN - 0.11) * 0.8, p.z - 0.002), up = (p) => p.clone().setY(p.y + CHIN);
    H(sheet(72, 40, (u, v) => { const gap = lerp(0.45, 1.25, ss(v, 0.35, 0.6)) + 0.65 * ss(v, 0.6, 0.85), a = lerp(gap, TAU - gap, u), y = lerp(237, lerp(30, 118, ss(Math.abs(u - 0.5), 0.36, 0.5)), v); const q = skull(Math.min(224, y), a, 13 * ss(v, 0, 0.12) + 9); return up(q); }, hair(0.3, -0.04)));
    // Fringe: [where it ends round the face, its height there, width, lean]
    const FRINGE = [[-1.30, 74, 25, 0.0], [-1.02, 92, 27, 0.04], [-0.74, 99, 27, 0.05], [-0.46, 104, 26, 0.10], [-0.20, 96, 25, 0.12], [0.06, 108, 20, 0.10], [0.28, 101, 26, -0.05], [0.56, 106, 26, -0.08], [0.82, 96, 27, -0.06], [1.08, 90, 26, -0.03], [1.34, 72, 25, 0.0]];
    FRINGE.forEach(([a, y, w, lean], i) => {
        const q = [[226, 0.25], [205, 0.66], [172, 0.90], [140, 1.0]].map(([h, k], j) => up(skull(h, a * k + (j === 0 ? 0.0 : 0), [13, 17, 18, 15][j] + (i % 2) * 2))); q.push(up(skull(y, a + lean, 9 + (i % 2) * 1.5)));
        H(lock(q, 26, (t) => w * mm * (0.55 + 0.75 * Math.sin(Math.PI * Math.min(1, t * 0.72 + 0.16))) * Math.max(0, 1 - t ** 2.8) ** 0.85 * 1.35, (t) => 0.011 * (1 - t * 0.6) * Math.sqrt(Math.max(0, 1 - t ** 6)), outward, hair(i * 1.3, i % 2 ? 0.0 : -0.035)));
    });
    // Crown strands over the shell.
    for (let i = 0; i < 15; i++) { const a = lerp(1.35, TAU - 1.35, i / 14), q = [[226, 0.9], [200, 0.98], [150, 1], [95, 1], [45, 1]].map(([h, k], j) => up(skull(h, Math.PI + (a - Math.PI) * k, [12, 19, 24, 25, 25][j]))); H(lock(q, 20, (t) => 0.050 * (0.5 + 0.6 * Math.sin(Math.PI * (0.15 + t * 0.7))) * (1 - t ** 5) ** 0.7, () => 0.012, outward, hair(i, (i % 3) * -0.025))); }
    // Side locks rest on the chest; the long hair runs down the back to the waist.
    const along = (pts, w, d, phase, tone, curl = 0) => B(lock(pts, 48, (t) => w * (0.55 + 0.65 * Math.sin(Math.PI * (0.12 + 0.62 * t))) * (1 - t ** 3.5) ** 0.8, (t) => d * (1 - 0.5 * t) * (1 - t ** 8) ** 0.5, (p) => V(p.x * 1.1, 0.0, p.z + 0.012 + curl), hair(phase, tone)));
    for (const s of [-1, 1]) {
        along([V(s * 0.066, 1.565, 0.045), V(s * 0.088, 1.50, 0.052), V(s * 0.086, 1.42, 0.064), V(s * 0.078, 1.33, 0.082), V(s * 0.098, 1.22, 0.122), V(s * 0.082, 1.10, 0.135), V(s * 0.100, 0.985, 0.112)], 0.036, 0.018, s * 1.1, 0);
        along([V(s * 0.072, 1.56, 0.025), V(s * 0.097, 1.49, 0.030), V(s * 0.098, 1.40, 0.034), V(s * 0.108, 1.30, 0.060), V(s * 0.128, 1.18, 0.090), V(s * 0.114, 1.06, 0.100), V(s * 0.140, 0.90, 0.070)], 0.046, 0.020, s * 1.9, -0.04);
    }
    for (let i = 0; i < 17; i++) { const k = i / 16 * 2 - 1, a = k * 1.25, r = 0.108 + (i % 2) * 0.014, x = Math.sin(a), z = -Math.cos(a), L = 0.80 + 0.07 * Math.sin(i * 2.4) + 0.10 * k * k;
        along([V(x * 0.086, 1.50, z * 0.095 - 0.01), V(x * r, 1.38, z * r - 0.02), V(x * (r + 0.05), 1.22, z * (r + 0.015) - 0.035), V(x * (r + 0.085), 1.04, z * (r + 0.05) - 0.04), V(x * (r + 0.07 + 0.03 * Math.sin(i * 1.7)), L, z * (r + 0.08) - 0.05)], 0.066, 0.026, i * 0.8, -0.05 - (i % 3) * 0.03); }

    /* a circlet with a star, and a crescent in the hair */
    H(tube(Array.from({ length: 21 }, (_, i) => { const a = lerp(-1.25, 1.25, i / 20), q = up(skull(153 - 5 * Math.cos(a * 1.2), a, 27)); return q; }), 60, 8, () => 0.0016, gold));
    const gem = part(star(4, 0.014, 0.0042, 0.003), gold); gem.position.copy(up(skull(147, 0, 30))); gem.rotation.x = 0.12; H(gem);
    const lit = new T.MeshBasicMaterial({ color: new T.Color(1.1, 1.6, 2.1) }), bead = new T.Mesh(new T.SphereGeometry(0.0036, 12, 10), lit); bead.position.copy(gem.position).add(V(0, 0, 0.005)); H(bead);
    const moon = new T.Shape(); moon.absarc(0, 0, 0.034, Math.PI * 0.75, Math.PI * 2.25, false); moon.absarc(0, 0.014, 0.0275, Math.PI * 2.13, Math.PI * 0.87, true);
    const pin = part(new T.ExtrudeGeometry(moon, { depth: 0.003, bevelSize: 0.0012, bevelThickness: 0.0015, bevelSegments: 2, curveSegments: 32 }), gold); pin.position.copy(up(skull(160, 1.22, 31))); pin.rotation.set(0, 1.0, -0.7); H(pin);
    const pinStar = part(star(4, 0.017, 0.005, 0.003), gold); pinStar.position.copy(pin.position).add(V(0.006, 0.006, 0.006)); pinStar.rotation.y = 0.9; H(pinStar);
    for (let i = 0; i < 3; i++) { const q = up(skull(140 - i * 2, 1.32 + i * 0.10, 30)), dr = tube([q, q.clone().add(V(0.004, -0.03 - i * 0.008, 0)), q.clone().add(V(0.002, -0.055 - i * 0.014, 0.002))], 8, 6, () => 0.0007, gold), d = part(star(4, 0.0085, 0.0026, 0.002), gold); d.position.copy(q).add(V(0.002, -0.062 - i * 0.014, 0.002)); d.rotation.y = 0.9; H(dr); H(d); }

    /* body: height, half width, front, back */
    const TRUNK = [[0.86, 0.150, 0.100, 0.115], [0.94, 0.128, 0.088, 0.098], [1.02, 0.106, 0.080, 0.080], [1.08, 0.110, 0.088, 0.078], [1.14, 0.126, 0.110, 0.082], [1.19, 0.134, 0.118, 0.086], [1.24, 0.140, 0.098, 0.088], [1.285, 0.132, 0.068, 0.078], [1.315, 0.088, 0.044, 0.060], [1.335, 0.050, 0.036, 0.050], [1.352, 0.043, 0.040, 0.046]];
    const trunk = (y, a, off = 0) => { const [w, f, b] = table(TRUNK, y), s = Math.sin(a), c = Math.cos(a), e = 2 / 2.25, p = (q) => Math.sign(q) * Math.abs(q) ** e; return V(p(s) * (w + off), y, p(c) * ((c > 0 ? f : b) + off) - 0.012); };
    B(sheet(72, 60, (u, v) => trunk(lerp(0.90, 1.352, v), u * TAU), toon(0xe2e0f0, { shade: [0.62, 0.62, 0.88], paint: `
      float x = abs(vP.x), y = vP.y, f = step(0.0, vP.z);
      vec3 blue = vec3(0.045, 0.060, 0.33), au = vec3(0.80, 0.47, 0.085);
      float panel = x - (0.030 + 0.16 * max(0.0, y - 1.03) + 0.030 * smoothstep(1.03, 0.92, y)); c = mix(c, blue, fill(panel) * f); c = mix(c, au, fill(abs(panel) - 0.0026) * f);
      float seam = abs(x - 0.088 - 0.25 * max(0.0, y - 1.05)); c = mix(c, c * vec3(0.60, 0.60, 0.82), fill(seam - 0.0009) * f);
      for (int i = 0; i < 4; i++) { vec2 q = vec2(vP.x, y - 1.045 - float(i) * 0.034); float d = abs(abs(q.x) * 0.9 - 0.012 + abs(q.y)) - 0.0011; c = mix(c, au, fill(d) * f); }
      c = mix(c, blue, step(1.325, y)); c = mix(c, au, max(fill(abs(y - 1.325) - 0.0022), fill(abs(y - 1.349) - 0.0022)));
      open = 0.5 - 0.45 * smoothstep(1.20, 1.28, y) * step(0.05, x);` }), { closed: true }));
    /* capelet on the shoulders, scalloped, with a gold edge */
    const CAPE = [[0, 0.050, 0.046, 0.055, 1.342], [0.25, 0.108, 0.064, 0.078, 1.318], [0.5, 0.172, 0.100, 0.104, 1.278], [0.75, 0.205, 0.134, 0.128, 1.222], [1, 0.222, 0.152, 0.146, 1.162]];
    const cape = (u, v, off = 0) => { const gap = 0.20 + 0.42 * v, a = lerp(gap, TAU - gap, u), [w, f, b, y] = table(CAPE, v), s = Math.sin(a), c = Math.cos(a), t = light.uTime.value, fo = 1 + v * v * (0.045 * Math.sin(a * 11) + 0.02 * Math.sin(a * 4 - t * 2.2)); return V(s * (w + off) * fo, y - 0.020 * v ** 3 * Math.abs(Math.sin(u * 7 * Math.PI)) + 0.012 * v * Math.cos(a), c * ((c > 0 ? f : b) + off) * fo - 0.010); };
    B(sheet(140, 30, (u, v) => cape(1 - u, v), toon(0x2f3c94, { shade: [0.46, 0.42, 0.62], inner: 0x6f7fd8, paint: `
      vec3 au = vec3(0.80, 0.47, 0.085); float e = min(vUv.x, 1.0 - vUv.x) * 9.0, d = min(1.0 - vUv.y, e); if (!back) { c = mix(c, au, max(fill(d - 0.045), fill(abs(d - 0.085) - 0.008)));
      vec2 q = vec2(fract(vUv.x * 7.0) - 0.5, (vUv.y - 0.74) * 0.9); q = abs(q); float st = pow(pow(q.x, 0.6) + pow(q.y, 0.6), 1.667) - 0.15; c = mix(c, au, fill(st)); 
      vec2 g = vec2(vUv.x * 46.0, vUv.y * 12.0), id = floor(g); float h = fract(sin(dot(id, vec2(12.9, 78.2))) * 43758.5); vec2 r = abs(fract(g) - 0.5); c = mix(c, vec3(0.55, 0.68, 1.0), step(0.72, h) * fill(r.x + r.y - 0.10) * step(vUv.y, 0.66)); }` })), true);
    const brooch = part(star(8, 0.026, 0.011, 0.005), gold); brooch.position.set(0, 1.285, 0.088); brooch.rotation.x = -0.35; B(brooch);
    const stone = part(new T.SphereGeometry(0.0095, 20, 14), toon(0x49c8f0, { shade: [0.35, 0.45, 0.8], shine: 2, rim: 0.3 })); stone.scale.z = 0.6; stone.position.set(0, 1.2865, 0.096); B(stone);

    /* skirt: three layers, each a sheet through cross sections */
    const layer = (top, hem, wt, wb, folds, deep, m, gap, phase) => B(sheet(150, 36, (u, v) => {
        const a = gap ? lerp(gap * v, TAU - gap * v, 1 - u) : (1 - u) * TAU, t = light.uTime.value, k = v * v, r = lerp(wt, wb, v ** 0.78) * (1 + deep * v * Math.sin(a * folds + phase) + 0.035 * k * Math.sin(a * 3 - t * 1.9 + phase)), y = lerp(top, hem, v) - 0.030 * v ** 4 * Math.cos(a * folds + phase);
        return V(Math.sin(a) * r + 0.035 * k * Math.sin(t * 1.3), y, Math.cos(a) * r * 0.86 - 0.012 - 0.03 * k);
    }, m, { closed: !gap }), true);
    const hem = (gold2, extra = "") => `vec3 au = vec3(0.80, 0.47, 0.085); float d = 1.0 - vUv.y; if (!back) { ${extra} c = mix(c, au, max(fill(d - ${gold2}), fill(abs(d - ${gold2} * 1.9) - 0.004))); } open = 0.5 - 0.35 * smoothstep(0.16, 0.0, vUv.y);`;
    layer(1.00, 0.07, 0.112, 0.50, 13, 0.07, toon(0x2f3c94, { shade: [0.46, 0.42, 0.62], inner: 0x26307a, paint: hem("0.020", `c = mix(c, vec3(0.10, 0.25, 0.75), smoothstep(0.45, 0.0, d)); vec2 g = vec2(vUv.x * 64.0, vUv.y * 20.0), id = floor(g); float h = fract(sin(dot(id, vec2(12.9, 78.2))) * 43758.5); vec2 r = abs(fract(g) - 0.5); c = mix(c, vec3(0.8, 0.9, 1.1), step(0.80, h) * fill(r.x + r.y - 0.13) * smoothstep(0.7, 0.2, d));`) }), 0, 0);
    layer(1.01, 0.42, 0.118, 0.455, 9, 0.06, toon(0xe2e0f0, { shade: [0.62, 0.62, 0.88], inner: 0x8f9be0, paint: hem("0.024", `float e = min(vUv.x, 1.0 - vUv.x); d = min(d, e * 5.0); vec2 q = abs(vec2(fract(vUv.x * 9.0) - 0.5, (vUv.y - 0.82) * 1.6)); c = mix(c, au, fill(pow(pow(q.x, 0.6) + pow(q.y, 0.6), 1.667) - 0.17));`) }), 0.75, 1);
    B(sheet(72, 8, (u, v) => trunk(lerp(0.985, 1.032, v), u * TAU, 0.010 + 0.004 * Math.sin(v * Math.PI)), gold, { closed: true }));
    const buckle = part(star(4, 0.034, 0.012, 0.005), gold); buckle.position.set(0, 1.008, 0.092); B(buckle);
    const ribbon = (s, L, ph) => B(sheet(6, 40, (u, v) => { const t = light.uTime.value, x = (u - 0.5) * lerp(0.030, 0.062, v); return V(s * (0.022 + 0.10 * v) + x + 0.03 * v * Math.sin(t * 1.8 + v * 4 + ph), 0.995 - L * v - (v > 0.96 ? Math.abs(u - 0.5) * 0.05 : 0), 0.100 + 0.30 * v ** 0.9 + 0.022 * v * Math.sin(t * 2.3 - v * 5 + ph)); }, toon(0x3fa7d8, { shade: [0.42, 0.46, 0.78], inner: 0x2a6fae, paint: "float d = min(min(vUv.x, 1.0 - vUv.x) * 0.5, 1.0 - vUv.y); c = mix(c, vec3(0.80, 0.47, 0.085), fill(d - 0.05));" })), true);
    ribbon(-1, 0.46, 0); ribbon(1, 0.40, 2);
    /* legs and boots */
    for (const s of [-1, 1]) { B(tube([V(s * 0.065, 0.75, 0), V(s * 0.062, 0.48, 0.005), V(s * 0.060, 0.27, -0.008), V(s * 0.060, 0.075, -0.012)], 24, 20, (t) => lerp(0.066, 0.036, t), white)); B(tube([V(s * 0.060, 0.045, -0.03), V(s * 0.063, 0.042, 0.03), V(s * 0.068, 0.028, 0.115)], 14, 18, (t) => lerp(0.040, 0.026, t), navy)); }

    /* hands: melted bones, meshed. Palm up, fingers along +Z, thumb to `s` */
    const hand = (curl) => {
        const F = [[-0.027, 0.060, 0.0076], [-0.009, 0.068, 0.0080], [0.009, 0.064, 0.0078], [0.026, 0.050, 0.0069]], joints = F.map(([x, L, r], i) => { const b = [V(x * 0.92, 0, 0.040)], c = curl[i]; let a = c * 0.5; for (const k of [0.46, 0.31, 0.23]) { const q = b[b.length - 1]; b.push(V(q.x + x * 0.20 * k, q.y + Math.sin(a) * L * k * 1.1, q.z + Math.cos(a) * L * k * 1.1)); a += c; } return [b, r]; });
        const TH = [V(-0.022, 0.000, -0.018), V(-0.044, 0.010, 0.010), V(-0.056, 0.019, 0.032), V(-0.060, 0.025, 0.050)];
        return carve((x, y, z) => {
            let d = bone(x, y * 1.55, z, V(-0.016, 0, -0.022), V(-0.020, 0, 0.036), 0.019, 0.0165); d = melt(d, bone(x, y * 1.55, z, V(0.014, 0, -0.022), V(0.017, 0, 0.032), 0.018, 0.0155), 0.016); d = melt(d, bone(x, y, z, V(0, 0, -0.085), V(0, 0, -0.030), 0.0200, 0.0185), 0.02);
            d = melt(d, melt(bone(x, y, z, TH[0], TH[1], 0.0125, 0.0100), melt(bone(x, y, z, TH[1], TH[2], 0.0098, 0.0084), bone(x, y, z, TH[2], TH[3], 0.0084, 0.0064), 0.003), 0.004), 0.012);
            let f = 1; for (const [b, r] of joints) { let q = bone(x, y, z, b[0], b[1], r * 1.08, r); q = melt(q, bone(x, y, z, b[1], b[2], r, r * 0.92), 0.002); q = melt(q, bone(x, y, z, b[2], b[3], r * 0.92, r * 0.72), 0.002); f = Math.min(f, q); }
            return melt(d, f, 0.007);
        }, V(-0.080, -0.035, -0.11), V(0.060, 0.090, 0.13), 0.0030);
    };
    const handSkin = toon(0xffe2d2, { ...SKIN, line: 0.75 }), up2 = part(hand([0.20, 0.13, 0.17, 0.26]), handSkin), rest = part(hand([0.42, 0.45, 0.48, 0.52]), handSkin); root.add(up2, rest); rest.scale.x = -1; handSkin.side = T.DoubleSide;

    /* arms: shoulder, elbow, wrist in metres, and a bell of a sleeve that hangs from them */
    const arms = [{ s: 1, e: V(), w: V(), hand: up2 }, { s: -1, e: V(), w: V(), hand: rest }];
    for (const m of arms) {
        const P = () => [V(m.s * 0.112, 1.240, -0.012), V(m.s * 0.142, 1.200, -0.008).lerp(m.e, 0.25), m.e, m.e.clone().lerp(m.w, 0.5), m.w];
        m.s === 0 || B(sheet(26, 26, tubeAt(P, 24, (t) => lerp(0.036, 0.030, t), 1, V(0, 0.2, 1)), toon(0xe2e0f0, { shade: [0.62, 0.62, 0.88] }), { closed: true }), true);
        B(sheet(60, 24, (u, v) => {
            const a = u * TAU * m.s, t = light.uTime.value, q = P(), c = curve(q, lerp(0.46, 0.965, v)), al = m.w.clone().sub(m.e).normalize(), sd = V(0, 0, 0).crossVectors(al, V(0, 1, 0)).normalize(), up3 = V(0, 0, 0).crossVectors(sd, al), r = lerp(0.045, 0.082, v ** 1.5), lo = Math.max(0, -Math.sin(a)) ** 1.5 * v ** 1.6;
            c.addScaledVector(sd, Math.cos(a) * r * (1 + 0.05 * v * Math.sin(a * 9))).addScaledVector(up3, Math.sin(a) * r * 0.72 + 0.012 * v); c.y -= lo * (0.15 + 0.012 * Math.sin(t * 2.4 + m.s)); c.x += lo * 0.022 * Math.sin(t * 1.9 + m.s); return c;
        }, toon(0xe2e0f0, { shade: [0.62, 0.62, 0.88], inner: 0x3547a8, paint: `vec3 au = vec3(0.80, 0.47, 0.085); float d = 1.0 - vUv.y; if (!back) { c = mix(c, vec3(0.045, 0.060, 0.33), fill(d - 0.17)); c = mix(c, au, max(fill(d - 0.045), fill(abs(d - 0.17) - 0.012))); vec2 q = abs(vec2(fract(vUv.x * 10.0) - 0.5, (d - 0.105) * 4.0)); c = mix(c, au, fill(pow(pow(q.x, 0.6) + pow(q.y, 0.6), 1.667) - 0.19)); } open = 0.5 - 0.5 * smoothstep(0.1, 0.0, vUv.y);` }), { closed: true }), true);
    }

    /* the star she weaves */
    const spark = new T.Group(), core = new T.Mesh(star(4, 0.040, 0.0095, 0.006), new T.MeshBasicMaterial({ color: new T.Color(5, 4.1, 2.4) })), cross = new T.Mesh(star(4, 0.022, 0.006, 0.004), core.material); cross.rotation.z = Math.PI / 4; const halo = new T.Mesh(new T.PlaneGeometry(0.62, 0.62), new T.ShaderMaterial({ uniforms: light, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: "varying vec2 q; void main() { q = uv * 2.0 - 1.0; vec4 m = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); m.xy += position.xy * length(modelMatrix[0].xyz); m.z += 0.05; gl_Position = projectionMatrix * m; }", fragmentShader: "varying vec2 q; uniform float uTime; void main() { float r = length(q), a = atan(q.x, q.y), ray = pow(abs(cos(a * 2.0)), 90.0) * exp(-r * 4.5) + 0.5 * pow(abs(cos(a * 4.0 + uTime * 0.3)), 30.0) * exp(-r * 8.0); float g = (0.75 * exp(-r * r * 26.0) + 0.24 * exp(-r * 4.2) + ray) * smoothstep(1.0, 0.6, r); gl_FragColor = vec4(vec3(1.0, 0.74, 0.36) * g * 1.3, g); }" })); halo.renderOrder = 6; spark.add(core, cross, halo); root.add(spark);

    const aim = new T.Matrix4(), LOW = [V(0.205, 1.045, 0.030), V(0.150, 0.875, 0.145)], HIGH = [V(0.205, 1.055, 0.055), V(0.135, 1.135, 0.245)];
    return { root, head, face, spark,
        /** `lift` raises the hand, `born` lights the star, `turn` [yaw, pitch, roll] of the head. */
        pose(t, { lift = 1, born = 1, shut = 0, smile = 0.5, turn = [0, 0, 0], look = [0, 0] }) {
            light.uTime.value = t; const br = Math.sin(t * 1.9) * 0.003; root.position.y = 0; head.position.y = 1.352 + br * 0.6; head.rotation.set(turn[1], turn[0], turn[2], "YXZ");
            const [R, L] = arms; R.e.lerpVectors(LOW[0], HIGH[0], lift); R.w.lerpVectors(LOW[1], HIGH[1], lift).add(V(0, br, 0)); R.w.x += 0.05 * Math.sin(lift * Math.PI); L.e.set(-0.212, 1.045, 0.000); L.w.set(-0.185, 0.855, 0.085 + br);
            const put = (o, w, dir, palm) => { const z = dir.normalize(), x = V(0, 0, 0).crossVectors(palm, z).normalize(), y = V(0, 0, 0).crossVectors(z, x); aim.makeBasis(x, y, z); o.quaternion.setFromRotationMatrix(aim); o.position.copy(w).addScaledVector(z, 0.060); };
            put(up2, R.w, V(-0.42, lerp(-0.55, 0.16, lift), 0.80), V(0.0, 1, lerp(0.6, 0.10, lift))); put(rest, L.w, V(0.10, -0.90, 0.35), V(0.9, 0.1, 0.1));
            for (const f of redo) { f(); }
            spark.position.copy(up2.position).add(V(-0.012, 0.085 + 0.008 * Math.sin(t * 2.2), 0.022)); spark.scale.setScalar(Math.max(0.0001, born * (1 + 0.06 * Math.sin(t * 7)))); spark.rotation.y = 0.35 * Math.sin(t * 1.3); spark.rotation.z = (1 - born) * 2.5;
            face.uShut.value = shut; face.uSmile.value = smile; face.uLook.value.set(...look); root.updateMatrixWorld(true); face.uTurn.value.copy(inHead.matrixWorld); light.uStar.value.setFromMatrixPosition(spark.matrixWorld); light.uGlow.value = born * 0.75;
        } };
}
