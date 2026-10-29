import { RecordDocument } from '../types';
import { CODEX_RECORDS, CODEX_CATEGORIES, CodexCategoryData } from './codex';

export type RecordCategoryItem = CodexCategoryData;

/**
 * Toàn bộ nội dung gốc của Điển tịch được lưu tách biệt hoàn toàn trong thư mục `/src/data/codex/*.json`.
 * File này chỉ đóng vai trò cầu nối xuất `recordCatalog` và `recordCategories` cho khung ứng dụng.
 */
export const recordCatalog: Record<string, RecordDocument> = {};

for (const [id, data] of Object.entries(CODEX_RECORDS)) {
  recordCatalog[id] = {
    id: data.recordId,
    title: data.title,
    title_en: data.title_en,
    typeLabel: data.typeLabel || 'OFFICIAL RECORD',
    subtitle: data.subtitle || '',
    subtitle_en: data.subtitle_en,
    aliases: data.aliases || [],
    lead: data.lead || '',
    lead_en: data.lead_en,
    sections: (data.sections || []).map((sec) => ({
      id: sec.id,
      title: sec.title,
      blocks: (sec.blocks || []).map((blk) => {
        if (blk.kind === 'quote') {
          return {
            type: 'quote' as const,
            text: blk.text,
          };
        }
        return {
          type: 'paragraph' as const,
          paragraph: {
            fragments: [
              {
                type: 'text' as const,
                text: 'text' in blk && typeof blk.text === 'string' ? blk.text : '',
              },
            ],
          },
        };
      }),
    })),
  };
}

export const recordCategories: RecordCategoryItem[] = CODEX_CATEGORIES;

export const recordRouteRegistry: Record<string, string> = Object.fromEntries(
  Object.keys(CODEX_RECORDS).map((id) => [
    id,
    `/records/${id.replace(/^record_/, '').replace(/_/g, '-')}`,
  ])
);

export function recordRouteOrIndex(id: string): string {
  return recordRouteRegistry[id] || '/records';
}
