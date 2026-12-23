/**
 * Phiên bản điển tịch lưu thành một số để so sánh: 2.1.53 → 2_0001_0053 (mỗi phần sau có 4 chữ số riêng).
 * App từ 0.50.24 trở về trước lưu 2.1.53 thành 2.153, nên 2.10.0 bị trùng 3.0.0. Số kiểu cũ vẫn có trên máy,
 * trong tệp sao lưu và trong dữ liệu dựng sẵn; nhận ra chúng vì luôn nhỏ hơn 10000.
 */
const encode = (major: number, minor = 0, patch = 0) => major * 1e8 + minor * 1e4 + patch;

export function parseVersionValue(raw: unknown): number {
  if (typeof raw === 'number') {
    if (isNaN(raw) || raw >= 1e4) return raw;
    const [major, decimals] = raw.toFixed(6).split('.');
    const patch = Number(decimals.slice(1, 3));
    // Bản 0.50.19 đến 0.50.24 ghi phần vượt quá 99 vào 3 chữ số cuối
    const over = patch === 99 ? Number(decimals.slice(3)) : 0;
    return encode(Number(major), Number(decimals[0]), patch + over);
  }
  const match = /^v?(\d+)(?:\.(\d+))?(?:\.(\d+))?/i.exec(String(raw ?? '').trim());
  return match ? encode(Number(match[1]), Number(match[2] ?? 0), Number(match[3] ?? 0)) : NaN;
}

export function formatVersion(raw: unknown): string {
  const v = parseVersionValue(raw);
  return `${Math.floor(v / 1e8)}.${Math.floor(v / 1e4) % 1e4}.${v % 1e4}`;
}
