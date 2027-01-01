// One take: over the clouds, down to the terrace, close on the weaver as a star is born in her hand.
import * as T from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js"; import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js"; import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js"; import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { V, curve, lerp, light, ss } from "./kit.js"; import { makeGirl } from "./girl.js"; import { MOON, makeWorld } from "./world.js";
const FPS = 30, LONG = 7.2, W = innerWidth, H = innerHeight, FINE = 1.5, w = Math.round(W * FINE), h = Math.round(H * FINE);
const r = new T.WebGLRenderer({ preserveDrawingBuffer: true }); r.setSize(W, H); r.autoClear = false; document.body.append(r.domElement);
const world = makeWorld(), girl = makeGirl(), back = new T.Scene(), fore = new T.Scene(), cam = new T.PerspectiveCamera(40, W / H, 0.3, 2000); back.add(world.root); fore.add(girl.root, world.near);
light.uMoon.value.copy(MOON);
const full = { type: T.HalfFloatType }, A = new T.WebGLRenderTarget(w, h, { ...full, samples: 4 }), C = new T.WebGLRenderTarget(w, h, { ...full, samples: 4 }), B1 = new T.WebGLRenderTarget(w >> 1, h >> 1, full), B2 = B1.clone();
const quad = (f, u) => new FullScreenQuad(new T.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`, fragmentShader: `varying vec2 vUv; ${f}` }));
const blur = quad(`uniform sampler2D t; uniform vec2 d; void main() { vec3 s = vec3(0.0); float k = 0.0; for (int i = -8; i <= 8; i++) { float q = exp(-float(i * i) / 26.0); s += texture2D(t, vUv + d * float(i)).rgb * q; k += q; } gl_FragColor = vec4(s / k, 1.0); }`, { t: { value: null }, d: { value: new T.Vector2() } });
const lay = quad(`uniform sampler2D a, b; uniform float k; void main() { gl_FragColor = vec4(mix(texture2D(a, vUv).rgb, texture2D(b, vUv).rgb, k), 1.0); }`, { a: { value: A.texture }, b: { value: B2.texture }, k: { value: 0 } });
const post = new EffectComposer(r, new T.WebGLRenderTarget(w, h, full)); post.renderToScreen = true;
const first = new ShaderPass({ uniforms: { tDiffuse: { value: null }, s: { value: C.texture } }, vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`, fragmentShader: `varying vec2 vUv; uniform sampler2D s; void main() { vec3 c = texture2D(s, vUv).rgb; gl_FragColor = vec4(c.r >= 0.0 && c.g >= 0.0 && c.b >= 0.0 ? min(c, vec3(12.0)) : vec3(0.0), 1.0); }` });
first.uniforms.s.value = C.texture; post.addPass(first); // ShaderPass clones its uniforms and drops a target's texture post.addPass(new UnrealBloomPass(new T.Vector2(w, h), 0.42, 0.65, 0.96));
post.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null }, fade: { value: 1 } }, vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`, fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse; uniform float fade;
vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
void main() { vec2 px = vec2(${(0.25 / w).toFixed(8)}, ${(0.25 / h).toFixed(8)}); vec3 c = (texture2D(tDiffuse, vUv + px).rgb + texture2D(tDiffuse, vUv - px).rgb + texture2D(tDiffuse, vUv + vec2(px.x, -px.y)).rgb + texture2D(tDiffuse, vUv + vec2(-px.x, px.y)).rgb) * 0.25;
  float m = max(c.r, max(c.g, c.b)); if (m > 0.75) c *= (0.75 + 0.27 * (1.0 - exp((0.75 - m) / 0.55))) / m; vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * 0.55; c = srgb(c * fade); c = mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, 1.16); c = mix(c, smoothstep(0.02, 1.0, c), 0.55); gl_FragColor = vec4(c, 1.0); }` }));

const EYE = [V(-17, 11, 50), V(-9.5, 6.4, 27), V(-1.2, 2.9, 11.5), V(0.95, 1.55, 4.1), V(0.50, 1.45, 2.00), V(0.29, 1.46, 1.36)], LOOK = [V(3, 4.6, -8), V(1, 2.2, -4), V(0.1, 1.9, -1), V(0.02, 1.45, 0), V(0.035, 1.345, 0), V(0.03, 1.37, 0)];
/** Time to way along the path: fast over the clouds, slow near her. */
const way = (t) => t < 3.5 ? 0.8 * (1 - (1 - t / 3.5) ** 2.1) * 0.985 + 0.0 : 0.788 + 0.212 * ss(t, 3.3, 7.6) * 1.0;
const OPEN = 3.75, BORN = 4.35;
window.film = { frames: Math.round(LONG * FPS), seek(n) {
    const t = n / FPS, k = Math.min(1, way(t)); cam.position.copy(curve(EYE, k)); cam.fov = lerp(42, 27, ss(k, 0.25, 0.85)); cam.aspect = W / H; cam.updateProjectionMatrix(); cam.lookAt(curve(LOOK, k)); cam.updateMatrixWorld(); light.uPixel.value = 2 * Math.tan(cam.fov * Math.PI / 360) / H;
    const blink = (at) => ss(t, at - 0.08, at) * (1 - ss(t, at + 0.07, at + 0.24)), seen = ss(t, 5.35, 5.85), born = ss(t, BORN, BORN + 0.22) * (1 + 0.5 * Math.exp(-((t - BORN - 0.2) ** 2) * 40));
    world.cast.uCast.value = ss(t, 1.5, 4.1); world.cast.uBurst.value = t - BORN;
    girl.pose(t + 2, { lift: ss(t, 2.5, 4.0), born, shut: Math.max(1 - ss(t, OPEN, OPEN + 0.45), blink(5.45)), smile: lerp(0.35, 1.0, ss(t, 5.4, 6.1)), turn: [lerp(0.10, 0.13, seen), lerp(lerp(0.16, 0.10, ss(t, OPEN, 4.4)), -0.005, seen), lerp(0.02, -0.055, seen) + 0.008 * Math.sin(t * 1.3)], look: [lerp(0.9, 0.9, seen), lerp(-2.6, 0.2, seen)] });
    light.uGlow.value *= 1 + 2.2 * Math.exp(-Math.max(0, t - BORN - 0.1) * 4) * (t > BORN ? 1 : 0);
    world.update(t);
    r.setRenderTarget(A); r.clear(); r.render(back, cam);
    const dof = ss(k, 0.70, 0.86); for (const [src, dst, x, y] of [[A, B1, 1, 0], [B1, B2, 0, 1], [B2, B1, 1.0, 0], [B1, B2, 0, 1.0]]) { blur.material.uniforms.t.value = src.texture; blur.material.uniforms.d.value.set(x * 1.0 * H / W, y * 1.0).multiplyScalar(0.0017 * dof + 0.00001); r.setRenderTarget(dst); blur.render(r); }
    lay.material.uniforms.k.value = ss(dof, 0.02, 0.35); r.setRenderTarget(C); r.clear(); lay.render(r); r.render(fore, cam); r.setRenderTarget(null); post.render(1 / FPS);
} };
