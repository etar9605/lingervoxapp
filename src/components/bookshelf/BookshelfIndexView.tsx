import React, { useState, useMemo, useCallback } from 'react';
import { useApp } from '../../context/AppContext';
import {
  Bookmark,
  Compass,
  Plus,
  Layers,
  FolderOpen,
  ChevronDown,
  ChevronRight,
  Search,
  X,
  FolderPlus,
  ChevronsUpDown,
  MapPin,
  BookOpen,
  Feather,
  User,
} from 'lucide-react';
import { BookshelfCollection, BookshelfItem } from '../../types';
import { recordCatalog } from '../../data/recordCatalog';
import { richRecordCatalog } from '../../data/richRecordCatalog';
import { getFrameUrl } from '../../data/frames';
import { getCodexImageUrl } from '../../data/codex-images';
import {
  extractTextFromSections,
  extractSectionsWithText,
  findBestMatchingSection,
} from '../../utils/searchIndex';
import { Collapse,
  ListFrame,
  SectionLabel,
  LabelAction,
  EmptyNote,
  Thumb,
  primaryBtn,
  secondaryBtn,
  iconBtn,
  iconBtnDanger,
  textInput,
  rowBase,
  rowHover,
} from '../common/PageKit';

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

  const fallbackById = getCodexImageUrl(recordId);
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

  const collections: BookshelfCollection[] = bookshelfState?.collections || [];
  const bookmarks = bookshelfState?.bookmarks || [];
  const bookmarkedIds = bookmarks.map((b) => b.itemId);

  const displayCollName = (coll: BookshelfCollection) =>
    coll.id === 'col_favorites' && coll.name === 'Yêu thích'
      ? strings.t('Yêu thích', 'Favorites')
      : coll.name;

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
    createCollection(newTitle.trim(), '');
    showToast(
      strings.t(`Đã tạo bộ sưu tập "${newTitle.trim()}"`, `Created collection "${newTitle.trim()}"`)
    );
    setNewTitle('');
    setIsCreating(false);
  };

  const isSearching = Boolean(searchQuery.trim());
  const positionBookmarksCount = (recordsRuntime.positionBookmarks || []).length;

  const renderGroup = (
    id: string,
    title: string,
    icon: React.ReactNode,
    allItems: BookshelfItem[],
    opts: { collectionId?: string; loose?: boolean }
  ) => {
    const items = allItems.filter((i) => itemMatchesSearch(i, searchQuery));
    if (isSearching && items.length === 0) return null;
    const isOpen = Boolean(openColls[id]) || isSearching;

    return (
      <div key={id}>
        <button
          type="button"
          onClick={() => toggleCollapse(id)}
          className="w-full flex items-center gap-3 px-3 py-3 text-left cursor-pointer select-none hover:bg-[var(--color-hover-bg)] transition-colors"
        >
          <span className="text-[var(--color-astral)] shrink-0">{icon}</span>
          <span className="flex-1 min-w-0 font-reading font-semibold text-sm text-[var(--color-ink)] truncate">
            {title}
          </span>
          <span className="text-[11px] font-mono text-[var(--color-ink-muted)] shrink-0">
            {isSearching ? `${items.length}/${allItems.length}` : allItems.length}
          </span>
          <ChevronDown
            className={`w-4 h-4 shrink-0 text-[var(--color-ink-muted)] transition-transform duration-200 ${
              isOpen ? 'rotate-180 text-[var(--color-astral)]' : ''
            }`}
          />
        </button>

        <Collapse open={isOpen}>
          <div className="border-t border-[var(--color-border)] divide-y divide-[var(--color-border)] pl-4">
            {items.length === 0 ? (
              <div className="px-4 py-4 text-xs text-[var(--color-ink-muted)] font-reading flex items-center justify-between gap-3">
                <span>{strings.t('Chưa có mục nào.', 'Nothing here yet.')}</span>
                {opts.collectionId && (
                  <LabelAction
                    onClick={() => navigate('bookshelf', 'bookshelf/collection')}
                    icon={<Plus className="w-3.5 h-3.5" />}
                  >
                    {strings.t('Thêm', 'Add')}
                  </LabelAction>
                )}
              </div>
            ) : (
              items.map((item) => (
                <BookshelfRow
                  key={item.id}
                  item={item}
                  searchQuery={searchQuery}
                  isBookmarked={opts.loose ? true : bookmarkedIds.includes(item.id)}
                  onToggleBookmark={() => toggleBookmark(item.id)}
                  isLoose={opts.loose}
                  onRemoveFromCollection={
                    opts.collectionId
                      ? () => {
                          removeItemFromCollection(opts.collectionId!, item.id);
                          showToast(
                            strings.t(`Đã bỏ khỏi "${title}"`, `Removed from "${title}"`)
                          );
                        }
                      : undefined
                  }
                />
              ))
            )}
          </div>
        </Collapse>
      </div>
    );
  };

  const groups = [
    ...collections.map((coll) =>
      renderGroup(
        coll.id,
        displayCollName(coll),
        <FolderOpen className="w-4 h-4" />,
        (coll.itemIds || [])
          .map((id) => resolveBookshelfItem(id))
          .filter((item): item is BookshelfItem => Boolean(item)),
        { collectionId: coll.id }
      )
    ),
    hasLooseBookmarks
      ? renderGroup(
          'loose_bookmarks',
          strings.t('Chưa phân loại', 'Unsorted'),
          <Bookmark className="w-4 h-4 fill-current" />,
          looseBookmarkItems,
          { loose: true }
        )
      : null,
  ].filter(Boolean);

  return (
    <div className="max-w-3xl mx-auto px-5 pt-6 pb-28 animate-fade-in space-y-8">
      {/* Tìm kiếm */}
      <div className="relative">
        <Search className="w-4 h-4 text-[var(--color-ink-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          placeholder={strings.t('Tìm trong Tàng thư…', 'Search the shelf…')}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full pl-10 pr-9 py-2.5 text-xs rounded-xl bg-[var(--color-paper-card)] border border-[var(--color-border)] focus:outline-none focus:border-[var(--color-hover-border)] text-[var(--color-ink)] placeholder-[var(--color-ink-muted)]"
        />
        {searchQuery && (
          <button
            onClick={() => setSearchQuery('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] cursor-pointer"
            aria-label={strings.t('Xoá tìm kiếm', 'Clear search')}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Lối tắt */}
      {!isSearching && (
        <ListFrame>
          <button
            type="button"
            onClick={() => navigate('bookshelf', 'bookshelf/collection')}
            className={`${rowBase} ${rowHover} w-full text-left `}
          >
            <Layers className="w-4 h-4 text-[var(--color-astral)] shrink-0" />
            <span className="flex-1 text-sm font-reading text-[var(--color-ink)]">
              {strings.t('Bộ sưu tập', 'Collections')}
            </span>
            <span className="text-[11px] font-mono text-[var(--color-ink-muted)]">{collections.length}</span>
            <ChevronRight className="w-4 h-4 text-[var(--color-ink-muted)]" />
          </button>
          <button
            type="button"
            onClick={() => navigate('bookshelf', 'bookshelf/reading-bookmarks')}
            className={`${rowBase} ${rowHover} w-full text-left `}
          >
            <MapPin className="w-4 h-4 text-[var(--color-astral)] shrink-0" />
            <span className="flex-1 text-sm font-reading text-[var(--color-ink)]">
              {strings.t('Vị trí đọc đã lưu', 'Saved reading spots')}
            </span>
            <span className="text-[11px] font-mono text-[var(--color-ink-muted)]">{positionBookmarksCount}</span>
            <ChevronRight className="w-4 h-4 text-[var(--color-ink-muted)]" />
          </button>
        </ListFrame>
      )}

      {/* Kệ sách */}
      <section>
        <SectionLabel
          right={
            !isSearching && (
              <>
                {allCollIds.length > 1 && (
                  <button
                    type="button"
                    onClick={toggleAll}
                    className="inline-flex items-center gap-1 text-xs text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] cursor-pointer"
                    title={allOpen ? strings.t('Thu gọn tất cả', 'Collapse all') : strings.t('Mở tất cả', 'Expand all')}
                  >
                    <ChevronsUpDown className="w-3.5 h-3.5" />
                  </button>
                )}
                {(hasAnyCollection || hasLooseBookmarks) && (
                  <LabelAction onClick={() => setIsCreating((v) => !v)} icon={<Plus className="w-3.5 h-3.5" />}>
                    {strings.t('Bộ mới', 'New')}
                  </LabelAction>
                )}
              </>
            )
          }
        >
          {isSearching ? strings.t('Kết quả', 'Results') : strings.t('Kệ sách', 'Shelves')}
        </SectionLabel>

        {isCreating && !isSearching && (
          <form onSubmit={handleCreate} className="mb-3 flex items-center gap-2">
            <input
              type="text"
              autoFocus
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder={strings.t('Tên bộ sưu tập', 'Collection name')}
              className={textInput}
            />
            <button type="submit" className={primaryBtn} disabled={!newTitle.trim()}>
              {strings.t('Tạo', 'Create')}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsCreating(false);
                setNewTitle('');
              }}
              className={iconBtn}
              aria-label={strings.t('Huỷ', 'Cancel')}
            >
              <X className="w-4 h-4" />
            </button>
          </form>
        )}

        {groups.length > 0 ? (
          <div className="border-y border-[var(--color-border)] divide-y divide-[var(--color-border)]">{groups}</div>
        ) : isSearching ? (
          <EmptyNote>{strings.t('Không tìm thấy mục nào.', 'No matches.')}</EmptyNote>
        ) : (
          <EmptyNote
            action={
              <>
                {!hasAnyCollection && !isCreating && (
                  <button onClick={() => setIsCreating(true)} className={primaryBtn}>
                    <Plus className="w-3.5 h-3.5" />
                    <span>{strings.t('Tạo bộ sưu tập', 'New collection')}</span>
                  </button>
                )}
                <button onClick={() => navigate('records')} className={secondaryBtn}>
                  <Compass className="w-3.5 h-3.5" />
                  <span>{strings.t('Đến Điển tịch', 'Go to Records')}</span>
                </button>
              </>
            }
          >
            {strings.t('Tàng thư còn trống.', 'The shelf is empty.')}
          </EmptyNote>
        )}
      </section>
    </div>
  );
};

