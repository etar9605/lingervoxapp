/// <reference types="vite/client" />

import {
  RecordCategoryId,
  RecordRelationshipEntry,
  RecordThemes,
  RichRecordSection,
} from '../../types';
import rawCategories from './categories.json';

export type CodexCategoryIconName =
  | 'user'
  | 'mapPin'
  | 'box'
  | 'sparkles'
  | 'book'
  | 'skull'
  | 'users'
  | 'wand'
  | 'swords';

export interface CodexRecordData {
  recordId: string;
  title: string;
  title_en?: string;
  subtitle: string;
  subtitle_en?: string;
  category?: RecordCategoryId;
  categoryName?: string;
  categoryName_en?: string;
  categoryIcon?: CodexCategoryIconName;
  categoryDescription?: string;
  categoryDescription_en?: string;
  typeLabel?: string;
  typeLabel_en?: string;
  aliases?: string[];
  lead?: string;
  lead_en?: string;
  summary?: string;
  summary_en?: string;
  revision?: number;
  relationships?: RecordRelationshipEntry[];
  sections?: RichRecordSection[];
  /** Chủ đề do tác giả gắn: { "primary": ["tinh-tu"], "secondary": [] } */
  themes?: RecordThemes;
  deleted?: boolean;
}

export interface CodexCategoryData {
  id: string;
  name: string;
  iconName: CodexCategoryIconName;
  description: string;
  recordIds: string[];
  hidden?: boolean;
}

export function normalizeCodexCategoryId(raw?: string): string {
  const c = String(raw || '').trim().toLowerCase();
  if (!c) return 'lore';
  switch (c) {
    case 'character':
    case 'characters':
    case 'nhân vật':
    case 'nhan vat':
      return 'characters';
    case 'place':
    case 'places':
    case 'location':
    case 'locations':
    case 'địa điểm':
    case 'dia diem':
    case 'địa danh':
    case 'dia danh':
      return 'places';
    case 'item':
    case 'items':
    case 'artifact':
    case 'artifacts':
    case 'vật phẩm':
    case 'vat pham':
      return 'items';
    case 'faction':
    case 'factions':
    case 'thế lực':
    case 'the luc':
      return 'factions';
    case 'lore':
    case 'tri thức':
    case 'tri thuc':
      return 'lore';
    case 'monster':
    case 'monsters':
    case 'ma vật':
    case 'ma vat':
      return 'monsters';
    case 'race':
    case 'races':
    case 'chủng tộc':
    case 'chung toc':
      return 'races';
    case 'spell':
    case 'spells':
    case 'magic':
    case 'ma thuật':
    case 'ma thuat':
      return 'spells';
    case 'class':
    case 'classes':
    case 'chức nghiệp':
    case 'chuc nghiep':
    case 'lưu phái':
    case 'luu phai':
      return 'classes';
    default:
      return raw!.trim();
  }
}

const codexModules = import.meta.glob('./record_*.json', {
  eager: true,
}) as Record<string, { default?: CodexRecordData } & CodexRecordData>;

export const CODEX_RECORDS: Record<string, CodexRecordData> = {};

for (const [, mod] of Object.entries(codexModules)) {
  const data: CodexRecordData = (mod && mod.default ? mod.default : mod) as CodexRecordData;
  if (data && data.recordId && !data.deleted) {
    CODEX_RECORDS[data.recordId] = {
      ...data,
      category: data.category ? normalizeCodexCategoryId(data.category) : undefined,
    };
  }
}

export const CODEX_CATEGORIES: CodexCategoryData[] = (
  rawCategories as CodexCategoryData[]
).map((cat) => {
  // Include all records in CODEX_RECORDS that belong to this category
  const matchingIds = Object.values(CODEX_RECORDS)
    .filter((r) => normalizeCodexCategoryId(r.category) === cat.id)
    .map((r) => r.recordId);
  const mergedIds = Array.from(
    new Set([
      ...cat.recordIds.filter((id) => {
        const rec = CODEX_RECORDS[id];
        if (!rec) return false;
        if (rec.category && normalizeCodexCategoryId(rec.category) !== cat.id) {
          return false;
        }
        return true;
      }),
      ...matchingIds,
    ])
  );
  return {
    ...cat,
    hidden: cat.hidden ?? (cat.id === 'subclasses' || cat.id === 'subclass'),
    recordIds: mergedIds,
  };
});
