// The part of Clay Engine's API that the meadow uses, on top of Three.js in a browser.
import * as T from "three-real";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { BLOCKS, HALF, RAMPS } from "../anime-meadow/src/graybox/layout.ts";

export const scene = new T.Scene();
export const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
Object.defineProperty(renderer, "pixelRatio", { get: () => renderer.getPixelRatio(), set: (v) => { if (v !== renderer.getPixelRatio()) { renderer.setPixelRatio(v); } } });
renderer.bloom = {};

const down = new Set(), fresh = new Set(), buttons = new Set();
const pointer = { movementX: 0, movementY: 0, wheelDeltaY: 0, isDown: (b) => buttons.has(b) };
export const input = { keyboard: { isDown: (k) => down.has(k), justPressed: (k) => fresh.has(k) }, pointer };
export const press = (k) => { if (!down.has(k)) { fresh.add(k); } down.add(k); };
export const release = (k) => down.delete(k);
export function endFrame() { fresh.clear(); pointer.movementX = pointer.movementY = pointer.wheelDeltaY = 0; }
export function listen(el) {
    addEventListener("keydown", (e) => { if (e.ctrlKey || e.metaKey || e.altKey || (e.code === "Space" && e.target.tagName === "BUTTON")) { return; } if (/^(Arrow|Page|Space)/.test(e.code)) { e.preventDefault(); } press(e.code); });
    addEventListener("keyup", (e) => release(e.code));
    addEventListener("blur", () => { down.clear(); buttons.clear(); });
    let lx = 0, ly = 0, id = null;
    el.addEventListener("pointerdown", (e) => { if (id !== null) { return; } id = e.pointerId; el.setPointerCapture(id); buttons.add(0); lx = e.clientX; ly = e.clientY; });
    el.addEventListener("pointermove", (e) => { if (e.pointerId !== id) { return; } pointer.movementX += e.clientX - lx; pointer.movementY += e.clientY - ly; lx = e.clientX; ly = e.clientY; });
    for (const k of ["pointerup", "pointercancel"]) { el.addEventListener(k, (e) => { if (e.pointerId === id) { id = null; buttons.delete(0); } }); }
    el.addEventListener("wheel", (e) => { e.preventDefault(); pointer.wheelDeltaY += e.deltaY; }, { passive: false });
}

const loaded = new Map(), shots = [];
let muted = true;
export const audio = {
    get muted() { return muted; },
    set muted(v) { muted = v; const c = T.AudioContext.getContext(); if (v) { c.suspend(); } else { c.resume(); } },
    playOneShot(buffer, volume) { if (muted) { return; } const c = T.AudioContext.getContext(), s = c.createBufferSource(), g = c.createGain(); s.buffer = buffer; g.gain.value = volume; s.connect(g).connect(c.destination); s.start(); },
};
const get = (p) => { const v = loaded.get(p); if (v === undefined) { throw new Error("not loaded: " + p); } return v; };
export const assets = { texture: get, gltf: get, audio: get };

/** The graybox of models/arena.ts without its number labels: Clay's modelling kit is not in the browser. */
function arena() {
    const position = [], normal = [], uv = [], color = [], index = [];
    const add = (g, m, tone, shade) => {
        g.applyMatrix4(m); g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, n = g.attributes.normal;
        for (let i = 0; i < p.count; i++) {
            const x = p.getX(i), y = p.getY(i), z = p.getZ(i), nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i), k = tone * shade(x, y, z);
            index.push(position.length / 3); position.push(x, y, z); normal.push(nx, ny, nz); color.push(k, k, k * 1.01);
            if (Math.abs(ny) > 0.6) { uv.push(x / 4, -z / 4); } else if (Math.abs(nx) > Math.abs(nz)) { uv.push(z / 4, y / 4); } else { uv.push(x / 4, y / 4); }
        }
    };
    const at = (x, y, z) => new T.Matrix4().makeTranslation(x, y, z), wide = HALF * 2 + 2;
    add(new T.BoxGeometry(wide, 0.4, wide, 24, 1, 24), at(0, -0.2, 0), 1, (x, y, z) => T.MathUtils.lerp(0.62, 1, T.MathUtils.smoothstep(HALF - Math.max(Math.abs(x), Math.abs(z)), -0.5, 5)));
    for (const b of BLOCKS) { add(new T.BoxGeometry(b.w, b.h, b.d), at(b.x, b.h / 2, b.z), b.tone, (x, y) => T.MathUtils.lerp(0.72, 1, T.MathUtils.smoothstep(y, 0, 1))); }
    for (const r of RAMPS) {
        const side = new T.Shape([new T.Vector2(-r.d / 2, 0), new T.Vector2(r.d / 2, 0), new T.Vector2(r.d / 2, r.h)]);
        const lay = new T.Matrix4().makeBasis(new T.Vector3(0, 0, 1), new T.Vector3(0, 1, 0), new T.Vector3(-1, 0, 0)).setPosition(r.w / 2, 0, 0);
        add(new T.ExtrudeGeometry(side, { depth: r.w, bevelEnabled: false }), new T.Matrix4().makeRotationY(r.rise * Math.PI / 2).setPosition(r.x, 0, r.z).multiply(lay), 0.82, () => 1);
    }
    const g = new T.BufferGeometry();
    for (const [k, a, n] of [["position", position, 3], ["normal", normal, 3], ["uv", uv, 2], ["color", color, 3]]) { g.setAttribute(k, new T.Float32BufferAttribute(a, n)); }
    const mesh = new T.Mesh(g), root = new T.Group(); mesh.name = "Surfaces"; root.add(mesh);
    return { scene: root };
}

/** Clay reads files at once; a browser has to fetch them before the meadow starts. */
export async function load(files, progress) {
    const all = Object.values(files).reduce((a, b) => a + b, 0); let got = 0;
    loaded.set("assets/models/arena.glb", arena());
    await Promise.all(Object.keys(files).map(async (path) => {
        const r = await fetch(path); if (!r.ok) { throw new Error(`${path}: ${r.status}`); }
        const parts = [], reader = r.body.getReader();
        for (;;) { const { done, value } = await reader.read(); if (done) { break; } parts.push(value); got += value.length; progress(Math.min(1, got / all)); }
        const blob = new Blob(parts);
        if (path.endsWith(".png")) {
            const url = URL.createObjectURL(new Blob(parts, { type: "image/png" })), image = new Image(); image.src = url; await image.decode();
            const t = new T.Texture(image); t.needsUpdate = true; loaded.set(path, t);
        } else if (path.endsWith(".glb")) { loaded.set(path, await new GLTFLoader().parseAsync(await blob.arrayBuffer(), "")); }
        else { loaded.set(path, await T.AudioContext.getContext().decodeAudioData(await blob.arrayBuffer())); }
    }));
}
