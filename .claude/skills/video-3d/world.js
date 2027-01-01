// An observatory on a floating island over a sea of clouds at dusk. Nothing is loaded: all of it is worked out here.
import * as T from "three";
import { TAU, V, clamp, lerp, light, part, sheet, ss, star, toon, tube } from "./kit.js";
let seed = 11; const R = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y, z) => { const a = [x, y, z].map(Math.floor), f = [x - a[0], y - a[1], z - a[2]].map((q) => q * q * (3 - 2 * q)); let o = 0; for (let i = 0; i < 8; i++) { const b = [i & 1, (i >> 1) & 1, i >> 2]; o += hash(a[0] + b[0], a[1] + b[1], a[2] + b[2]) * b.reduce((w, q, k) => w * (q ? f[k] : 1 - f[k]), 1); } return o; };
const NOISE = `
float h1(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h1(i), h1(i + vec3(1,0,0)), f.x), mix(h1(i + vec3(0,1,0)), h1(i + vec3(1,1,0)), f.x), f.y), mix(mix(h1(i + vec3(0,0,1)), h1(i + vec3(1,0,1)), f.x), mix(h1(i + vec3(0,1,1)), h1(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p) { return n3(p) * 0.5 + n3(p * 2.03 + 7.0) * 0.25 + n3(p * 4.1 + 3.0) * 0.13 + n3(p * 8.3) * 0.07; }`;
/** The colour of the sky toward `d`; haze takes it too, so far things melt into what lies behind them. */
const SKY = `vec3 dusk(vec3 d) { float h = d.y; vec3 c = mix(vec3(1.00, 0.56, 0.44), vec3(0.80, 0.33, 0.52), smoothstep(-0.02, 0.10, h)); c = mix(c, vec3(0.30, 0.17, 0.56), smoothstep(0.06, 0.27, h)); c = mix(c, vec3(0.060, 0.070, 0.33), smoothstep(0.20, 0.52, h)); return mix(c, vec3(0.012, 0.018, 0.115), smoothstep(0.45, 0.95, h)); }`;
const mat = (vertexShader, fragmentShader, more = {}) => { const { uniforms = {}, ...rest } = more; return new T.ShaderMaterial({ uniforms: { ...light, ...uniforms }, vertexShader, fragmentShader, ...rest }); };
const inst = (g, n, lanes) => { const o = new T.InstancedBufferGeometry(); o.index = g.index; for (const k in g.attributes) { o.setAttribute(k, g.attributes[k]); } for (const k in lanes) { o.setAttribute(k, new T.InstancedBufferAttribute(new Float32Array(lanes[k]), lanes[k].length / n)); } o.instanceCount = n; return o; };
const mesh = (g, m, order = 0) => { const o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; return o; };

