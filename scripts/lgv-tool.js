/**
 * Công cụ mã hóa / giải mã chứng chỉ tác quyền .lgv cho Lingervox.
 *
 *   npm run lgv -- encrypt <tệp.lgv> [tệp-ra.lgv]   → tạo tệp đã mã hóa (mặc định: <tên>-encrypted.lgv)
 *   npm run lgv -- decrypt <tệp.lgv>                 → in nội dung gốc ra màn hình (KHÔNG ghi ra file)
 *   npm run lgv -- decrypt <tệp.lgv> <tệp-ra.lgv>    → ghi nội dung gốc ra file (cẩn thận, file này đọc được)
 *
 * Khóa được đọc trực tiếp từ src/services/lgvCipher.ts để app và công cụ luôn dùng chung một khóa.
 * Định dạng giống hệt app: "LVX-ENC1:" + base64url( 'L''V' | version | flags | iv(12) | ciphertext+tag(16) ).
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CIPHER_SOURCE = path.resolve(__dirname, '..', 'src', 'services', 'lgvCipher.ts');
const PREFIX = 'LVX-ENC1:';
const AAD = Buffer.from('lingervox-lgv-v1', 'utf8');
const FORMAT_VERSION = 1;
const FLAG_DEFLATE = 0x01;

function loadKey() {
  const src = fs.readFileSync(CIPHER_SOURCE, 'utf8');
  const part = (name) => {
    const m = src.match(new RegExp(`const ${name} = \\[([^\\]]+)\\]`));
    if (!m) throw new Error(`Không tìm thấy ${name} trong ${CIPHER_SOURCE}`);
    return m[1].split(',').map((x) => parseInt(x.trim(), 16));
  };
  const a = part('LGV_KEY_PART_A');
  const b = part('LGV_KEY_PART_B');
  if (a.length !== 32 || b.length !== 32) throw new Error('Khóa trong lgvCipher.ts không đúng 32 byte.');
  return Buffer.from(a.map((x, i) => x ^ b[i]));
}

function encrypt(plainText, key) {
  const body = zlib.deflateRawSync(Buffer.from(plainText, 'utf8'), { level: 9 });
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(AAD);
  const ct = Buffer.concat([cipher.update(body), cipher.final(), cipher.getAuthTag()]);
  const out = Buffer.concat([Buffer.from([0x4c, 0x56, FORMAT_VERSION, FLAG_DEFLATE]), iv, ct]);
  return PREFIX + out.toString('base64url');
}

function decrypt(text, key) {
  const trimmed = text.trim();
  if (!trimmed.startsWith(PREFIX)) throw new Error('Tệp này chưa được mã hóa (không có tiền tố LVX-ENC1:).');
  const buf = Buffer.from(trimmed.slice(PREFIX.length), 'base64url');
  if (buf[0] !== 0x4c || buf[1] !== 0x56 || buf[2] !== FORMAT_VERSION) throw new Error('Sai định dạng.');
  const flags = buf[3];
  const iv = buf.subarray(4, 16);
  const tag = buf.subarray(buf.length - 16);
  const ct = buf.subarray(16, buf.length - 16);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAAD(AAD);
  decipher.setAuthTag(tag);
  let plain = Buffer.concat([decipher.update(ct), decipher.final()]);
  if (flags & FLAG_DEFLATE) plain = zlib.inflateRawSync(plain);
  return plain.toString('utf8');
}

function main() {
  const [cmd, input, output] = process.argv.slice(2);
  if (!cmd || !input || !['encrypt', 'decrypt'].includes(cmd)) {
    console.log('Cách dùng:\n  npm run lgv -- encrypt <tệp.lgv> [tệp-ra.lgv]\n  npm run lgv -- decrypt <tệp.lgv> [tệp-ra.lgv]');
    process.exit(1);
  }
  const key = loadKey();
  const text = fs.readFileSync(input, 'utf8');

  if (cmd === 'encrypt') {
    if (text.trim().startsWith(PREFIX)) {
      console.error('Tệp này đã được mã hóa rồi.');
      process.exit(1);
    }
    const out = output || input.replace(/\.lgv$/i, '') + '-encrypted.lgv';
    const encrypted = encrypt(text, key);
    // Kiểm tra lại: giải mã phải ra đúng nội dung gốc
    if (decrypt(encrypted, key) !== text) throw new Error('Kiểm tra giải mã thất bại.');
    fs.writeFileSync(out, encrypted + '\n', 'utf8');
    console.log(`Đã mã hóa → ${out}`);
    console.log('Hãy cất tệp gốc (chưa mã hóa) ở nơi an toàn hoặc xoá đi: app không còn chấp nhận tệp chưa mã hóa.');
  } else {
    const plain = decrypt(text, key);
    if (output) {
      fs.writeFileSync(output, plain, 'utf8');
      console.log(`Đã giải mã → ${output} (tệp này ai cũng đọc được, nhớ xoá sau khi dùng).`);
    } else {
      console.log(plain);
    }
  }
}

try {
  main();
} catch (err) {
  console.error(`Lỗi: ${err?.message || err}`);
  process.exit(1);
}
