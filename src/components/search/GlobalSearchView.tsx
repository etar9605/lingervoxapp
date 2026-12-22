import React, { useState, useMemo, useCallback } from 'react';
import { useApp } from '../../context/AppContext';
import { CodexFrame } from '../layout/CodexFrame';
import {
  Search,
  ArrowLeft,
  X,
  Compass,
  FileText,
  User,
  ArrowRight,
} from 'lucide-react';
import { recordCatalog } from '../../data/recordCatalog';
import { richRecordCatalog } from '../../data/richRecordCatalog';
import { SearchResultItem } from '../../types';
import {
  extractTextFromSections,
  extractSearchSnippet,
  extractSectionsWithText,
  findBestMatchingSection,
  SectionIndexEntry,
} from '../../utils/searchIndex';

// Helper component to highlight matched keywords within snippet and title
const HighlightMatch: React.FC<{ text: string; query: string }> = ({ text, query }) => {
  if (!query || !query.trim() || !text) return <>{text}</>;
  const terms = query
    .trim()
    .split(/\s+/)
    .filter((t) => t.length > 0)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (terms.length === 0) return <>{text}</>;
  const regex = new RegExp(`(${terms.join('|')})`, 'gi');
  const parts = text.split(regex);
  return (
    <>
      {parts.map((part, i) =>
        regex.test(part) ? (
          <mark
            key={i}
            className="bg-[var(--color-astral)]/25 text-[var(--color-astral)] font-semibold rounded px-0.5 not-italic"
          >
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </>
  );
};

// Persist search query & filter across navigations so returning keeps the exact results & scroll
let cachedGlobalSearchQuery = '';
let cachedGlobalFilterType: 'all' | 'record' | 'life' | 'script' = 'all';

export const GlobalSearchView: React.FC = () => {
  const { route, goBack, navigate, livesCollection, scriptDraft, worldOverlayRecords, strings } = useApp();

  const [query, setQueryState] = useState(() => route.params?.query ?? cachedGlobalSearchQuery);
  const [filterType, setFilterTypeState] = useState<'all' | 'record' | 'life' | 'script'>(
    () => cachedGlobalFilterType
  );

  const setQuery = useCallback((q: string) => {
    cachedGlobalSearchQuery = q;
    setQueryState(q);
  }, []);

  const setFilterType = useCallback((t: 'all' | 'record' | 'life' | 'script') => {
    cachedGlobalFilterType = t;
    setFilterTypeState(t);
  }, []);

  // Build searchable index from runtime records, rich content, overlays, lives, and scripts
  const allSearchResults = useMemo(() => {
    const results: SearchResultItem[] = [];
    const seenRecords = new Set<string>();

    // 1. Records (Merged with World Overlays and Rich Sections)
    Object.values(recordCatalog || {}).forEach((rec) => {
      if (!rec) return;
      seenRecords.add(rec.id);
      const ov = worldOverlayRecords[rec.id];
      const title = ov?.title || rec.title;
      const subtitle = ov?.subtitle || rec.subtitle;
      const lead = ov?.lead || rec.lead || '';
      const summary = ov?.summary || '';
      const aliases = [...(rec.aliases || []), ...(ov?.aliases || [])].join(' ');

      // Extract sections with their structured text
      const baseSections = richRecordCatalog[rec.id]?.sections || [];
      const overlaySections = ov?.sections || [];
      const combinedSections = [...baseSections, ...overlaySections];
      const sectionsWithText: SectionIndexEntry[] = extractSectionsWithText(combinedSections);
      const fullSectionText = extractTextFromSections(combinedSections);

      const searchableText = `${title} ${subtitle} ${aliases} ${lead} ${summary} ${fullSectionText}`.replace(
        /\s+/g,
        ' '
      );

      results.push({
        id: rec.id,
        title,
        subtitle,
        type: 'officialRecord',
        route: `/records/reader?id=${rec.id}`,
        searchableText,
        sectionsWithText,
      });
    });

    // Newly added records from World Overlays
    Object.values(worldOverlayRecords || {}).forEach((ov) => {
      if (!ov || seenRecords.has(ov.recordId)) return;
      const title = ov.title || '';
      const subtitle = ov.subtitle || '';
      const lead = ov.lead || '';
      const summary = ov.summary || '';
      const aliases = (ov.aliases || []).join(' ');
      const overlaySections = ov.sections || [];
      const sectionsWithText = extractSectionsWithText(overlaySections);
      const fullSectionText = extractTextFromSections(overlaySections);

      const searchableText = `${title} ${subtitle} ${aliases} ${lead} ${summary} ${fullSectionText}`.replace(
        /\s+/g,
        ' '
      );

      results.push({
        id: ov.recordId,
        title,
        subtitle,
        type: 'officialRecord',
        route: `/records/reader?id=${ov.recordId}`,
        searchableText,
        sectionsWithText,
      });
    });

    // 2. Lives (Include full biographical profile, personality, relationships, and events)
    Object.values(livesCollection?.lives || {}).forEach((life) => {
      if (!life) return;
      const bioParts = [
        life.name,
        life.occupation,
        life.faction,
        life.faith,
        life.gender,
        life.age,
        life.appearance,
        life.belief,
        life.fear,
        life.ideal,
        life.aspiration,
        life.personality,
        life.strength,
        life.weakness,
        life.likes,
        life.dislikes,
      ];

      (life.relationships || []).forEach((rel) => {
        if (rel.name) bioParts.push(rel.name);
        if (rel.relation) bioParts.push(rel.relation);
      });

      (life.events || []).forEach((ev) => {
        if (ev.title) bioParts.push(ev.title);
        if (ev.description) bioParts.push(ev.description);
        if (ev.location) bioParts.push(ev.location);
        if (ev.relativeNote) bioParts.push(ev.relativeNote);
        if (ev.absoluteDateLabel) bioParts.push(ev.absoluteDateLabel);
        (ev.links || []).forEach((l) => {
          if (l.label) bioParts.push(l.label);
        });
      });

      const searchableText = bioParts.filter(Boolean).join(' ').replace(/\s+/g, ' ');

      results.push({
        id: life.id,
        title: life.name,
        subtitle: `${life.occupation || strings.t('Chưa rõ lưu phái', 'Unknown class')} · ${
          life.faction || strings.t('Tự do', 'Independent')
        }`,
        type: 'life',
        route: `/scripts/life-profile?id=${life.id}`,
        searchableText,
      });
    });

    // 3. Script Draft
    if (scriptDraft && scriptDraft.title) {
      const linkTerms = (scriptDraft.confirmedLinks || [])
        .map((l) => `${l.surfaceText} ${l.target?.label || ''}`)
        .join(' ');
      results.push({
        id: 'current_script_draft',
        title: scriptDraft.title,
        subtitle: strings.t('Bản thảo sáng tác đang viết dở', 'Script draft in progress'),
        type: 'script',
        route: '/scripts/editor',
        searchableText: `${scriptDraft.title} ${scriptDraft.body || ''} ${linkTerms}`.replace(
          /\s+/g,
          ' '
        ),
      });
    }

    return results;
  }, [livesCollection, scriptDraft, worldOverlayRecords, strings]);

  const filteredResults = useMemo(() => {
    const rawQ = query.trim();
    if (!rawQ) return [];

    const q = rawQ.toLowerCase();
    const queryKeywords = q
      .split(/\s+/)
      .map((k) => k.trim())
      .filter((k) => k.length > 0);

    const matches: { item: SearchResultItem; score: number }[] = [];

    for (const item of allSearchResults) {
      if (filterType === 'record' && item.type !== 'officialRecord') continue;
      if (filterType === 'life' && item.type !== 'life') continue;
      if (filterType === 'script' && item.type !== 'script') continue;

      const titleLower = item.title.toLowerCase();
      const subtitleLower = (item.subtitle || '').toLowerCase();
      const textLower = (item.searchableText || '').toLowerCase();

      // Check match: either full query phrase OR all/any keyword tokens
      const matchesFullPhrase =
        titleLower.includes(q) || subtitleLower.includes(q) || textLower.includes(q);

      const allTokensMatch =
        queryKeywords.length > 1 &&
        queryKeywords.every((kw) => textLower.includes(kw) || titleLower.includes(kw));

      const anyTokenMatches =
        queryKeywords.length > 1 &&
        queryKeywords.some((kw) => textLower.includes(kw) || titleLower.includes(kw));

      if (!matchesFullPhrase && !allTokensMatch && !anyTokenMatches) {
        continue;
      }

      // Relevance Scoring
      let score = 0;
      if (titleLower === q) {
        score += 1200;
      } else if (titleLower.startsWith(q)) {
        score += 700;
      } else if (titleLower.includes(q)) {
        score += 450;
      }

      if (subtitleLower.includes(q)) {
        score += 180;
      }

      if (matchesFullPhrase) {
        score += 150;
      }
      if (allTokensMatch) {
        score += 90;
      }

      for (const kw of queryKeywords) {
        if (titleLower.includes(kw)) score += 50;
        if (subtitleLower.includes(kw)) score += 20;
        if (textLower.includes(kw)) score += 15;
      }

      // Check sections for official records to identify the exact section and snippet
      let matchedSectionId: string | undefined;
      let matchedSectionTitle: string | undefined;
      let snippet: string | undefined;

      if (item.type === 'officialRecord' && item.sectionsWithText && item.sectionsWithText.length > 0) {
        const bestSection = findBestMatchingSection(item.sectionsWithText, rawQ);
        if (bestSection) {
          matchedSectionId = bestSection.sectionId;
          matchedSectionTitle = bestSection.sectionTitle;
          snippet = bestSection.snippet;
          score += 120; // Boost records with specific matching sections
        }
      }

      // Fallback snippet extraction if section matching didn't yield a snippet
      if (!snippet) {
        const snippetExtracted = extractSearchSnippet(item.searchableText, rawQ, 160);
        if (snippetExtracted) {
          snippet = snippetExtracted;
        }
      }

      matches.push({
        item: {
          ...item,
          sectionId: matchedSectionId,
          sectionTitle: matchedSectionTitle,
          snippet,
        },
        score,
      });
    }

    // Sort descending by score
    matches.sort((a, b) => b.score - a.score);

    return matches.map((m) => m.item);
  }, [allSearchResults, query, filterType]);

  const handleSelectResult = (item: SearchResultItem) => {
    const trimmedQ = query.trim();
    if (item.type === 'officialRecord') {
      const params: Record<string, string> = { recordId: item.id };
      if (item.sectionId) {
        params.sectionId = item.sectionId;
      }
      if (trimmedQ) {
        params.query = trimmedQ;
      }
      navigate('records', 'records/reader', params);
    } else if (item.type === 'life') {
      navigate('scripts', 'scripts/life-profile', { lifeId: item.id });
    } else {
      navigate(
        'scripts',
        'scripts/editor',
        trimmedQ ? { query: trimmedQ } : undefined
      );
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 animate-fade-in space-y-6">
      {/* Top back button */}
      <button
        onClick={goBack}
        className="tap-area inline-flex items-center gap-2 text-xs text-[var(--color-ink-secondary)] hover:text-[var(--color-astral)] transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{strings.t('Quay lại', 'Back')}</span>
      </button>

      {/* Search Input Bar */}
      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--color-astral)]" />
        <input
          type="text"
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={strings.t(
            'Tìm kiếm điển tịch, nhân vật, thế lực, bản thảo...',
            'Search records, lives, factions, scripts...'
          )}
          className="w-full pl-12 pr-10 py-3.5 text-sm rounded-xl bg-[var(--color-paper-card)] border border-[var(--color-border)] focus:outline-none focus:border-[var(--color-hover-border)] text-[var(--color-ink)] shadow-xs placeholder-[var(--color-ink-muted)]"
        />
        {query && (
          <button
            onClick={() => setQuery('')}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] p-1 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Filter pills */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: 'all', label: strings.t('Tất cả', 'All') },
          { id: 'record', label: strings.t('Điển tịch', 'Records') },
          { id: 'life', label: strings.t('Nhân vật', 'Lives') },
          { id: 'script', label: strings.t('Bản thảo', 'Scripts') },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setFilterType(tab.id as any)}
            className={`px-3 py-1.5 text-xs rounded-lg font-semibold transition-colors cursor-pointer border ${
              filterType === tab.id
                ? 'grimoire-toggle-active'
                : 'bg-[var(--color-paper-card)] border-[var(--color-border)] text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Search Result List */}
      {query.trim() && (
        <div className="space-y-3 pt-2">
          <div className="text-xs font-mono uppercase text-[var(--color-ink-muted)] px-1">
            {strings.t(
              `Tìm thấy ${filteredResults.length} kết quả cho "${query}"`,
              `Found ${filteredResults.length} ${
                filteredResults.length === 1 ? 'result' : 'results'
              } for "${query}"`
            )}
          </div>

          {filteredResults.length === 0 ? (
            <CodexFrame className="p-10 text-center bg-[var(--color-paper-raised)]/50">
              <p className="text-sm font-reading font-bold text-[var(--color-ink)]">
                {strings.t('Không tìm thấy điển tích nào', 'No matching records found')}
              </p>
              <p className="text-xs text-[var(--color-ink-secondary)] mt-1 font-reading">
                {strings.t(
                  'Hãy thử tìm kiếm với từ khóa khác như tên nhân vật hoặc địa điểm.',
                  'Try searching with another keyword such as a character name or location.'
                )}
              </p>
            </CodexFrame>
          ) : (
            filteredResults.map((item) => (
              <div
                key={item.id}
                onClick={() => handleSelectResult(item)}
                className="group p-4 rounded-xl bg-[var(--color-paper-card)] border border-[var(--color-border)] hover:bg-[var(--color-hover-bg)] hover:border-[var(--color-hover-border)] cursor-pointer transition-all shadow-xs hover:shadow-sm flex items-start justify-between gap-4"
              >
                <div className="flex items-start gap-3.5 flex-1 min-w-0">
                  <div className="p-2.5 rounded-lg bg-[var(--color-paper-sunken)] border border-transparent group-hover:bg-[var(--color-hover-tint)] group-hover:border-[var(--color-hover-border)] text-[var(--color-astral)] transition-all shrink-0 mt-0.5">
                    {item.type === 'officialRecord' && <Compass className="w-5 h-5" />}
                    {item.type === 'life' && <User className="w-5 h-5" />}
                    {item.type === 'script' && <FileText className="w-5 h-5" />}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-reading font-bold text-sm text-[var(--color-ink)] group-hover:text-[var(--color-astral)] transition-colors">
                        <HighlightMatch text={item.title} query={query} />
                      </h3>
                      {item.sectionTitle && (
                        <span className="inline-flex items-center text-[11px] font-medium px-2 py-0.5 rounded-md bg-[var(--color-astral)]/10 text-[var(--color-astral)] border border-[var(--color-astral)]/20">
                          {strings.t('Mục:', 'Section:')} {item.sectionTitle}
                        </span>
                      )}
                    </div>

                    {item.subtitle && (
                      <p className="text-xs text-[var(--color-ink-secondary)] font-reading truncate">
                        {strings.recordCategoryLabel(item.subtitle)}
                      </p>
                    )}

                    {item.snippet && (
                      <div className="text-xs text-[var(--color-ink)]/90 font-reading pt-1 leading-relaxed bg-[var(--color-paper-sunken)] px-3 py-2 rounded-lg border border-[var(--color-border)]/60 mt-1">
                        <span className="text-[11px] font-mono uppercase text-[var(--color-ink-muted)] block mb-0.5">
                          {item.sectionTitle
                            ? strings.t('Trích đoạn trong mục', 'Excerpt in section')
                            : strings.t('Đoạn trích chứa từ khóa', 'Excerpt with keyword')}
                          :
                        </span>
                        <p className="line-clamp-3">
                          <HighlightMatch text={item.snippet} query={query} />
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="shrink-0 flex items-center gap-2 pt-1">
                  <span className="text-[11px] font-mono uppercase text-[var(--color-ink-muted)] hidden sm:inline">
                    {item.type === 'officialRecord'
                      ? strings.t('Điển tịch', 'Record')
                      : item.type === 'life'
                      ? strings.t('Nhân vật', 'Life')
                      : strings.t('Bản thảo', 'Script')}
                  </span>
                  <ArrowRight className="w-4 h-4 text-[var(--color-ink-muted)] group-hover:text-[var(--color-astral)] group-hover:translate-x-1 transition-all" />
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
