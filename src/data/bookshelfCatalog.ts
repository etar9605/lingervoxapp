import { BookshelfItem } from '../types';
import { CODEX_RECORDS } from './codex';

export const bookshelfCatalog: Record<string, BookshelfItem> = {};

for (const [id, data] of Object.entries(CODEX_RECORDS)) {
  bookshelfCatalog[id] = {
    id: data.recordId,
    title: data.title,
    subtitle: data.subtitle || '',
    type: 'record',
    route: `/records/${id.replace(/^record_/, '').replace(/_/g, '-')}`,
  };
}

