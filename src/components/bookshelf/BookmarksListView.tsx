import React from 'react';
import { useApp } from '../../context/AppContext';
import { MapPin, Trash2 } from 'lucide-react';
import { PositionBookmark } from '../../types';
import { PageHeader, ListFrame, EmptyNote, iconBtnDanger } from '../common/PageKit';

export const BookmarksListView: React.FC = () => {
  const { goBack, navigate, recordsRuntime, removePositionBookmark, strings } = useApp();

  const positionBookmarks: PositionBookmark[] = recordsRuntime.positionBookmarks || [];

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleDateString(undefined, { day: '2-digit', month: '2-digit', year: 'numeric' });
    } catch {
      return '';
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 animate-fade-in">
      <PageHeader
        backLabel={strings.t('Tàng thư', 'Shelf')}
        onBack={goBack}
        title={strings.t('Vị Trí Đọc', 'Reading Spots')}
      />

      <div className="mt-8">
        {positionBookmarks.length === 0 ? (
          <EmptyNote>{strings.t('Chưa lưu vị trí đọc nào.', 'No saved reading spots yet.')}</EmptyNote>
        ) : (
          <ListFrame>
            {positionBookmarks.map((bm) => (
              <div
                key={bm.id}
                className="group px-3 py-3 flex items-center gap-3 hover:bg-[var(--color-hover-bg)] transition-colors"
              >
                <button
                  type="button"
                  onClick={() =>
                    navigate('records', 'records/reader', { recordId: bm.recordId, sectionId: bm.sectionId })
                  }
                  className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer"
                >
                  <MapPin className="w-4 h-4 text-[var(--color-astral)] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-reading font-semibold text-[var(--color-ink)] group-hover:text-[var(--color-astral)] truncate">
                      {bm.recordTitle}
                    </div>
                    <div className="text-[11px] text-[var(--color-ink-muted)] truncate">
                      {strings.recordSectionTitle(bm.sectionLabel)}
                    </div>
                  </div>
                </button>
                <span className="text-[10px] font-mono text-[var(--color-ink-muted)] shrink-0 hidden sm:inline">
                  {formatDate(bm.createdAt)}
                </span>
                <button
                  type="button"
                  onClick={() => removePositionBookmark(bm.id)}
                  className={iconBtnDanger}
                  title={strings.t('Xoá', 'Remove')}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </ListFrame>
        )}
      </div>
    </div>
  );
};
