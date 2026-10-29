import { RichRecordDocument } from '../types';
import { CODEX_RECORDS } from './codex';

/**
 * Tải nội dung chi tiết (sections & blocks) trực tiếp từ thư mục `/src/data/codex/*.json`.
 */
export const richRecordCatalog: Record<string, RichRecordDocument> = {};

for (const [id, data] of Object.entries(CODEX_RECORDS)) {
  const sections = data.sections || [];
  richRecordCatalog[id] = {
    recordId: data.recordId,
    meta: {
      category: data.typeLabel || 'OFFICIAL RECORD',
      readingMinutes: Math.max(2, sections.length * 2),
      lastUpdatedLabel: `World Data v${data.revision || 2}`,
      canonLabel: 'Official Canon',
      isVerified: true,
    },
    sections,
  };
}
