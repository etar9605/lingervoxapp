import { RecordThemes } from '../types';

/**
 * Chủ đề của điển tịch do tác giả gắn tay trong dữ liệu (không đoán bằng từ khóa).
 *
 * Trong file điển tịch (src/data/codex/record_*.json) hoặc payload bản cập nhật thế giới:
 *   "themes": { "primary": ["tinh-tu"], "secondary": [] }
 *   - primary   = chủ đề chính → tính 1 điểm cho thành tựu theo chủ đề
 *   - secondary = chủ đề phụ   → tính 0,5 điểm
 */

/** Chủ đề Sao / Tinh tú (thành tựu Kẻ Dệt Ánh Sao). */
export const THEME_STAR = 'tinh-tu';

function normalizeIdList(raw: unknown): string[] {
  const list = Array.isArray(raw) ? raw : typeof raw === 'string' ? raw.split(',') : [];
  return Array.from(
    new Set(
      list
        .map((x) => String(x || '').trim().toLowerCase())
        .filter(Boolean)
    )
  );
}

/** Chuẩn hoá trường `themes` từ dữ liệu thô. Trả về undefined nếu không có chủ đề nào. */
export function normalizeRecordThemes(raw: unknown): RecordThemes | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const primary = normalizeIdList(obj.primary);
  const secondary = normalizeIdList(obj.secondary).filter((t) => !primary.includes(t));
  if (primary.length === 0 && secondary.length === 0) return undefined;
  return {
    ...(primary.length ? { primary } : {}),
    ...(secondary.length ? { secondary } : {}),
  };
}

/** Điểm của một điển tịch cho một chủ đề: chính = 1, phụ = 0,5, không có = 0. */
export function themeWeight(themes: RecordThemes | undefined, themeId: string): number {
  if (!themes) return 0;
  const id = themeId.toLowerCase();
  if (themes.primary?.includes(id)) return 1;
  if (themes.secondary?.includes(id)) return 0.5;
  return 0;
}
