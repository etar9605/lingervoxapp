import React, { useState, useMemo, useCallback } from 'react';
import { useApp } from '../../context/AppContext';
import { CodexFrame } from '../layout/CodexFrame';
import { AstralDivider } from '../layout/AstralDivider';
import {
  Bookmark,
  Compass,
  ArrowRight,
  Plus,
  Layers,
  FolderOpen,
  ChevronDown,
  Search,
  X,
  FolderPlus,
  ChevronsUpDown,
} from 'lucide-react';
import { BookshelfCollection, BookshelfItem } from '../../types';
import { recordCatalog } from '../../data/recordCatalog';
import { richRecordCatalog } from '../../data/richRecordCatalog';
import { getFrameUrl } from '../../data/frames';
import {
  extractTextFromSections,
  extractSectionsWithText,
  findBestMatchingSection,
} from '../../utils/searchIndex';

export function resolveRecordWallpaper(
  recordId: string,
  worldOverlayRecords?: Record<string, any>
): string | undefined {
  if (!recordId) return undefined;

  const ov = worldOverlayRecords?.[recordId];
  if (ov) {
    const directOvImg = ov.imageUrl || ov.featuredImage || ov.heroImage;
    if (directOvImg && getFrameUrl(String(directOvImg))) {
      return getFrameUrl(String(directOvImg));
    }
    if (Array.isArray(ov.sections)) {
      for (const sec of ov.sections) {
        if (sec?.deleted) continue;
        for (const blk of sec?.blocks || []) {
          if (blk?.kind === 'image') {
            const raw = String(blk.url || blk.src || blk.assetPath || '').trim();
            const resolved = getFrameUrl(raw);
            if (resolved) return resolved;
          }
        }
      }
    }
  }

  const rich = richRecordCatalog[recordId];
  if (rich && Array.isArray(rich.sections)) {
    for (const sec of rich.sections) {
      if (sec?.deleted) continue;
      for (const blk of sec?.blocks || []) {
        if (blk?.kind === 'image') {
          const raw = String(
            blk.url || (blk as any).src || (blk as any).assetPath || ''
          ).trim();
          const resolved = getFrameUrl(raw);
          if (resolved) return resolved;
        }
      }
    }
  }

  const fallbackById = getFrameUrl(recordId);
  if (fallbackById) return fallbackById;

  return undefined;
}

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

let cachedBookshelfSearchQuery = '';
let cachedBookshelfOpenColls: Record<string, boolean> = {};

