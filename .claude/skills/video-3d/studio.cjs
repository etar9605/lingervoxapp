const { chromium } = require('playwright'), fs = require('fs');
(async () => { const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 700, height: 700 } }); const seen = new Set();
p.on('console', m => { const t = m.text().slice(0, 1100); if (m.type() === 'error' && !seen.has(t) && seen.size < 4) { seen.add(t); console.log(t); } }); p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 500)));
await p.goto('http://localhost:8124/studio.html'); await p.waitForFunction('window.film', null, { timeout: 40000 });
fs.mkdirSync('st', { recursive: true }); for (const v of process.argv.slice(2)) { const d = await p.evaluate(`(film.shoot('${v}'), document.querySelector('canvas').toDataURL('image/jpeg', .93))`); fs.writeFileSync(`st/${v}.jpg`, Buffer.from(d.split(',')[1], 'base64')); } await b.close(); })();
