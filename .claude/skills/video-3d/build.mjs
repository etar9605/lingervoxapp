import { build } from "esbuild"; import { cpSync, readdirSync, statSync } from "node:fs"; import path from "node:path";
import { copyFileSync, mkdirSync } from "node:fs"; mkdirSync("site", { recursive: true }); copyFileSync("index.html", "site/index.html");
const root = path.resolve("../anime-meadow"), here = path.resolve("."), files = {};
for (const d of ["audio", "models", "textures/field", "textures/graybox"]) for (const f of readdirSync(`${root}/assets/${d}`)) { const p = `assets/${d}/${f}`; files[p] = statSync(`${root}/${p}`).size; }
cpSync(`${root}/assets`, "site/assets", { recursive: true }); cpSync(`${root}/LICENSE`, "site/LICENSE.txt");
const nm = `${here}/node_modules/three`;
await build({ entryPoints: ["boot.js"], bundle: true, format: "esm", outfile: "site/app.js", define: { FILES: JSON.stringify(files) }, target: "es2022", logLevel: "info", plugins: [{ name: "clay", setup(b) {
    b.onResolve({ filter: /^three-real$/ }, () => ({ path: `${nm}/build/three.module.js` }));
    b.onResolve({ filter: /^clay$/ }, () => ({ path: `${here}/clay-shim.js` }));
    b.onResolve({ filter: /^three\/addons\// }, (a) => ({ path: `${nm}/examples/jsm/${a.path.slice(13)}` }));
    b.onResolve({ filter: /^three$/ }, (a) => ({ path: a.importer.startsWith(root) ? `${here}/three-shim.js` : `${nm}/build/three.module.js` }));
} }] });
