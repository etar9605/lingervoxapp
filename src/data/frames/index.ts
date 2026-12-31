/// <reference types="vite/client" />

/**
 * Danh mục khung đại diện, nền thẻ danh tính và biểu tượng ứng dụng
 * được phục vụ từ `/public/assets/frames/*.webp` theo cơ chế tải khi cần (on-demand).
 */

import {
  CODEX_IMAGE_BASE64_MAP,
  CODEX_STATIC_IMAGES_BYTES,
  getCodexImageUrl,
  isBuiltinCodexImageSlug,
  normalizeCodexAssetSlug,
  registerDynamicCodexImages,
} from '../codex-images';
import { isCodexImageKnownMissing, markCodexImageMissing } from '../../utils/missingImageCache';

const BUILTIN_FRAME_SLUGS = [
  'bg-deity-card',
  'huyet-nguyet-phong-quang',
  'ke-det-anh-sao',
  'logoapp',
] as const;

// Tổng dung lượng các file .webp trong /public/assets/frames/ + /public/assets/codex-images/
export const STATIC_ASSET_TOTAL_BYTES = CODEX_STATIC_IMAGES_BYTES + 145278;

export const FRAME_BASE64_MAP: Record<string, string> = {
  ...CODEX_IMAGE_BASE64_MAP,
};

function registerFrameAliases(slug: string, url: string) {
  const hyphenSlug = slug.replace(/_/g, '-');
  const underscoreSlug = slug.replace(/-/g, '_');
  FRAME_BASE64_MAP[hyphenSlug] = url;
  FRAME_BASE64_MAP[underscoreSlug] = url;
  FRAME_BASE64_MAP[`${hyphenSlug}.ts`] = url;
  FRAME_BASE64_MAP[`${hyphenSlug}.webp`] = url;
  FRAME_BASE64_MAP[`frame-${hyphenSlug}`] = url;
  FRAME_BASE64_MAP[`record_${underscoreSlug}`] = url;

  if (hyphenSlug === 'huyet-nguyet-phong-quang' || hyphenSlug === 'huyet-nguyet-ma-than') {
    FRAME_BASE64_MAP['huyet-nguyet-phong-quang'] = url;
    FRAME_BASE64_MAP['frame-huyet-nguyet-phong-quang'] = url;
    FRAME_BASE64_MAP['huyet-nguyet-ma-than'] = url;
    FRAME_BASE64_MAP['frame-huyet-nguyet-ma-than'] = url;
    FRAME_BASE64_MAP['ach-h55zbc4'] = url;
    FRAME_BASE64_MAP['ach_h55zbc4'] = url;
  }
}

for (const slug of BUILTIN_FRAME_SLUGS) {
  registerFrameAliases(slug, `/assets/frames/${slug}.webp`);
}

const frameModules = import.meta.glob('./*.ts', {
  eager: true,
}) as Record<string, Record<string, unknown>>;

