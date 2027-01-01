// node film.cjs WIDTH HEIGHT OUT_DIR frame,frame,...
const { chromium } = require('playwright'), fs = require('fs');
(async () => {
  const [, , w, h, out, list] = process.argv; fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: +w, height: +h } });
  const seen = new Set(); p.on('console', m => { const t = m.text().slice(0, 700); if (m.type() === 'error' && !seen.has(t)) { seen.add(t); console.log(t); } }); p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 600)));
  await p.goto('http://localhost:8124/shot.html'); await p.waitForFunction('window.film', null, { timeout: 60000 });
  for (const n of list.split(',').map(Number)) { const t = Date.now(), d = await p.evaluate(`(() => { film.seek(${n}); return document.querySelector('canvas').toDataURL('image/jpeg', .96); })()`); fs.writeFileSync(`${out}/${String(n).padStart(4, '0')}.jpg`, Buffer.from(d.split(',')[1], 'base64')); console.log(n, Date.now() - t); }
  await b.close();
})();
