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

/**
 * Truy xuất đường dẫn hình ảnh tĩnh (.webp) hoặc chuỗi Data URL của khung đại diện / minh họa Điển tịch.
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
    .replace(/^(assets\/)?(codex-images|frames|codex\/images|images)\//i, '')
    .replace(/^record_/, '')
    .replace(/\.(ts|png|jpg|jpeg|webp|svg)$/i, '')
    .replace(/_/g, '-');
  const withoutFramePrefix = normalizedKey.replace(/^frame-/, '');
  if (FRAME_BASE64_MAP[trimmed]) return FRAME_BASE64_MAP[trimmed];
  if (FRAME_BASE64_MAP[normalizedKey]) return FRAME_BASE64_MAP[normalizedKey];
  if (FRAME_BASE64_MAP[withoutFramePrefix]) return FRAME_BASE64_MAP[withoutFramePrefix];

  if (!trimmed.startsWith('/') && !/\.(png|jpg|jpeg|webp|gif|svg)(\?.*)?$/i.test(trimmed)) {
    return '';
  }
  return trimmed;
}
