import { build } from "esbuild"; import { writeFileSync } from "node:fs";
const names = ["studio", "shot"];
await build({ entryPoints: names.map((n) => n + ".js"), bundle: true, format: "esm", outdir: "site", logLevel: "warning" });
for (const n of names) writeFileSync(`site/${n}.html`, `<!doctype html><style>body{margin:0;overflow:hidden}</style><body><script type="module" src="${n}.js"></script>`);
