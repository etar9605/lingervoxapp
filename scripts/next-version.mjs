// In ra số phiên bản cho APK sắp build. Nhận danh sách bản phát hành (JSON của `gh release list`) qua stdin.
// Tính theo versionCode của android/app/build.gradle: sau 0.50.99 là 0.51.0.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const toCode = (v) => v.split('.').reduce((n, part) => n * 100 + Number(part), 0);

export function nextVersion(base, releases) {
  const used = [...JSON.stringify(releases).matchAll(/\bv(\d+\.\d+\.\d+)/g)].map((m) => toCode(m[1]));
  const code = Math.max(toCode(base), ...used.map((n) => n + 1));
  return [Math.floor(code / 10000), Math.floor(code / 100) % 100, code % 100].join('.');
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { version } = JSON.parse(fs.readFileSync('package.json', 'utf-8'));
  console.log(nextVersion(version, JSON.parse(fs.readFileSync(0, 'utf-8'))));
}
