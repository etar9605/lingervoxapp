/**
 * Mã hóa chứng chỉ tác quyền .lgv (AES-256-GCM, nén deflate trước khi mã hóa).
 *
 * - Tệp .lgv mã hóa là 1 dòng: `LVX-ENC1:<base64url>`. Mở bằng Notepad chỉ thấy chuỗi ký tự vô nghĩa.
 * - Trên thẻ NFC lưu dạng nhị phân (gọn hơn, vừa thẻ NTAG215).
 * - AES-GCM có kiểm tra toàn vẹn: sửa dù 1 ký tự trong tệp là app từ chối.
 *
 * LƯU Ý: khóa phải nằm trong app để app tự giải mã được. Cách này chặn được việc mở tệp ra xem
 * hoặc sửa thông thường, nhưng người rành kỹ thuật vẫn có thể moi khóa từ mã nguồn app đã build.
 *
 * Tạo/giải mã tệp (chỉ làm bằng công cụ, app không tạo tệp): `npm run lgv -- encrypt <tệp.lgv>` / `npm run lgv -- decrypt <tệp.lgv>`
 * (scripts/lgv-tool.js đọc khóa trực tiếp từ file này — đổi khóa ở đây là đủ, nhưng mọi tệp/thẻ cũ sẽ hết hiệu lực).
 */

// Khóa được tách làm 2 phần (khóa = LGV_KEY_PART_A XOR LGV_KEY_PART_B) để không lộ nguyên vẹn trong mã đã build.
const LGV_KEY_PART_A = [0x46,0x52,0x66,0x69,0xad,0x14,0xdc,0xf8,0x3d,0xd8,0x9e,0xe5,0x13,0x9a,0xb0,0xac,0xf7,0xb8,0xb2,0xd4,0xa6,0x5e,0xfa,0x37,0x47,0x52,0xc2,0xdc,0x69,0x2a,0x19,0x94];
const LGV_KEY_PART_B = [0xb8,0x29,0xc9,0x52,0xb3,0x47,0x68,0xb1,0xda,0x31,0x58,0x60,0x2a,0x61,0x45,0x2b,0x05,0x72,0x45,0xe1,0x92,0x18,0xcc,0xf3,0x57,0x6b,0x61,0xb2,0x35,0x04,0x00,0xee];

export const LGV_ENC_PREFIX = 'LVX-ENC1:';
const MAGIC_0 = 0x4c; // 'L'
const MAGIC_1 = 0x56; // 'V'
const FORMAT_VERSION = 1;
const FLAG_DEFLATE = 0x01;
const AAD = new TextEncoder().encode('lingervox-lgv-v1');
const HEADER_LENGTH = 4; // magic(2) + version(1) + flags(1)
const IV_LENGTH = 12;

export type LgvCipherError = 'crypto_unavailable' | 'decrypt_failed';

let cachedKey: Promise<CryptoKey> | null = null;

function getSubtle(): SubtleCrypto {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw 'crypto_unavailable' as LgvCipherError;
  return subtle;
}

function getKey(): Promise<CryptoKey> {
  if (!cachedKey) {
    const raw = new Uint8Array(32);
    for (let i = 0; i < 32; i++) raw[i] = LGV_KEY_PART_A[i] ^ LGV_KEY_PART_B[i];
    cachedKey = getSubtle().importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
    cachedKey.catch(() => {
      cachedKey = null;
    });
  }
  return cachedKey;
}

async function transformStream(data: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Response(new Blob([data.slice()]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}

function fromBase64Url(text: string): Uint8Array | null {
  const clean = text.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  if (!/^[A-Za-z0-9+/]*$/.test(clean)) return null;
  try {
    const bin = atob(clean + '='.repeat((4 - (clean.length % 4)) % 4));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

/** Nội dung là tệp .lgv đã mã hóa (dạng chữ)? */
export function isEncryptedLgvText(text: string): boolean {
  return (text || '').trim().startsWith(LGV_ENC_PREFIX);
}

/** Dữ liệu nhị phân là chứng chỉ đã mã hóa (dạng lưu trên thẻ NFC)? */
export function isEncryptedLgvBytes(bytes: Uint8Array): boolean {
  return bytes.length > HEADER_LENGTH + IV_LENGTH + 16 && bytes[0] === MAGIC_0 && bytes[1] === MAGIC_1;
}

/** Giải mã dạng nhị phân → nội dung .lgv gốc. Ném LgvCipherError nếu thất bại. */
export async function decryptLgvBytes(bytes: Uint8Array): Promise<string> {
  if (!isEncryptedLgvBytes(bytes) || bytes[2] !== FORMAT_VERSION) throw 'decrypt_failed' as LgvCipherError;
  const flags = bytes[3];
  const iv = bytes.slice(HEADER_LENGTH, HEADER_LENGTH + IV_LENGTH);
  const cipher = bytes.slice(HEADER_LENGTH + IV_LENGTH);
  let plain: Uint8Array;
  try {
    const key = await getKey();
    plain = new Uint8Array(
      await getSubtle().decrypt({ name: 'AES-GCM', iv, additionalData: AAD }, key, cipher)
    );
    if (flags & FLAG_DEFLATE) {
      plain = await transformStream(plain, new DecompressionStream('deflate-raw'));
    }
  } catch (err) {
    if (err === 'crypto_unavailable') throw err;
    throw 'decrypt_failed' as LgvCipherError;
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(plain);
}

/** Giải mã tệp dạng chữ `LVX-ENC1:...` → nội dung .lgv gốc. */
export async function decryptLgvText(text: string): Promise<string> {
  const body = (text || '').trim().slice(LGV_ENC_PREFIX.length);
  const bytes = fromBase64Url(body);
  if (!bytes) throw 'decrypt_failed' as LgvCipherError;
  return decryptLgvBytes(bytes);
}

/** Mã hóa nội dung .lgv → nhị phân (dùng để ghi thẻ NFC). */
export async function encryptLgvToBytes(plainText: string): Promise<Uint8Array> {
  const plain = new TextEncoder().encode(plainText);
  const canDeflate = typeof CompressionStream !== 'undefined';
  const body = canDeflate ? await transformStream(plain, new CompressionStream('deflate-raw')) : plain;
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const key = await getKey();
  const cipher = new Uint8Array(
    await getSubtle().encrypt({ name: 'AES-GCM', iv, additionalData: AAD }, key, body.slice())
  );
  const out = new Uint8Array(HEADER_LENGTH + IV_LENGTH + cipher.length);
  out.set([MAGIC_0, MAGIC_1, FORMAT_VERSION, canDeflate ? FLAG_DEFLATE : 0], 0);
  out.set(iv, HEADER_LENGTH);
  out.set(cipher, HEADER_LENGTH + IV_LENGTH);
  return out;
}
