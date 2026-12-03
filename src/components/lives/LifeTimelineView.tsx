import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import {
  Plus,
  User,
  GitCommit,
  ArrowUp,
  ArrowDown,
  Trash2,
  BookOpen,
  Search,
  Layers,
  ListOrdered,
  CornerDownRight,
} from 'lucide-react';
import {
  PageHeader,
  ListFrame,
  EmptyNote,
  LabelAction,
  primaryBtn,
  iconBtn,
  textInput,
} from '../common/PageKit';
import { LifeEvent, LifeStage, EventSignificance, LifeEventLink } from '../../types';
import { EventEditorModal } from './EventEditorModal';
import {
  LIFE_STAGE_ORDER,
  getSignificanceMeta,
  getRelativeDirectionLabel,
  resolveChronologicalEvents,
} from './timelineUtils';

interface LifeTimelineViewProps {
  lifeId: string;
}

export const LifeTimelineView: React.FC<LifeTimelineViewProps> = ({ lifeId }) => {
  const {
    strings,
    goBack,
    navigate,
    livesCollection,
    deleteLifeEvent,
    reorderLifeEvents,
    showToast,
  } = useApp();

  const life = livesCollection.lives[lifeId];

  const [viewMode, setViewMode] = useState<'chronological' | 'stages'>('chronological');
  const [selectedStage, setSelectedStage] = useState<LifeStage | 'all'>('all');
  const [selectedSignificance, setSelectedSignificance] = useState<EventSignificance | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingEvent, setEditingEvent] = useState<LifeEvent | undefined>(undefined);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const rawEvents = life?.events || [];

  // Resolve chronological sequence
  const resolvedTimeline = useMemo(
    () => resolveChronologicalEvents(rawEvents),
    [rawEvents]
  );

  // Filter resolved events
  const filteredTimeline = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return resolvedTimeline.filter(({ event, anchorEvent }) => {
      if (selectedStage !== 'all' && event.stage !== selectedStage) return false;
      if (selectedSignificance !== 'all' && (event.significance || 'milestone') !== selectedSignificance) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        event.title,
        event.description,
        event.absoluteDateLabel,
        event.relativeNote,
        event.characterAge,
        event.location,
        anchorEvent?.title,
        ...(event.links || []).map((l) => l.label),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [resolvedTimeline, selectedStage, selectedSignificance, searchQuery]);

  if (!life) {
    return (
      <div className="max-w-3xl mx-auto px-5 pt-6 animate-fade-in">
        <PageHeader backLabel={strings.t('Quay lại', 'Back')} onBack={goBack} title={strings.lifeNoLongerExists} />
      </div>
    );
  }

  // Stats
  const activeStagesCount = new Set(rawEvents.map((e) => e.stage)).size;
  const turningPointCount = rawEvents.filter(
    (e) => e.significance === 'turning_point' || e.significance === 'crisis' || e.stage === 'turningPoints'
  ).length;

  const openNewEvent = (preset?: Partial<LifeEvent>) => {
    setEditingEvent({
      id: `event_${Date.now()}`,
      title: '',
      description: '',
      stage: preset?.stage || (selectedStage !== 'all' ? selectedStage : 'journeys'),
      significance: preset?.significance || 'milestone',
      placementType: preset?.placementType || 'absolute',
      absoluteDateLabel: preset?.absoluteDateLabel || '',
      relativeToEventId: preset?.relativeToEventId || null,
      relativeDirection: preset?.relativeDirection || 'after',
      relativeNote: preset?.relativeNote || '',
      characterAge: preset?.characterAge || '',
      location: preset?.location || '',
      links: preset?.links || [],
    });
    setIsModalOpen(true);
  };

  const openEditEvent = (ev: LifeEvent) => {
    setEditingEvent(ev);
    setIsModalOpen(true);
  };

  const handleMoveEvent = (eventId: string, direction: 'up' | 'down') => {
    const currentOrder = resolvedTimeline.map((r) => r.event);
    const idx = currentOrder.findIndex((e) => e.id === eventId);
    if (idx === -1) return;
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= currentOrder.length) return;

    const next = [...currentOrder];
    const temp = next[idx];
    next[idx] = next[swapIdx];
    next[swapIdx] = temp;
    reorderLifeEvents(life.id, next);
    showToast(
      strings.t('Đã cập nhật thứ tự trên dòng thời gian', 'Timeline order updated')
    );
  };

  const handleDeleteSingleEvent = (ev: LifeEvent, e: React.MouseEvent) => {
    e.stopPropagation();
    deleteLifeEvent(life.id, ev.id);
    showToast(strings.t('Đã xóa sự kiện', 'Event deleted'));
  };

  const handleNavigateLink = (link: LifeEventLink, e: React.MouseEvent) => {
    e.stopPropagation();
    if (link.targetType === 'life' || link.targetId.startsWith('life_')) {
      navigate('scripts', 'scripts/life-profile', { lifeId: link.targetId });
    } else {
      navigate('records', 'records/reader', { recordId: link.targetId });
    }
  };

  const hasFilter = selectedSignificance !== 'all' || Boolean(searchQuery.trim()) || selectedStage !== 'all';

  const segBtn = (active: boolean) =>
    `p-1.5 rounded-md transition-colors cursor-pointer border ${
      active ? 'grimoire-toggle-active' : 'border-transparent text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
    }`;

  const renderRow = (
    item: (typeof resolvedTimeline)[number],
    opts: { showStage: boolean; showMove: boolean; spine?: boolean }
  ) => {
    const { event: ev, chronologicalIndex, anchorEvent, dependentEvents } = item;
    const sigMeta = getSignificanceMeta(ev.significance, strings.t);
    const isFirst = chronologicalIndex === 1;
    const isLast = chronologicalIndex === resolvedTimeline.length;
    const metaParts = [
      opts.showStage ? strings.lifeStageLabel(ev.stage) : '',
      ev.placementType === 'absolute' ? ev.absoluteDateLabel : '',
      ev.characterAge,
      ev.location,
    ].filter((v) => v && String(v).trim());

    return (
      <div
        key={ev.id}
        onClick={() => openEditEvent(ev)}
        className={`group relative px-3 py-3 flex items-start gap-3 hover:bg-[var(--color-hover-bg)] transition-colors cursor-pointer ${
          opts.spine ? 'rounded-xl' : ''
        }`}
      >
        {opts.spine ? (
          <span
            className={`absolute -left-[25px] top-[18px] w-3 h-3 rounded-full ring-4 z-10 ${sigMeta.dotClass}`}
            aria-hidden="true"
          />
        ) : (
          <div className="pt-1 shrink-0 flex flex-col items-center gap-1 w-5">
            <span className={`w-2.5 h-2.5 rounded-full ring-4 ${sigMeta.dotClass}`} />
          </div>
        )}

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] font-mono text-[var(--color-ink-muted)]">#{chronologicalIndex}</span>
            <span className="font-reading font-semibold text-sm sm:text-base text-[var(--color-ink)] group-hover:text-[var(--color-astral)] transition-colors">
              {ev.title || strings.t('Chưa đặt tên', 'Untitled')}
            </span>
            {ev.significance && ev.significance !== 'milestone' && (
              <span className={`px-1.5 py-px rounded text-[10px] font-semibold border ${sigMeta.badgeClass}`}>
                {sigMeta.label}
              </span>
            )}
          </div>
          {metaParts.length > 0 && (
            <div className="text-[11px] text-[var(--color-ink-muted)] mt-0.5">{metaParts.join(' · ')}</div>
          )}
          {ev.placementType === 'relative' && (anchorEvent || ev.relativeNote) && (
            <div className="text-[11px] text-[var(--color-ink-secondary)] mt-0.5 flex items-center gap-1">
              <CornerDownRight className="w-3 h-3 text-[var(--color-astral)] shrink-0" />
              <span className="truncate">
                {anchorEvent ? `${getRelativeDirectionLabel(ev.relativeDirection, strings.t)}: ${anchorEvent.title}` : ''}
                {anchorEvent && ev.relativeNote ? ' · ' : ''}
                {ev.relativeNote}
              </span>
            </div>
          )}
          {ev.description && (
            <p className="text-xs text-[var(--color-ink-secondary)] mt-1 leading-relaxed line-clamp-2 font-reading">
              {ev.description}
            </p>
          )}
          {((ev.links && ev.links.length > 0) || dependentEvents.length > 0) && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1">
              {(ev.links || []).map((link) => (
                <button
                  key={link.targetId}
                  type="button"
                  onClick={(e) => handleNavigateLink(link, e)}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border border-[var(--color-border)] hover:border-[var(--color-hover-border)] text-[10px] text-[var(--color-ink-secondary)] hover:text-[var(--color-astral)] transition-colors cursor-pointer"
                >
                  {link.targetType === 'life' || link.targetId.startsWith('life_') ? (
                    <User className="w-2.5 h-2.5" />
                  ) : (
                    <BookOpen className="w-2.5 h-2.5" />
                  )}
                  <span>{link.label}</span>
                </button>
              ))}
              {dependentEvents.length > 0 && (
                <span className="inline-flex items-center gap-0.5 text-[10px] text-[var(--color-ink-muted)]">
                  <GitCommit className="w-3 h-3" />
                  {dependentEvents.length}
                </span>
              )}
            </div>
          )}
        </div>

        <div onClick={(e) => e.stopPropagation()} className="flex items-start gap-0.5 shrink-0 -my-1">
          <div className="hidden sm:flex flex-col opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              type="button"
              onClick={() =>
                openNewEvent({
                  stage: ev.stage,
                  placementType: 'relative',
                  relativeToEventId: ev.id,
                  relativeDirection: 'after',
                  location: ev.location || '',
                })
              }
              title={strings.t('Thêm sự kiện tiếp theo', 'Add next event')}
              className="p-1 rounded text-[var(--color-ink-muted)] hover:text-[var(--color-astral)] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={(e) => handleDeleteSingleEvent(ev, e)}
              title={strings.deleteEvent}
              className="p-1 rounded text-[var(--color-ink-muted)] hover:text-rose-500 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
          {opts.showMove && (
            <div className="flex flex-col">
              <button
                type="button"
                disabled={isFirst}
                onClick={() => handleMoveEvent(ev.id, 'up')}
                title={strings.t('Sớm hơn', 'Earlier')}
                className="p-1 rounded text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] disabled:opacity-25 disabled:pointer-events-none cursor-pointer"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={isLast}
                onClick={() => handleMoveEvent(ev.id, 'down')}
                title={strings.t('Muộn hơn', 'Later')}
                className="p-1 rounded text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] disabled:opacity-25 disabled:pointer-events-none cursor-pointer"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  const stageHeader = (st: LifeStage, count: number) => (
    <div className="px-3 py-2 flex items-center gap-2">
      <span className="flex-1 text-[11px] uppercase tracking-wider font-semibold text-[var(--color-astral)]">
        {strings.lifeStageLabel(st)}
      </span>
      <span className="text-[11px] font-mono text-[var(--color-ink-muted)]">{count}</span>
      <button
        type="button"
        onClick={() => openNewEvent({ stage: st })}
        className="p-1 rounded text-[var(--color-ink-muted)] hover:text-[var(--color-astral)] cursor-pointer"
        title={strings.addEvent}
      >
        <Plus className="w-3.5 h-3.5" />
      </button>
    </div>
  );

  return (
    <div className="max-w-3xl mx-auto px-5 pt-6 pb-36 animate-fade-in">
      <PageHeader
        backLabel={life.name || strings.t('Hồ sơ', 'Profile')}
        onBack={goBack}
        title={strings.t('Dòng Thời Gian', 'Timeline')}
        meta={[
          strings.t(`${rawEvents.length} sự kiện`, `${rawEvents.length} events`),
          strings.t(`${activeStagesCount}/6 giai đoạn`, `${activeStagesCount}/6 stages`),
          turningPointCount ? strings.t(`${turningPointCount} bước ngoặt`, `${turningPointCount} pivots`) : '',
        ]
          .filter(Boolean)
          .join(' · ')}
        actions={
          <button type="button" onClick={() => openNewEvent()} className={iconBtn} title={strings.addEvent}>
            <Plus className="w-5 h-5" />
          </button>
        }
      />

      {rawEvents.length > 0 && (
        <div className="mt-6 space-y-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-[var(--color-ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={strings.t('Tìm sự kiện…', 'Search events…')}
                className={`${textInput} pl-8`}
              />
            </div>
            <div className="flex p-0.5 gap-0.5 rounded-lg bg-[var(--color-paper-sunken)] border border-[var(--color-border)] shrink-0">
              <button
                type="button"
                onClick={() => setViewMode('chronological')}
                className={segBtn(viewMode === 'chronological')}
                title={strings.t('Theo thứ tự', 'In order')}
              >
                <ListOrdered className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('stages')}
                className={segBtn(viewMode === 'stages')}
                title={strings.t('Theo giai đoạn', 'By stage')}
              >
                <Layers className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', 'milestone', 'turning_point', 'crisis', 'memory'] as const).map((sig) => {
              const isActive = selectedSignificance === sig;
              const label = sig === 'all' ? strings.t('Tất cả', 'All') : getSignificanceMeta(sig, strings.t).label;
              return (
                <button
                  key={sig}
                  type="button"
                  onClick={() => setSelectedSignificance(sig)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                    isActive
                      ? 'grimoire-toggle-active'
                      : 'border-[var(--color-border)] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                  }`}
                >
                  {sig !== 'all' && (
                    <span className={`w-1.5 h-1.5 rounded-full ${getSignificanceMeta(sig, strings.t).dotClass.split(' ')[0]}`} />
                  )}
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="mt-6">
        {rawEvents.length === 0 ? (
          <EmptyNote
            action={
              <button type="button" onClick={() => openNewEvent({ stage: 'prologue' })} className={primaryBtn}>
                <Plus className="w-3.5 h-3.5" />
                <span>{strings.addEvent}</span>
              </button>
            }
          >
            {strings.t('Chưa có sự kiện.', 'No events yet.')}
          </EmptyNote>
        ) : filteredTimeline.length === 0 ? (
          <EmptyNote
            action={
              hasFilter && (
                <LabelAction
                  onClick={() => {
                    setSelectedStage('all');
                    setSelectedSignificance('all');
                    setSearchQuery('');
                  }}
                >
                  {strings.t('Xoá bộ lọc', 'Reset filters')}
                </LabelAction>
              )
            }
          >
            {strings.t('Không có sự kiện phù hợp.', 'No matching events.')}
          </EmptyNote>
        ) : viewMode === 'chronological' ? (
          <div className="relative pl-7">
            <div
              className="absolute left-[8px] top-3 bottom-4 w-0.5 bg-gradient-to-b from-[var(--color-astral)] via-[var(--color-astral)]/50 to-transparent"
              aria-hidden="true"
            />
            <div className="space-y-1">
              {filteredTimeline.map((item, idx) => {
                const prevStage = idx > 0 ? filteredTimeline[idx - 1].event.stage : null;
                const showStage = prevStage !== item.event.stage;
                return (
                  <React.Fragment key={item.event.id}>
                    {showStage && (
                      <div className={`px-3 ${idx > 0 ? 'pt-4' : 'pt-1'} pb-1 text-[10px] uppercase tracking-[0.18em] font-semibold text-[var(--color-astral)]`}>
                        {strings.lifeStageLabel(item.event.stage)}
                      </div>
                    )}
                    {renderRow(item, { showStage: false, showMove: !hasFilter, spine: true })}
                  </React.Fragment>
                );
              })}
            </div>
          </div>
        ) : (
          <ListFrame>
            {LIFE_STAGE_ORDER.filter((st) => selectedStage === 'all' || selectedStage === st).map((st) => {
              const stageEvents = filteredTimeline.filter((item) => item.event.stage === st);
              return (
                <div key={st}>
                  {stageHeader(st, stageEvents.length)}
                  {stageEvents.length > 0 && (
                    <div className="divide-y divide-[var(--color-border)] border-t border-[var(--color-border)]">
                      {stageEvents.map((item) => renderRow(item, { showStage: false, showMove: false }))}
                    </div>
                  )}
                </div>
              );
            })}
          </ListFrame>
        )}
      </div>

      {isModalOpen && (
        <EventEditorModal
          lifeId={life.id}
          event={editingEvent}
          onClose={() => {
            setIsModalOpen(false);
            setEditingEvent(undefined);
          }}
        />
      )}
    </div>
  );
};
