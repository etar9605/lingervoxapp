import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { CodexFrame } from '../layout/CodexFrame';
import { AstralDivider } from '../layout/AstralDivider';
import {
  ArrowLeft,
  Layers,
  Plus,
  Trash2,
  FolderOpen,
  ChevronRight,
  ChevronDown,
  X,
  Pencil,
  Check,
  Search,
} from 'lucide-react';
import { bookshelfCatalog } from '../../data/bookshelfCatalog';
import { recordCatalog } from '../../data/recordCatalog';
import { BookshelfCollection, BookshelfItem } from '../../types';
import { resolveRecordWallpaper } from './BookshelfIndexView';

export const CollectionListView: React.FC = () => {
  const {
    goBack,
    navigate,
    bookshelfState,
    livesCollection,
    worldOverlayRecords,
    worldUpdates,
    createCollection,
    renameCollection,
    deleteCollection,
    removeItemFromCollection,
    addItemToCollection,
    resolveBookshelfItem,
    showToast,
    strings,
  } = useApp();

  const [isCreating, setIsCreating] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [expandedColls, setExpandedColls] = useState<Record<string, boolean>>({});
  const [selectedColForAdd, setSelectedColForAdd] = useState<string | null>(null);
  const [addSearchQuery, setAddSearchQuery] = useState('');

  // Edit collection state
  const [editingColId, setEditingColId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');

  // Delete confirmation state
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const collections: BookshelfCollection[] = bookshelfState?.collections || [];
  const allCatalogItems: BookshelfItem[] = useMemo(() => {
    const deletedSet = new Set(worldUpdates?.deletedRecordIds || []);
    const map = new Map<string, BookshelfItem>();

    Object.values(bookshelfCatalog || {}).forEach((item) => {
      if (item && !deletedSet.has(item.id) && !worldOverlayRecords?.[item.id]?.deleted) {
        const resolved = resolveBookshelfItem(item.id) || item;
        map.set(item.id, resolved);
      }
    });

    Object.keys(recordCatalog || {}).forEach((recId) => {
      if (!deletedSet.has(recId) && !worldOverlayRecords?.[recId]?.deleted && !map.has(recId)) {
        const resolved = resolveBookshelfItem(recId);
        if (resolved) map.set(recId, resolved);
      }
    });

    Object.keys(worldOverlayRecords || {}).forEach((recId) => {
      if (!deletedSet.has(recId) && !worldOverlayRecords?.[recId]?.deleted && !map.has(recId)) {
        const resolved = resolveBookshelfItem(recId);
        if (resolved) map.set(recId, resolved);
      }
    });

    Object.keys(livesCollection?.lives || {}).forEach((lifeId) => {
      if (!map.has(lifeId)) {
        const resolved = resolveBookshelfItem(lifeId);
        if (resolved) map.set(lifeId, resolved);
      }
    });

    return Array.from(map.values());
  }, [worldUpdates?.deletedRecordIds, worldOverlayRecords, livesCollection?.lives, resolveBookshelfItem]);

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

  const handleStartEdit = (coll: BookshelfCollection) => {
    setEditingColId(coll.id);
    setEditName(displayCollName(coll));
    setEditDesc(displayCollDesc(coll) || '');
  };

  const handleSaveEdit = (collId: string) => {
    if (!editName.trim()) return;
    renameCollection(collId, editName.trim(), editDesc.trim());
    setEditingColId(null);
    showToast(strings.t('Đã cập nhật bộ sưu tập', 'Collection updated'));
  };

  const toggleExpand = (id: string) => {
    setExpandedColls((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 animate-fade-in space-y-6">
      {/* Back button */}
      <button
        onClick={goBack}
        className="inline-flex items-center gap-2 text-xs text-[var(--color-ink-secondary)] hover:text-[var(--color-astral)] transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{strings.t('Quay lại', 'Back')}</span>
      </button>

      {/* Header */}
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[var(--color-paper-sunken)] text-[var(--color-astral)] border border-[var(--color-border)]">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-reading font-bold text-[var(--color-ink)]">
                {strings.t('Bộ Sưu Tập', 'Collections')}
              </h1>
              <p className="text-xs text-[var(--color-ink-secondary)] font-reading mt-0.5">
                {strings.t(
                  `${collections.length} bộ sưu tập hiện có`,
                  `${collections.length} collection${collections.length === 1 ? '' : 's'} available`
                )}
              </p>
            </div>
          </div>

          <button
            onClick={() => setIsCreating(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[var(--color-paper-raised)] border border-[var(--color-border-strong)] hover:border-[var(--color-hover-border)] hover:bg-[var(--color-hover-tint)] text-[var(--color-ink)] text-xs font-semibold transition-all shadow-xs self-start sm:self-auto cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[var(--color-astral)]" />
            <span>{strings.t('Tạo Bộ Sưu Tập Mới', 'Create New Collection')}</span>
          </button>
        </div>
        <AstralDivider verticalPadding="pt-2" />
      </div>

      {/* New collection form */}
      {isCreating && (
        <CodexFrame className="p-6 bg-[var(--color-paper-raised)] space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-reading font-semibold text-base text-[var(--color-ink)]">
              {strings.t('Tạo bộ sưu tập mới', 'Create new collection')}
            </h3>
            <button
              onClick={() => setIsCreating(false)}
              className="text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="block text-xs font-mono uppercase text-[var(--color-ink-secondary)] mb-1">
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
                className="w-full px-3.5 py-2 text-sm rounded-lg bg-[var(--color-paper-sunken)] border border-[var(--color-border)] focus:outline-none focus:border-[var(--color-hover-border)] text-[var(--color-ink)]"
              />
            </div>
            <div>
              <label className="block text-xs font-mono uppercase text-[var(--color-ink-secondary)] mb-1">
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
                className="w-full px-3.5 py-2 text-sm rounded-lg bg-[var(--color-paper-sunken)] border border-[var(--color-border)] focus:outline-none focus:border-[var(--color-hover-border)] text-[var(--color-ink)] resize-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="px-4 py-2 text-xs rounded-lg text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)]"
              >
                {strings.t('Hủy', 'Cancel')}
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs rounded-lg bg-[var(--color-astral)] text-white hover:opacity-90 font-medium shadow-xs"
              >
                {strings.t('Khởi tạo bộ sưu tập', 'Create collection')}
              </button>
            </div>
          </form>
        </CodexFrame>
      )}

      {/* Collections List */}
      <div className="space-y-4">
        {collections.length === 0 ? (
          <CodexFrame className="p-12 text-center bg-[var(--color-paper-raised)]/50">
            <Layers className="w-10 h-10 mx-auto text-[var(--color-ink-muted)] mb-3 opacity-40" />
            <h3 className="font-reading font-semibold text-base text-[var(--color-ink)]">
              {strings.t('Chưa có bộ sưu tập nào', 'No collections yet')}
            </h3>
            <p className="text-xs text-[var(--color-ink-secondary)] mt-1 font-reading max-w-md mx-auto">
              {strings.t(
                'Hãy tạo bộ sưu tập đầu tiên để gom nhóm các điển tịch và bản thảo có cùng mạch truyện.',
                'Create your first collection to group records and scripts that share a narrative thread.'
              )}
            </p>
          </CodexFrame>
        ) : (
          collections.map((coll: BookshelfCollection) => {
            const isExpanded = !!expandedColls[coll.id];
            const isEditing = editingColId === coll.id;
            const isConfirmingDelete = confirmDeleteId === coll.id;
            const items = (coll.itemIds || [])
              .map((id) => resolveBookshelfItem(id))
              .filter((item): item is BookshelfItem => Boolean(item));
            const collTitle = displayCollName(coll);
            const collDesc = displayCollDesc(coll);

            return (
              <div
                key={coll.id}
                className="rounded-xl bg-[var(--color-paper-raised)] border border-[var(--color-border)] hover:border-[var(--color-hover-border)] overflow-hidden shadow-xs transition-all"
              >
                {/* Delete confirmation banner */}
                {isConfirmingDelete && (
                  <div className="px-4 py-3 bg-rose-500/10 border-b border-rose-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <span className="text-rose-600 dark:text-rose-400 font-medium">
                      {strings.t(
                        `Xác nhận xóa bộ sưu tập "${collTitle}"? Các mục lưu trữ bên trong vẫn được giữ lại.`,
                        `Confirm deleting collection "${collTitle}"? Saved items inside will be preserved.`
                      )}
                    </span>
                    <div className="flex items-center gap-2 self-end sm:self-auto">
                      <button
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-3 py-1 rounded-md text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] bg-[var(--color-paper-raised)] border border-[var(--color-border)]"
                      >
                        {strings.t('Hủy', 'Cancel')}
                      </button>
                      <button
                        onClick={() => {
                          deleteCollection(coll.id);
                          setConfirmDeleteId(null);
                          showToast(
                            strings.t(
                              `Đã xóa bộ sưu tập "${collTitle}"`,
                              `Deleted collection "${collTitle}"`
                            )
                          );
                        }}
                        className="px-3 py-1 rounded-md bg-rose-600 text-white hover:bg-rose-700 font-medium shadow-xs"
                      >
                        {strings.t('Xác nhận xóa', 'Confirm delete')}
                      </button>
                    </div>
                  </div>
                )}

                {/* Edit collection form */}
                {isEditing ? (
                  <div className="p-4 space-y-3 bg-[var(--color-paper-sunken)]/60 border-b border-[var(--color-border)]">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono uppercase text-[var(--color-astral)] font-semibold">
                        {strings.t('Chỉnh sửa bộ sưu tập', 'Edit collection')}
                      </span>
                      <button
                        onClick={() => setEditingColId(null)}
                        className="text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div>
                      <label className="block text-[11px] font-mono uppercase text-[var(--color-ink-secondary)] mb-1">
                        {strings.t('Tên bộ sưu tập *', 'Collection name *')}
                      </label>
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="w-full px-3 py-1.5 text-sm rounded-lg bg-[var(--color-paper-raised)] border border-[var(--color-border)] text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-hover-border)]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-mono uppercase text-[var(--color-ink-secondary)] mb-1">
                        {strings.t('Mô tả', 'Description')}
                      </label>
                      <textarea
                        value={editDesc}
                        onChange={(e) => setEditDesc(e.target.value)}
                        rows={2}
                        className="w-full px-3 py-1.5 text-sm rounded-lg bg-[var(--color-paper-raised)] border border-[var(--color-border)] text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-hover-border)] resize-none"
                      />
                    </div>
                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setEditingColId(null)}
                        className="px-3 py-1.5 text-xs rounded-lg text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)]"
                      >
                        {strings.t('Hủy', 'Cancel')}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(coll.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs rounded-lg bg-[var(--color-astral)] text-white hover:opacity-90 font-medium"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{strings.t('Lưu thay đổi', 'Save changes')}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Collection header */
                  <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div
                      onClick={() => toggleExpand(coll.id)}
                      className="flex items-start gap-3 flex-1 cursor-pointer min-w-0"
                    >
                      <div className="p-2.5 rounded-lg bg-[var(--color-paper-sunken)] text-[var(--color-astral)] shrink-0 mt-0.5">
                        <FolderOpen className="w-5 h-5" />
                      </div>
                      <div className="flex flex-col min-w-0 flex-1">
                        <h3 className="font-reading font-semibold text-base text-[var(--color-ink)] hover:text-[var(--color-astral)] transition-colors truncate">
                          {collTitle}
                        </h3>
                        {collDesc ? (
                          <p className="text-xs text-[var(--color-ink-secondary)] font-reading mt-1 leading-relaxed line-clamp-2">
                            {collDesc}
                          </p>
                        ) : null}
                        <div className="mt-1">
                          <span className="text-[11px] font-mono text-[var(--color-ink-muted)]">
                            {strings.t(
                              `${coll.itemIds.length} mục lưu trữ`,
                              `${coll.itemIds.length} saved item${
                                coll.itemIds.length === 1 ? '' : 's'
                              }`
                            )}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                      <button
                        onClick={() => {
                          setAddSearchQuery('');
                          setSelectedColForAdd(
                            selectedColForAdd === coll.id ? null : coll.id
                          );
                        }}
                        className="p-2 rounded-lg text-[var(--color-ink-muted)] hover:text-[var(--color-astral)] hover:bg-[var(--color-hover-tint)] transition-colors cursor-pointer"
                        title={strings.t('Thêm mục', 'Add item')}
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleStartEdit(coll)}
                        className="p-2 rounded-lg text-[var(--color-ink-muted)] hover:text-[var(--color-astral)] hover:bg-[var(--color-hover-tint)] transition-colors cursor-pointer"
                        title={strings.t('Chỉnh sửa tên và mô tả', 'Edit name and description')}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setConfirmDeleteId(coll.id)}
                        className="p-2 rounded-lg text-[var(--color-ink-muted)] hover:text-rose-500 hover:bg-[var(--color-hover-tint)] transition-colors cursor-pointer"
                        title={strings.t('Xóa bộ sưu tập', 'Delete collection')}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => toggleExpand(coll.id)}
                        className="p-2 rounded-lg text-[var(--color-ink-muted)] hover:text-[var(--color-astral)] hover:bg-[var(--color-hover-tint)] transition-colors cursor-pointer"
                        title={isExpanded ? strings.t('Thu gọn', 'Collapse') : strings.t('Mở rộng', 'Expand')}
                      >
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4" />
                        ) : (
                          <ChevronRight className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {/* Add item picker dropdown */}
                {selectedColForAdd === coll.id && (() => {
                  const availableCandidates = allCatalogItems.filter(
                    (i) => !coll.itemIds.includes(i.id)
                  );
                  const normalizedQ = addSearchQuery.trim().toLowerCase();
                  const filteredCandidates = !normalizedQ
                    ? availableCandidates
                    : availableCandidates.filter((cand) => {
                        const titleMatch = (cand.title || '').toLowerCase().includes(normalizedQ);
                        const subMatch = (cand.subtitle || '').toLowerCase().includes(normalizedQ);
                        const catMatch = strings
                          .recordCategoryLabel(cand.subtitle || '')
                          .toLowerCase()
                          .includes(normalizedQ);
                        return titleMatch || subMatch || catMatch;
                      });

                  return (
                    <div className="p-4 pt-1 bg-[var(--color-paper-sunken)]/70 space-y-3">
                      <AstralDivider verticalPadding="pb-1" />
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono uppercase text-[var(--color-ink-muted)] font-semibold">
                          {strings.t(
                            'Chọn mục từ giá sách để thêm vào bộ sưu tập:',
                            'Select an item from bookshelf to add to collection:'
                          )}
                        </span>
                        <button
                          onClick={() => {
                            setAddSearchQuery('');
                            setSelectedColForAdd(null);
                          }}
                          className="text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] cursor-pointer shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {availableCandidates.length === 0 ? (
                        <p className="text-xs text-[var(--color-ink-muted)] italic font-reading">
                          {strings.t(
                            'Tất cả các mục trên giá sách đã có trong bộ sưu tập này.',
                            'All bookshelf items are already in this collection.'
                          )}
                        </p>
                      ) : (
                        <>
                          {/* Search bar for quickly finding records/items */}
                          <div className="relative">
                            <Search className="w-3.5 h-3.5 text-[var(--color-ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              type="text"
                              value={addSearchQuery}
                              onChange={(e) => setAddSearchQuery(e.target.value)}
                              placeholder={strings.t(
                                'Tìm nhanh điển tịch, nhân vật, bản thảo...',
                                'Search records, lives, scripts...'
                              )}
                              className="w-full pl-9 pr-8 py-2 text-xs rounded-lg bg-[var(--color-paper-raised)] border border-[var(--color-border)] focus:outline-none focus:border-[var(--color-astral)] text-[var(--color-ink)] placeholder-[var(--color-ink-muted)]"
                            />
                            {addSearchQuery && (
                              <button
                                type="button"
                                onClick={() => setAddSearchQuery('')}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>

                          {filteredCandidates.length === 0 ? (
                            <p className="text-xs text-[var(--color-ink-muted)] italic font-reading py-2 text-center">
                              {strings.t(
                                `Không tìm thấy mục nào khớp với "${addSearchQuery}" mà chưa có trong bộ sưu tập.`,
                                `No items found matching "${addSearchQuery}" that are not already in the collection.`
                              )}
                            </p>
                          ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                              {filteredCandidates.map((cand) => (
                                <button
                                  key={cand.id}
                                  onClick={() => {
                                    addItemToCollection(coll.id, cand.id);
                                    showToast(
                                      strings.t(
                                        `Đã thêm "${cand.title}" vào bộ sưu tập`,
                                        `Added "${cand.title}" to collection`
                                      )
                                    );
                                  }}
                                  className="p-2.5 rounded-lg bg-[var(--color-paper-raised)] border border-[var(--color-border)] text-left hover:border-[var(--color-hover-border)] hover:bg-[var(--color-hover-tint)] flex items-start gap-2.5 transition-all text-xs cursor-pointer"
                                >
                                  <Plus className="w-4 h-4 text-[var(--color-astral)] mt-0.5 shrink-0" />
                                  <div className="flex flex-col min-w-0">
                                    <span className="font-semibold text-[var(--color-ink)] truncate">
                                      {cand.title}
                                    </span>
                                    {cand.subtitle && (
                                      <span className="text-[11px] text-[var(--color-ink-secondary)] font-reading mt-0.5 line-clamp-1">
                                        {strings.recordCategoryLabel(cand.subtitle)}
                                      </span>
                                    )}
                                  </div>
                                </button>
                              ))}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  );
                })()}

                {/* Items in collection list */}
                {isExpanded && (
                  <div className="p-4 pt-1 space-y-2 bg-[var(--color-paper-sunken)]/20">
                    <AstralDivider verticalPadding="pb-2" />
                    {items.length === 0 ? (
                      <p className="text-xs text-[var(--color-ink-muted)] italic py-3 font-reading text-center">
                        {strings.t(
                          'Chưa có mục nào trong bộ sưu tập này.',
                          'No items in this collection yet.'
                        )}
                      </p>
                    ) : (
                      items.map((item) => {
                        const featuredImg =
                          item.type === 'record'
                            ? resolveRecordWallpaper(item.id, worldOverlayRecords)
                            : item.type === 'life'
                            ? livesCollection?.lives[item.id]?.featuredImage ||
                              livesCollection?.lives[item.id]?.images?.[0]
                            : undefined;

                        return (
                          <div
                            key={item.id}
                            className="flex items-center justify-between p-3 rounded-lg bg-[var(--color-paper-sunken)]/50 hover:bg-[var(--color-hover-tint)] border border-transparent hover:border-[var(--color-border)] transition-all"
                          >
                            <div
                              onClick={() => {
                                if (item.type === 'record') {
                                  navigate('records', 'records/reader', { recordId: item.id });
                                } else if (item.type === 'script') {
                                  navigate('scripts', 'scripts/editor');
                                } else {
                                  navigate('scripts', 'scripts/life-profile', { lifeId: item.id });
                                }
                              }}
                              className="flex items-center gap-3 cursor-pointer flex-1 min-w-0"
                            >
                              <div className="w-10 h-10 rounded-lg overflow-hidden bg-[var(--color-paper-raised)] text-[var(--color-astral)] shrink-0 border border-[var(--color-border)] flex items-center justify-center">
                                {featuredImg && featuredImg.trim() ? (
                                  <img
                                    src={featuredImg.trim()}
                                    alt={item.title}
                                    className="w-full h-full object-cover"
                                  />
                                ) : null}
                              </div>
                              <div className="flex flex-col min-w-0 flex-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-semibold text-sm text-[var(--color-ink)] hover:text-[var(--color-astral)] transition-colors truncate">
                                    {item.title}
                                  </span>
                                  <span className="text-[10px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded bg-[var(--color-paper-raised)] text-[var(--color-ink-muted)] border border-[var(--color-border)]">
                                    {item.type === 'record'
                                      ? strings.t('Điển tịch', 'Record')
                                      : item.type === 'script'
                                      ? strings.t('Bản thảo', 'Script')
                                      : strings.t('Nhân vật', 'Life')}
                                  </span>
                                </div>
                                {item.subtitle && (
                                  <div className="text-xs text-[var(--color-ink-secondary)] font-reading mt-1 leading-snug">
                                    {strings.recordCategoryLabel(item.subtitle)}
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0 ml-3">
                              <button
                                onClick={() => {
                                  removeItemFromCollection(coll.id, item.id);
                                  showToast(
                                    strings.t('Đã xóa khỏi bộ sưu tập', 'Removed from collection')
                                  );
                                }}
                                className="p-1.5 rounded-lg text-[var(--color-ink-muted)] hover:text-rose-500 hover:bg-[var(--color-hover-tint)] transition-colors"
                                title={strings.t('Bỏ khỏi bộ sưu tập', 'Remove from collection')}
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
