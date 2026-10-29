import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { CodexFrame } from '../layout/CodexFrame';
import { AstralDivider } from '../layout/AstralDivider';
import {
  ArrowLeft,
  BookOpen,
  Bookmark,
  Clock,
} from 'lucide-react';
import { bookshelfCatalog } from '../../data/bookshelfCatalog';
import { resolveRecordWallpaper } from './BookshelfIndexView';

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
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        <h2 className="text-xl font-reading font-semibold text-[var(--color-ink)]">
          {strings.t('Không tìm thấy mục trong giá sách', 'Item not found in bookshelf')}
        </h2>
        <button
          onClick={goBack}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs rounded-lg bg-[var(--color-paper-raised)] border border-[var(--color-border)] hover:border-[var(--color-hover-border)] text-[var(--color-ink)]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{strings.t('Quay lại giá sách', 'Back to Bookshelf')}</span>
        </button>
      </div>
    );
  }

  const progress = recordsRuntime.progress[itemId];
  const isBookmarked = (bookshelfState.bookmarks || []).some((b) => b.itemId === itemId);
  const positionBookmarks = (recordsRuntime.positionBookmarks || []).filter(
    (b) => b.recordId === itemId
  );

  const handleOpenContent = () => {
    if (item.type === 'record') {
      navigate('records', 'records/reader', { recordId: itemId });
    } else if (item.type === 'script') {
      navigate('scripts', 'scripts/editor');
    } else {
      navigate('scripts', 'scripts/life-profile', { lifeId: itemId });
    }
  };

  const featuredImg =
    item.type === 'record'
      ? resolveRecordWallpaper(item.id, worldOverlayRecords)
      : item.type === 'life'
      ? livesCollection?.lives[item.id]?.featuredImage || livesCollection?.lives[item.id]?.images?.[0]
      : undefined;

  const typeBadgeLabel =
    item.type === 'record'
      ? strings.t('Điển tịch', 'Record')
      : item.type === 'script'
      ? strings.t('Bản thảo', 'Script')
      : strings.t('Nhân vật', 'Life');

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 animate-fade-in space-y-6">
      {/* Top navigation */}
      <button
        onClick={goBack}
        className="inline-flex items-center gap-2 text-xs text-[var(--color-ink-secondary)] hover:text-[var(--color-astral)] transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{strings.t('Quay lại', 'Back')}</span>
      </button>

      {/* Main card */}
      <CodexFrame className="p-6 md:p-8 bg-[var(--color-paper-raised)]">
        <div className="flex flex-col md:flex-row gap-6 items-start">
          {/* Cover */}
          <div className="w-full md:w-56 h-60 rounded-xl bg-[var(--color-paper-sunken)] border border-[var(--color-border)] overflow-hidden shrink-0 flex items-center justify-center relative shadow-xs">
            {featuredImg && featuredImg.trim() && !imgError ? (
              <img
                src={featuredImg.trim()}
                alt={item.title}
                onError={() => setImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : null}
            <div className="absolute top-2 left-2 px-2 py-0.5 rounded text-[10px] font-mono tracking-wider uppercase backdrop-blur-md bg-black/55 text-[#E6DEC8] border border-white/15">
              {typeBadgeLabel}
            </div>
          </div>

          {/* Details */}
          <div className="flex-1 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h1 className="text-2xl md:text-3xl font-reading font-semibold text-[var(--color-ink)]">
                  {item.title}
                </h1>
                {item.subtitle && (
                  <p className="text-sm text-[var(--color-ink-secondary)] mt-1 font-reading">
                    {strings.recordCategoryLabel(item.subtitle)}
                  </p>
                )}
              </div>

              {/* Bookmark toggle */}
              <button
                onClick={() => toggleBookmark(itemId)}
                className={`p-2 rounded-lg border transition-all cursor-pointer ${
                  isBookmarked
                    ? 'grimoire-toggle-active'
                    : 'border-[var(--color-border)] text-[var(--color-ink-secondary)] hover:text-[var(--color-astral)] hover:bg-[var(--color-hover-tint)]'
                }`}
                title={
                  isBookmarked
                    ? strings.t('Bỏ đánh dấu', 'Remove bookmark')
                    : strings.t('Đánh dấu', 'Bookmark')
                }
              >
                <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
              </button>
            </div>

            {/* Reading progress information */}
            <div className="p-4 rounded-xl bg-[var(--color-paper-sunken)]/60 border border-[var(--color-border)] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono text-[var(--color-ink-secondary)] uppercase tracking-wider text-[11px]">
                  {strings.t('Trạng thái đọc', 'Reading Status')}
                </span>
                <span className="font-mono font-bold text-[var(--color-ink)]">
                  {progress?.lastSectionLabel
                    ? strings.t('Đang đọc', 'Reading')
                    : strings.t('Chưa đọc', 'Unread')}
                </span>
              </div>
              <p className="text-xs text-[var(--color-ink-secondary)] font-reading">
                {progress?.lastSectionLabel
                  ? strings.t(
                      `Vị trí dừng lại gần nhất: ${strings.recordSectionTitle(
                        progress.lastSectionLabel
                      )}`,
                      `Last stopped at: ${strings.recordSectionTitle(progress.lastSectionLabel)}`
                    )
                  : strings.t(
                      'Bắt đầu đọc để ghi lại dấu ấn của bạn.',
                      'Start reading to leave your mark.'
                    )}
              </p>
            </div>

            {/* Action read button */}
            <div>
              <button
                onClick={handleOpenContent}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg bg-[var(--color-ink)] text-[var(--color-paper)] hover:opacity-90 font-medium text-sm transition-opacity shadow-xs"
              >
                <BookOpen className="w-4 h-4" />
                <span>
                  {progress?.lastSectionLabel
                    ? strings.t('Tiếp tục đọc', 'Continue Reading')
                    : strings.t('Mở nội dung', 'Open Content')}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Position Bookmarks in this item */}
        {positionBookmarks.length > 0 && (
          <div className="mt-4">
            <AstralDivider verticalPadding="pb-2.5" />
            <h3 className="text-sm font-bold text-[var(--color-ink)] uppercase tracking-wider font-mono mb-3">
              {strings.t('Dấu trang vị trí trong mục này', 'Position bookmarks in this item')} (
              {positionBookmarks.length})
            </h3>
            <div className="space-y-2">
              {positionBookmarks.map((bm) => (
                <div
                  key={bm.id}
                  onClick={() => {
                    navigate('records', 'records/reader', {
                      recordId: bm.recordId,
                      sectionId: bm.sectionId,
                    });
                  }}
                  className="p-3 rounded-lg bg-[var(--color-paper-sunken)]/60 border border-[var(--color-border)] hover:bg-[var(--color-hover-bg)] hover:border-[var(--color-hover-border)] cursor-pointer flex items-center justify-between text-xs transition-all shadow-xs"
                >
                  <div className="flex items-center gap-2">
                    <Bookmark className="w-3.5 h-3.5 text-[var(--color-astral)]" />
                    <span className="font-semibold text-[var(--color-ink)]">
                      {strings.recordSectionTitle(bm.sectionLabel)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] font-mono text-[var(--color-ink-muted)]">
                    <Clock className="w-3 h-3" />
                    <span>{new Date(bm.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </CodexFrame>
    </div>
  );
};
