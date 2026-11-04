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

export async function saveOfflineCodexImage(slugOrKey: string, dataUrl: string): Promise<void> {
  const slug = normalizeCodexAssetSlug(slugOrKey) || slugOrKey.trim();
  if (!slug || !dataUrl || !dataUrl.startsWith('data:image/')) return;
  registerDynamicFrames({ [slug]: dataUrl });

  const db = await openImageCacheDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(dataUrl, slug);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function saveOfflineCodexImageMap(images?: Record<string, string>): Promise<void> {
  if (!images || typeof images !== 'object') return;
  registerDynamicFrames(images);
  const entries = Object.entries(images).filter(
    ([k, v]) => Boolean(k) && typeof v === 'string' && v.trim().startsWith('data:image/')
  );
  if (entries.length === 0) return;

  const db = await openImageCacheDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      for (const [rawKey, dataUrl] of entries) {
        const slug = normalizeCodexAssetSlug(rawKey) || rawKey.trim();
        if (slug) {
          store.put(dataUrl.trim(), slug);
        }
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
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
          if (key && typeof val === 'string' && val.startsWith('data:image/')) {
            result[key] = val;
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

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string' && reader.result.startsWith('data:image/')) {
        resolve(reader.result);
      } else {
        reject(new Error('Invalid data URL'));
      }
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function fetchImageSlugAsDataUrl(slug: string, rawUrlHint?: string): Promise<string | null> {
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
    // Ưu tiên phiên bản jsDelivr tương ứng trước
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
      const normalizedBlob =
        blob.type && blob.type.startsWith('image/')
          ? blob
          : new Blob([blob], { type: 'image/webp' });
      const dataUrl = await blobToDataUrl(normalizedBlob);
      if (dataUrl && dataUrl.startsWith('data:image/')) {
        return dataUrl;
      }
    } catch {
      // Thử URL tiếp theo
    }
  }

  return null;
}

const inFlightSlugs = new Set<string>();

/**
 * Quét tất cả các hình ảnh trong các bản ghi Điển tịch (overlays) và tự động tải ngầm
 * các hình ảnh mới từ Cloud về lưu trữ Offline (IndexedDB + Base64 trong bộ nhớ)
 * để những lần mở sau không cần kết nối mạng hay gọi lại GitHub.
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
        if (!rawUrl) continue;

        const slug = normalizeCodexAssetSlug(rawUrl);
        if (!slug) continue;

        // Nếu bản thân blk.url đã là data:image/, lưu luôn vào IndexedDB
        if (rawUrl.startsWith('data:image/')) {
          await saveOfflineCodexImage(slug, rawUrl);
          continue;
        }

        // Bỏ qua 14 ảnh tĩnh có sẵn trong gói cài đặt của ứng dụng
        if (isBuiltinCodexImageSlug(slug)) {
          continue;
        }

        // Bỏ qua nếu đã được lưu Offline dưới dạng data:image/
        const existing = FRAME_BASE64_MAP[slug];
        if (existing && (existing.startsWith('data:image/') || existing.startsWith('/assets/'))) {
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
      const dataUrl = await fetchImageSlugAsDataUrl(slug, rawUrl);
      if (dataUrl) {
        await saveOfflineCodexImage(slug, dataUrl);
        newlyCached[slug] = dataUrl;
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