export const BookshelfIndexView: React.FC = () => {
  const {
    navigate,
    bookshelfState,
    recordsRuntime,
    livesCollection,
    scriptDraft,
    worldOverlayRecords,
    toggleBookmark,
    createCollection,
    removeItemFromCollection,
    resolveBookshelfItem,
    showToast,
    strings,
  } = useApp();

  const [searchQuery, setSearchQueryState] = useState(() => cachedBookshelfSearchQuery);
  const [openColls, setOpenCollsState] = useState<Record<string, boolean>>(
    () => ({ ...cachedBookshelfOpenColls })
  );

  const setSearchQuery = useCallback((q: string) => {
    cachedBookshelfSearchQuery = q;
    setSearchQueryState(q);
  }, []);

  const setOpenColls = useCallback(
    (action: React.SetStateAction<Record<string, boolean>>) => {
      setOpenCollsState((prev) => {
        const next = typeof action === 'function' ? action(prev) : action;
        cachedBookshelfOpenColls = next;
        return next;
      });
    },
    []
  );
  const [isCreating, setIsCreating] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');

  const collections: BookshelfCollection[] = bookshelfState?.collections || [];
  const bookmarks = bookshelfState?.bookmarks || [];
  const bookmarkedIds = bookmarks.map((b) => b.itemId);

  const displayCollName = (coll: BookshelfCollection) =>
    coll.id === 'col_favorites' && coll.name === 'Yêu thích'
      ? strings.t('Yêu thích', 'Favorites')
      : coll.name;

  const displayCollDesc = (coll: BookshelfCollection) =>
    coll.id === 'col_favorites' &&
    coll.description === 'Những trang ghi chép và nhân vật khắc sâu nhất'
      ? strings.t(
          'Những trang ghi chép và nhân vật khắc sâu nhất',
          'The most deeply etched records and lives'
        )
      : coll.description;

  // Set of all item IDs assigned to any custom collection
  const categorizedItemIds = useMemo(() => {
    const ids = new Set<string>();
    collections.forEach((c) => {
      (c.itemIds || []).forEach((id) => ids.add(id));
    });
    return ids;
  }, [collections]);

  // Loose bookmarks: bookmarked items not assigned to any collection (Dấu trang lẻ)
  const looseBookmarkItems: BookshelfItem[] = useMemo(() => {
    const map = new Map<string, BookshelfItem>();
    bookmarks.forEach((bm) => {
      if (!categorizedItemIds.has(bm.itemId)) {
        const item = resolveBookshelfItem(bm.itemId);
        if (item && !map.has(item.id)) {
          map.set(item.id, item);
        }
      }
    });
    return Array.from(map.values());
  }, [bookmarks, categorizedItemIds, resolveBookshelfItem]);

  const hasAnyCollection = collections.length > 0;
  const hasLooseBookmarks = looseBookmarkItems.length > 0;

  // List of all active collection IDs including 'loose_bookmarks' if present
  const allCollIds = useMemo(() => {
    const ids = collections.map((c) => c.id);
    if (hasLooseBookmarks) ids.push('loose_bookmarks');
    return ids;
  }, [collections, hasLooseBookmarks]);

  const allOpen = allCollIds.length > 0 && allCollIds.every((id) => Boolean(openColls[id]));

  const toggleAll = () => {
    if (allOpen) {
      setOpenColls({});
    } else {
      const next: Record<string, boolean> = {};
      allCollIds.forEach((id) => {
        next[id] = true;
      });
      setOpenColls(next);
    }
  };

  const toggleCollapse = (id: string) => {
    setOpenColls((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Filter helper - Comprehensive keyword & content search
  const itemMatchesSearch = (item: BookshelfItem, q: string) => {
    if (!q || !q.trim()) return true;
    const rawQ = q.trim().toLowerCase();
    const keywords = rawQ
      .split(/\s+/)
      .map((k) => k.trim())
      .filter((k) => k.length > 0);

    const recData = item.type === 'record' ? recordCatalog[item.id] : null;
    const ovData = item.type === 'record' ? worldOverlayRecords[item.id] : null;
    const enTitle = (ovData?.title_en || recData?.title_en || '').toLowerCase();
    const enSub = (ovData?.subtitle_en || recData?.subtitle_en || '').toLowerCase();

    const matchTitle = item.title.toLowerCase().includes(rawQ) || (enTitle.length > 0 && enTitle.includes(rawQ));
    const matchSubtitle = (item.subtitle || '').toLowerCase().includes(rawQ) || (enSub.length > 0 && enSub.includes(rawQ));
    if (matchTitle || matchSubtitle) return true;

    // Check keywords in title / subtitle
    if (
      keywords.length > 1 &&
      keywords.every(
        (k) =>
          item.title.toLowerCase().includes(k) ||
          (item.subtitle || '').toLowerCase().includes(k) ||
          enTitle.includes(k) ||
          enSub.includes(k)
      )
    ) {
      return true;
    }

    // Check full-text keywords for records
    if (item.type === 'record') {
      const rec = recordCatalog[item.id];
      const ov = worldOverlayRecords[item.id];
      const baseSections = richRecordCatalog[item.id]?.sections || [];
      const overlaySections = ov?.sections || [];
      const sectionText = extractTextFromSections([...baseSections, ...overlaySections]);
      const recordFullText = `${rec?.title || ''} ${rec?.subtitle || ''} ${rec?.lead || ''} ${ov?.summary || ''} ${ov?.lead || ''} ${sectionText}`.toLowerCase();

      if (recordFullText.includes(rawQ)) return true;
      if (keywords.length > 0 && keywords.every((k) => recordFullText.includes(k))) return true;
      if (keywords.length > 1 && keywords.some((k) => recordFullText.includes(k))) return true;
    }

    // Check full-text keywords for lives
    if (item.type === 'life') {
      const life = livesCollection?.lives?.[item.id];
      if (life) {
        const bioParts = [
          life.name,
          life.occupation,
          life.faction,
          life.faith,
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
          ...(life.events || []).map((e) => `${e.title} ${e.description} ${e.location || ''}`),
          ...(life.relationships || []).map((r) => `${r.name} ${r.relation}`),
        ];
        const lifeFullText = bioParts.filter(Boolean).join(' ').toLowerCase();
        if (lifeFullText.includes(rawQ)) return true;
        if (keywords.length > 0 && keywords.every((k) => lifeFullText.includes(k))) return true;
        if (keywords.length > 1 && keywords.some((k) => lifeFullText.includes(k))) return true;
      }
    }

    // Check full-text keywords for script
    if (item.type === 'script') {
      const scriptFullText = `${scriptDraft?.title || ''} ${scriptDraft?.body || ''}`.toLowerCase();
      if (scriptFullText.includes(rawQ)) return true;
      if (keywords.length > 0 && keywords.every((k) => scriptFullText.includes(k))) return true;
      if (keywords.length > 1 && keywords.some((k) => scriptFullText.includes(k))) return true;
    }

    return false;
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    createCollection(newTitle.trim(), newDesc.trim());
    showToast(
      strings.t(
        `Đã tạo bộ sưu tập "${newTitle.trim()}"`,
        `Created collection "${newTitle.trim()}"`
      )
    );
    setNewTitle('');
    setNewDesc('');
    setIsCreating(false);
  };

  const collectionsCount = collections.length;
  const positionBookmarksCount = (recordsRuntime.positionBookmarks || []).length;

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 animate-fade-in space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[var(--color-ink-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder={strings.t('Tìm trong giá sách...', 'Search in bookshelf...')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 text-xs rounded-xl bg-[var(--color-paper-raised)] border border-[var(--color-border)] focus:outline-none focus:border-[var(--color-hover-border)] text-[var(--color-ink)] placeholder-[var(--color-ink-muted)] shadow-2xs"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => navigate('bookshelf', 'bookshelf/collection')}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-[var(--color-paper-raised)] border border-[var(--color-border)] hover:border-[var(--color-hover-border)] hover:bg-[var(--color-hover-tint)] transition-all shadow-xs cursor-pointer"
            title={strings.t('Quản lý các bộ sưu tập', 'Manage collections')}
          >
            <Layers className="w-4 h-4 text-[var(--color-astral)]" />
            <span>
              {strings.t('Bộ sưu tập', 'Collections')} ({collectionsCount})
            </span>
          </button>

          <button
            onClick={() => navigate('bookshelf', 'bookshelf/reading-bookmarks')}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-[var(--color-paper-raised)] border border-[var(--color-border)] hover:border-[var(--color-hover-border)] hover:bg-[var(--color-hover-tint)] transition-all shadow-xs cursor-pointer"
            title={strings.t('Xem tất cả dấu trang', 'View all bookmarks')}
          >
            <Bookmark className="w-4 h-4 text-[var(--color-astral)]" />
            <span>
              {strings.t('Dấu trang', 'Bookmarks')} ({positionBookmarksCount})
            </span>
          </button>
        </div>
      </div>

      {/* Header action bar - Same style as Điển tịch */}
      {(hasAnyCollection || hasLooseBookmarks) && (
        <div className="flex items-center justify-end">
          <button
            onClick={toggleAll}
            className="inline-flex items-center space-x-1.5 text-xs font-semibold text-[var(--color-astral)] hover:text-[var(--color-astral-soft)] hover:underline cursor-pointer"
          >
            <ChevronsUpDown className="w-3.5 h-3.5" />
            <span>
              {allOpen
                ? strings.t('Thu gọn tất cả', 'Collapse all')
                : strings.t('Mở rộng tất cả', 'Expand all')}
            </span>
          </button>
        </div>
      )}

      {/* Inline Create Form */}
      {isCreating && (
        <CodexFrame className="p-5 bg-[var(--color-paper-raised)] space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FolderPlus className="w-4 h-4 text-[var(--color-astral)]" />
              <h3 className="font-reading font-semibold text-sm text-[var(--color-ink)]">
                {strings.t('Tạo bộ sưu tập mới', 'Create new collection')}
              </h3>
            </div>
            <button
              onClick={() => setIsCreating(false)}
              className="text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleCreate} className="space-y-3">
            <div>
              <label className="block text-[11px] font-mono uppercase text-[var(--color-ink-secondary)] mb-1">
                {strings.t('Tên bộ sưu tập *', 'Collection name *')}
              </label>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder={strings.t(
                  'VD: Sử Thi Ayinviel, Binh Pháp Zerbrechens...',
                  'e.g., Epic of Ayinviel, Chronicles of Zerbrechens...'
                )}
                className="w-full px-3 py-1.5 text-xs rounded-lg bg-[var(--color-paper-sunken)] border border-[var(--color-border)] focus:outline-none focus:border-[var(--color-hover-border)] text-[var(--color-ink)]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-mono uppercase text-[var(--color-ink-secondary)] mb-1">
                {strings.t('Mô tả (tùy chọn)', 'Description (optional)')}
              </label>
              <textarea
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder={strings.t(
                  'Ghi chú về chủ đề nghiên cứu của bộ sưu tập này...',
                  'Notes on the research theme of this collection...'
                )}
                rows={2}
                className="w-full px-3 py-1.5 text-xs rounded-lg bg-[var(--color-paper-sunken)] border border-[var(--color-border)] focus:outline-none focus:border-[var(--color-hover-border)] text-[var(--color-ink)] resize-none"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="px-3 py-1.5 text-xs rounded-lg text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)]"
              >
                {strings.t('Hủy', 'Cancel')}
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 text-xs rounded-lg bg-[var(--color-astral)] text-white hover:opacity-90 font-medium shadow-xs"
              >
                {strings.t('Tạo bộ sưu tập', 'Create collection')}
              </button>
            </div>
          </form>
        </CodexFrame>
      )}

      {/* When NO collection exists AND NO loose bookmarks */}
      {!hasAnyCollection && !hasLooseBookmarks && (
        <CodexFrame className="p-12 text-center bg-[var(--color-paper-raised)]/50 space-y-4">
          <div className="w-12 h-12 mx-auto rounded-full bg-[var(--color-paper-sunken)] flex items-center justify-center text-[var(--color-ink-muted)] mb-2">
            <Layers className="w-6 h-6 opacity-60" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-reading font-semibold text-[var(--color-ink)]">
              {strings.t('Không có bộ sưu tập nào', 'No collections yet')}
            </h3>
          </div>
          <div className="flex flex-wrap justify-center gap-3 pt-3">
            <button
              onClick={() => setIsCreating(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-[var(--color-ink)] text-[var(--color-paper)] hover:opacity-90 transition-opacity shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>{strings.t('Tạo Bộ Sưu Tập Mới', 'Create New Collection')}</span>
            </button>
            <button
              onClick={() => navigate('records')}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-[var(--color-paper-raised)] border border-[var(--color-border)] hover:border-[var(--color-hover-border)] hover:bg-[var(--color-hover-tint)] transition-all"
            >
              <Compass className="w-4 h-4" />
              <span>{strings.t('Dạo bước Điển Tịch', 'Explore Records')}</span>
            </button>
          </div>
        </CodexFrame>
      )}

      {/* When NO custom collections exist, but user HAS loose bookmarks */}
      {!hasAnyCollection && hasLooseBookmarks && (
        <div className="p-4 rounded-xl bg-[var(--color-paper-raised)] border border-dashed border-[var(--color-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div>
            <p className="font-reading font-semibold text-sm text-[var(--color-ink)]">
              {strings.t('Không có bộ sưu tập nào', 'No collections yet')}
            </p>
            <p className="text-[var(--color-ink-secondary)] font-reading mt-0.5">
              {strings.t(
                `Bạn đang có ${looseBookmarkItems.length} dấu trang chưa phân loại nằm trong mục Dấu trang lẻ bên dưới. Hãy tạo bộ sưu tập để gom nhóm theo chủ đề!`,
                `You have ${looseBookmarkItems.length} uncategorized bookmark${
                  looseBookmarkItems.length === 1 ? '' : 's'
                } in Loose Bookmarks below. Create a collection to group them by theme!`
              )}
            </p>
          </div>
          <button
            onClick={() => setIsCreating(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--color-ink)] text-[var(--color-paper)] text-xs font-medium hover:opacity-90 shrink-0 self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{strings.t('Tạo Bộ Sưu Tập', 'New Collection')}</span>
          </button>
        </div>
      )}

      {/* Collections Sections */}
      <div className="space-y-4">
        {/* Render each custom collection */}
        {collections.map((coll) => {
          const isOpen = Boolean(openColls[coll.id]) || Boolean(searchQuery.trim());
          const rawItems = (coll.itemIds || [])
            .map((id) => resolveBookshelfItem(id))
            .filter((item): item is BookshelfItem => Boolean(item));

          const items = rawItems.filter((i) => itemMatchesSearch(i, searchQuery));

          // If searching and this collection has no matches, skip it
          if (searchQuery && items.length === 0) return null;

          const collTitle = displayCollName(coll);
          const collDesc = displayCollDesc(coll);

          return (
            <div
              key={coll.id}
              className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-paper-raised)] overflow-hidden shadow-xs transition-all"
            >
              {/* Category Dropdown Header - Matches Điển tịch */}
              <button
                type="button"
                onClick={() => toggleCollapse(coll.id)}
                className="w-full flex items-center justify-between px-5 py-4 cursor-pointer hover:bg-[var(--color-hover-bg)] transition-colors text-left select-none"
              >
                <div className="flex items-center space-x-3 min-w-0 flex-1 pr-3">
                  <div className="p-2 rounded-lg bg-[var(--color-paper-sunken)] border border-[var(--color-border)]/50 flex items-center justify-center shrink-0">
                    <FolderOpen className="w-4 h-4 text-[var(--color-astral)]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="font-semibold text-base text-[var(--color-ink)] block leading-snug">
                      {collTitle}
                    </span>
                    <div className="text-xs text-[var(--color-ink-muted)] mt-0.5 flex items-center gap-1.5 font-reading">
                      <span>{strings.itemCount(rawItems.length)}</span>
                      {collDesc && (
                        <span className="hidden sm:inline text-[var(--color-ink-secondary)] truncate">
                          · {collDesc}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center space-x-2 ml-3 shrink-0">
                  <span
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate('bookshelf', 'bookshelf/collection');
                    }}
                    className="px-2.5 py-1 text-xs rounded-md text-[var(--color-ink-secondary)] hover:text-[var(--color-astral)] hover:bg-[var(--color-hover-tint)] transition-colors hidden sm:inline-block"
                  >
                    {strings.t('Quản lý', 'Manage')}
                  </span>
                  <div
                    className={`p-1.5 rounded-lg text-[var(--color-ink-muted)] transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[var(--color-astral)]' : ''
                    }`}
                  >
                    <ChevronDown className="w-5 h-5" />
                  </div>
                </div>
              </button>

              {/* Items Grid (Collapsible Content) */}
              {isOpen && (
                <div className="px-5 pb-5 pt-1">
                  <AstralDivider verticalPadding="pb-2" />
                  {items.length === 0 ? (
                    <div className="py-6 text-center text-xs text-[var(--color-ink-muted)] font-reading">
                      {searchQuery ? (
                        <span>
                          {strings.t(
                            `Không tìm thấy mục nào khớp với "${searchQuery}" trong bộ sưu tập này.`,
                            `No items matching "${searchQuery}" in this collection.`
                          )}
                        </span>
                      ) : (
                        <div className="space-y-2">
                          <p className="italic">
                            {strings.t(
                              'Chưa có mục nào trong bộ sưu tập này.',
                              'No items in this collection yet.'
                            )}
                          </p>
                          <button
                            onClick={() => navigate('bookshelf', 'bookshelf/collection')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-[var(--color-border)] text-[var(--color-astral)] hover:bg-[var(--color-hover-tint)] transition-colors"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>
                              {strings.t('Thêm mục vào bộ sưu tập', 'Add items to collection')}
                            </span>
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                      {items.map((item) => (
                        <BookshelfCard
                          key={item.id}
                          item={item}
                          searchQuery={searchQuery}
                          isBookmarked={bookmarkedIds.includes(item.id)}
                          onToggleBookmark={() => toggleBookmark(item.id)}
                          onRemoveFromCollection={() => {
                            removeItemFromCollection(coll.id, item.id);
                            showToast(
                              strings.t(
                                `Đã xóa khỏi bộ sưu tập "${collTitle}"`,
                                `Removed from collection "${collTitle}"`
                              )
                            );
                          }}
                          collectionId={coll.id}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {/* Dấu Trang Lẻ (Default built-in collection) */}
        {hasLooseBookmarks && (
          <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-paper-raised)] overflow-hidden shadow-xs transition-all">
            {/* Category Dropdown Header - Matches Điển tịch */}
            <button
              type="button"
              onClick={() => toggleCollapse('loose_bookmarks')}
              className="w-full flex items-center justify-between px-5 py-4 cursor-pointer hover:bg-[var(--color-hover-bg)] transition-colors text-left select-none"
            >
              <div className="flex items-center space-x-3 min-w-0 flex-1 pr-3">
                <div className="p-2 rounded-lg bg-[var(--color-paper-sunken)] border border-[var(--color-border)]/50 flex items-center justify-center shrink-0">
                  <Bookmark className="w-4 h-4 text-[var(--color-astral)] fill-current" />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="font-semibold text-base text-[var(--color-ink)] block leading-snug">
                    {strings.t('Dấu Trang Lẻ', 'Loose Bookmarks')}
                  </span>
                  <div className="text-xs text-[var(--color-ink-muted)] mt-0.5 flex items-center gap-1.5 font-reading">
                    <span className="text-[var(--color-astral)] font-medium">
                      {strings.t(
                        `${looseBookmarkItems.length} mục (Mặc định có sẵn)`,
                        `${looseBookmarkItems.length} item${
                          looseBookmarkItems.length === 1 ? '' : 's'
                        } (Default)`
                      )}
                    </span>
                    <span className="hidden sm:inline text-[var(--color-ink-secondary)] truncate">
                      {strings.t(
                        '· Chưa phân loại vào bộ sưu tập cụ thể',
                        '· Not assigned to a specific collection'
                      )}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center space-x-2 ml-3 shrink-0">
                <div
                  className={`p-1.5 rounded-lg text-[var(--color-ink-muted)] transition-transform duration-200 ${
                    Boolean(openColls['loose_bookmarks']) || Boolean(searchQuery.trim())
                      ? 'rotate-180 text-[var(--color-astral)]'
                      : ''
                  }`}
                >
                  <ChevronDown className="w-5 h-5" />
                </div>
              </div>
            </button>

            {/* Loose Bookmarks Grid (Collapsible Content) */}
            {(Boolean(openColls['loose_bookmarks']) || Boolean(searchQuery.trim())) && (
              <div className="px-5 pb-5 pt-1">
                <AstralDivider verticalPadding="pb-2" />
                {looseBookmarkItems.filter((i) => itemMatchesSearch(i, searchQuery)).length === 0 ? (
                  <p className="py-6 text-center text-xs text-[var(--color-ink-muted)] italic font-reading">
                    {searchQuery
                      ? strings.t(
                          'Không có dấu trang lẻ nào khớp tìm kiếm.',
                          'No loose bookmarks match your search.'
                        )
                      : strings.t('Không có dấu trang lẻ nào.', 'No loose bookmarks.')}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                    {looseBookmarkItems
                      .filter((i) => itemMatchesSearch(i, searchQuery))
                      .map((item) => (
                        <BookshelfCard
                          key={item.id}
                          item={item}
                          searchQuery={searchQuery}
                          isBookmarked={true}
                          onToggleBookmark={() => toggleBookmark(item.id)}
                          isLoose={true}
                        />
                      ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

interface BookshelfCardProps {
  item: BookshelfItem;
  searchQuery?: string;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onRemoveFromCollection?: () => void;
  collectionId?: string;
  isLoose?: boolean;
}

const BookshelfCard: React.FC<BookshelfCardProps> = ({
  item,
  searchQuery,
  isBookmarked,
  onToggleBookmark,
  onRemoveFromCollection,
  isLoose,
}) => {
  const {
    navigate,
    recordsRuntime,
    livesCollection,
    bookshelfState,
    addItemToCollection,
    showToast,
    worldOverlayRecords,
    strings,
  } = useApp();
  const [showAssignDropdown, setShowAssignDropdown] = useState(false);
  const [imgError, setImgError] = useState(false);

  const progress = recordsRuntime.progress[item.id];
  const userCollections = bookshelfState?.collections || [];

  const recData = item.type === 'record' ? recordCatalog[item.id] : null;
  const ovData = item.type === 'record' ? worldOverlayRecords[item.id] : null;
  const enTitle = ovData?.title_en || recData?.title_en;
  const enSubtitle = ovData?.subtitle_en || recData?.subtitle_en;
  const cardTitle = (!strings.isVietnamese && enTitle && enTitle.trim()) ? enTitle.trim() : item.title;
  const cardSubtitle = (!strings.isVietnamese && enSubtitle && enSubtitle.trim()) ? enSubtitle.trim() : item.subtitle;

  // Identify matching section if this is a record and search query is provided
  const matchingSection = useMemo(() => {
    if (item.type !== 'record' || !searchQuery?.trim()) return null;
    const baseSections = richRecordCatalog[item.id]?.sections || [];
    const ov = worldOverlayRecords[item.id];
    const overlaySections = ov?.sections || [];
    const combined = [...baseSections, ...overlaySections];
    const indexed = extractSectionsWithText(combined);
    return findBestMatchingSection(indexed, searchQuery.trim());
  }, [item.id, item.type, searchQuery, worldOverlayRecords]);

  const handleOpen = () => {
    if (item.type === 'record') {
      const params: Record<string, string> = { recordId: item.id };
      if (matchingSection?.sectionId) {
        params.sectionId = matchingSection.sectionId;
      }
      if (searchQuery?.trim()) {
        params.query = searchQuery.trim();
      }
      navigate('records', 'records/reader', params);
    } else if (item.type === 'script') {
      navigate('scripts', 'scripts/editor');
    } else {
      navigate('scripts', 'scripts/life-profile', { lifeId: item.id });
    }
  };

  const featuredImg = useMemo(() => {
    if (item.type === 'record') {
      return resolveRecordWallpaper(item.id, worldOverlayRecords);
    }
    if (item.type === 'life') {
      return (
        livesCollection?.lives[item.id]?.featuredImage ||
        livesCollection?.lives[item.id]?.images?.[0]
      );
    }
    return undefined;
  }, [item.id, item.type, worldOverlayRecords, livesCollection]);

  const typeBadgeLabel =
    item.type === 'record'
      ? strings.t('Điển tịch', 'Record')
      : item.type === 'script'
      ? strings.t('Bản thảo', 'Script')
      : strings.t('Nhân vật', 'Life');

  const hasImage = Boolean(featuredImg && featuredImg.trim() && !imgError);

  return (
    <div className="group relative flex flex-col justify-between rounded-xl bg-[var(--color-paper-raised)] border border-[var(--color-border)] hover:bg-[var(--color-hover-bg)] hover:border-[var(--color-hover-border)] transition-all duration-200 shadow-2xs hover:shadow-sm overflow-hidden min-h-[168px]">
      {/* Top-right corner sketched/painted illustration with soft fading edges (only if item has an image; leave empty if none) */}
      {hasImage && (
        <div
          onClick={handleOpen}
          aria-hidden="true"
          className="absolute top-0 right-0 w-[62%] h-[138px] pointer-events-none select-none overflow-hidden z-0"
          style={{
            WebkitMaskImage:
              'radial-gradient(ellipse 96% 94% at 86% 14%, rgba(0,0,0,1) 26%, rgba(0,0,0,0.82) 48%, rgba(0,0,0,0.28) 72%, transparent 96%)',
            maskImage:
              'radial-gradient(ellipse 96% 94% at 86% 14%, rgba(0,0,0,1) 26%, rgba(0,0,0,0.82) 48%, rgba(0,0,0,0.28) 72%, transparent 96%)',
          }}
        >
          <img
            src={featuredImg!.trim()}
            alt={item.title}
            onError={() => setImgError(true)}
            style={{ objectPosition: '50% 6%' }}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 opacity-90 group-hover:opacity-100"
          />
        </div>
      )}

      {/* Foreground Content */}
      <div className="relative z-10 p-4 flex-1 flex flex-col justify-between space-y-3">
        <div onClick={handleOpen} className="cursor-pointer space-y-2">
          {/* Type badge at top-left */}
          <div>
            <span className="inline-block px-2 py-0.5 rounded text-[10px] font-mono tracking-wider uppercase bg-[var(--color-paper-sunken)]/90 text-[var(--color-ink-secondary)] border border-[var(--color-border)]">
              {typeBadgeLabel}
            </span>
          </div>

          <div className={`${hasImage ? 'pr-[40%]' : 'pr-1'} pt-1 space-y-1`}>
            <h3 className="font-reading font-semibold text-sm sm:text-base text-[var(--color-ink)] group-hover:text-[var(--color-astral)] transition-colors line-clamp-2 leading-snug">
              <HighlightMatch text={cardTitle} query={searchQuery || ''} />
            </h3>
            {cardSubtitle && (
              <p className="text-xs text-[var(--color-ink-secondary)] line-clamp-2 font-reading leading-relaxed">
                {strings.recordCategoryLabel(cardSubtitle)}
              </p>
            )}
          </div>

          {matchingSection && matchingSection.snippet && (
            <div className="mt-1.5 p-2 rounded-lg bg-[var(--color-paper-sunken)]/90 border border-[var(--color-border)]/60 text-[11px] font-reading text-[var(--color-ink)]/90 leading-relaxed">
              {matchingSection.sectionTitle && (
                <span className="text-[10px] text-[var(--color-astral)] font-semibold block mb-0.5">
                  Mục: {matchingSection.sectionTitle}
                </span>
              )}
              <p className="italic line-clamp-2">
                <HighlightMatch text={matchingSection.snippet} query={searchQuery || ''} />
              </p>
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="pt-1">
          <AstralDivider verticalPadding="pb-2" />
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] text-[var(--color-ink-muted)] truncate max-w-[130px]">
              {progress?.lastSectionLabel
                ? strings.t(
                    `Đang dừng: ${strings.recordSectionTitle(progress.lastSectionLabel)}`,
                    `Stopped at: ${strings.recordSectionTitle(progress.lastSectionLabel)}`
                  )
                : strings.t('Mục lưu trữ', 'Saved item')}
            </span>

            <div className="flex items-center gap-1.5 shrink-0">
              {/* If it's a loose bookmark, allow assigning to collection */}
              {isLoose && userCollections.length > 0 && (
                <div className="relative">
                  <button
                    onClick={() => setShowAssignDropdown(!showAssignDropdown)}
                    className="p-1 rounded text-[11px] text-[var(--color-ink-secondary)] hover:text-[var(--color-astral)] hover:bg-[var(--color-hover-tint)] transition-colors"
                    title={strings.t('Phân loại vào bộ sưu tập', 'Add to collection')}
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  {showAssignDropdown && (
                    <div className="absolute right-0 bottom-full mb-1 w-44 rounded-lg bg-[var(--color-paper-raised)] border border-[var(--color-border)] shadow-md p-1 z-20 space-y-0.5">
                      <div className="px-2 py-1 text-[10px] font-mono uppercase text-[var(--color-ink-muted)]">
                        {strings.t('Chọn bộ sưu tập', 'Choose collection')}
                      </div>
                      <AstralDivider verticalPadding="py-0.5" className="px-2" />
                      {userCollections.map((c) => {
                        const cLabel =
                          c.id === 'col_favorites' && c.name === 'Yêu thích'
                            ? strings.t('Yêu thích', 'Favorites')
                            : c.name;
                        return (
                          <button
                            key={c.id}
                            onClick={() => {
                              addItemToCollection(c.id, item.id);
                              showToast(
                                strings.t(`Đã thêm vào "${cLabel}"`, `Added to "${cLabel}"`)
                              );
                              setShowAssignDropdown(false);
                            }}
                            className="w-full text-left px-2 py-1 text-xs rounded text-[var(--color-ink)] hover:bg-[var(--color-hover-tint)] truncate"
                          >
                            {cLabel}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Toggle bookmark button */}
              <button
                onClick={onToggleBookmark}
                className={`p-1 rounded transition-colors ${
                  isBookmarked
                    ? 'text-[var(--color-astral)] hover:text-rose-500 hover:bg-[var(--color-hover-tint)]'
                    : 'text-[var(--color-ink-muted)] hover:text-[var(--color-astral)] hover:bg-[var(--color-hover-tint)]'
                }`}
                title={
                  isBookmarked
                    ? strings.t('Bỏ đánh dấu trang', 'Remove bookmark')
                    : strings.t('Đánh dấu trang', 'Bookmark item')
                }
              >
                <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
              </button>

              {/* Remove from collection if provided */}
              {onRemoveFromCollection && (
                <button
                  onClick={onRemoveFromCollection}
                  className="p-1 rounded text-[var(--color-ink-muted)] hover:text-rose-500 hover:bg-[var(--color-hover-tint)] transition-colors"
                  title={strings.t('Bỏ khỏi bộ sưu tập này', 'Remove from this collection')}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                onClick={handleOpen}
                className="p-1.5 rounded-lg text-[var(--color-ink-secondary)] hover:text-[var(--color-astral)] hover:bg-[var(--color-hover-tint)] transition-all flex items-center gap-1 text-xs font-medium"
                title={strings.t('Mở nội dung', 'Open content')}
              >
                <span>{strings.t('Mở', 'Open')}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