for (const [filePath, mod] of Object.entries(frameModules)) {
  if (filePath === './index.ts') continue;
  const fileNameWithExt = filePath.replace(/^\.\//, '');
  const fileKey = fileNameWithExt.replace(/\.ts$/, '');

  let base64Value = '';
  if (mod && typeof mod === 'object') {
    if (typeof mod.default === 'string') {
      base64Value = mod.default;
    } else if (typeof mod.FRAME_BASE64 === 'string') {
      base64Value = mod.FRAME_BASE64;
    } else if (typeof mod.CODEX_IMAGE_BASE64 === 'string') {
      base64Value = mod.CODEX_IMAGE_BASE64;
    }
  }

  if (base64Value) {
    registerFrameAliases(fileKey, base64Value);
  }
}

export function registerDynamicFrames(frames?: Record<string, string>) {
  if (!frames || typeof frames !== 'object') return;
  registerDynamicCodexImages(frames);
  for (const [rawKey, urlOrBase64] of Object.entries(frames)) {
    if (!rawKey || typeof urlOrBase64 !== 'string' || !urlOrBase64.trim()) continue;
    const cleanVal = urlOrBase64.trim();
    const cleanKey = normalizeCodexAssetSlug(rawKey);
    if (
      cleanKey &&
      (isBuiltinCodexImageSlug(cleanKey) ||
        (BUILTIN_FRAME_SLUGS as readonly string[]).includes(cleanKey)) &&
      /^https?:\/\//i.test(cleanVal)
    ) {
      continue;
    }
    FRAME_BASE64_MAP[rawKey.trim()] = cleanVal;
    if (cleanKey) {
      registerFrameAliases(cleanKey, cleanVal);
    }
  }
}

// Nhánh dữ liệu, xem CODEX_REF trong services/storage.ts.
const CODEX_REF: string = import.meta.env.VITE_CODEX_REF || 'main';
export const REMOTE_CODEX_JSDELIVR_BASE_URL = `https://cdn.jsdelivr.net/gh/etar9605/codex-data-lingervox@${CODEX_REF}/image`;
export const REMOTE_CODEX_IMAGE_BASE_URL = `https://raw.githubusercontent.com/etar9605/codex-data-lingervox/${CODEX_REF}/image`;

/**
 * Truy xuất đường dẫn hình ảnh tĩnh (.webp), bộ nhớ đệm Offline (Base64/IndexedDB), hoặc URL Cloud (`image/`).
 * Luôn ưu tiên ảnh tĩnh có sẵn trong ứng dụng và bộ nhớ đệm Offline trước khi gọi ra mạng!
 */
export function getFrameUrl(nameOrUrl?: string): string {
  if (!nameOrUrl) return '';
  const trimmed = nameOrUrl.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('data:image/') || trimmed.startsWith('blob:')) {
    return trimmed;
  }

  // 1. Ưu tiên kiểm tra ảnh tĩnh có sẵn trong ứng dụng hoặc ảnh đã lưu Offline (Base64)
  // ngay cả khi trong JSON là đường dẫn đầy đủ https://raw.githubusercontent.com/...
  const codexImg = getCodexImageUrl(trimmed);
  if (codexImg && !/^https?:\/\//i.test(codexImg)) {
    return codexImg;
  }

  const normalizedKey = normalizeCodexAssetSlug(trimmed);
  const withoutFramePrefix = normalizedKey.replace(/^frame-/, '');
  if (FRAME_BASE64_MAP[trimmed] && !/^https?:\/\//i.test(FRAME_BASE64_MAP[trimmed])) {
    return FRAME_BASE64_MAP[trimmed];
  }
  if (normalizedKey && FRAME_BASE64_MAP[normalizedKey] && !/^https?:\/\//i.test(FRAME_BASE64_MAP[normalizedKey])) {
    return FRAME_BASE64_MAP[normalizedKey];
  }
  if (withoutFramePrefix && FRAME_BASE64_MAP[withoutFramePrefix] && !/^https?:\/\//i.test(FRAME_BASE64_MAP[withoutFramePrefix])) {
    return FRAME_BASE64_MAP[withoutFramePrefix];
  }

  // 2. Đường dẫn nội bộ bắt đầu bằng `/`
  if (trimmed.startsWith('/')) {
    return trimmed;
  }

  // 3. Nếu là URL bên ngoài không phải của repo codex-data-lingervox thì giữ nguyên
  if (
    (trimmed.startsWith('http://') || trimmed.startsWith('https://')) &&
    !trimmed.includes('codex-data-lingervox')
  ) {
    return trimmed;
  }

  // 4. Với ảnh mới từ repo codex-data-lingervox (hoặc mã tên ảnh ngắn gọn),
  // ưu tiên CDN jsDelivr để tránh lỗi chặn mạng raw.githubusercontent.com
  let fileWithExt = '';
  if (trimmed.includes('/image/')) {
    fileWithExt = trimmed.split('/image/').pop()?.split('?')[0] || '';
  } else {
    fileWithExt = trimmed
      .replace(/^\.\//, '')
      .replace(/^\/+/, '')
      .replace(/^(assets\/)?(codex-images|frames|codex\/images|images|image)\//i, '')
      .replace(/^record_/, '');
  }

  if (!fileWithExt) return '';

  if (/\.(png|jpg|jpeg|webp|gif|svg)$/i.test(fileWithExt)) {
    return `${REMOTE_CODEX_JSDELIVR_BASE_URL}/${fileWithExt}`;
  }

  return `${REMOTE_CODEX_JSDELIVR_BASE_URL}/${fileWithExt.replace(/_/g, '-')}.webp`;
}

/**
 * Tự động thử luân phiên qua cả CDN jsDelivr, GitHub Raw, ảnh nội bộ `/assets/codex-images/`,
 * cùng các định dạng (.webp, .png, .jpg, .jpeg) và kiểu gạch ngang/gạch dưới (- / _).
 */
export function handleCodexImageError(
  imgEl: HTMLImageElement | null,
  onFinalFailure?: () => void
): void {
  if (!imgEl) {
    onFinalFailure?.();
    return;
  }
  const currentSrc = imgEl.getAttribute('src') || '';
  const slug = normalizeCodexAssetSlug(currentSrc);
  if (!slug) {
    onFinalFailure?.();
    return;
  }

  // Nếu trong lúc đó ảnh đã được tải ngầm vào bộ nhớ Offline (Blob URL) thì dùng luôn
  if (
    FRAME_BASE64_MAP[slug] &&
    (FRAME_BASE64_MAP[slug].startsWith('blob:') ||
      FRAME_BASE64_MAP[slug].startsWith('data:image/'))
  ) {
    if (currentSrc !== FRAME_BASE64_MAP[slug]) {
      imgEl.src = FRAME_BASE64_MAP[slug];
      return;
    }
  }

  const hyphenSlug = slug.replace(/_/g, '-');
  const underscoreSlug = slug.replace(/-/g, '_');
  const exts = ['webp', 'png', 'jpg', 'jpeg'];
  const bases = [REMOTE_CODEX_JSDELIVR_BASE_URL, REMOTE_CODEX_IMAGE_BASE_URL];
  const candidates: string[] = [
    `/assets/codex-images/${hyphenSlug}.webp`,
  ];

  // Ảnh đã xác nhận không có trên kho online → chỉ thử ảnh nội bộ, không đoán thêm ~16 đường dẫn
  const knownMissing = isCodexImageKnownMissing(slug);

  for (const base of knownMissing ? [] : bases) {
    for (const s of Array.from(new Set([hyphenSlug, underscoreSlug]))) {
      for (const ext of exts) {
        const url = `${base}/${s}.${ext}`;
        if (!candidates.includes(url)) {
          candidates.push(url);
        }
      }
    }
  }

  const filteredCandidates = candidates.filter((u) => u !== currentSrc);
  const triedIdx = parseInt(imgEl.dataset.fallbackIdx || '0', 10);
  if (triedIdx < filteredCandidates.length) {
    imgEl.dataset.fallbackIdx = String(triedIdx + 1);
    imgEl.src = filteredCandidates[triedIdx];
  } else {
    // Đã thử hết mà vẫn lỗi trong khi đang có mạng → ghi nhớ để lần sau không thử lại (12 giờ)
    if (!knownMissing && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
      markCodexImageMissing(slug);
    }
    onFinalFailure?.();
  }
}


