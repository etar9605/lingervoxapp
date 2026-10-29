import React from 'react';
import { useApp } from '../../context/AppContext';
import { CodexFrame } from '../layout/CodexFrame';
import { AstralDivider } from '../layout/AstralDivider';
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  Trash2,
  MapPin,
  Clock,
} from 'lucide-react';
import { PositionBookmark } from '../../types';

export const BookmarksListView: React.FC = () => {
  const {
    goBack,
    navigate,
    recordsRuntime,
    removePositionBookmark,
    strings,
  } = useApp();

  const positionBookmarks: PositionBookmark[] = recordsRuntime.positionBookmarks || [];

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 animate-fade-in space-y-6">
      {/* Top back button */}
      <button
        onClick={goBack}
        className="inline-flex items-center gap-2 text-xs text-[var(--color-ink-secondary)] hover:text-[var(--color-astral)] transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{strings.t('Quay lại', 'Back')}</span>
      </button>

      {/* Header */}
      <div>
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-[var(--color-paper-sunken)] text-[var(--color-astral)] border border-[var(--color-border)]">
            <Bookmark className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-reading font-bold text-[var(--color-ink)]">
              {strings.t('Dấu Trang', 'Bookmarks')}
            </h1>
            <p className="text-xs text-[var(--color-ink-secondary)] font-reading mt-0.5">
              {strings.t(
                `${positionBookmarks.length} vị trí đọc đã lưu`,
                `${positionBookmarks.length} saved reading position${positionBookmarks.length === 1 ? '' : 's'}`
              )}
            </p>
          </div>
        </div>
        <AstralDivider verticalPadding="pt-2" />
      </div>

      {/* Position Bookmarks List */}
      <div className="space-y-3">
        {positionBookmarks.length === 0 ? (
          <CodexFrame className="p-12 text-center bg-[var(--color-paper-raised)]/50">
            <Bookmark className="w-10 h-10 mx-auto text-[var(--color-ink-muted)] mb-3 opacity-40" />
            <h3 className="font-reading font-semibold text-base text-[var(--color-ink)]">
              {strings.t('Chưa có dấu trang nào', 'No bookmarks yet')}
            </h3>
            <p className="text-xs text-[var(--color-ink-secondary)] mt-1 font-reading max-w-md mx-auto">
              {strings.t(
                'Khi đọc điển tịch trong Bản Thảo Du Ngữ, bấm biểu tượng Dấu Trang ở thanh công cụ đọc để lưu lại đoạn đang đọc.',
                'When reading records in Lingervox, tap the Bookmark icon in the reader toolbar to save your reading position.'
              )}
            </p>
          </CodexFrame>
        ) : (
          positionBookmarks.map((bm: PositionBookmark) => (
            <div
              key={bm.id}
              className="group p-4 rounded-xl bg-[var(--color-paper-raised)] border border-[var(--color-border)] hover:bg-[var(--color-hover-bg)] hover:border-[var(--color-hover-border)] transition-all shadow-xs hover:shadow-sm flex items-start justify-between gap-4"
            >
              <div
                onClick={() =>
                  navigate('records', 'records/reader', {
                    recordId: bm.recordId,
                    sectionId: bm.sectionId,
                  })
                }
                className="flex-1 cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <MapPin className="w-3.5 h-3.5 text-[var(--color-astral)] shrink-0" />
                  <span className="font-reading font-semibold text-sm text-[var(--color-ink)] group-hover:text-[var(--color-astral)] transition-colors">
                    {bm.recordTitle}
                  </span>
                  <span className="text-[var(--color-ink-muted)] text-xs">·</span>
                  <span className="text-xs font-medium text-[var(--color-ink-secondary)]">
                    {strings.recordSectionTitle(bm.sectionLabel)}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 mt-2.5 text-[10px] text-[var(--color-ink-muted)] font-mono">
                  <Clock className="w-3 h-3" />
                  <span>{new Date(bm.createdAt).toLocaleString()}</span>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={() =>
                    navigate('records', 'records/reader', {
                      recordId: bm.recordId,
                      sectionId: bm.sectionId,
                    })
                  }
                  className="p-2 rounded-lg text-[var(--color-ink-secondary)] hover:text-[var(--color-astral)] hover:bg-[var(--color-hover-tint)] transition-all cursor-pointer"
                  title={strings.t('Mở đoạn này', 'Open this section')}
                >
                  <BookOpen className="w-4 h-4" />
                </button>
                <button
                  onClick={() => removePositionBookmark(bm.id)}
                  className="p-2 rounded-lg text-[var(--color-ink-secondary)] hover:text-rose-500 hover:bg-[var(--color-hover-tint)] transition-all cursor-pointer"
                  title={strings.t('Xóa dấu trang', 'Remove bookmark')}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

