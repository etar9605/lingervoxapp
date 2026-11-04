/// <reference types="vite/client" />

/**
 * Danh mục khung đại diện, nền thẻ danh tính và biểu tượng ứng dụng
 * được phục vụ từ `/public/assets/frames/*.webp` theo cơ chế tải khi cần (on-demand).
 */

import {
  CODEX_IMAGE_BASE64_MAP,
  CODEX_STATIC_IMAGES_BYTES,
  getCodexImageUrl,
  registerDynamicCodexImages,
} from '../codex-images';

const BUILTIN_FRAME_SLUGS = [
  'bg-deity-card',
  'huyet-nguyet-phong-quang',
  'ke-det-anh-sao',
  'logoapp',
] as const;

// Tổng dung lượng các file .webp trong /public/assets/frames/ + /public/assets/codex-images/
export const STATIC_ASSET_TOTAL_BYTES = CODEX_STATIC_IMAGES_BYTES + 113044;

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
    const cleanKey = rawKey
      .trim()
      .replace(/^\.\//, '')
      .replace(/^\/+/, '')
      .replace(/^(assets\/)?(codex-images|frames|codex\/images|images)\//i, '')
      .replace(/^record_/, '')
      .replace(/\.(ts|webp|png|jpg|jpeg|svg)$/i, '')
      .replace(/_/g, '-');
    const cleanVal = urlOrBase64.trim();
    FRAME_BASE64_MAP[rawKey.trim()] = cleanVal;
    registerFrameAliases(cleanKey, cleanVal);
  }
}

export const REMOTE_CODEX_IMAGE_BASE_URL =
  'https://raw.githubusercontent.com/etar9605/codex-data-lingervox/main/image';

/**
 * Truy xuất đường dẫn hình ảnh tĩnh (.webp), URL GitHub Cloud (`image/`), hoặc chuỗi Data URL của khung đại diện / minh họa Điển tịch.
 */
export function getFrameUrl(nameOrUrl?: string): string {
  if (!nameOrUrl) return '';
  const trimmed = nameOrUrl.trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('blob:')
  ) {
    return trimmed;
  }
  const codexImg = getCodexImageUrl(trimmed);
  if (codexImg) return codexImg;

  const normalizedKey = trimmed
    .replace(/^\.\//, '')
    .replace(/^\/+/, '')
    .replace(/^(assets\/)?(codex-images|frames|codex\/images|images|image)\//i, '')
    .replace(/^record_/, '')
    .replace(/\.(ts|png|jpg|jpeg|webp|svg)$/i, '')
    .replace(/_/g, '-');
  const withoutFramePrefix = normalizedKey.replace(/^frame-/, '');
  if (FRAME_BASE64_MAP[trimmed]) return FRAME_BASE64_MAP[trimmed];
  if (FRAME_BASE64_MAP[normalizedKey]) return FRAME_BASE64_MAP[normalizedKey];
  if (FRAME_BASE64_MAP[withoutFramePrefix]) return FRAME_BASE64_MAP[withoutFramePrefix];

  if (trimmed.startsWith('/')) {
    return trimmed;
  }

  // Fallback sang thư mục `image/` trên repo GitHub codex-data-lingervox cho mọi ảnh mới thêm
  const cleanFile = trimmed
    .replace(/^\.\//, '')
    .replace(/^\/+/, '')
    .replace(/^(assets\/)?(codex-images|frames|codex\/images|images|image)\//i, '')
    .replace(/^record_/, '');

  if (!cleanFile) return '';

  if (/\.(png|jpg|jpeg|webp|gif|svg)(\?.*)?$/i.test(cleanFile)) {
    return `${REMOTE_CODEX_IMAGE_BASE_URL}/${cleanFile}`;
  }

  return `${REMOTE_CODEX_IMAGE_BASE_URL}/${cleanFile.replace(/_/g, '-')}.webp`;
}

/**
 * Tự động thử các định dạng ảnh phổ biến (.webp, .png, .jpg, .jpeg) và kiểu gạch ngang/gạch dưới (- / _)
 * trong thư mục `image/` trên GitHub nếu người dùng chỉ khai báo tên ngắn gọn `"url": "ten-anh"` trong JSON.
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
  if (!currentSrc.includes('/etar9605/codex-data-lingervox/')) {
    onFinalFailure?.();
    return;
  }

  const filePart = currentSrc
    .split('/image/')
    .pop()
    ?.split('?')[0]
    ?.replace(/\.(webp|png|jpg|jpeg|gif|svg)$/i, '');

  if (!filePart) {
    onFinalFailure?.();
    return;
  }

  const hyphenSlug = filePart.replace(/_/g, '-');
  const underscoreSlug = filePart.replace(/-/g, '_');
  const exts = ['webp', 'png', 'jpg', 'jpeg'];
  const candidates: string[] = [];

  for (const slug of Array.from(new Set([hyphenSlug, underscoreSlug]))) {
    for (const ext of exts) {
      const url = `${REMOTE_CODEX_IMAGE_BASE_URL}/${slug}.${ext}`;
      if (url !== currentSrc) {
        candidates.push(url);
      }
    }
  }

  const triedIdx = parseInt(imgEl.dataset.fallbackIdx || '0', 10);
  if (triedIdx < candidates.length) {
    imgEl.dataset.fallbackIdx = String(triedIdx + 1);
    imgEl.src = candidates[triedIdx];
  } else {
    onFinalFailure?.();
  }
}

