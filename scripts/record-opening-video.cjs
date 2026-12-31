/**
 * Dựng lại video màn mở app (pháp trận → bìa da) từ bản vẽ gốc trong code.
 * Cần: Playwright + Chromium, ffmpeg, và đang chạy `npx vite preview --port 4173` (sau `npm run build`).
 *   node scripts/record-opening-video.cjs [url] [vi|en]
 * Ra: public/assets/ritual/opening.mp4, opening-first.webp, opening-last.webp (bản 'en' thêm hậu tố -en,
 * vì tên sách trên bìa đổi theo ngôn ngữ app)
 *
 * Cách làm: đồng hồ giả (page.clock) điều khiển setTimeout/requestAnimationFrame, còn animation CSS
 * được dừng và tua tay theo thời gian giả → mỗi khung hình chụp đúng thời điểm, không giật.
 */
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const URL_BASE = process.argv[2] || 'http://localhost:4173/';
const LANG = process.argv[3] === 'en' ? 'en' : 'vi';
const SUFFIX = LANG === 'en' ? '-en' : '';
const FPS = 60;
const DURATION_MS = 3080 + 1400; // pháp trận + bìa da hiện ra (khớp OpeningRitualOverlay)
const W = 360, H = 800, DPR = 3; // 1080×2400 (tỉ lệ 9:20, bằng màn hình phần lớn điện thoại Android, không bị phóng to nên không mờ)
const OUT = path.join(__dirname, '..', 'public', 'assets', 'ritual');

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ritual-'));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: DPR, colorScheme: 'dark' });
  // đặt ngôn ngữ app: mở 1 lần cho app lưu cài đặt mặc định, rồi sửa languageCode
  await page.goto(URL_BASE + '?ritualCapture=1', { waitUntil: 'load' });
  await page.waitForTimeout(800);
  await page.evaluate((lang) => {
    const s = JSON.parse(localStorage.getItem('lingervox.settings') || '{}');
    localStorage.setItem('lingervox.settings', JSON.stringify({ ...s, languageCode: lang }));
  }, LANG);
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto(URL_BASE + '?ritualCapture=1', { waitUntil: 'load' });
  // chờ font + ảnh tải xong (thời gian thật; đồng hồ giả đang dừng nên pháp trận chưa chạy)
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(2500);
  await page.evaluate(() => {
    window.__vt = 0;
    window.__born = new Map();
    window.__step = (vt) => {
      for (const a of document.getAnimations()) {
        if (!window.__born.has(a)) window.__born.set(a, vt);
        a.pause();
        a.currentTime = vt - window.__born.get(a);
      }
    };
    window.__step(0);
  });

  // dừng trước mốc mở sách: lố một khung là bìa trong video đã nghiêng, vào app lại lật từ đầu
  const frames = Math.ceil((DURATION_MS / 1000) * FPS) - 2;
  for (let i = 0; i <= frames; i++) {
    const vt = (i * 1000) / FPS;
    // runFor làm tròn lên từng mili giây, cộng dồn 270 khung là trôi gần 0,1 giây
    if (i > 0) await page.clock.runFor(Math.round(vt) - Math.round(((i - 1) * 1000) / FPS));
    await page.evaluate((t) => window.__step(t), vt);
    await page.screenshot({ path: path.join(tmp, `f${String(i).padStart(4, '0')}.png`) });
    if (i % 60 === 0) console.log(`frame ${i}/${frames}`);
  }
  await browser.close();

  fs.mkdirSync(OUT, { recursive: true });
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(tmp, 'f%04d.png'),
    // bt709 + gắn nhãn màu: thiếu thì máy tự đoán, video lệch màu với ảnh bìa thay vào lúc cuối
    '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'slow',
    '-movflags', '+faststart', '-an', path.join(OUT, `opening${SUFFIX}.mp4`)]);
  const last = path.join(tmp, `f${String(frames).padStart(4, '0')}.png`);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(tmp, 'f0000.png'), '-quality', '80', path.join(OUT, `opening${SUFFIX}-first.webp`)]);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', last, '-quality', '85', path.join(OUT, `opening${SUFFIX}-last.webp`)]);
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log('done →', OUT);
})();
