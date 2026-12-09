import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import {
  Plus,
  Trash2,
  FolderOpen,
  ChevronDown,
  X,
  Pencil,
  Check,
  Search,
  BookOpen,
  Feather,
  User,
} from 'lucide-react';
import { bookshelfCatalog } from '../../data/bookshelfCatalog';
import { recordCatalog } from '../../data/recordCatalog';
import { BookshelfCollection, BookshelfItem } from '../../types';
import { resolveRecordWallpaper } from './BookshelfIndexView';
import { Collapse,
  PageHeader,
  EmptyNote,
  Thumb,
  ConfirmDialog,
  LabelAction,
  primaryBtn,
  iconBtn,
  iconBtnDanger,
  textInput,
} from '../common/PageKit';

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
  const [expandedColls, setExpandedColls] = useState<Record<string, boolean>>({});
  const [selectedColForAdd, setSelectedColForAdd] = useState<string | null>(null);
  const [addSearchQuery, setAddSearchQuery] = useState('');
  const [editingColId, setEditingColId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const collections: BookshelfCollection[] = bookshelfState?.collections || [];

  const allCatalogItems: BookshelfItem[] = useMemo(() => {
    const deletedSet = new Set(worldUpdates?.deletedRecordIds || []);
    const map = new Map<string, BookshelfItem>();

    Object.values(bookshelfCatalog || {}).forEach((item) => {
      if (item && !deletedSet.has(item.id) && !worldOverlayRecords?.[item.id]?.deleted) {
        map.set(item.id, resolveBookshelfItem(item.id) || item);
      }
    });
    [...Object.keys(recordCatalog || {}), ...Object.keys(worldOverlayRecords || {})].forEach((recId) => {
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
    coll.id === 'col_favorites' && coll.name === 'Yêu thích' ? strings.t('Yêu thích', 'Favorites') : coll.name;

  const displayCollDesc = (coll: BookshelfCollection) =>
    coll.id === 'col_favorites' && coll.description === 'Những trang ghi chép và nhân vật khắc sâu nhất'
      ? strings.t('Những trang ghi chép và nhân vật khắc sâu nhất', 'The most deeply etched records and lives')
      : coll.description;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    createCollection(newTitle.trim(), '');
    showToast(strings.t(`Đã tạo "${newTitle.trim()}"`, `Created "${newTitle.trim()}"`));
    setNewTitle('');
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
    showToast(strings.t('Đã lưu', 'Saved'));
  };

  const openItem = (item: BookshelfItem) => {
    if (item.type === 'record') navigate('records', 'records/reader', { recordId: item.id });
    else if (item.type === 'script') navigate('scripts', 'scripts/editor');
    else navigate('scripts', 'scripts/life-profile', { lifeId: item.id });
  };

  const itemImage = (item: BookshelfItem) =>
    item.type === 'record'
      ? resolveRecordWallpaper(item.id, worldOverlayRecords)
      : item.type === 'life'
      ? livesCollection?.lives[item.id]?.featuredImage || livesCollection?.lives[item.id]?.images?.[0]
      : undefined;

  const typeLabel = (item: BookshelfItem) =>
    item.type === 'record'
      ? strings.t('Điển tịch', 'Record')
      : item.type === 'script'
      ? strings.t('Bản thảo', 'Script')
      : strings.t('Nhân vật', 'Life');

  const fallbackIcon = (item: BookshelfItem) =>
    item.type === 'record' ? (
      <BookOpen className="w-4 h-4" />
    ) : item.type === 'script' ? (
      <Feather className="w-4 h-4" />
    ) : (
      <User className="w-4 h-4" />
    );

  const deletingColl = collections.find((c) => c.id === confirmDeleteId);

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 animate-fade-in">
      <PageHeader
        backLabel={strings.t('Tàng thư', 'Shelf')}
        onBack={goBack}
        title={strings.t('Bộ Sưu Tập', 'Collections')}
        actions={
          <button
            type="button"
            onClick={() => setIsCreating((v) => !v)}
            className={iconBtn}
            title={strings.t('Tạo bộ sưu tập', 'New collection')}
          >
            <Plus className="w-5 h-5" />
          </button>
        }
      />

      <div className="mt-8">
        {isCreating && (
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
            <button type="button" onClick={() => setIsCreating(false)} className={iconBtn}>
              <X className="w-4 h-4" />
            </button>
          </form>
        )}

        {collections.length === 0 ? (
          !isCreating && (
            <EmptyNote
              action={
                <button onClick={() => setIsCreating(true)} className={primaryBtn}>
                  <Plus className="w-3.5 h-3.5" />
                  <span>{strings.t('Tạo bộ sưu tập', 'New collection')}</span>
                </button>
              }
            >
              {strings.t('Chưa có bộ sưu tập nào.', 'No collections yet.')}
            </EmptyNote>
          )
        ) : (
          <div className="border-y border-[var(--color-border)] divide-y divide-[var(--color-border)]">
          {collections.map((coll) => {
            const isExpanded = !!expandedColls[coll.id];
            const isEditing = editingColId === coll.id;
            const isAdding = selectedColForAdd === coll.id;
            const items = (coll.itemIds || [])
              .map((id) => resolveBookshelfItem(id))
              .filter((item): item is BookshelfItem => Boolean(item));
            const collTitle = displayCollName(coll);
            const collDesc = displayCollDesc(coll);

            const q = addSearchQuery.trim().toLowerCase();
            const candidates = isAdding
              ? allCatalogItems
                  .filter((i) => !coll.itemIds.includes(i.id))
                  .filter(
                    (c) =>
                      !q ||
                      (c.title || '').toLowerCase().includes(q) ||
                      (c.subtitle || '').toLowerCase().includes(q) ||
                      strings.recordCategoryLabel(c.subtitle || '').toLowerCase().includes(q)
                  )
              : [];

            return (
              <div key={coll.id}>
                {isEditing ? (
                  <div className="py-3 space-y-2">
                    <input
                      type="text"
                      autoFocus
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      placeholder={strings.t('Tên', 'Name')}
                      className={textInput}
                    />
                    <input
                      type="text"
                      value={editDesc}
                      onChange={(e) => setEditDesc(e.target.value)}
                      placeholder={strings.t('Ghi chú (tuỳ chọn)', 'Note (optional)')}
                      className={textInput}
                    />
                    <div className="flex justify-end gap-1">
                      <button type="button" onClick={() => setEditingColId(null)} className={iconBtn}>
                        <X className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(coll.id)}
                        className={primaryBtn}
                        disabled={!editName.trim()}
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{strings.t('Lưu', 'Save')}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-1 pl-3 pr-1 py-2">
                    <button
                      type="button"
                      onClick={() => setExpandedColls((p) => ({ ...p, [coll.id]: !p[coll.id] }))}
                      className="flex items-center gap-3 flex-1 min-w-0 py-1 text-left cursor-pointer"
                    >
                      <FolderOpen className="w-4 h-4 text-[var(--color-astral)] shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="font-reading font-semibold text-sm text-[var(--color-ink)] truncate">
                          {collTitle}
                        </div>
                        <div className="text-[11px] text-[var(--color-ink-muted)] truncate">
                          {strings.itemCount(items.length)}
                          {collDesc ? ` · ${collDesc}` : ''}
                        </div>
                      </div>
                      <ChevronDown
                        className={`w-4 h-4 shrink-0 text-[var(--color-ink-muted)] transition-transform duration-200 ${
                          isExpanded ? 'rotate-180 text-[var(--color-astral)]' : ''
                        }`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAddSearchQuery('');
                        setSelectedColForAdd(isAdding ? null : coll.id);
                      }}
                      className={`${iconBtn} ${isAdding ? 'text-[var(--color-astral)]' : ''}`}
                      title={strings.t('Thêm mục', 'Add items')}
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStartEdit(coll)}
                      className={iconBtn}
                      title={strings.t('Sửa', 'Edit')}
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(coll.id)}
                      className={iconBtnDanger}
                      title={strings.t('Xoá', 'Delete')}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {/* Thêm mục */}
                {isAdding && (
                  <div className="border-t border-[var(--color-border)] py-3 pl-4 space-y-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-[var(--color-ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        autoFocus
                        value={addSearchQuery}
                        onChange={(e) => setAddSearchQuery(e.target.value)}
                        placeholder={strings.t('Tìm điển tịch, nhân vật…', 'Search records, lives…')}
                        className={`${textInput} pl-9`}
                      />
                    </div>
                    {candidates.length === 0 ? (
                      <div className="py-3 text-center text-xs text-[var(--color-ink-muted)]">
                        {strings.t('Không có mục phù hợp.', 'No matching items.')}
                      </div>
                    ) : (
                      <div className="max-h-60 overflow-y-auto rounded-lg border border-[var(--color-border)] divide-y divide-[var(--color-border)] bg-[var(--color-paper-card)]">
                        {candidates.map((cand) => (
                          <button
                            key={cand.id}
                            type="button"
                            onClick={() => {
                              addItemToCollection(coll.id, cand.id);
                              showToast(strings.t(`Đã thêm "${cand.title}"`, `Added "${cand.title}"`));
                            }}
                            className="w-full px-3 py-2 flex items-center gap-2.5 text-left hover:bg-[var(--color-hover-tint)] transition-colors cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5 text-[var(--color-astral)] shrink-0" />
                            <span className="text-xs font-semibold text-[var(--color-ink)] truncate flex-1">
                              {cand.title}
                            </span>
                            <span className="text-[10px] text-[var(--color-ink-muted)] shrink-0">
                              {typeLabel(cand)}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Danh sách mục */}
                <Collapse open={isExpanded}>
                  <div className="border-t border-[var(--color-border)] divide-y divide-[var(--color-border)] pl-4">
                    {items.length === 0 ? (
                      <div className="px-4 py-4 text-xs text-[var(--color-ink-muted)] flex items-center justify-between">
                        <span>{strings.t('Chưa có mục nào.', 'Nothing here yet.')}</span>
                        {!isAdding && (
                          <LabelAction
                            onClick={() => {
                              setAddSearchQuery('');
                              setSelectedColForAdd(coll.id);
                            }}
                            icon={<Plus className="w-3.5 h-3.5" />}
                          >
                            {strings.t('Thêm', 'Add')}
                          </LabelAction>
                        )}
                      </div>
                    ) : (
                      items.map((item) => (
                        <div
                          key={item.id}
                          className="group px-3 py-2.5 flex items-center gap-3 hover:bg-[var(--color-hover-bg)] transition-colors"
                        >
                          <button
                            type="button"
                            onClick={() => openItem(item)}
                            className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer"
                          >
                            <Thumb
                              src={itemImage(item)}
                              alt={item.title}
                              size="sm"
                              contain={item.type === 'life'}
                              fallback={fallbackIcon(item)}
                            />
                            <div className="min-w-0">
                              <div className="text-sm font-reading font-semibold text-[var(--color-ink)] group-hover:text-[var(--color-astral)] truncate">
                                {item.title}
                              </div>
                              <div className="text-[11px] text-[var(--color-ink-muted)] truncate">
                                {[typeLabel(item), item.subtitle ? strings.recordCategoryLabel(item.subtitle) : '']
                                  .filter(Boolean)
                                  .join(' · ')}
                              </div>
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              removeItemFromCollection(coll.id, item.id);
                              showToast(strings.t('Đã bỏ khỏi bộ sưu tập', 'Removed from collection'));
                            }}
                            className={iconBtnDanger}
                            title={strings.t('Bỏ khỏi bộ sưu tập', 'Remove')}
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </Collapse>
              </div>
            );
          })}
          </div>
        )}
      </div>

      {deletingColl && (
        <ConfirmDialog
          title={strings.t(
            `Xoá bộ sưu tập "${displayCollName(deletingColl)}"?`,
            `Delete "${displayCollName(deletingColl)}"?`
          )}
          description={strings.t('Các mục bên trong vẫn được giữ.', 'Items inside are kept.')}
          confirmLabel={strings.t('Xoá', 'Delete')}
          cancelLabel={strings.t('Huỷ', 'Cancel')}
          onCancel={() => setConfirmDeleteId(null)}
          onConfirm={() => {
            const name = displayCollName(deletingColl);
            deleteCollection(deletingColl.id);
            setConfirmDeleteId(null);
            showToast(strings.t(`Đã xoá "${name}"`, `Deleted "${name}"`));
          }}
        />
      )}
    </div>
  );
};