export const MOON = V(0.10, 0.215, -1).normalize();
export function makeWorld() {
    const root = new T.Group(), near = new T.Group(), cast = { uCast: { value: 0 }, uBurst: { value: -1 } }, moving = [];

    /* sky: dusk, stars, a river of them, one great moon */
    root.add(mesh(new T.SphereGeometry(900, 48, 32), mat(`varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }`, `
${NOISE}${SKY} varying vec3 vD; uniform vec3 uMoonAt; uniform float uTime;
float dots(vec3 d, float s, float few) { vec3 p = d * s, i = floor(p); float h = h1(i + 17.0); vec3 o = i + 0.25 + 0.5 * vec3(h1(i + 3.0), h1(i + 5.0), h1(i + 9.0)); float r = length(p - o), w = max(fwidth(p.x) + fwidth(p.y), 0.05); return step(few, h) * smoothstep(w * 1.5 + 0.05, 0.0, r) * (0.55 + 0.45 * sin(uTime * (2.0 + 5.0 * h) + h * 90.0)); }
void main() {
  vec3 d = normalize(vD), c = dusk(d); float high = smoothstep(0.12, 0.42, d.y);
  vec3 ax = normalize(vec3(0.62, 0.45, 0.35)); float band = dot(d, ax), cl = fbm(d * 5.0 + 2.0), river = exp(-pow((band - 0.10 + (cl - 0.45) * 0.28) / 0.17, 2.0));
  c += river * high * (vec3(0.30, 0.34, 0.85) * (0.20 + 0.75 * cl) + vec3(0.9, 0.45, 0.75) * smoothstep(0.45, 0.75, cl) * 0.45) * 0.75; c *= 1.0 - 0.35 * river * high * smoothstep(0.50, 0.68, fbm(d * 11.0));
  c += high * (dots(d, 95.0, 0.90) * vec3(1.0, 0.95, 0.85) * 1.5 + dots(d, 190.0, 0.86) * vec3(0.75, 0.85, 1.2) * (0.35 + river) + dots(d, 36.0, 0.95) * vec3(1.9, 1.8, 2.2));
  // The moon: pale gold, with seas painted in two flat tones, and a wide halo.
  vec3 m = uMoonAt, sx = normalize(cross(vec3(0, 1, 0), m)), sy = cross(m, sx); vec2 q = vec2(dot(d, sx), dot(d, sy)) / 0.150; float r = length(q); if (dot(d, m) < 0.0) r = 9.0;
  float e = fwidth(r), disc = smoothstep(1.0 + e, 1.0 - e, r), sea = fbm(vec3(q * 2.1, 3.0)) + 0.35 * fbm(vec3(q * 6.0, 8.0));
  vec3 face = mix(vec3(1.35, 1.14, 0.94), vec3(1.08, 0.82, 0.80), smoothstep(0.55, 0.60, sea)); face = mix(face, vec3(0.86, 0.70, 0.82), smoothstep(0.66, 0.70, sea)); face *= 1.0 - 0.18 * smoothstep(0.55, 1.0, r);
  c = mix(c, face, disc * 0.97); c += (1.0 - disc) * vec3(0.95, 0.68, 0.62) * (0.50 * exp(-(r - 1.0) * 2.6) + 0.20 * exp(-(r - 1.0) * 0.7));
  float cir = fbm(vec3(d.x * 3.0 / (d.y + 0.25), 1.0 / (d.y + 0.16) * 1.6, 4.0 + uTime * 0.02)); c = mix(c, vec3(1.15, 0.62, 0.62), smoothstep(0.50, 0.72, cir) * smoothstep(0.02, 0.1, d.y) * smoothstep(0.36, 0.14, d.y) * 0.55 * (1.0 - 0.5 * disc));
  gl_FragColor = vec4(c, 1.0); }`, { side: T.BackSide, depthWrite: false, depthTest: false, uniforms: { uMoonAt: { value: MOON } } }), -10));

    /* sea of clouds: heaps of balls, drawn in two tones, drowned in mist */
    const at = [], seedOf = []; const heap = (x, y, z, w, n) => { for (let i = 0; i < n; i++) { const a = R(0, TAU), f = Math.sqrt(R()) * w, k = 1 - f / w; at.push(x + Math.cos(a) * f * 1.5, y + k * w * 0.55 * R(0.4, 1.1), z + Math.sin(a) * f, w * (0.20 + 0.30 * k) * R(0.8, 1.25)); seedOf.push(R(0, 50)); } };
    for (let i = 0; i < 66; i++) { const d = 22 + 300 * (i / 66) ** 1.6, a = R(-1.25, 1.25), w = 5 + d * 0.085 * R(0.7, 1.4); heap(Math.sin(a) * d, -13.5 - d * 0.004, -Math.cos(a) * d + 12, w, 15); }
    for (const [x, y, z, w] of [[-19, -10, 20, 7], [17, -11, 24, 8], [-4, -14, 32, 8], [-30, -11, 2, 9], [27, -11, 2, 9], [9, -14, 14, 6], [-12, -13, 8, 6]]) { heap(x, y, z, w, 16); }
    root.add(mesh(inst(new T.IcosahedronGeometry(1, 9), seedOf.length, { aAt: at, aSeed: seedOf }), mat(`
${NOISE} attribute vec4 aAt; attribute float aSeed; varying vec3 vN; varying vec3 vW; uniform float uTime;
void main() { vec3 n = normalize(position); float b = n3(n * 2.3 + aSeed) * 0.34 + n3(n * 5.0 + aSeed) * 0.15; vec3 p = n * (0.80 + b) * aAt.w * vec3(1.15, 0.86, 1.0) + aAt.xyz; p.x += uTime * 0.16; vN = normalize(n + 0.5 * (vec3(n3(n * 5.0 + aSeed + 9.0), n3(n * 5.0 + aSeed + 19.0), n3(n * 5.0 + aSeed + 29.0)) - 0.5)); vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`, `
${SKY} varying vec3 vN; varying vec3 vW;
void main() { vec3 n = normalize(vN), v = vW - cameraPosition; float far = length(v), lit = dot(n, normalize(vec3(-0.35, 0.72, 0.30))), back = pow(1.0 - max(0.0, dot(n, -v / far)), 2.5) * smoothstep(-0.2, 0.6, dot(n, normalize(vec3(0.1, 0.55, -0.9))));
  vec3 c = mix(vec3(0.27, 0.20, 0.56), vec3(0.58, 0.35, 0.66), smoothstep(-0.25, 0.05, lit)); c = mix(c, vec3(0.98, 0.66, 0.74), smoothstep(0.26, 0.40, lit)); c = mix(c, vec3(1.12, 0.90, 0.86), smoothstep(0.62, 0.74, lit)); c += vec3(1.0, 0.55, 0.42) * back * 0.7;
  c = mix(c, vec3(0.62, 0.34, 0.60), smoothstep(-9.5, -15.5, vW.y) * 0.9); c = mix(c, dusk(normalize(vec3(v.x, max(v.y, 0.0), v.z))), 1.0 - exp(-max(0.0, far - 30.0) * 0.0055)); gl_FragColor = vec4(c, 1.0); }`)));
    root.add(mesh(new T.CircleGeometry(800, 64).rotateX(-Math.PI / 2).translate(0, -14.5, 0), mat(`varying vec3 vW; void main() { vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`, `${SKY} varying vec3 vW; void main() { vec3 v = vW - cameraPosition; float far = length(v); gl_FragColor = vec4(mix(vec3(0.62, 0.34, 0.60), dusk(normalize(vec3(v.x, 0.0, v.z))), 1.0 - exp(-max(0.0, far - 30.0) * 0.0055)), 1.0); }`)));

    /* islands: turf on top, a root of layered rock below */
    const rock = (line) => toon(0x77719f, { shade: [0.48, 0.42, 0.72], soft: 0.04, line, head: NOISE, frag: SKY, rim: 0.7, paint: `
      float y = vP.y, lay = fbm(vec3(vP.x * 0.25, y * 1.5, vP.z * 0.25)); c *= 0.72 + 0.62 * smoothstep(0.35, 0.60, lay); c = mix(c, vec3(0.50, 0.36, 0.46), smoothstep(0.50, 0.58, fbm(vP * 0.5 + 4.0)) * 0.5);
      float turf = smoothstep(0.55, 0.62, n.y + (n3(vP * 3.0) - 0.5) * 0.35); c = mix(c, mix(vec3(0.045, 0.20, 0.19), vec3(0.11, 0.36, 0.26), n3(vP * 1.1)), turf);
      float far = distance(cameraPosition, vW), hz = 1.0 - exp(-max(0.0, far - 30.0) * 0.0055); add = dusk(normalize(vW - cameraPosition)) * hz; c *= 1.0 - hz; ` });
    const island = (x, y, z, r, deep, s) => { const o = sheet(96, 60, (u, v) => {
        const a = (1 - u) * TAU, rim = 1 + 0.16 * (noise(Math.cos(a) * 1.6 + s, s, Math.sin(a) * 1.6) - 0.5) * 2, t = ss(v, 0.3, 1), k = v < 0.3 ? v / 0.3 : Math.pow(1 - (v - 0.3) / 0.7, 0.85) * (1 + 0.10 * Math.sin(t * 15));
        const p = V(Math.cos(a) * r * rim * k, v < 0.3 ? 0.0 - 0.35 * k ** 6 : -0.35 - (v - 0.3) / 0.7 * deep, Math.sin(a) * r * rim * k); if (v > 0.3) { const q = noise(p.x * 0.9 / r * 6, p.y * 0.35, p.z * 0.9 / r * 6) - 0.5, w = noise(a * 3, p.y * 0.5 + s, 3) - 0.5; p.x *= 1 + q * 0.5 + w * 0.3; p.z *= 1 + q * 0.5 + w * 0.3; } return p; }, rock(Math.hypot(x, z) > 20 ? 0 : 0.8), { closed: true }); o.position.set(x, y, z); root.add(o); return o; };
    island(0, -0.42, 0, 8.8, 11, 1);
    const ISLES = [[-27, 3, -26, 5.5, 8, 2], [25, 5.5, -34, 6.5, 9, 3], [-15, -4.5, 11, 3.6, 5, 4], [15, -2.5, 7, 3.0, 4.5, 5], [-46, 8, -78, 10, 14, 6], [50, 11, -98, 11, 16, 7], [12.5, 9.5, -52, 4, 6, 8]];
    ISLES.forEach((q) => island(...q));

    /* trees: a crown is a list of balls, sprays of blossom are scattered over them and lit like the balls */
    const cv = document.createElement("canvas"); cv.width = cv.height = 256; const g2 = cv.getContext("2d");
    for (let i = 0; i < 46; i++) { const a = R(0, TAU), d = Math.sqrt(R()) * 92, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, r = R(13, 24), w = Math.floor(R(120, 255)); g2.fillStyle = `rgb(${w},${w},${w})`; const t = R(0, TAU); for (let k = 0; k < 5; k++) { const b = t + k * TAU / 5; g2.beginPath(); g2.ellipse(x + Math.cos(b) * r * 0.55, y + Math.sin(b) * r * 0.55, r * 0.55, r * 0.36, b, 0, TAU); g2.fill(); } }
    const spray = new T.CanvasTexture(cv), L = { aAt: [], aNo: [], aTint: [] }; let leaves = 0;
    const bark = toon(0x5a4068, { shade: [0.42, 0.36, 0.62], line: 0.8 });
    const tree = (x, y, z, s, count, turn, tint) => {
        const C = [[0, 4.3, 0, 1.5, 1.1], [1.7, 3.7, 0.3, 1.15, 0.8], [-1.6, 3.9, 0.4, 1.2, 0.85], [0.3, 3.6, 1.5, 1.1, 0.75], [-0.3, 3.7, -1.5, 1.15, 0.8], [0.9, 5.0, 0.4, 1.0, 0.8], [-0.8, 5.1, -0.2, 1.05, 0.85], [2.6, 3.2, -0.5, 0.8, 0.5], [-2.5, 3.3, -0.2, 0.8, 0.55], [0.1, 5.7, 0, 0.8, 0.65]], c = Math.cos(turn), d = Math.sin(turn), P = (a, b, e) => V(x + (a * c + e * d) * s, y + b * s, z + (e * c - a * d) * s), sum = C.reduce((q, m) => q + m[3] ** 2, 0);
        for (const m of C) { for (let i = 0; i < count * m[3] ** 2 / sum; i++) { const v = R(-0.9, 1), a = R(0, TAU), f = Math.sqrt(1 - v * v), k = R(0.78, 1.04), q = P(m[0] + Math.cos(a) * f * m[3] * k, m[1] + v * m[4] * k, m[2] + Math.sin(a) * f * m[3] * k), n = V(Math.cos(a) * f, v + 0.1, Math.sin(a) * f).applyAxisAngle(V(0, 1, 0), turn); L.aAt.push(q.x, q.y, q.z, s * R(0.34, 0.60) * (count < 900 ? 1.7 : 1)); L.aNo.push(n.x, n.y, n.z, R()); L.aTint.push(...tint.map((w) => w * R(0.9, 1.1))); leaves++; } }
        root.add(tube([P(0.25, -0.3, 0), P(0.1, 0.8, 0.05), P(-0.15, 1.8, 0), P(0.05, 3.0, 0), P(0, 4.2, 0)], 26, 14, (t) => s * lerp(0.30, 0.09, t ** 0.7) * (1 + 0.9 * Math.exp(-t * 14)), bark));
        for (const m of C.slice(1, 9)) { const h = R(1.9, 2.6); root.add(tube([P(-0.08, h - 0.3, 0), P(m[0] * 0.25, h + 0.25, m[2] * 0.25), P(m[0] * 0.65, m[1] - 0.65, m[2] * 0.65), P(m[0] * 0.95, m[1], m[2] * 0.95)], 14, 9, (t) => s * lerp(0.115, 0.025, t), bark)); }
    };
    const PINK = [0.98, 0.42, 0.62], PALE = [1.0, 0.60, 0.72], BLUE = [0.36, 0.52, 1.0];
    tree(-5.6, -0.45, -3.6, 1.05, 2600, 0.4, PINK); tree(5.9, -0.45, -4.2, 1.15, 2600, 2.2, PALE); tree(-27, 2.6, -26, 1.5, 800, 1, BLUE); tree(24, 5.1, -34, 1.8, 800, 3, PINK); tree(-15, -4.9, 11, 0.95, 1100, 2, PALE); tree(15.2, -2.9, 7, 0.8, 1100, 5, BLUE); tree(-46, 7.6, -78, 2.9, 600, 4, PINK); tree(50, 10.6, -98, 3.2, 600, 1.5, BLUE); tree(12.5, 9.1, -52, 1.2, 500, 0, PALE);
    root.add(mesh(inst(new T.PlaneGeometry(2, 2), leaves, L), mat(`
attribute vec4 aAt; attribute vec4 aNo; attribute vec3 aTint; varying vec2 vUv; varying vec3 vT; varying vec3 vW; varying vec4 vN; uniform float uTime;
void main() { vUv = uv; vT = aTint; vN = aNo; vec3 c = aAt.xyz; c += vec3(0.05, 0.02, 0.03) * sin(uTime * 1.6 + c.x * 1.3 + aNo.w * 6.0); float a = aNo.w * 6.28 + 0.12 * sin(uTime * 2.0 + aNo.w * 40.0); vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * aAt.w; vec3 x = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), y = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); vW = c + x * q.x + y * q.y + aNo.xyz * 0.05; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`, `
${SKY} uniform sampler2D uSpray; varying vec2 vUv; varying vec3 vT; varying vec3 vW; varying vec4 vN; uniform vec3 uKey; uniform vec3 uMoon; uniform vec3 uStar; uniform float uGlow;
void main() { vec4 t = texture2D(uSpray, vUv); if (t.a < 0.5) discard; float d = dot(normalize(vN.xyz), normalize(uKey + vec3(0.0, 0.5, 0.0))) + (t.r - 0.7) * 0.5; vec3 c = vT * mix(vec3(0.34, 0.26, 0.66), vec3(0.72, 0.55, 0.86), smoothstep(-0.25, -0.05, d)); c = mix(c, vT, smoothstep(0.15, 0.28, d)); c = mix(c, vT * 1.05 + 0.20, smoothstep(0.62, 0.74, d)); c += vT * vec3(0.9, 0.7, 0.9) * 0.5 * smoothstep(0.35, 0.9, dot(normalize(vN.xyz), uMoon));
  float far = distance(cameraPosition, vW); c = mix(c, dusk(normalize(vW - cameraPosition)), 1.0 - exp(-max(0.0, far - 30.0) * 0.0055)); gl_FragColor = vec4(c, 1.0); }`, { side: T.DoubleSide, uniforms: { uSpray: { value: spray } } })));

    /* the terrace: three steps of stone, a chart of the sky inlaid in gold that wakes when she casts */
    const stone = toon(0x8f8bb4, { shade: [0.52, 0.48, 0.76], head: NOISE, paint: `float a = atan(vP.x, vP.z), cut = abs(fract(a / 6.2832 * 40.0) - 0.5) * 2.0; c *= 0.86 + 0.28 * h1(vec3(floor(a / 6.2832 * 40.0 + 0.5), floor(vP.y * 5.0), 2.0)); c *= 1.0 - 0.45 * smoothstep(0.965, 0.985, cut); c *= 0.9 + 0.2 * n3(vP * 9.0);` });
    for (const [r, y] of [[5.6, -0.16], [6.15, -0.32]]) { root.add(sheet(160, 6, (u, v) => { const a = (1 - u) * TAU, q = [[r - 0.8, 0], [r - 0.03, 0], [r, -0.03], [r, -0.06], [r, -0.14], [r, -0.19], [r, -0.25]][Math.round(v * 6)]; return V(Math.cos(a) * q[0], y + q[1], Math.sin(a) * q[0]); }, stone, { closed: true })); }
    root.add(sheet(160, 5, (u, v) => { const a = (1 - u) * TAU, q = [[4.96, 0], [5.0, 0], [5.03, -0.03], [5.03, -0.08], [5.03, -0.14], [5.03, -0.2]][Math.round(v * 5)]; return V(Math.cos(a) * q[0], q[1], Math.sin(a) * q[0]); }, stone, { closed: true }));
    root.add(mesh(new T.CircleGeometry(4.98, 128).rotateX(-Math.PI / 2), mat(`varying vec3 vW; void main() { vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`, `
${NOISE} varying vec3 vW; uniform float uCast, uBurst, uTime, uGlow; uniform vec3 uStar;
float fill(float d) { return clamp(0.5 - d / max(fwidth(d), 1e-5), 0.0, 1.0); } float sg(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0)); }
void main() { vec2 p = vW.xz; float r = length(p), a = atan(p.x, p.y); 
  float ring = floor(r / 0.62), many = max(6.0, floor(ring * 6.0)), cell = a / 6.2832 * many + ring * 0.37, id = h1(vec3(floor(cell), ring, 4.0)); vec3 c = mix(vec3(0.22, 0.20, 0.40), vec3(0.33, 0.30, 0.54), id) * (0.85 + 0.3 * n3(vec3(p * 5.0, 1.0)));
  float gap = min(abs(fract(cell) - 0.5) * 0.0 + min(fract(cell), 1.0 - fract(cell)) * 6.2832 / many * r, min(fract(r / 0.62), 1.0 - fract(r / 0.62)) * 0.62); c *= 1.0 - 0.5 * fill(gap - 0.012);
  float g = 1e3; for (int i = 0; i < 6; i++) { float q = i == 0 ? 0.95 : i == 1 ? 1.02 : i == 2 ? 2.30 : i == 3 ? 2.72 : i == 4 ? 4.35 : 4.50; g = min(g, abs(r - q) - (i == 1 || i == 3 ? 0.008 : 0.017)); }
  float spin = a + 0.0, s8 = abs(mod(spin, 0.7854) - 0.3927); vec2 w = r * vec2(cos(s8), sin(s8)); g = min(g, sg(w, vec2(2.30, 0.0), vec2(0.95 * cos(0.3927), 0.95 * sin(0.3927))) - 0.011);
  float tick = abs(mod(a, 6.2832 / 72.0) - 6.2832 / 144.0) * r; g = min(g, max(tick - 0.010, abs(r - 2.51) - (mod(floor(a / 6.2832 * 72.0), 6.0) < 1.0 ? 0.20 : 0.08)));
  float s12 = mod(a, 6.2832 / 12.0) - 6.2832 / 24.0; vec2 st = abs(vec2(sin(s12) * r, cos(s12) * r - 3.52)); g = min(g, pow(pow(st.x, 0.6) + pow(st.y, 0.6), 1.667) - 0.34); g = min(g, abs(length(st) - 0.44) - 0.010);
  float line = fill(g), soft = exp(-max(g, 0.0) * 16.0), wake = smoothstep(0.0, 0.5, uCast * 5.4 - r), front = exp(-pow((uCast * 5.4 - r) * 2.2, 2.0)) * step(0.01, uCast) * step(uCast, 0.995);
  c = mix(c, vec3(0.50, 0.33, 0.13), line); c *= 0.45 + 0.55 * smoothstep(0.05, 0.62, length(p * vec2(1.0, 1.15))); 
  c += vec3(1.0, 0.72, 0.30) * (line * 2.1 + soft * 0.50) * wake * (0.8 + 0.2 * sin(uTime * 3.0 + r * 4.0)) + vec3(0.45, 0.70, 1.2) * front * (0.35 + line);
  vec3 l = uStar - vW; c += c * vec3(1.0, 0.8, 0.5) * uGlow * 3.0 / (1.0 + dot(l, l) * 1.5);
  gl_FragColor = vec4(c, 1.0); }`, { uniforms: cast })));

    /* columns in a half circle, some of them broken */
    const col = toon(0xa6a2c8, { shade: [0.52, 0.48, 0.78], head: NOISE, paint: `c *= 0.90 + 0.18 * n3(vP * vec3(4.0, 1.0, 4.0)); c = mix(c, vec3(0.06, 0.22, 0.20), smoothstep(0.50, 0.56, n3(vP * 2.3 + vW.x) * 0.7 + 0.28 - vP.y * 0.28) * 0.9);` }), goldM = toon(0xe0a640, { shade: [0.60, 0.38, 0.38], shine: 1.5, line: 0.8 });
    [[-1.02, 3.6], [-1.42, 2.2], [-1.84, 3.6], [1.02, 3.6], [1.42, 3.6], [1.84, 1.5]].forEach(([a, h], i) => {
        const o = new T.Group(), prof = [[0, 0.36], [0.10, 0.36], [0.14, 0.30], [0.22, 0.25]]; o.position.set(Math.sin(a) * 4.45, 0, -Math.cos(a) * 4.45);
        o.add(sheet(96, 40, (u, v) => { const b = (1 - u) * TAU, y = v * h, whole = h > 3, q = y < 0.22 ? (y < 0.1 ? 0.36 : lerp(0.36, 0.25, ss(y, 0.1, 0.22))) : whole && y > h - 0.3 ? lerp(0.22, 0.36, ss(y, h - 0.3, h - 0.08)) : lerp(0.25, 0.215, y / 3.6), fl = y > 0.24 && !(whole && y > h - 0.3) ? 1 - 0.07 * Math.abs(Math.sin(b * 8)) ** 0.6 : 1, top = whole ? 0 : v ** 20 * (noise(Math.cos(b) * 2 + i, 1, Math.sin(b) * 2) - 0.5) * 0.9; return V(Math.cos(b) * q * fl, y + top, Math.sin(b) * q * fl); }, col, { closed: true }));
        const cap = part(new T.CircleGeometry(h > 3 ? 0.34 : 0.19, 32).rotateX(-Math.PI / 2), col); cap.position.y = h - (h > 3 ? 0 : 0.12); o.add(cap);
        if (h > 3) { const ball = part(new T.SphereGeometry(0.16, 24, 16), goldM); ball.position.y = h + 0.14; o.add(ball); const st = part(star(4, 0.34, 0.09, 0.03), goldM); st.position.y = h + 0.55; o.add(st); moving.push((t) => { st.rotation.y = t * 0.8 + i; }); } root.add(o);
    });

    /* the great instrument behind her: rings in rings, with degrees cut into them */
    const ringM = toon(0xe0a640, { shade: [0.58, 0.36, 0.40], shine: 1.5, line: 0.9, uniforms: cast, head: "uniform float uCast;", paint: `float q = abs(fract(vUv.y * 90.0) - 0.5); c *= 1.0 - 0.45 * step(0.40, q) * step(abs(fract(vUv.x * 2.0) - 0.5), 0.22); add = vec3(1.0, 0.62, 0.22) * 0.55 * uCast * step(0.40, q);` });
    const rings = new T.Group(); rings.position.set(0, 2.15, -3.0); root.add(rings);
    [[2.05, 0.055, 0.09], [1.78, 0.045, 0.075], [1.50, 0.038, 0.06]].forEach(([r, thin, wide], i) => { const o = new T.Group(); o.add(sheet(16, 180, (u, v) => { const a = v * TAU, b = -u * TAU, q = r + Math.sign(Math.cos(b)) * Math.abs(Math.cos(b)) ** 0.4 * thin; return V(Math.cos(a) * q, Math.sin(a) * q, Math.sign(Math.sin(b)) * Math.abs(Math.sin(b)) ** 0.4 * wide); }, ringM, { closed: true })); for (let k = 0; k < 4; k++) { const s = part(star(4, 0.15, 0.045, 0.03), goldM), a = k * TAU / 4 + i; s.position.set(Math.cos(a) * r, Math.sin(a) * r, wide + 0.03); o.add(s); } rings.add(o); moving.push((t, k) => { o.rotation.set([0.0, 0.45, -0.35][i] + k * [0.0, 0.5, 0.7][i], [0.10, 0.75, -0.9][i] + t * [0.05, 0.16, -0.22][i] * (1 + k), t * [0.10, -0.14, 0.2][i]); }); });
    root.add(tube([V(0, 0, -3.0), V(0, 0.06, -3.0), V(0, 0.12, -3.0)], 4, 32, (t) => 0.75 - 0.2 * t, col));

    /* grass and star flowers round the terrace */
    const B = { aAt: [], aTurn: [] }, N = 24000; for (let i = 0; i < N; i++) { const a = R(0, TAU), r = Math.sqrt(R(6.15 ** 2, 8.9 ** 2)); B.aAt.push(Math.cos(a) * r, -0.46, Math.sin(a) * r, R(0.16, 0.44) * (0.6 + 0.8 * noise(Math.cos(a) * r * 0.7, 2, Math.sin(a) * r * 0.7))); B.aTurn.push(R(0, TAU), R()); }
    const blade = new T.BufferGeometry(); blade.setAttribute("position", new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -0.8, 0.4, 0, 0.8, 0.4, 0, -0.5, 0.75, 0, 0.5, 0.75, 0, 0, 1, 0], 3)); blade.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5, 4, 5, 6]);
    root.add(mesh(inst(blade, N, B), mat(`attribute vec4 aAt; attribute vec2 aTurn; varying float vT; varying float vS; uniform float uTime; void main() { float t = position.y, a = aTurn.x, s = aTurn.y; vT = t; vS = s; vec2 w = vec2(0.30, 0.10) * (0.4 + 0.6 * sin(uTime * 1.5 + aAt.x * 0.9 + aAt.z * 0.6)) + 0.35 * vec2(cos(a * 3.0), sin(a * 3.0)); vec3 p = aAt.xyz + vec3(cos(a), 0.0, sin(a)) * position.x * 0.016 + vec3(w.x * t * t, t, w.y * t * t) * aAt.w; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`, `varying float vT; varying float vS; void main() { vec3 c = mix(vec3(0.035, 0.15, 0.17), mix(vec3(0.14, 0.44, 0.34), vec3(0.34, 0.52, 0.44), vS), vT); gl_FragColor = vec4(c, 1.0); }`, { side: T.DoubleSide })));
    const F = { aAt: [], aHue: [] }, NF = 420; for (let i = 0; i < NF; i++) { const a = R(0, TAU), r = Math.sqrt(R(6.25 ** 2, 8.6 ** 2)); F.aAt.push(Math.cos(a) * r, -0.46 + R(0.20, 0.50), Math.sin(a) * r, R(0.05, 0.10)); F.aHue.push(R()); }
    const FLOWER = (vx, fx, size) => [`attribute vec4 aAt; attribute float aHue; varying vec2 vUv; varying float vH; varying float vA; uniform float uTime, uCast, uBurst; uniform vec3 uStar; void main() { vUv = uv * 2.0 - 1.0; vH = aHue; vA = 1.0; vec3 c = aAt.xyz; float s = aAt.w, a = 0.0; ${vx} vec3 x = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), y = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * s; gl_Position = projectionMatrix * viewMatrix * vec4(c + x * q.x + y * q.y, 1.0); }`, `varying vec2 vUv; varying float vH; varying float vA; uniform float uCast; void main() { ${fx} }`];
    root.add(mesh(inst(new T.PlaneGeometry(2, 2), NF, F), mat(...FLOWER("c.x += 0.03 * sin(uTime * 1.5 + c.z);", "float a = atan(vUv.x, vUv.y), r = length(vUv), p = 0.45 + 0.5 * pow(abs(cos(a * 2.5)), 0.8); if (r > p) discard; vec3 c = mix(vec3(0.55, 0.75, 1.15), vec3(1.1, 0.85, 1.0), vH); c = mix(c * vec3(0.7, 0.65, 0.95), c, smoothstep(0.1, 0.5, r)); c = mix(vec3(1.9, 1.4, 0.6), c, smoothstep(0.14, 0.18, r)); gl_FragColor = vec4(c * (1.0 + 0.35 * uCast), 1.0);"), { uniforms: cast, side: T.DoubleSide })));

    /* petals on the wind, and sparks that rise when the chart wakes */
    const P = { aAt: [], aHue: [] }, NP = 260; for (let i = 0; i < NP; i++) { P.aAt.push(R(-9, 9), R(-1, 7), R(-8, 9), R(0.022, 0.045)); P.aHue.push(R()); }
    near.add(mesh(inst(new T.PlaneGeometry(2, 2), NP, P), mat(...FLOWER("float h = aHue * 50.0; c.x = mod(c.x + uTime * (0.55 + 0.3 * fract(h)) + 9.0, 18.0) - 9.0; c.y = mod(c.y - uTime * 0.32 + 0.25 * sin(uTime * 1.3 + h) + 1.0, 8.0) - 1.0; c.z += 0.4 * sin(uTime * 0.9 + h); a = uTime * 1.5 + h; s *= smoothstep(0.5, 1.3, distance(cameraPosition, c));", "vec2 q = vUv; float w = 0.55 * sqrt(max(0.0, 1.0 - q.y * q.y)) * (0.75 + 0.35 * q.y); if (abs(q.x) > w || (q.y > 0.82 && abs(q.x) < 0.12)) discard; gl_FragColor = vec4(mix(vec3(1.0, 0.48, 0.66), vec3(1.05, 0.80, 0.88), vH) * (0.8 + 0.25 * q.y), 1.0);"), { uniforms: cast, side: T.DoubleSide })));
    const S = { aAt: [], aHue: [] }, NS = 520; for (let i = 0; i < NS; i++) { const a = R(0, TAU), r = 0.45 + 4.2 * R() ** 1.2; S.aAt.push(Math.cos(a) * r, R(0, 3.2), Math.sin(a) * r, R(0.014, 0.045)); S.aHue.push(R()); }
    near.add(mesh(inst(new T.PlaneGeometry(2, 2), NS, S), mat(...FLOWER("float h = aHue * 40.0, k = smoothstep(0.0, 0.4, uCast * 5.4 - length(c.xz)); c.y = mod(c.y + uTime * (0.25 + 0.35 * fract(h)), 3.2); c.xz += 0.10 * vec2(sin(uTime + h), cos(uTime * 1.2 + h)); if (uBurst > 0.0 && fract(h * 3.7) < 0.55) { float b = uBurst, f = 1.0 - exp(-b * 2.6); vec3 d = normalize(vec3(sin(h * 7.0), sin(h * 13.0) * 0.8 + 0.2, cos(h * 7.0))); c = uStar + d * f * (0.35 + 1.1 * fract(h * 1.9)) - vec3(0.0, 0.12 * b * b, 0.0); k = smoothstep(2.0, 0.5, b) * 0.8; s *= 0.55; } s *= k * (0.6 + 0.4 * sin(uTime * 6.0 + h * 9.0)) * smoothstep(0.35, 0.9, distance(cameraPosition, c)); vA = k; a = 0.4 * sin(h);", "vec2 q = abs(vUv); float d = pow(pow(q.x, 0.5) + pow(q.y, 0.5), 2.0), g = smoothstep(1.0, 0.1, d) + 0.35 * exp(-dot(vUv, vUv) * 7.0); gl_FragColor = vec4(mix(vec3(2.2, 1.5, 0.55), vec3(0.9, 1.5, 2.4), step(0.7, vH)) * g * vA, g * vA);"), { uniforms: cast, transparent: true, depthWrite: false, blending: T.AdditiveBlending }), 5));
    return { root, near, cast, update(t) { for (const f of moving) { f(t, ss(cast.uCast.value, 0, 1)); } } };
}
