import {
  RecordRelationshipEntry,
  WorldRecordPayload,
} from '../types';
import { recordCatalog } from '../data/recordCatalog';
import { richRecordCatalog } from '../data/richRecordCatalog';
import { CODEX_RECORDS } from '../data/codex';

/**
 * Creates a whole-word / whole-phrase boundary regex supporting Vietnamese Unicode letters.
 * Handles single words and multi-word phrases (e.g. "Chúa Tể Dối Trá", "Ayinviel").
 * Prevents matching subwords (e.g. strictly prevents "Ayin" matching inside "Ayinviel", or "Fan" inside "Fantasy").
 */
export function createWholeWordRegex(term: string, flags = 'iu'): RegExp {
  const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const clean = (term || '').trim();
  if (!clean) return /$^/;
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length === 0) return /$^/;
  const pattern = words.map(escapeRegExp).join('\\s+');
  return new RegExp(`(?<![\\p{L}\\p{N}_])${pattern}(?![\\p{L}\\p{N}_])`, flags);
}

/**
 * Determines whether a candidate term/alias is a strict sub-word, incomplete prefix,
 * or fragment of the record title that would lead to confusing partial-word proposals.
 * Example: "Ayin" inside "Ayinviel" -> true (rejected, user requires complete word matching).
 * "Dòng Hội Huy" inside "Stream of Emblem (Dòng Hội Huy)" -> false (allowed, full alternative name).
 */
export function isSubwordOfTitle(term: string, title: string): boolean {
  const cleanTerm = term.trim().toLowerCase();
  const cleanTitle = title.trim().toLowerCase();
  if (!cleanTerm || !cleanTitle) return false;
  if (cleanTerm === cleanTitle) return false;

  // Title with alternative names in parentheses: e.g. "Stream of Emblem (Dòng Hội Huy)"
  const parenMatch = cleanTitle.match(/^([^(]+)\(([^)]+)\)$/);
  if (parenMatch) {
    const outer = parenMatch[1].trim().toLowerCase();
    const inner = parenMatch[2].trim().toLowerCase();
    if (cleanTerm === outer || cleanTerm === inner) {
      return false; // Allowed alternative full title
    }
  }

  // 1. Check if term is a strict sub-phrase of title words
  // e.g. "tro đỏ" inside "tháp tro đỏ" or "phù thủy tro đỏ"
  const titleWords = cleanTitle.split(/[\s()·,./-]+/).filter(Boolean);
  const termWords = cleanTerm.split(/[\s()·,./-]+/).filter(Boolean);

  if (termWords.length > 0 && termWords.length < titleWords.length) {
    for (let i = 0; i <= titleWords.length - termWords.length; i++) {
      let match = true;
      for (let j = 0; j < termWords.length; j++) {
        if (titleWords[i + j] !== termWords[j]) {
          match = false;
          break;
        }
      }
      if (match) {
        return true; // Term is a strict sub-phrase of the title!
      }
    }
  }

  // 2. If term is a strict substring/prefix of ANY single word in the title (e.g. "ayin" in "ayinviel")
  for (const w of titleWords) {
    if (w !== cleanTerm && w.includes(cleanTerm)) {
      return true;
    }
  }

  // 3. If term is a single short word (<= 4 chars) and title contains multiple words and includes it
  if (!cleanTerm.includes(' ') && cleanTerm.length <= 4 && cleanTitle.includes(cleanTerm)) {
    return true;
  }

  return false;
}

/**
 * Curated relationships loaded dynamically from official codex records.
 */
export const BASE_RECORD_RELATIONSHIPS: Record<string, RecordRelationshipEntry[]> = {};
for (const [id, rec] of Object.entries(CODEX_RECORDS)) {
  if (Array.isArray(rec.relationships) && rec.relationships.length > 0) {
    BASE_RECORD_RELATIONSHIPS[id] = rec.relationships;
  }
}

/**
 * Finds a matching recordId by character/record name or alias (case-insensitive)
 */
