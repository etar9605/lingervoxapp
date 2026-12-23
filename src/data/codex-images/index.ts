/// <reference types="vite/client" />

/**
 * Danh mục hình ảnh minh họa Điển tịch (Codex Record) được phục vụ dưới dạng file tĩnh .webp
 * trong `/public/assets/codex-images/` để trình duyệt chỉ tải khi cần (on-demand lazy loading),
 * giúp loại bỏ ~2.3 MB Base64 khỏi bundle JS khởi động.
 */

const BUILTIN_CODEX_IMAGE_SLUGS = [
  'ao-choang-an-nau',
  'ao-choang-bong-ram',
  'ayinviel',
  'ban-thao-du-phong',
  'ban-tom-tat-gia-kim-thuat',
  'bong-toi-mu-suong',
  'chiet-phien',
  'chuy-thuy-huyen-thiet',
  'con-ngai-gai',
  'kieu-nguyet-lam',
  'ly-luan-thoi-gian-vuong-goc',
  'ngon-nen-tin-hieu',
  'nuoc-mat-than-mua',
  'red-ash-lantern',
  'shadow-stalker',
  'sus-spores',
  'thuyet-the-gioi-ngang',
  'tieu-thuyet-666',
  'trong-thach-anh',
  'vampire',
  'winter-rabbit',
  'zerb-map',
] as const;

// Tổng dung lượng thực tế của 22 file .webp minh họa Điển tịch trong /public/assets/codex-images/
export const CODEX_STATIC_IMAGES_BYTES = 2237830;

export const CODEX_IMAGE_BASE64_MAP: Record<string, string> = {};

function registerSlugAliases(map: Record<string, string>, slug: string, url: string) {
  const hyphenSlug = slug.replace(/_/g, '-');
  const underscoreSlug = slug.replace(/-/g, '_');
  map[hyphenSlug] = url;
  map[underscoreSlug] = url;
  map[`${hyphenSlug}.ts`] = url;
  map[`${underscoreSlug}.ts`] = url;
  map[`${hyphenSlug}.webp`] = url;
  map[`record_${underscoreSlug}`] = url;
}

for (const slug of BUILTIN_CODEX_IMAGE_SLUGS) {
  registerSlugAliases(CODEX_IMAGE_BASE64_MAP, slug, `/assets/codex-images/${slug}.webp`);
}

// Bắt thêm bất kỳ file .ts nào nếu được thêm thủ công sau này
const codexImageModules = import.meta.glob('./*.ts', {
  eager: true,
}) as Record<string, Record<string, unknown>>;

for (const [filePath, mod] of Object.entries(codexImageModules)) {
  if (filePath === './index.ts') continue;
  const fileNameWithExt = filePath.replace(/^\.\//, '');
  const fileKey = fileNameWithExt.replace(/\.ts$/, '');

  let base64Value = '';
  if (mod && typeof mod === 'object') {
    if (typeof mod.default === 'string') {
      base64Value = mod.default;
    } else if (typeof mod.CODEX_IMAGE_BASE64 === 'string') {
      base64Value = mod.CODEX_IMAGE_BASE64;
    } else if (typeof mod.FRAME_BASE64 === 'string') {
      base64Value = mod.FRAME_BASE64;
    }
  }

  if (base64Value) {
    registerSlugAliases(CODEX_IMAGE_BASE64_MAP, fileKey, base64Value);
  }
}

export function normalizeCodexAssetSlug(raw?: string): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith('data:image/') || trimmed.startsWith('blob:')) {
    return '';
  }

  let candidate = trimmed.split('?')[0].split('#')[0];

  // Nếu là URL đầy đủ (GitHub raw, jsDelivr, v.v.), lấy phần tên file cuối cùng
  if (/^https?:\/\//i.test(candidate)) {
    const parts = candidate.split('/').filter(Boolean);
    candidate = parts[parts.length - 1] || '';
  }

  return candidate
    .replace(/^\.\//, '')
    .replace(/^\/+/, '')
    .replace(/^(assets\/)?(codex-images|frames|codex\/images|images|image)\//i, '')
    .replace(/^record_/, '')
    .replace(/\.(ts|webp|png|jpg|jpeg|gif|svg)$/i, '')
    .replace(/_/g, '-')
    .trim();
}

export function isBuiltinCodexImageSlug(slugOrUrl?: string): boolean {
  const slug = normalizeCodexAssetSlug(slugOrUrl);
  if (!slug) return false;
  return (BUILTIN_CODEX_IMAGE_SLUGS as readonly string[]).includes(slug);
}

export function registerDynamicCodexImages(images?: Record<string, string>) {
  if (!images || typeof images !== 'object') return;
  for (const [rawKey, urlOrBase64] of Object.entries(images)) {
    if (!rawKey || typeof urlOrBase64 !== 'string' || !urlOrBase64.trim()) continue;
    const cleanVal = urlOrBase64.trim();
    // Không ghi đè ảnh tĩnh có sẵn trong app bằng URL http từ xa (nhưng cho phép ghi đè bằng data:image/ offline)
    const cleanKey = normalizeCodexAssetSlug(rawKey);
    if (
      cleanKey &&
      isBuiltinCodexImageSlug(cleanKey) &&
      /^https?:\/\//i.test(cleanVal)
    ) {
      continue;
    }
    CODEX_IMAGE_BASE64_MAP[rawKey.trim()] = cleanVal;
    if (cleanKey) {
      registerSlugAliases(CODEX_IMAGE_BASE64_MAP, cleanKey, cleanVal);
    }
  }
}

export function getCodexImageUrl(nameOrUrl?: string): string {
  if (!nameOrUrl) return '';
  const trimmed = nameOrUrl.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('data:image/') || trimmed.startsWith('blob:')) {
    return trimmed;
  }
  const normalizedKey = normalizeCodexAssetSlug(trimmed);
  if (CODEX_IMAGE_BASE64_MAP[trimmed]) return CODEX_IMAGE_BASE64_MAP[trimmed];
  if (normalizedKey && CODEX_IMAGE_BASE64_MAP[normalizedKey]) {
    return CODEX_IMAGE_BASE64_MAP[normalizedKey];
  }
  return '';
}

