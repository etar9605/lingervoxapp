import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { BookOpen, Bookmark, MapPin } from 'lucide-react';
import { bookshelfCatalog } from '../../data/bookshelfCatalog';
import { resolveRecordWallpaper } from './BookshelfIndexView';
import { PageHeader, SectionLabel, ListFrame, EmptyNote, primaryBtn, secondaryBtn, plainBlock } from '../common/PageKit';

export const BookshelfItemView: React.FC = () => {
  const {
    route,
    goBack,
    navigate,
    bookshelfState,
    recordsRuntime,
    livesCollection,
    worldOverlayRecords,
    toggleBookmark,
    resolveBookshelfItem,
    strings,
  } = useApp();

  const [imgError, setImgError] = useState(false);

  const itemId = route.params?.id || '';
  const item = resolveBookshelfItem(itemId) || bookshelfCatalog[itemId];

  if (!item) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-8 animate-fade-in">
        <PageHeader backLabel={strings.t('Tàng thư', 'Shelf')} onBack={goBack} title={strings.t('Không tìm thấy', 'Not found')} />
        <div className="mt-8">
          <EmptyNote>{strings.t('Mục này không còn trong Tàng thư.', 'This item is no longer on the shelf.')}</EmptyNote>
        </div>
      </div>
    );
  }

  const progress = recordsRuntime.progress[itemId];
  const isBookmarked = (bookshelfState.bookmarks || []).some((b) => b.itemId === itemId);
  const positionBookmarks = (recordsRuntime.positionBookmarks || []).filter((b) => b.recordId === itemId);

  const handleOpenContent = () => {
    if (item.type === 'record') navigate('records', 'records/reader', { recordId: itemId });
    else if (item.type === 'script') navigate('scripts', 'scripts/editor');
    else navigate('scripts', 'scripts/life-profile', { lifeId: itemId });
  };

  const featuredImg =
    item.type === 'record'
      ? resolveRecordWallpaper(item.id, worldOverlayRecords)
      : item.type === 'life'
      ? livesCollection?.lives[item.id]?.featuredImage || livesCollection?.lives[item.id]?.images?.[0]
      : undefined;

  const typeLabel =
    item.type === 'record'
      ? strings.t('Điển tịch', 'Record')
      : item.type === 'script'
      ? strings.t('Bản thảo', 'Script')
      : strings.t('Nhân vật', 'Life');

  const hasImage = Boolean(featuredImg && featuredImg.trim() && !imgError);

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 animate-fade-in">
      <PageHeader
        backLabel={strings.t('Tàng thư', 'Shelf')}
        onBack={goBack}
        title={item.title}
        meta={[typeLabel, item.subtitle ? strings.recordCategoryLabel(item.subtitle) : ''].filter(Boolean).join(' · ')}
      />

      <div className="mt-8">
        {hasImage && (
          <div className="h-44 sm:h-56 rounded-2xl overflow-hidden mb-4">
            <img
              src={featuredImg!.trim()}
              alt={item.title}
              onError={() => setImgError(true)}
              className={`w-full h-full ${item.type === 'life' ? 'object-contain p-3' : 'object-cover'}`}
              style={item.type === 'life' ? undefined : { objectPosition: '50% 20%' }}
            />
          </div>
        )}
        <div className={`${plainBlock} flex items-center justify-between gap-3 flex-wrap`}>
          <div className="text-xs text-[var(--color-ink-secondary)] font-reading min-w-0">
            {progress?.lastSectionLabel ? (
              <>
                {strings.t('Đang dừng ở', 'Stopped at')}{' '}
                <span className="text-[var(--color-ink)] font-semibold">
                  {strings.recordSectionTitle(progress.lastSectionLabel)}
                </span>
              </>
            ) : (
              <span className="text-[var(--color-ink-muted)]">{strings.t('Chưa đọc', 'Unread')}</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => toggleBookmark(itemId)}
              className={`${secondaryBtn} ${isBookmarked ? 'text-[var(--color-astral)]' : ''}`}
              title={isBookmarked ? strings.t('Bỏ đánh dấu', 'Remove bookmark') : strings.t('Đánh dấu', 'Bookmark')}
            >
              <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
            </button>
            <button type="button" onClick={handleOpenContent} className={primaryBtn}>
              <BookOpen className="w-3.5 h-3.5" />
              <span>{progress?.lastSectionLabel ? strings.t('Đọc tiếp', 'Continue') : strings.t('Mở', 'Open')}</span>
            </button>
          </div>
        </div>
      </div>

      {positionBookmarks.length > 0 && (
        <section className="mt-8">
          <SectionLabel>{strings.t('Vị trí đã lưu', 'Saved spots')}</SectionLabel>
          <ListFrame>
            {positionBookmarks.map((bm) => (
              <button
                key={bm.id}
                type="button"
                onClick={() => navigate('records', 'records/reader', { recordId: bm.recordId, sectionId: bm.sectionId })}
                className="group w-full px-4 py-3 flex items-center gap-3 text-left hover:bg-[var(--color-hover-bg)] transition-colors cursor-pointer"
              >
                <MapPin className="w-4 h-4 text-[var(--color-astral)] shrink-0" />
                <span className="flex-1 text-sm font-reading text-[var(--color-ink)] group-hover:text-[var(--color-astral)] truncate">
                  {strings.recordSectionTitle(bm.sectionLabel)}
                </span>
                <span className="text-[11px] font-mono text-[var(--color-ink-muted)]">
                  {new Date(bm.createdAt).toLocaleDateString()}
                </span>
              </button>
            ))}
          </ListFrame>
        </section>
      )}
    </div>
  );
};
