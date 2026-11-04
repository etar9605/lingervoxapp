import {
  isBuiltinCodexImageSlug,
  normalizeCodexAssetSlug,
} from '../data/codex-images';
import {
  FRAME_BASE64_MAP,
  REMOTE_CODEX_IMAGE_BASE_URL,
  REMOTE_CODEX_JSDELIVR_BASE_URL,
  registerDynamicFrames,
} from '../data/frames';
import { WorldRecordPayload } from '../types';

const IDB_NAME = 'lingervox_offline_media_db';
const IDB_VERSION = 1;
const STORE_NAME = 'codex_images';

// Giữ tham chiếu ObjectURL theo slug để tránh tạo trùng trong phiên chạy
const activeBlobUrls = new Map<string, string>();

function getOrCreateBlobUrl(slug: string, blob: Blob): string {
  const existing = activeBlobUrls.get(slug);
  if (existing) {
    URL.revokeObjectURL(existing);
  }
  const objectUrl = URL.createObjectURL(blob);
  activeBlobUrls.set(slug, objectUrl);
  return objectUrl;
}

function openImageCacheDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/**
 * Lưu trực tiếp file ảnh nhị phân (Blob .webp/.png) vào IndexedDB mà không chuyển sang Base64,
 * giúp tiết kiệm ~33% dung lượng bộ nhớ và giữ nguyên kích thước gốc của file .webp.
 */
export async function saveOfflineCodexBlob(slugOrKey: string, blob: Blob): Promise<string> {
  const slug = normalizeCodexAssetSlug(slugOrKey) || slugOrKey.trim();
  if (!slug || !blob || blob.size === 0) return '';

  const blobUrl = getOrCreateBlobUrl(slug, blob);
  registerDynamicFrames({ [slug]: blobUrl });

  const db = await openImageCacheDb();
  if (!db) return blobUrl;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(blob, slug);
      tx.oncomplete = () => resolve(blobUrl);
      tx.onerror = () => resolve(blobUrl);
    } catch {
      resolve(blobUrl);
    }
  });
}

export async function saveOfflineCodexImageMap(images?: Record<string, string>): Promise<void> {
  if (!images || typeof images !== 'object') return;
  registerDynamicFrames(images);
}

export async function loadOfflineCodexImagesIntoMemory(): Promise<Record<string, string>> {
  const db = await openImageCacheDb();
  if (!db) return {};
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const result: Record<string, string> = {};
      const cursorReq = store.openCursor();
      cursorReq.onsuccess = () => {
        const cursor = cursorReq.result;
        if (cursor) {
          const key = String(cursor.key || '');
          const val = cursor.value;
          if (key) {
            if (val instanceof Blob && val.size > 0) {
              result[key] = getOrCreateBlobUrl(key, val);
            } else if (typeof val === 'string' && (val.startsWith('blob:') || val.startsWith('data:image/'))) {
              result[key] = val;
            }
          }
          cursor.continue();
        } else {
          if (Object.keys(result).length > 0) {
            registerDynamicFrames(result);
          }
          resolve(result);
        }
      };
      cursorReq.onerror = () => resolve({});
    } catch {
      resolve({});
    }
  });
}