export function findRecordIdByName(
  name: string,
  worldOverlayRecords: Record<string, WorldRecordPayload> = {}
): string | null {
  const clean = (name || '').trim().toLowerCase();
  if (!clean) return null;

  for (const rec of Object.values(recordCatalog)) {
    const ov = worldOverlayRecords[rec.id];
    const title = (ov?.title || rec.title || '').trim().toLowerCase();
    if (title === clean) return rec.id;
    const aliases = [...(rec.aliases || []), ...(ov?.aliases || [])].map((a) =>
      a.trim().toLowerCase()
    );
    if (aliases.includes(clean)) return rec.id;
  }

  for (const ov of Object.values(worldOverlayRecords)) {
    if ((ov.title || '').trim().toLowerCase() === clean) return ov.recordId;
    const aliases = (ov.aliases || []).map((a) => a.trim().toLowerCase());
    if (aliases.includes(clean)) return ov.recordId;
  }

  return null;
}

/**
 * Resolves the display title, subtitle, and existence of a target recordId (or name fallback)
 */
export function resolveRecordTargetMeta(
  targetId: string,
  worldOverlayRecords: Record<string, WorldRecordPayload>,
  fallbackName?: string
): {
  id: string;
  title: string;
  subtitle: string;
  exists: boolean;
} {
  let resolvedId = (targetId || '').trim();
  if ((!resolvedId || (!worldOverlayRecords[resolvedId] && !recordCatalog[resolvedId])) && fallbackName) {
    const matchedByName = findRecordIdByName(fallbackName, worldOverlayRecords);
    if (matchedByName) {
      resolvedId = matchedByName;
    }
  }

  const ov = worldOverlayRecords[resolvedId];
  const base = recordCatalog[resolvedId];
  if (ov || base) {
    return {
      id: resolvedId,
      title: ov?.title || base?.title || fallbackName || resolvedId,
      subtitle: ov?.subtitle || base?.subtitle || ov?.typeLabel || base?.typeLabel || 'Điển tịch',
      exists: true,
    };
  }
  return {
    id: resolvedId || `record_${(fallbackName || 'unknown').toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
    title: fallbackName || resolvedId.replace(/^record_/, '').replace(/_/g, ' '),
    subtitle: 'Điển tịch liên kết',
    exists: false,
  };
}

/**
 * Resolves all relationships for a given recordId, merging:
 * 1. Top-level `overlay.relationships` from JSON World Updates
 * 2. Section blocks `{ kind: 'relationships', items: [...] }` in overlay or richRecordCatalog
 * 3. Base recordCatalog `{ type: 'relationships' }` and `BASE_RECORD_RELATIONSHIPS`
 * 4. Reverse/bidirectional relationships from other records in `worldOverlayRecords`
 */
export function resolveRelationshipsForRecord(
  recordId: string,
  worldOverlayRecords: Record<string, WorldRecordPayload>
): RecordRelationshipEntry[] {
  const map = new Map<string, RecordRelationshipEntry>();

  const addEntry = (entry: RecordRelationshipEntry) => {
    if (!entry || (!entry.targetId && !entry.name)) return;
    const meta = resolveRecordTargetMeta(entry.targetId, worldOverlayRecords, entry.name);
    if (meta.id === recordId) return;
    const key = meta.id || entry.name.toLowerCase();
    map.set(key, {
      targetId: meta.id,
      name: entry.name || meta.title,
      relation: entry.relation || 'Liên kết',
      detail: entry.detail,
      subtitle: entry.subtitle || (meta.exists ? meta.subtitle : undefined),
    });
  };

  const overlay = worldOverlayRecords[recordId];
  const hasExplicitOverlayRels =
    Boolean(overlay?.relationships && overlay.relationships.length > 0) ||
    Boolean(
      overlay?.sections?.some((s) =>
        (s.blocks || []).some((b) => b.kind === 'relationships' && b.items?.length > 0)
      )
    );

  if (!hasExplicitOverlayRels) {
    // 1. Base curated relationships
    const baseCurated = BASE_RECORD_RELATIONSHIPS[recordId] || [];
    for (const item of baseCurated) {
      addEntry(item);
    }

    // 2. Base recordCatalog relationships block
    const baseRec = recordCatalog[recordId];
    if (baseRec?.sections) {
      for (const sec of baseRec.sections) {
        for (const blk of sec.blocks || []) {
          if (blk.type === 'relationships' && Array.isArray(blk.items)) {
            for (const it of blk.items) {
              addEntry({
                targetId: it.target.id,
                name: it.target.title,
                relation: it.relationship,
                detail: it.detail || it.target.summary,
                subtitle: it.target.typeLabel,
              });
            }
          }
        }
      }
    }

    // 3. Base richRecordCatalog relationships block
    const baseRich = richRecordCatalog[recordId];
    if (baseRich?.sections) {
      for (const sec of baseRich.sections) {
        for (const blk of sec.blocks || []) {
          if (blk.kind === 'relationships' && Array.isArray(blk.items)) {
            for (const it of blk.items) {
              addEntry(it);
            }
          }
        }
      }
    }

    // 3b. Top-level relationships from canonical CODEX_RECORDS JSON files
    const codexData = CODEX_RECORDS[recordId];
    if (codexData?.relationships && Array.isArray(codexData.relationships)) {
      for (const it of codexData.relationships) {
        addEntry(it);
      }
    }
  }

  // 4. Overlay section relationships blocks
  if (overlay?.sections) {
    for (const sec of overlay.sections) {
      for (const blk of sec.blocks || []) {
        if (blk.kind === 'relationships' && Array.isArray(blk.items)) {
          for (const it of blk.items) {
            addEntry(it);
          }
        }
      }
    }
  }

  // 5. Top-level overlay.relationships from JSON World Update
  if (overlay?.relationships && Array.isArray(overlay.relationships)) {
    for (const it of overlay.relationships) {
      addEntry(it);
    }
  }

  return Array.from(map.values());
}

export interface LinkableRecordTerm {
  recordId: string;
  title: string;
  subtitle: string;
  term: string;
}

/**
 * Builds an array of terms for automated recognition of known records inside text paragraphs,
 * sorted longest-first so multi-word names match accurately.
 * Automatically links when text shares a common word or phrase matching another record's title or alias.
 */
export function buildLinkableRecordTerms(
  worldOverlayRecords: Record<string, WorldRecordPayload> = {},
  excludeRecordId?: string
): LinkableRecordTerm[] {
  const terms: LinkableRecordTerm[] = [];
  const seen = new Set<string>();

  const registerCandidate = (
    recordId: string,
    title: string,
    subtitle: string,
    term: string
  ) => {
    if (!recordId || recordId === excludeRecordId) return;
    const cleanTerm = term.trim();
    if (cleanTerm.length < 2) return;
    const lower = cleanTerm.toLowerCase();
    if (seen.has(lower)) return;

    seen.add(lower);
    terms.push({
      recordId,
      title,
      subtitle,
      term: cleanTerm,
    });
  };

  const registerRecord = (
    recordId: string,
    title: string,
    subtitle: string,
    aliases: string[] = []
  ) => {
    if (!recordId || recordId === excludeRecordId) return;
    const cleanTitle = (title || '').trim();
    if (cleanTitle.length >= 2) {
      registerCandidate(recordId, cleanTitle, subtitle, cleanTitle);

      // If title has parentheses, e.g. "Stream of Emblem (Dòng Hội Huy)"
      const parenMatch = cleanTitle.match(/^([^(]+)\(([^)]+)\)$/);
      if (parenMatch) {
        const outer = parenMatch[1].trim();
        const inner = parenMatch[2].trim();
        if (outer.length >= 2) registerCandidate(recordId, cleanTitle, subtitle, outer);
        if (inner.length >= 2) registerCandidate(recordId, cleanTitle, subtitle, inner);
      }
    }
    for (const rawAlias of aliases) {
      const alias = (rawAlias || '').trim();
      if (alias.length >= 2 && !isSubwordOfTitle(alias, cleanTitle)) {
        registerCandidate(recordId, cleanTitle, subtitle, alias);
      }
    }
  };

  for (const rec of Object.values(recordCatalog)) {
    const ov = worldOverlayRecords[rec.id];
    registerRecord(
      rec.id,
      ov?.title || rec.title,
      ov?.subtitle || rec.subtitle,
      [...(rec.aliases || []), ...(ov?.aliases || [])]
    );
  }

  for (const ov of Object.values(worldOverlayRecords)) {
    if (recordCatalog[ov.recordId]) continue;
    registerRecord(ov.recordId, ov.title, ov.subtitle || '', ov.aliases || []);
  }

  for (const codex of Object.values(CODEX_RECORDS)) {
    if (recordCatalog[codex.recordId] || worldOverlayRecords[codex.recordId]) continue;
    registerRecord(codex.recordId, codex.title, codex.subtitle || '', codex.aliases || []);
  }

  // Sort longest term first so "Chúa Tể Dối Trá" matches before shorter substrings
  return terms.sort((a, b) => b.term.length - a.term.length);
}



