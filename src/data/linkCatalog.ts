import { LinkCandidate } from '../types';
import { CODEX_RECORDS } from './codex';

export const linkCatalog: Record<string, LinkCandidate[]> = {};

for (const [, data] of Object.entries(CODEX_RECORDS)) {
  const candidate: LinkCandidate = {
    id: data.recordId,
    label: data.title,
    type: 'officialRecord',
    subtitle: data.subtitle || '',
  };

  const keys = new Set<string>();
  if (data.title) keys.add(data.title.trim().toLowerCase());
  if (Array.isArray(data.aliases)) {
    for (const a of data.aliases) {
      if (typeof a === 'string' && a.trim()) keys.add(a.trim().toLowerCase());
    }
  }
  const shortSlug = data.recordId.replace(/^record_/, '').replace(/_/g, ' ').toLowerCase();
  keys.add(shortSlug);

  for (const k of keys) {
    if (!linkCatalog[k]) linkCatalog[k] = [];
    if (!linkCatalog[k].some((c) => c.id === candidate.id)) {
      linkCatalog[k].push(candidate);
    }
  }
}
