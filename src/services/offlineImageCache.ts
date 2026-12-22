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
import {
  clearCodexImageMissing,
  isCodexImageKnownMissing,
  markCodexImageMissing,
} from '../utils/missingImageCache';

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

type ImageFetchStatus = 'ok' | 'missing' | 'network';

async function tryFetchImage(url: string): Promise<{ status: ImageFetchStatus; blob?: Blob }> {
  try {
    const res = await fetch(url, { mode: 'cors', cache: 'force-cache' });
    if (!res.ok) return { status: 'missing' };
    const contentType = res.headers.get('content-type') || '';
    if (contentType && !contentType.startsWith('image/') && !contentType.includes('octet-stream')) {
      return { status: 'missing' };
    }
    const blob = await res.blob();
    if (!blob || blob.size < 64) return { status: 'missing' };
    return {
      status: 'ok',
      blob:
        blob.type && blob.type.startsWith('image/') ? blob : new Blob([blob], { type: 'image/webp' }),
    };
  } catch {
    // Lỗi mạng, bị chặn, hoặc bị CORS từ chối
    return { status: 'network' };
  }
}

/**
 * Tải ảnh về để lưu Offline.
 * - Ảnh có URL đầy đủ ở máy chủ ngoài (vd. etarbox.onrender.com): chỉ thử đúng URL đó, KHÔNG đoán tên
 *   trong kho codex-data-lingervox (trước đây sinh ~16 lỗi 404 mỗi ảnh mỗi lần mở app).
 * - Ảnh trong kho codex-data-lingervox: thử jsDelivr trước; chỉ thử GitHub Raw khi jsDelivr bị lỗi mạng
 *   (bị chặn), không thử lại khi jsDelivr đã trả lời rõ ràng là "không có".
 * `definitelyMissing` = đã xác nhận không tải được, để ghi nhớ và không thử lại trong 12 giờ.
 */
async function fetchImageSlugAsBlob(
  slug: string,
  rawUrlHint?: string
): Promise<{ blob: Blob | null; definitelyMissing: boolean }> {
  const hint = (rawUrlHint || '').trim();
  const isHttpHint = /^https?:\/\//i.test(hint);

  if (isHttpHint && !hint.includes('codex-data-lingervox')) {
    const external = await tryFetchImage(hint);
    if (external.status === 'ok' && external.blob) {
      return { blob: external.blob, definitelyMissing: false };
    }
    // 'network' ở đây thường là máy chủ không cho phép CORS: ảnh vẫn hiển thị online bằng <img>,
    // chỉ là không lưu Offline được. Ghi nhớ để không thử lại liên tục.
    return { blob: null, definitelyMissing: true };
  }

  const hyphenSlug = slug.replace(/_/g, '-');
  const underscoreSlug = slug.replace(/-/g, '_');
  const exts = ['webp', 'png', 'jpg', 'jpeg'];
  const fileNames: string[] = [];

  if (isHttpHint && hint.includes('/image/')) {
    const filePart = hint.split('/image/').pop()?.split('?')[0];
    if (filePart) fileNames.push(filePart);
  }
  for (const s of Array.from(new Set([hyphenSlug, underscoreSlug]))) {
    for (const ext of exts) {
      const name = `${s}.${ext}`;
      if (!fileNames.includes(name)) fileNames.push(name);
    }
  }

  let jsDelivrNetworkFailure = false;
  for (const name of fileNames) {
    const r = await tryFetchImage(`${REMOTE_CODEX_JSDELIVR_BASE_URL}/${name}`);
    if (r.status === 'ok' && r.blob) return { blob: r.blob, definitelyMissing: false };
    if (r.status === 'network') jsDelivrNetworkFailure = true;
  }

  if (!jsDelivrNetworkFailure) {
    return { blob: null, definitelyMissing: true };
  }

  let rawNetworkFailure = false;
  for (const name of fileNames) {
    const r = await tryFetchImage(`${REMOTE_CODEX_IMAGE_BASE_URL}/${name}`);
    if (r.status === 'ok' && r.blob) return { blob: r.blob, definitelyMissing: false };
    if (r.status === 'network') rawNetworkFailure = true;
  }

  return { blob: null, definitelyMissing: !rawNetworkFailure };
}

const inFlightSlugs = new Set<string>();

/**
 * Quét tất cả các hình ảnh trong các bản ghi Điển tịch (overlays) và tự động tải ngầm
 * các file ảnh (.webp) mới từ Cloud về lưu trữ nhị phân nguyên bản (Blob) trong IndexedDB
 * để những lần mở sau đọc trực tiếp từ bộ nhớ máy mà không bị phình dung lượng do Base64.
 */
export async function cacheRemoteCodexImagesInBackground(
  overlays?: Record<string, WorldRecordPayload>,
  onNewImagesCached?: (cachedMap: Record<string, string>) => void,
  extraImageUrls: string[] = []
): Promise<number> {

  const toFetch = new Map<string, string>();

  // Ảnh ngoài điển tịch (dấu sách) đi chung một lối lọc và tải
  const extra = { sections: [{ blocks: extraImageUrls.map((url) => ({ kind: 'image', url })) }] };

  for (const record of [...Object.values(overlays || {}), extra as unknown as WorldRecordPayload]) {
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

        // Bỏ qua ảnh vừa xác nhận không có trên kho online (thử lại sau 12 giờ)
        if (isCodexImageKnownMissing(slug)) {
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
      const { blob, definitelyMissing } = await fetchImageSlugAsBlob(slug, rawUrl);
      if (!blob && definitelyMissing) {
        markCodexImageMissing(slug);
      }
      if (blob) {
        clearCodexImageMissing(slug);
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
