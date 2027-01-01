// Shapes from formulas, and the drawn look: two tones, a coloured shade, a rim of moonlight and an ink line.
import * as T from "three";
export const V = (x, y, z) => new T.Vector3(x, y, z), TAU = Math.PI * 2, { lerp, clamp, smoothstep: ss } = T.MathUtils;
/** Shared by everything drawn: key light, moon, the star in the hand, the height of a pixel at one metre. */
export const light = { uKey: { value: V(-0.45, 0.55, 0.70).normalize() }, uMoon: { value: V(0.25, 0.35, -0.9).normalize() }, uStar: { value: V(0, 1.2, 0.3) }, uGlow: { value: 0 }, uPixel: { value: 0.001 }, uTime: { value: 0 }, uRim: { value: new T.Color(0.62, 0.72, 1.15) } };

/** Smooth curve through points. */
export function curve(p, t) {
    const n = p.length - 1, x = clamp(t, 0, 0.999999) * n, i = Math.floor(x), f = x - i, a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(n, i + 2)], f2 = f * f, f3 = f2 * f;
    const w = [-0.5 * f3 + f2 - 0.5 * f, 1.5 * f3 - 2.5 * f2 + 1, -1.5 * f3 + 2 * f2 + 0.5 * f, 0.5 * f3 - 0.5 * f2], m = (k) => a[k] * w[0] + b[k] * w[1] + c[k] * w[2] + d[k] * w[3];
    return V(m("x"), m("y"), m("z"));
}
/** A row of a table of measurements, eased between the two nearest: rows are [where, ...values]. */
export function table(rows, x) {
    const n = rows.length; if (x <= rows[0][0]) { return rows[0].slice(1); } if (x >= rows[n - 1][0]) { return rows[n - 1].slice(1); }
    let i = 0; while (x > rows[i + 1][0]) { i++; }
    const h = rows[i + 1][0] - rows[i][0], t = (x - rows[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return rows[0].slice(1).map((_, k) => { k++; const s = (j) => { const a = Math.max(0, j - 1), b = Math.min(n - 1, j + 1); return (rows[b][k] - rows[a][k]) / (rows[b][0] - rows[a][0]); };
        return rows[i][k] * (2 * t3 - 3 * t2 + 1) + s(i) * h * (t3 - 2 * t2 + t) + rows[i + 1][k] * (3 * t2 - 2 * t3) + s(i + 1) * h * (t3 - t2); });
}

/** `paint` is GLSL that may change `c` (colour), `open` (light that reaches the spot) and `glow`, from vUv and vP (place in the part's own axes). `move` is GLSL that may move `p`. `head` goes before both shaders, `frag` before the second. */
export function toon(color, { shade = [0.56, 0.54, 0.78], inner = null, soft = 0.03, paint = "", head = "", frag = "", move = "", rim = 1, line = 1, uniforms = {}, shine = 0, flat = false } = {}) {
    const u = { ...light, uColor: { value: new T.Color(color) }, uShade: { value: new T.Color(...shade) }, uInner: { value: new T.Color(inner ?? color) }, ...uniforms };
    const vertex = (ink) => `
attribute float aOpen; varying vec2 vUv; varying vec3 vP; varying vec3 vN; varying vec3 vW; varying float vOpen; uniform float uTime; uniform float uPixel;
${head}
void main() { vUv = uv; vP = position; vOpen = aOpen; vec3 p = position, n = normal; ${move}
  vec4 w = modelMatrix * vec4(p, 1.0); vN = normalize(mat3(modelMatrix) * n); ${ink ? `float far = distance(cameraPosition, w.xyz); w.xyz += vN * clamp(far * uPixel * 1.5, 0.0003, 0.012) * ${line.toFixed(2)}; ` : ""} vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
    const m = new T.ShaderMaterial({ uniforms: u, side: T.DoubleSide, vertexShader: vertex(false), fragmentShader: `
varying vec2 vUv; varying vec3 vP; varying vec3 vN; varying vec3 vW; varying float vOpen;
uniform vec3 uColor, uShade, uInner, uKey, uMoon, uStar, uRim; uniform float uGlow, uTime;
float fill(float d) { return clamp(0.5 - d / max(fwidth(d), 1e-5), 0.0, 1.0); }
${head}
${frag}
void main() {
  vec3 n = normalize(vN), v = normalize(cameraPosition - vW); bool back = dot(n, v) < 0.0 && !gl_FrontFacing; if (back) n = -n;
  vec3 c = back ? uInner : uColor, add = vec3(0.0); float open = vOpen, lit1 = 1.0;
  ${paint}
  float lit = smoothstep(0.5, 0.5 + ${soft.toFixed(3)}, dot(n, uKey) * 0.5 + 0.5 + (open - 0.5) * 0.6); ${flat ? "lit = smoothstep(0.35, 0.6, open);" : ""}
  if (back) lit *= 0.25;
  vec3 o = c * mix(uShade, vec3(1.0), lit);
  float ndv = max(0.0, dot(n, v));
  o *= 0.90 + 0.10 * smoothstep(0.2, 0.9, ndv);
  vec3 l = uStar - vW; float fl = length(l), near = uGlow / (1.0 + fl * fl * 14.0);
  o += c * vec3(1.00, 0.80, 0.50) * near * (0.25 + 0.75 * smoothstep(0.0, 0.25, dot(n, l / fl)));
  o += (c * 0.55 + 0.10) * uRim * smoothstep(0.60, 0.74, 1.0 - ndv) * smoothstep(-0.25, 0.35, dot(n, uMoon)) * ${rim.toFixed(2)};
  o += (c * 0.9 + 0.05) * smoothstep(0.90, 0.94, dot(n, normalize(v + uKey))) * ${shine.toFixed(2)};
  gl_FragColor = vec4(o + add, 1.0);
}` });
    if (line > 0) { m.userData.ink = new T.ShaderMaterial({ uniforms: u, side: T.BackSide, vertexShader: vertex(true), fragmentShader: `uniform vec3 uColor; void main() { gl_FragColor = vec4(uColor * 0.10 + vec3(0.010, 0.008, 0.022), 1.0); }` }); }
    return m;
}

/** A mesh with its ink line. */
export function part(g, m) {
    if (!g.getAttribute("aOpen")) { g.setAttribute("aOpen", new T.BufferAttribute(new Float32Array(g.attributes.position.count).fill(0.5), 1)); }
    const o = new T.Mesh(g, m); o.frustumCulled = false;
    if (m.userData.ink) { const k = new T.Mesh(g, m.userData.ink); k.frustumCulled = false; o.add(k); }
    return o;
}
/** A patch of points `f(u, v)`; the side u × v points to is its front. `closed` joins both ends of u. `userData.redo()` works it out again. */
export function sheet(nu, nv, f, m, { closed = false, open = null } = {}) {
    const w = nu + 1, N = w * (nv + 1), g = new T.BufferGeometry(), p = new Float32Array(N * 3), uv = new Float32Array(N * 2), op = new Float32Array(N), index = [];
    for (let j = 0, k = 0; j <= nv; j++) { for (let i = 0; i <= nu; i++, k++) { uv[k * 2] = i / nu; uv[k * 2 + 1] = j / nv; op[k] = open ? open(i / nu, j / nv) : 0.5; if (i < nu && j < nv) { index.push(k, k + 1, k + w, k + 1, k + w + 1, k + w); } } }
    for (const [n, a, s] of [["position", p, 3], ["uv", uv, 2], ["aOpen", op, 1]]) { g.setAttribute(n, new T.BufferAttribute(a, s)); } g.setIndex(index);
    const redo = () => {
        for (let j = 0, k = 0; j <= nv; j++) { for (let i = 0; i <= nu; i++, k += 3) { const q = f(closed && i === nu ? 0 : i / nu, j / nv); p[k] = q.x; p[k + 1] = q.y; p[k + 2] = q.z; } }
        g.attributes.position.needsUpdate = true; g.computeVertexNormals();
        if (closed) { const n = g.attributes.normal; for (let j = 0; j <= nv; j++) { const a = j * w, b = a + nu, q = V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, q.x, q.y, q.z); n.setXYZ(b, q.x, q.y, q.z); } }
    };
    redo(); const o = part(g, m); o.userData.redo = redo; return o;
}
/** A tube through points; `r(t)` its radius, `flat` squashes it along `face`. */
export function tube(points, steps, sides, r, m, flat = 1, face = V(0.3, 0.1, 0.95)) {
    return sheet(sides, steps + 2, tubeAt(() => points, steps, r, flat, face), m, { closed: true });
}
export function tubeAt(points, steps, r, flat = 1, face = V(0.3, 0.1, 0.95)) {
    return (u, v) => {
        const P = points(), t = clamp((v * (steps + 2) - 1) / steps, 0, 1), end = v === 0 || v === 1, a = u * TAU, c = curve(P, t), al = curve(P, Math.min(1, t + 0.02)).sub(curve(P, Math.max(0, t - 0.02))).normalize();
        const s = face.clone().addScaledVector(al, -face.dot(al)).normalize(), o = V(0, 0, 0).crossVectors(s, al), k = end ? 0.0001 : r(t);
        return c.addScaledVector(s, Math.cos(a) * k * flat).addScaledVector(o, Math.sin(a) * k);
    };
}
/** A lock of hair: a lens across that ends in a point. `out(at, t)` is the way its flat side looks. */
export function lock(points, steps, width, deep, out, m) {
    return sheet(10, steps, (u, t) => {
        const a = -u * TAU, c = curve(points, t), al = curve(points, Math.min(1, t + 0.02)).sub(curve(points, Math.max(0, t - 0.02))).normalize(), f = out(c, t); f.addScaledVector(al, -f.dot(al)).normalize();
        const s = V(0, 0, 0).crossVectors(al, f), n = Math.sin(a);
        return c.addScaledVector(s, Math.cos(a) * Math.max(0.0001, width(t)) / 2).addScaledVector(f, n * Math.max(0.0001, deep(t)) / 2 * (n < 0 ? 0.5 : 1));
    }, m, { closed: true });
}

/** The skin of a solid given as a distance (negative inside), by surface nets. */
export function carve(f, lo, hi, cell) {
    const nx = Math.ceil((hi.x - lo.x) / cell) + 1, ny = Math.ceil((hi.y - lo.y) / cell) + 1, nz = Math.ceil((hi.z - lo.z) / cell) + 1, S = nx * ny, d = new Float32Array(S * nz), id = new Int32Array(S * nz).fill(-1), P = [], N = [], I = [];
    for (let k = 0, q = 0; k < nz; k++) { for (let j = 0; j < ny; j++) { for (let i = 0; i < nx; i++) { d[q++] = f(lo.x + i * cell, lo.y + j * cell, lo.z + k * cell); } } }
    const C = [0, 1, nx, nx + 1, S, S + 1, S + nx, S + nx + 1], E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]], e = cell * 0.2;
    for (let k = 0; k < nz - 1; k++) { for (let j = 0; j < ny - 1; j++) { for (let i = 0; i < nx - 1; i++) {
        const c = k * S + j * nx + i; let s = [0, 0, 0], h = 0;
        for (const [a, b] of E) { const x = d[c + C[a]], y = d[c + C[b]]; if (x < 0 === y < 0) { continue; } const t = x / (x - y); for (let q = 0; q < 3; q++) { s[q] += ((a >> q) & 1) + (((b >> q) & 1) - ((a >> q) & 1)) * t; } h++; }
        if (!h) { continue; }
        let x = lo.x + (i + s[0] / h) * cell, y = lo.y + (j + s[1] / h) * cell, z = lo.z + (k + s[2] / h) * cell; const g = () => V(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)).normalize();
        for (let r = 0; r < 2; r++) { const n = g(), v = clamp(f(x, y, z), -cell, cell) * 0.8; x -= n.x * v; y -= n.y * v; z -= n.z * v; }
        const n = g(); id[c] = P.length / 3; P.push(x, y, z); N.push(n.x, n.y, n.z);
    } } }
    const Q = (a, b, c, e, t) => { if (Math.min(a, b, c, e) < 0) { return; } if (t) { I.push(a, c, b, a, e, c); } else { I.push(a, b, c, a, c, e); } };
    for (let k = 1; k < nz - 1; k++) { for (let j = 1; j < ny - 1; j++) { for (let i = 1; i < nx - 1; i++) { const c = k * S + j * nx + i, s = d[c] < 0; if (s !== d[c + 1] < 0) { Q(id[c - nx - S], id[c - S], id[c], id[c - nx], !s); } if (s !== d[c + nx] < 0) { Q(id[c - 1 - S], id[c - 1], id[c], id[c - S], !s); } if (s !== d[c + S] < 0) { Q(id[c - 1 - nx], id[c - nx], id[c], id[c - 1], !s); } } } }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); return g;
}
export const melt = (a, b, k) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k * 0.25; };
/** A limb between two points that narrows from ra to rb. */
export function bone(x, y, z, a, b, ra, rb) { const bx = b.x - a.x, by = b.y - a.y, bz = b.z - a.z, px = x - a.x, py = y - a.y, pz = z - a.z, t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz), 0, 1); return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - lerp(ra, rb, t); }
export function star(points, big, small, deep) { const s = new T.Shape(Array.from({ length: points * 2 }, (_, i) => { const a = i / points * Math.PI, r = i % 2 ? small : big; return new T.Vector2(Math.sin(a) * r, Math.cos(a) * r); })); return new T.ExtrudeGeometry(s, { depth: deep, bevelSize: big * 0.06, bevelThickness: deep, bevelSegments: 1 }).translate(0, 0, -deep / 2); }