async function fetchImageSlugAsBlob(slug: string, rawUrlHint?: string): Promise<Blob | null> {
  const hyphenSlug = slug.replace(/_/g, '-');
  const underscoreSlug = slug.replace(/-/g, '_');
  const exts = ['webp', 'png', 'jpg', 'jpeg'];
  const bases = [REMOTE_CODEX_JSDELIVR_BASE_URL, REMOTE_CODEX_IMAGE_BASE_URL];
  const candidates: string[] = [];

  if (
    rawUrlHint &&
    /^https?:\/\//i.test(rawUrlHint) &&
    /\.(webp|png|jpg|jpeg|gif|svg)(\?.*)?$/i.test(rawUrlHint)
  ) {
    if (rawUrlHint.includes('/image/')) {
      const filePart = rawUrlHint.split('/image/').pop()?.split('?')[0];
      if (filePart) {
        candidates.push(`${REMOTE_CODEX_JSDELIVR_BASE_URL}/${filePart}`);
      }
    }
    candidates.push(rawUrlHint);
  }

  for (const base of bases) {
    for (const s of Array.from(new Set([hyphenSlug, underscoreSlug]))) {
      for (const ext of exts) {
        const candidateUrl = `${base}/${s}.${ext}`;
        if (!candidates.includes(candidateUrl)) {
          candidates.push(candidateUrl);
        }
      }
    }
  }

  for (const url of candidates) {
    try {
      const res = await fetch(url, { mode: 'cors', cache: 'force-cache' });
      if (!res.ok) continue;
      const contentType = res.headers.get('content-type') || '';
      if (contentType && !contentType.startsWith('image/') && !contentType.includes('octet-stream')) {
        continue;
      }
      const blob = await res.blob();
      if (!blob || blob.size < 64) continue;
      return blob.type && blob.type.startsWith('image/')
        ? blob
        : new Blob([blob], { type: 'image/webp' });
    } catch {
      // Thử URL tiếp theo
    }
  }

  return null;
}

const inFlightSlugs = new Set<string>();

/**
 * Quét tất cả các hình ảnh trong các bản ghi Điển tịch (overlays) và tự động tải ngầm
 * các file ảnh (.webp) mới từ Cloud về lưu trữ nhị phân nguyên bản (Blob) trong IndexedDB
 * để những lần mở sau đọc trực tiếp từ bộ nhớ máy mà không bị phình dung lượng do Base64.
 */
export async function cacheRemoteCodexImagesInBackground(
  overlays?: Record<string, WorldRecordPayload>,
  onNewImagesCached?: (cachedMap: Record<string, string>) => void
): Promise<number> {
  if (!overlays || typeof overlays !== 'object') return 0;

  const toFetch = new Map<string, string>();

  for (const record of Object.values(overlays)) {
    if (!record || record.deleted || !Array.isArray(record.sections)) continue;
    for (const sec of record.sections) {
      if (!sec || !Array.isArray(sec.blocks)) continue;
      for (const blk of sec.blocks) {
        if (!blk || blk.kind !== 'image' || typeof blk.url !== 'string') continue;
        const rawUrl = blk.url.trim();
        if (!rawUrl || rawUrl.startsWith('data:image/') || rawUrl.startsWith('blob:')) continue;

        const slug = normalizeCodexAssetSlug(rawUrl);
        if (!slug) continue;

        // Bỏ qua 14 ảnh tĩnh có sẵn trong gói cài đặt của ứng dụng
        if (isBuiltinCodexImageSlug(slug)) {
          continue;
        }

        // Bỏ qua nếu đã được lưu Offline (blob: hoặc /assets/)
        const existing = FRAME_BASE64_MAP[slug];
        if (
          existing &&
          (existing.startsWith('blob:') ||
            existing.startsWith('/assets/') ||
            existing.startsWith('data:image/'))
        ) {
          continue;
        }

        if (!inFlightSlugs.has(slug) && !toFetch.has(slug)) {
          toFetch.set(slug, rawUrl);
        }
      }
    }
  }

  if (toFetch.size === 0) return 0;

  const newlyCached: Record<string, string> = {};
  for (const [slug, rawUrl] of toFetch.entries()) {
    inFlightSlugs.add(slug);
    try {
      const blob = await fetchImageSlugAsBlob(slug, rawUrl);
      if (blob) {
        const blobUrl = await saveOfflineCodexBlob(slug, blob);
        if (blobUrl) {
          newlyCached[slug] = blobUrl;
        }
      }
    } finally {
      inFlightSlugs.delete(slug);
    }
  }

  const count = Object.keys(newlyCached).length;
  if (count > 0 && onNewImagesCached) {
    onNewImagesCached(newlyCached);
  }
  return count;
}
