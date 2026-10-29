import { RichRecordSection } from '../types';

export interface SectionIndexEntry {
  sectionId: string;
  sectionTitle: string;
  text: string;
}

/**
 * Extracts plain text from an individual section's blocks.
 */
export function extractTextFromSection(sec: RichRecordSection): string {
  if (!sec || sec.deleted) return '';
  const chunks: string[] = [];
  if (sec.title) chunks.push(sec.title);

  if (Array.isArray(sec.blocks)) {
    for (const blk of sec.blocks) {
      if (!blk) continue;

      // Paragraph, flavor, quote, image caption
      if ('text' in blk && typeof (blk as any).text === 'string') {
        chunks.push((blk as any).text);
      }
      if ('attribution' in blk && typeof (blk as any).attribution === 'string') {
        chunks.push((blk as any).attribution);
      }
      if ('caption' in blk && typeof (blk as any).caption === 'string') {
        chunks.push((blk as any).caption);
      }

      // Callout
      if (blk.kind === 'callout') {
        if (blk.title) chunks.push(blk.title);
        if (blk.body) chunks.push(blk.body);
      }

      // InfoCard
      if (blk.kind === 'infoCard') {
        if (blk.label) chunks.push(blk.label);
        if (blk.value) chunks.push(blk.value);
        if (blk.note) chunks.push(blk.note);
      }

      // Stats
      if (blk.kind === 'stats' && Array.isArray(blk.items)) {
        for (const st of blk.items) {
          if (st.label) chunks.push(st.label);
          if (st.value) chunks.push(st.value);
        }
      }

      // Table
      if (blk.kind === 'table') {
        if (blk.title) chunks.push(blk.title);
        if (blk.caption) chunks.push(blk.caption);
        if (Array.isArray(blk.headers)) {
          chunks.push(blk.headers.filter(Boolean).join(' '));
        }
        if (Array.isArray(blk.rows)) {
          for (const row of blk.rows) {
            if (Array.isArray(row)) {
              for (const cell of row) {
                if (typeof cell === 'string') {
                  chunks.push(cell);
                } else if (typeof cell === 'object' && cell !== null && 'text' in cell) {
                  chunks.push((cell as any).text);
                }
              }
            }
          }
        }
      }

      // Relationships
      if (blk.kind === 'relationships' && Array.isArray(blk.items)) {
        for (const rel of blk.items) {
          if (rel.name) chunks.push(rel.name);
          if (rel.relation) chunks.push(rel.relation);
          if (rel.detail) chunks.push(rel.detail);
        }
      }

      // Related
      if (blk.kind === 'related' && Array.isArray(blk.items)) {
        for (const rel of blk.items) {
          if (rel.title) chunks.push(rel.title);
          if (rel.subtitle) chunks.push(rel.subtitle);
        }
      }
    }
  }

  return chunks.join(' ');
}

/**
 * Maps each section in a record to an indexed object with its sectionId, title, and full text.
 */
export function extractSectionsWithText(sections?: RichRecordSection[]): SectionIndexEntry[] {
  if (!Array.isArray(sections) || sections.length === 0) return [];
  const entries: SectionIndexEntry[] = [];
  for (const sec of sections) {
    if (!sec || sec.deleted) continue;
    const text = extractTextFromSection(sec);
    entries.push({
      sectionId: sec.id,
      sectionTitle: sec.title || '',
      text,
    });
  }
  return entries;
}

/**
 * Extracts plain text from an entire array of RichRecordSection for full-text search.
 */
export function extractTextFromSections(sections?: RichRecordSection[]): string {
  if (!Array.isArray(sections) || sections.length === 0) return '';
  return sections
    .filter((s) => s && !s.deleted)
    .map((s) => extractTextFromSection(s))
    .join(' ');
}

/**
 * Extracts a concise highlighted snippet around the search query keywords.
 */
export function extractSearchSnippet(
  fullText: string,
  query: string,
  maxLength: number = 180
): string | null {
  if (!fullText || !query) return null;
  const qClean = query.trim().toLowerCase();
  if (!qClean) return null;

  // Split query into terms
  const queryTerms = qClean
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length > 0);

  if (queryTerms.length === 0) return null;

  const lowerText = fullText.toLowerCase();

  // Find the earliest match of the entire query or the first matched keyword
  let matchIndex = lowerText.indexOf(qClean);
  let matchedWordLength = qClean.length;

  if (matchIndex === -1) {
    for (const term of queryTerms) {
      const idx = lowerText.indexOf(term);
      if (idx !== -1) {
        matchIndex = idx;
        matchedWordLength = term.length;
        break;
      }
    }
  }

  if (matchIndex === -1) return null;

  // Compute a window around matchIndex
  const half = Math.floor(maxLength / 2);
  let start = Math.max(0, matchIndex - half);
  let end = Math.min(fullText.length, matchIndex + matchedWordLength + half);

  // Adjust to nearest whitespace boundary for cleaner appearance
  if (start > 0) {
    const spaceIndex = fullText.indexOf(' ', start);
    if (spaceIndex !== -1 && spaceIndex < matchIndex) {
      start = spaceIndex + 1;
    }
  }
  if (end < fullText.length) {
    const spaceIndex = fullText.lastIndexOf(' ', end);
    if (spaceIndex !== -1 && spaceIndex > matchIndex + matchedWordLength) {
      end = spaceIndex;
    }
  }

  const snippet = fullText.slice(start, end).replace(/\s+/g, ' ').trim();
  const prefix = start > 0 ? '...' : '';
  const suffix = end < fullText.length ? '...' : '';

  return `${prefix}${snippet}${suffix}`;
}

/**
 * Finds the section within a record that best matches the search query.
 * Returns the matching section's ID, title, and an extracted snippet from that section.
 */
export function findBestMatchingSection(
  sections: SectionIndexEntry[],
  query: string
): { sectionId: string; sectionTitle: string; snippet: string } | null {
  if (!sections || sections.length === 0 || !query.trim()) return null;

  const q = query.trim().toLowerCase();
  const keywords = q
    .split(/\s+/)
    .map((k) => k.trim())
    .filter((k) => k.length > 0);

  let bestEntry: SectionIndexEntry | null = null;
  let bestScore = -1;

  for (const entry of sections) {
    const titleLower = (entry.sectionTitle || '').toLowerCase();
    const textLower = (entry.text || '').toLowerCase();

    let score = 0;
    // Exact full query match
    if (textLower.includes(q)) score += 500;
    if (titleLower.includes(q)) score += 400;

    // Keyword tokens matches
    for (const kw of keywords) {
      if (textLower.includes(kw)) score += 40;
      if (titleLower.includes(kw)) score += 60;
    }

    if (score > bestScore && score > 0) {
      bestScore = score;
      bestEntry = entry;
    }
  }

  if (bestEntry) {
    let snippet = extractSearchSnippet(bestEntry.text, query) || '';
    if (!snippet && bestEntry.text.trim()) {
      // If keyword was matched in title but text exists, show beginning of text as snippet
      const clean = bestEntry.text.replace(/\s+/g, ' ').trim();
      snippet = clean.length > 140 ? `${clean.slice(0, 140)}...` : clean;
    }
    return {
      sectionId: bestEntry.sectionId,
      sectionTitle: bestEntry.sectionTitle,
      snippet,
    };
  }

  return null;
}
