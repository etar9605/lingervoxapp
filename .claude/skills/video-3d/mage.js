// A hooded mage made from formulas: a cloak with folds, a hood, a scarf and a staff with a moon and a star.
import * as T from "three-real";
const ramp = new T.DataTexture(new Uint8Array([120, 150, 200, 255]), 4, 1, T.RedFormat); ramp.minFilter = ramp.magFilter = T.NearestFilter; ramp.needsUpdate = true;
const toon = (color) => new T.MeshToonMaterial({ color, gradientMap: ramp, side: T.DoubleSide });
const ink = new T.MeshBasicMaterial({ color: 0x1a1a38, side: T.BackSide });
const { lerp, smoothstep } = T.MathUtils;

/** A sheet of `a` x `b` points; `f(u, v, t, out)` says where each one is at second t. */
function sheet(a, b, material, f, line = 0.012) {
    const g = new T.BufferGeometry(), p = new Float32Array((a + 1) * (b + 1) * 3), index = [], out = new T.Vector3();
    g.setAttribute("position", new T.BufferAttribute(p, 3));
    for (let j = 0; j < b; j++) { for (let i = 0; i < a; i++) { const k = j * (a + 1) + i; index.push(k, k + a + 1, k + 1, k + 1, k + a + 1, k + a + 2); } }
    g.setIndex(index);
    const mesh = new T.Mesh(g, material); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
    const edge = new T.BufferGeometry(); edge.setIndex(index); edge.setAttribute("position", new T.BufferAttribute(new Float32Array(p.length), 3));
    const rim = new T.Mesh(edge, ink); rim.frustumCulled = false; if (line) { mesh.add(rim); }
    mesh.userData.move = (t) => {
        for (let j = 0, k = 0; j <= b; j++) { for (let i = 0; i <= a; i++, k += 3) { f(i / a, j / b, t, out); p[k] = out.x; p[k + 1] = out.y; p[k + 2] = out.z; } }
        g.attributes.position.needsUpdate = true; g.computeVertexNormals();
        const n = g.attributes.normal.array, e = edge.attributes.position.array;
        // A closed sheet meets itself: both ends of a row share one normal, or a seam shows.
        if (f.closed) { for (let j = 0; j <= b; j++) { const l = j * (a + 1) * 3, r = l + a * 3, v = new T.Vector3(n[l] + n[r], n[l + 1] + n[r + 1], n[l + 2] + n[r + 2]).normalize(); for (const q of [l, r]) { n[q] = v.x; n[q + 1] = v.y; n[q + 2] = v.z; } } }
        for (let k = 0; k < p.length; k++) { e[k] = p[k] + n[k] * line; }
        edge.attributes.position.needsUpdate = true;
    };
    return mesh;
}