interface BookshelfRowProps {
  item: BookshelfItem;
  searchQuery?: string;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onRemoveFromCollection?: () => void;
  isLoose?: boolean;
}

const BookshelfRow: React.FC<BookshelfRowProps> = ({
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
  const [showAssign, setShowAssign] = useState(false);

  const progress = recordsRuntime.progress[item.id];
  const userCollections = bookshelfState?.collections || [];

  const recData = item.type === 'record' ? recordCatalog[item.id] : null;
  const ovData = item.type === 'record' ? worldOverlayRecords[item.id] : null;
  const enTitle = ovData?.title_en || recData?.title_en;
  const enSubtitle = ovData?.subtitle_en || recData?.subtitle_en;
  const cardTitle = !strings.isVietnamese && enTitle && enTitle.trim() ? enTitle.trim() : item.title;
  const cardSubtitle =
    !strings.isVietnamese && enSubtitle && enSubtitle.trim() ? enSubtitle.trim() : item.subtitle;

  const matchingSection = useMemo(() => {
    if (item.type !== 'record' || !searchQuery?.trim()) return null;
    const baseSections = richRecordCatalog[item.id]?.sections || [];
    const ov = worldOverlayRecords[item.id];
    const overlaySections = ov?.sections || [];
    const indexed = extractSectionsWithText([...baseSections, ...overlaySections]);
    return findBestMatchingSection(indexed, searchQuery.trim());
  }, [item.id, item.type, searchQuery, worldOverlayRecords]);

  const handleOpen = () => {
    if (item.type === 'record') {
      const params: Record<string, string> = { recordId: item.id };
      if (matchingSection?.sectionId) params.sectionId = matchingSection.sectionId;
      if (searchQuery?.trim()) params.query = searchQuery.trim();
      navigate('records', 'records/reader', params);
    } else if (item.type === 'script') {
      navigate('scripts', 'scripts/editor');
    } else {
      navigate('scripts', 'scripts/life-profile', { lifeId: item.id });
    }
  };

  const featuredImg = useMemo(() => {
    if (item.type === 'record') return resolveRecordWallpaper(item.id, worldOverlayRecords);
    if (item.type === 'life') {
      return livesCollection?.lives[item.id]?.featuredImage || livesCollection?.lives[item.id]?.images?.[0];
    }
    return undefined;
  }, [item.id, item.type, worldOverlayRecords, livesCollection]);

  const typeLabel =
    item.type === 'record'
      ? strings.t('Điển tịch', 'Record')
      : item.type === 'script'
      ? strings.t('Bản thảo', 'Script')
      : strings.t('Nhân vật', 'Life');

  const metaLine = [
    typeLabel,
    cardSubtitle ? strings.recordCategoryLabel(cardSubtitle) : '',
    progress?.lastSectionLabel ? `↳ ${strings.recordSectionTitle(progress.lastSectionLabel)}` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const FallbackIcon = item.type === 'record' ? BookOpen : item.type === 'script' ? Feather : User;

  return (
    <div className="group relative px-3 py-2.5 flex items-center gap-3 hover:bg-[var(--color-hover-bg)] transition-colors">
      <button type="button" onClick={handleOpen} className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer">
        <Thumb
          src={featuredImg}
          alt={item.title}
          contain={item.type === 'life'}
          fallback={<FallbackIcon className="w-4 h-4" />}
        />
        <div className="min-w-0 flex-1">
          <div className="font-reading font-semibold text-sm text-[var(--color-ink)] group-hover:text-[var(--color-astral)] transition-colors truncate">
            <HighlightMatch text={cardTitle} query={searchQuery || ''} />
          </div>
          <div className="text-[11px] text-[var(--color-ink-muted)] truncate">{metaLine}</div>
          {matchingSection?.snippet && (
            <div className="mt-1 text-[11px] font-reading italic text-[var(--color-ink-secondary)] line-clamp-2">
              {matchingSection.sectionTitle && (
                <span className="not-italic font-semibold text-[var(--color-astral)]">
                  {matchingSection.sectionTitle}:{' '}
                </span>
              )}
              <HighlightMatch text={matchingSection.snippet} query={searchQuery || ''} />
            </div>
          )}
        </div>
      </button>

      <div className="flex items-center shrink-0">
        {isLoose && userCollections.length > 0 && (
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowAssign((v) => !v)}
              className={iconBtn}
              title={strings.t('Thêm vào bộ sưu tập', 'Add to collection')}
            >
              <FolderPlus className="w-4 h-4" />
            </button>
            {showAssign && (
              <>
                <div className="fixed inset-0 z-20" onClick={() => setShowAssign(false)} />
                <div className="absolute right-0 top-full mt-1 w-48 rounded-xl bg-[var(--color-paper-raised)] border border-[var(--color-border)] shadow-lg py-1 z-30">
                  {userCollections.map((c) => {
                    const cLabel =
                      c.id === 'col_favorites' && c.name === 'Yêu thích' ? strings.t('Yêu thích', 'Favorites') : c.name;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          addItemToCollection(c.id, item.id);
                          showToast(strings.t(`Đã thêm vào "${cLabel}"`, `Added to "${cLabel}"`));
                          setShowAssign(false);
                        }}
                        className="w-full text-left px-3 py-1.5 text-xs text-[var(--color-ink)] hover:bg-[var(--color-hover-tint)] truncate cursor-pointer"
                      >
                        {cLabel}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={onToggleBookmark}
          className={`p-2 rounded-lg transition-colors cursor-pointer ${
            isBookmarked
              ? 'text-[var(--color-astral)] hover:text-rose-500'
              : 'text-[var(--color-ink-muted)] hover:text-[var(--color-astral)]'
          }`}
          title={isBookmarked ? strings.t('Bỏ đánh dấu', 'Remove bookmark') : strings.t('Đánh dấu', 'Bookmark')}
        >
          <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
        </button>

        {onRemoveFromCollection && (
          <button
            type="button"
            onClick={onRemoveFromCollection}
            className={iconBtnDanger}
            title={strings.t('Bỏ khỏi bộ sưu tập', 'Remove from collection')}
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
};
