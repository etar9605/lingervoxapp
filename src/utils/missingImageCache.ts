/**
 * Ghi nhớ các ảnh Điển tịch KHÔNG tìm thấy trên kho ảnh online (codex-data-lingervox/image),
 * để mỗi lần mở app không phải thử lại ~16 đường dẫn (2 CDN × 2 kiểu tên × 4 đuôi file) cho từng ảnh,
 * vốn sinh ra hàng chục lỗi 404 và tốn mạng/pin trên điện thoại.
 *
 * Sau MISSING_TTL_MS sẽ thử lại, nên khi bạn tải ảnh lên kho, app vẫn tự nhận ảnh mới.
 * File này không import gì để tránh vòng lặp import giữa data/frames và services.
 */

const STORAGE_KEY = 'lingervox_missing_codex_images_v1';
const MISSING_TTL_MS = 12 * 60 * 60 * 1000; // 12 giờ

type MissingMap = Record<string, number>;

let memoryCache: MissingMap | null = null;

function normalize(slug: string): string {
  return String(slug || '')
    .trim()
    .toLowerCase()
    .replace(/_/g, '-');
}

function load(): MissingMap {
  if (memoryCache) return memoryCache;
  let parsed: MissingMap = {};
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    if (raw) {
      const obj = JSON.parse(raw);
      if (obj && typeof obj === 'object') parsed = obj as MissingMap;
    }
  } catch {
    parsed = {};
  }
  memoryCache = parsed;
  return parsed;
}

function save(map: MissingMap) {
  memoryCache = map;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Bộ nhớ đầy hoặc bị chặn: chỉ giữ trong phiên chạy hiện tại
  }
}

/** true nếu ảnh này vừa được xác nhận là không có trên kho online (trong vòng 12 giờ). */
export function isCodexImageKnownMissing(slug: string): boolean {
  const key = normalize(slug);
  if (!key) return false;
  const map = load();
  const at = map[key];
  if (!at) return false;
  if (Date.now() - at > MISSING_TTL_MS) {
    delete map[key];
    save(map);
    return false;
  }
  return true;
}

export function markCodexImageMissing(slug: string): void {
  const key = normalize(slug);
  if (!key) return;
  const map = { ...load(), [key]: Date.now() };
  save(map);
}

export function clearCodexImageMissing(slug: string): void {
  const key = normalize(slug);
  if (!key) return;
  const map = load();
  if (map[key]) {
    const next = { ...map };
    delete next[key];
    save(next);
  }
}

/** Xoá toàn bộ ghi nhớ (vd. ngay sau khi áp dụng bản cập nhật thế giới mới). */
export function clearAllMissingCodexImages(): void {
  save({});
}
