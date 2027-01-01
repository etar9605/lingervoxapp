// The shot itself. `seek(frame)` runs the scene up to a frame without drawing, so several browsers can share the work.
import * as T from "three-real";
import { scene, endFrame } from "./clay-shim.js";
import { makeMage } from "./mage.js";
export const FPS = 30, LONG = 6.4, BEGINS = 0.45, LANDS = BEGINS + 0.75;
const ss = T.MathUtils.smoothstep, ease = (x) => { x = T.MathUtils.clamp(x, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };
/** Calm, a blast as the light lands, then a morning breeze. */
const gust = (t) => 0.06 + 0.94 * ss(t, LANDS - 0.02, LANDS + 0.28) * (1 - 0.78 * ss(t, LANDS + 0.9, LANDS + 3.2));
export function makeFilm({ game, lookFrom, START, frameRest }) {
    let seed = 7; Math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const mage = makeMage(gust); mage.root.position.set(START.x + 0.62, 0, START.z + 0.12); scene.add(mage.root);
    let at = -1;
    const step = (draw) => {
        at++; const t = at / FPS, dt = 1 / FPS;
        // Low behind the mage, then back and up while the meadow opens.
        const k = ease((t - 0.9) / 3.9), drift = t / LONG;
        lookFrom(T.MathUtils.lerp(-0.75, 0.1, k) + drift * 0.25, T.MathUtils.lerp(1.15, 2.35, k), START.z + T.MathUtils.lerp(3.5, 7.4, k), T.MathUtils.lerp(-0.14, 0.02, k), T.MathUtils.lerp(0.07, 0.035, k));
        mage.update(t, 0.9 + 1.1 * ss(t, 0, LANDS) + 3.0 * Math.exp(-Math.max(0, t - LANDS) * 2.2) * (t > LANDS ? 1 : 0));
        frameRest(t < BEGINS ? 0 : dt, dt, draw); endFrame();
    };
    return { frames: Math.round(LONG * FPS), seek(n) { while (at < n - 1) { step(false); } step(true); } };
}
