import React from 'react';
import { ArrowRight, BookOpen } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { recordCatalog } from '../../data/recordCatalog';
import { resolveRecordWallpaper } from '../bookshelf/BookshelfIndexView';
import { PageHeader, ListFrame, EmptyNote, Thumb, rowBase, rowHover } from '../common/PageKit';

/** Các điển tịch vừa mở đọc, mới nhất trước, bỏ những mục đã xoá. */
export function useRecentRecords() {
  const { bookshelfState, worldOverlayRecords, worldUpdates } = useApp();
  return bookshelfState.recentItemIds.flatMap((id) => {
    const ov = worldOverlayRecords[id];
    const title = ov?.title || recordCatalog[id]?.title;
    if (!title || ov?.deleted || worldUpdates.deletedRecordIds?.includes(id)) return [];
    return [{ id, title, subtitle: ov?.subtitle || recordCatalog[id]?.subtitle || '' }];
  });
}

export const RecentRecordsView: React.FC = () => {
  const { goBack, navigate, strings, worldOverlayRecords } = useApp();
  const records = useRecentRecords();

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 animate-fade-in">
      <PageHeader backLabel={strings.home} onBack={goBack} title={strings.recent} />
      <div className="mt-8">
        {records.length === 0 ? (
          <EmptyNote>{strings.t('Chưa mở đọc điển tịch nào.', 'No records opened yet.')}</EmptyNote>
        ) : (
          <ListFrame>
            {records.map((rec) => (
              <button
                key={rec.id}
                type="button"
                onClick={() => navigate('records', 'records/reader', { recordId: rec.id })}
                className={`group w-full text-left ${rowBase} ${rowHover}`}
              >
                <Thumb
                  src={resolveRecordWallpaper(rec.id, worldOverlayRecords)}
                  fallback={<BookOpen className="w-4 h-4" />}
                />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-reading font-semibold text-[var(--color-ink)] group-hover:text-[var(--color-astral)] truncate">
                    {rec.title}
                  </div>
                  <div className="text-[11px] text-[var(--color-ink-muted)] truncate">{rec.subtitle}</div>
                </div>
                <ArrowRight className="w-4 h-4 text-[var(--color-ink-muted)] group-hover:text-[var(--color-astral)] shrink-0" />
              </button>
            ))}
          </ListFrame>
        )}
      </div>
    </div>
  );
};
