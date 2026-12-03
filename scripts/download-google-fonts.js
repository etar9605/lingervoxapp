/**
 * Tải Google Fonts về public/fonts/google để app hiển thị đúng font cả khi KHÔNG có mạng
 * (cần cho APK Android: lần đầu mở app offline vẫn đủ font).
 *
 * Cách chạy (cần mạng):   npm run fonts
 * Tự chạy trong build:    node scripts/download-google-fonts.js --if-missing
 *   --if-missing : bỏ qua nếu đã tải trước đó (public/fonts/google/google-fonts.css đã có)
 *
 * Lỗi mạng KHÔNG làm hỏng build: script chỉ in cảnh báo và thoát bình thường.
 * Sau khi tải xong, nhớ commit thư mục public/fonts/google để APK luôn có font.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'public', 'fonts', 'google');
const OUT_CSS = path.join(OUT_DIR, 'google-fonts.css');

// Giữ đồng bộ với thẻ <link> Google Fonts trong index.html
const GOOGLE_CSS_URL =
  'https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;1,400;1,600&family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500;1,600;1,700&family=Dancing+Script:wght@400..700&family=EB+Garamond:ital,wght@0,400..800;1,400..800&family=Nunito:ital,wght@0,400..900;1,400..900&display=swap';

// Chỉ giữ các bộ ký tự app dùng (tiếng Việt + Latin) để APK không phình to
const KEEP_SUBSETS = new Set(['vietnamese', 'latin', 'latin-ext']);

// User-Agent trình duyệt hiện đại để Google trả về định dạng woff2
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

async function main() {
  const ifMissing = process.argv.includes('--if-missing');
  if (ifMissing && fs.existsSync(OUT_CSS)) {
    console.log('[fonts] Đã có font offline, bỏ qua tải lại.');
    return;
  }

  console.log('[fonts] Đang tải danh sách font từ Google…');
  const cssRes = await fetch(GOOGLE_CSS_URL, { headers: { 'User-Agent': UA } });
  if (!cssRes.ok) throw new Error(`Google Fonts trả về HTTP ${cssRes.status}`);
  const css = await cssRes.text();

  // Mỗi khối có dạng: /* vietnamese */ @font-face { ... }
  const blockRe = /\/\*\s*([\w-]+)\s*\*\/\s*(@font-face\s*\{[^}]*\})/g;
  const blocks = [];
  let m;
  while ((m = blockRe.exec(css))) {
    if (KEEP_SUBSETS.has(m[1])) blocks.push({ subset: m[1], rule: m[2] });
  }
  if (blocks.length === 0) throw new Error('Không đọc được khối @font-face nào từ Google Fonts.');

  fs.mkdirSync(OUT_DIR, { recursive: true });

  const downloaded = new Map();
  let outCss =
    '/* Tự sinh bởi scripts/download-google-fonts.js — đừng sửa tay. Chạy lại: npm run fonts */\n\n';

  for (const { subset, rule } of blocks) {
    const urlMatch = rule.match(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/);
    if (!urlMatch) continue;
    const remoteUrl = urlMatch[1];

    if (!downloaded.has(remoteUrl)) {
      // vd. https://fonts.gstatic.com/s/bevietnampro/v11/QdVP....woff2 → bevietnampro-v11-QdVP....woff2
      const parts = new URL(remoteUrl).pathname.split('/').filter(Boolean).slice(1);
      const fileName = parts.join('-').replace(/[^\w.-]/g, '_');
      const res = await fetch(remoteUrl, { headers: { 'User-Agent': UA } });
      if (!res.ok) throw new Error(`Tải ${remoteUrl} lỗi HTTP ${res.status}`);
      fs.writeFileSync(path.join(OUT_DIR, fileName), Buffer.from(await res.arrayBuffer()));
      downloaded.set(remoteUrl, fileName);
    }

    const localRule = rule.replace(remoteUrl, `/fonts/google/${downloaded.get(remoteUrl)}`);
    outCss += `/* ${subset} */\n${localRule}\n\n`;
  }

  fs.writeFileSync(OUT_CSS, outCss, 'utf-8');
  console.log(`[fonts] Xong: ${downloaded.size} tệp font → public/fonts/google/`);
}

main().catch((err) => {
  console.warn(`[fonts] Không tải được font offline (${err?.message || err}).`);
  console.warn('[fonts] App vẫn dùng font từ Google khi có mạng. Chạy lại "npm run fonts" khi có mạng.');
  // Không làm hỏng build
  process.exitCode = 0;
});
