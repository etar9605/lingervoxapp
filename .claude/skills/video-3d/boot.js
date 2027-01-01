import * as T from "three-real";
import { makeFilm } from "./film.js";
import { assets, audio, endFrame, input, listen, load, press, release, renderer, scene } from "./clay-shim.js";
const $ = (id) => document.getElementById(id), fail = (e) => { console.error(e); $("say").textContent = "Không dựng được cảnh: " + (e?.message ?? e); $("bar").hidden = true; };
async function start() {
    const q = new URLSearchParams(location.search);
    await load(FILES, (k) => { $("bar").value = k; $("say").textContent = k < 1 ? `Đang tải cảnh: ${Math.round(k * 100)}%` : "Đang trồng cây và cỏ…"; });
    await new Promise((r) => setTimeout(r, 60));
    renderer.setSize(innerWidth, innerHeight); $("stage").append(renderer.domElement); listen(renderer.domElement);
    audio.muted = true;
    const { settings } = await import("../anime-meadow/src/settings.ts");
    settings.rich = !matchMedia("(pointer: coarse)").matches;
    const { veil } = await import("../anime-meadow/src/fx/atmosphere.ts");
    // Clay's depth runs 1 near to 0 far, Three.js the other way.
    const flipped = veil.fragmentShader.replace("float d = texture2D(tDepth, at).r;", "float d = 1.0 - texture2D(tDepth, at).r;");
    if (flipped === veil.fragmentShader) { throw new Error("depth line not found"); } veil.fragmentShader = flipped;
    const game = await import("../anime-meadow/main.ts"), { camera, lookFrom } = await import("../anime-meadow/src/view.ts"), { finish } = await import("../anime-meadow/src/reveal.ts"), { SUN } = await import("../anime-meadow/src/field/air.ts");
    const sun = scene.children.find((o) => o.isDirectionalLight), c = sun.shadow.camera, WIDE = 40, ahead = new T.Vector3();
    // shortcut: one shadow map over 80 m instead of Clay's two cascades; add CSMShadowNode-style cascades if far shadows matter.
    sun.shadow.mapSize.set = () => sun.shadow.mapSize; sun.shadow.mapSize.x = sun.shadow.mapSize.y = settings.rich ? 4096 : 2048;
    c.left = c.bottom = -WIDE; c.right = c.top = WIDE; c.near = 1; c.far = 160; c.updateProjectionMatrix();
    scene.traverse((o) => { if (o.castShadow && o.material?.depthTwin) { o.customDepthMaterial = o.material.depthTwin(); } });
    const frameRest = (dt, real, draw) => {
        game.update(dt);
        // Steps of a metre, so the edges of shadows do not crawl.
        camera.getWorldDirection(ahead); sun.target.position.set(Math.round(camera.position.x + ahead.x * 22), 0, Math.round(camera.position.z + ahead.z * 22));
        sun.position.copy(SUN).multiplyScalar(80).add(sun.target.position);
        const render = renderer.render; if (!draw) { renderer.render = () => {}; }
        game.lateUpdate(real); renderer.render = render;
        if (draw && !settings.rich) { renderer.render(scene, camera); }
    };
    const frame = (dt) => { frameRest(dt, dt, true); endFrame(); };
    if (q.has("film")) { const { START } = await import("../anime-meadow/src/graybox/layout.ts"); window.film = makeFilm({ game, lookFrom, START, frameRest }); document.body.classList.add("on"); $("load").remove(); return; }
    addEventListener("resize", () => renderer.setSize(innerWidth, innerHeight));
    window.meadow = { frame, lookFrom, finish, renderer, settings };
    const hold = (b, k) => { b.addEventListener("pointerdown", () => press(k)); for (const e of ["pointerup", "pointerleave", "pointercancel"]) { b.addEventListener(e, () => release(k)); } };
    hold($("go"), "KeyW");
    $("again").onclick = () => { press("Space"); release("Space"); };
    $("sound").onclick = () => { audio.muted = !audio.muted; };
    frame(0); $("load").remove(); document.body.classList.add("on");
    if (q.has("still")) { return; }
    let last = performance.now();
    renderer.setAnimationLoop((now) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; frame(dt); const s = audio.muted ? "Bật tiếng" : "Tắt tiếng"; if ($("sound").textContent !== s) { $("sound").textContent = s; } });
}
start().catch(fail);