/** `gust(t)` from 0 calm to 1 strong. The mage faces -Z and holds the staff at `staff` metres to the left. */
export function makeMage(gust, staff = 0.62) {
    const root = new T.Group(), moving = [], add = (m) => { root.add(m); if (m.userData.move) { moving.push(m.userData.move); } return m; };
    const TAU = Math.PI * 2, NAVY = toon(0x54567f), DEEP = toon(0xa39cae), GOLD = toon(0xc08c34), WOOD = toon(0x6b4630);
    const body = (wide, top, foot, folds, lift) => { const f = (u, v, t, o) => {
        const a = u * TAU, back = Math.max(0, Math.cos(a)), w = gust(t), loose = v * v;
        let r = lerp(0.13, wide, Math.pow(v, 0.62)) * (1 + (0.035 + 0.14 * loose) * Math.sin(a * folds + Math.sin(a * 2) * 1.3 + t * 1.2) + 0.03 * v * Math.sin(a * folds * 2.1 + 1));
        r *= 1 + loose * w * 0.16 * Math.sin(a * 3 - t * 9);
        o.set(Math.sin(a) * r * 1.08, lerp(top, foot, v), Math.cos(a) * r * 0.86);
        // The wind blows from the front: the back of the cloak fills and flaps.
        o.z += back * loose * (0.12 + w * (0.62 + 0.10 * Math.sin(t * 11 - v * 5 + a * 2)));
        o.y += back * loose * w * (0.26 + 0.05 * Math.sin(t * 13 - v * 6)) + lift * Math.sin(a * folds) * v;
        o.x += loose * w * 0.05 * Math.sin(t * 8 - v * 4);
    }; f.closed = true; return f; };
    const robe = body(0.43, 1.40, 0.02, 9, 0), cape = body(0.36, 1.43, 1.00, 7, 0.012);
    add(sheet(96, 40, NAVY, robe));
    const hem = (u, v, t, o) => { robe(u, 0.955 + v * 0.05, t, o); o.x *= 1.012; o.z *= 1.012; }; hem.closed = true; add(sheet(96, 3, GOLD, hem, 0));
    add(sheet(72, 14, DEEP, cape));
    const trim = (u, v, t, o) => { cape(u, 0.90 + v * 0.11, t, o); o.x *= 1.02; o.z *= 1.02; }; trim.closed = true; add(sheet(72, 2, GOLD, trim, 0));
    // The hood: an egg that runs out into a soft point behind, open in front.
    const hood = (u, v, t, o) => {
        const a = lerp(0.62, TAU - 0.62, u), back = Math.max(0, -Math.cos(a)), dome = Math.min(1, v / 0.55), fall = Math.max(0, (v - 0.55) / 0.45);
        // A dome over the head, then cloth that narrows at the neck and spreads on the shoulders.
        const r = 0.18 * Math.sin(dome * Math.PI / 2) * (1 - 0.16 * Math.sin(fall * Math.PI)) + 0.05 * fall * fall + 0.006 * Math.sin(a * 7) * v;
        o.set(Math.sin(a) * r, 1.79 - 0.19 * (1 - Math.cos(dome * Math.PI / 2)) - 0.23 * fall, -Math.cos(a) * r * 1.1);
        // The point hangs down the back.
        const tip = back ** 6 * Math.exp(-((v - 0.42) ** 2) * 60); o.z += tip * 0.16; o.y -= tip * 0.05; o.x += tip * 0.03 * Math.sin(t * 5) * gust(t);
    };
    add(sheet(48, 28, NAVY, hood));
    const face = new T.Mesh(new T.SphereGeometry(0.15, 24, 16), new T.MeshBasicMaterial({ color: 0x0b0e22 })); face.position.set(0, 1.57, -0.01); root.add(face);
    // Two ends of a scarf.
    for (const s of [-1, 1]) {
        add(sheet(3, 36, toon(0xa63a38), (u, v, t, o) => {
            const w = gust(t), long = v * 0.95, hang = lerp(1, 0.18, w), wave = Math.sin(v * 7 - t * (4 + 7 * w) + s) * v;
            // It lies on the cape, and rides above it when the wind lifts both.
            o.set(s * 0.06 + s * v * 0.13 + wave * 0.06 + (u - 0.5) * 0.10 * (1 - 0.3 * v), 1.42 - long * hang * 0.80 + wave * 0.08 * (0.2 + w) + w * 0.10 * v, 0.19 + 0.31 * Math.pow(v, 0.5) + long * (1 - hang) + wave * 0.03);
        }, 0.006));
    }
    // The sleeve that reaches for the staff, and the hand on it.
    const grip = new T.Vector3(-staff, 1.20, -0.12), from = new T.Vector3(-0.14, 1.32, 0), way = new T.Vector3(), up = new T.Vector3(0, 1, 0), side = new T.Vector3(), rise = new T.Vector3();
    way.subVectors(grip, from); side.crossVectors(way, up).normalize(); rise.crossVectors(side, way).normalize();
    const sleeve = (u, v, t, o) => { const a = u * TAU, r = lerp(0.085, 0.10, v) + 0.03 * v * v, low = Math.max(0, -Math.sin(a)) * v * v; o.copy(from).addScaledVector(way, v * 0.94).addScaledVector(side, Math.cos(a) * r).addScaledVector(rise, Math.sin(a) * r - low * (0.16 + 0.04 * Math.sin(t * 7) * gust(t))); o.z += low * 0.14 * gust(t); };
    sleeve.closed = true; add(sheet(28, 12, NAVY, sleeve));
    const cuff = (u, v, t, o) => { sleeve(u, 0.92 + v * 0.09, t, o); }; cuff.closed = true; add(sheet(28, 2, GOLD, cuff, 0));
    const solid = (g, m, x, y, z) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; root.add(o); return o; };
    solid(new T.SphereGeometry(0.045, 16, 12), toon(0xb98f74), grip.x, grip.y, grip.z);
    solid(new T.CylinderGeometry(0.018, 0.024, 2.0, 12), WOOD, grip.x, 1.0, grip.z);
    solid(new T.CylinderGeometry(0.032, 0.020, 0.14, 12), GOLD, grip.x, 1.98, grip.z);
    // A crescent, thick below and thin at both horns.
    const moon = new T.Shape(); moon.absarc(0, 0, 0.19, Math.PI * 0.78, Math.PI * 2.22, false); moon.absarc(0, 0.075, 0.155, Math.PI * 2.12, Math.PI * 0.88, true);
    const crescent = solid(new T.ExtrudeGeometry(moon, { depth: 0.03, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 40 }), GOLD, grip.x, 2.22, grip.z - 0.015);
    const points = []; for (let i = 0; i < 8; i++) { const r = i % 2 ? 0.028 : 0.10, a = i * Math.PI / 4; points.push(new T.Vector2(Math.sin(a) * r, Math.cos(a) * r)); }
    const star = solid(new T.ExtrudeGeometry(new T.Shape(points), { depth: 0.012, bevelSize: 0.006, bevelThickness: 0.02, bevelSegments: 1 }), new T.MeshBasicMaterial(), grip.x, 2.27, grip.z); star.castShadow = false;
    return { root, update(t, glow) { for (const m of moving) { m(t); } star.rotation.y = t * 1.6; star.material.color.setRGB(1.0 * glow, 0.86 * glow, 0.42 * glow); crescent.rotation.y = 0.12 * Math.sin(t); } };
}
