import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import {
  ArrowLeft,
  Plus,
  Clock,
  Calendar,
  MapPin,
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
  Filter,
} from 'lucide-react';
import { AstralDivider } from '../layout/AstralDivider';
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
      <div className="max-w-2xl mx-auto px-5 pt-8 text-center">
        <h2 className="font-reading text-2xl font-semibold text-[var(--color-ink)] mb-2">
          {strings.lifeNoLongerExists}
        </h2>
        <button
          onClick={goBack}
          className="mt-4 px-4 py-2 rounded-lg bg-[var(--color-astral)] text-white text-sm cursor-pointer"
        >
          {strings.t('Quay lại', 'Go back')}
        </button>
      </div>
    );
  }

  const images = life.images || [];
  const portraitImg = life.featuredImage || (images.length > 0 ? images[0] : null);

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

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-4 pb-36 animate-fade-in">
      {/* Top Bar */}
      <div className="mb-6">
        <div className="py-1">
          <button
            onClick={goBack}
            className="inline-flex items-center space-x-1.5 px-2.5 py-1.5 -ml-2.5 rounded-xl text-xs font-semibold text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-paper-raised)] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{strings.t('Hồ sơ nhân vật', 'Character Profile')}</span>
          </button>
        </div>

        <AstralDivider verticalPadding="py-2" />

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="text-xs uppercase tracking-[0.16em] text-[var(--color-astral)] font-bold flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span>{strings.t('Biên Niên Sử Cuộc Đời', 'Life Chronicle & Timeline')}</span>
          </span>

          <button
            type="button"
            onClick={() => openNewEvent()}
            className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-[var(--color-astral)] text-white text-xs font-semibold hover:bg-[var(--color-astral-soft)] transition-colors cursor-pointer shadow-xs shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{strings.addEvent}</span>
          </button>
        </div>
      </div>

      {/* Character Header Banner */}
      <div className="p-5 sm:p-6 rounded-2xl border border-[var(--color-border)] bg-[var(--color-paper-raised)] mb-6 shadow-xs">
        <div className="flex items-center space-x-4">
          {portraitImg && portraitImg.trim() ? (
            <div
              onClick={goBack}
              className="relative w-16 h-16 sm:w-20 sm:h-20 shrink-0 cursor-pointer flex items-center justify-center"
            >
              <img
                src={portraitImg.trim()}
                alt={life.name}
                className="w-full h-full object-contain alpha-image-shadow"
              />
            </div>
          ) : null}

          <div>
            {[
              life.gender,
              life.age ? strings.t(`${life.age} tuổi`, `Age ${life.age}`) : '',
            ]
              .filter(Boolean)
              .join(' · ') && (
              <div className="text-[11px] uppercase tracking-[0.2em] text-[var(--color-astral-soft)] font-semibold mb-0.5">
                {[
                  life.gender,
                  life.age ? strings.t(`${life.age} tuổi`, `Age ${life.age}`) : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </div>
            )}
            <h1 className="font-reading text-2xl sm:text-3xl font-bold text-[var(--color-ink)]">
              {life.name}
            </h1>
            {life.occupation && life.occupation.trim() && (
              <p className="text-xs sm:text-sm text-[var(--color-ink-secondary)] mt-0.5">
                {life.occupation}
              </p>
            )}
          </div>
        </div>

        {/* Summary Pills (Sự kiện, Giai đoạn, Bước ngoặt) */}
        <div className="mt-5 pt-4 border-t border-[var(--color-border)]">
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <div className="px-3 py-2 rounded-xl bg-[var(--color-paper)] border border-[var(--color-border)] text-center">
              <div className="font-reading text-lg sm:text-xl font-bold text-[var(--color-astral)]">
                {rawEvents.length}
              </div>
              <div className="text-[10px] uppercase tracking-wider text-[var(--color-ink-muted)] font-semibold">
                {strings.t('Sự kiện', 'Events')}
              </div>
            </div>
            <div className="px-3 py-2 rounded-xl bg-[var(--color-paper)] border border-[var(--color-border)] text-center">
              <div className="font-reading text-lg sm:text-xl font-bold text-[var(--color-ink)]">
                {activeStagesCount}/6
              </div>
              <div className="text-[10px] uppercase tracking-wider text-[var(--color-ink-muted)] font-semibold">
                {strings.t('Giai đoạn', 'Stages')}
              </div>
            </div>
            <div className="px-3 py-2 rounded-xl bg-[var(--color-paper)] border border-[var(--color-border)] text-center">
              <div className="font-reading text-lg sm:text-xl font-bold text-[var(--color-ink)]">
                {turningPointCount}
              </div>
              <div className="text-[10px] uppercase tracking-wider text-[var(--color-ink-muted)] font-semibold">
                {strings.t('Bước ngoặt', 'Pivots')}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Controls Bar: View Mode + Search + Significance Filter */}
      <div className="mb-6 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-stretch">
          {/* View Mode Switcher */}
          <div className="flex w-full p-1 rounded-xl bg-[var(--color-paper-sunken)] border border-[var(--color-border)]">
            <button
              type="button"
              onClick={() => setViewMode('chronological')}
              className={`flex-1 inline-flex items-center justify-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                viewMode === 'chronological'
                  ? 'grimoire-toggle-active'
                  : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
              }`}
            >
              <ListOrdered className="w-3.5 h-3.5 shrink-0" />
              <span>{strings.t('Trục thời gian', 'Chronological Timeline')}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('stages')}
              className={`flex-1 inline-flex items-center justify-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                viewMode === 'stages'
                  ? 'grimoire-toggle-active'
                  : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
              }`}
            >
              <Layers className="w-3.5 h-3.5 shrink-0" />
              <span>{strings.t('Giai đoạn', 'Life Stages')}</span>
            </button>
          </div>

          {/* Search input */}
          <div className="relative flex w-full">
            <Search className="w-3.5 h-3.5 text-[var(--color-ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={strings.t(
                'Tìm sự kiện, năm, địa điểm, điển tịch...',
                'Search events, years, locations, records...'
              )}
              className="flex-1 w-full pl-8 pr-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-paper-raised)] text-xs text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-astral)]"
            />
          </div>
        </div>

        {/* Significance Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-[var(--color-ink-muted)] flex items-center gap-1 mr-1 shrink-0 py-1">
            <Filter className="w-3 h-3" />
            <span>{strings.t('Tính chất:', 'Type:')}</span>
          </span>
          {(['all', 'milestone', 'turning_point', 'crisis', 'memory'] as const).map((sig) => {
            const isActive = selectedSignificance === sig;
            const label =
              sig === 'all'
                ? strings.t('Tất cả', 'All')
                : getSignificanceMeta(sig, strings.t).label;
            return (
              <button
                key={sig}
                type="button"
                onClick={() => setSelectedSignificance(sig)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  isActive
                    ? 'grimoire-toggle-active'
                    : 'border-[var(--color-border)] bg-[var(--color-paper-raised)] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Empty State */}
      {rawEvents.length === 0 ? (
        <div className="p-10 rounded-2xl border border-dashed border-[var(--color-border-strong)] bg-[var(--color-paper-raised)] text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[var(--color-astral)]/15 text-[var(--color-astral)] flex items-center justify-center mx-auto">
            <Clock className="w-6 h-6" />
          </div>
          <h3 className="font-reading text-xl font-semibold text-[var(--color-ink)]">
            {strings.t(
              'Dòng thời gian của nhân vật còn bỏ ngỏ',
              'This character’s timeline is still unwritten'
            )}
          </h3>
          <p className="text-xs sm:text-sm text-[var(--color-ink-secondary)] max-w-md mx-auto leading-relaxed">
            {strings.t(
              'Hãy ghi lại những cột mốc khởi nguyên, bước ngoặt định mệnh, những cuộc hành trình và mối dây liên kết để hình thành biên niên sử sống động cho nhân vật.',
              'Record origins, fateful turning points, journeys, and bonds to build a living chronicle for this character.'
            )}
          </p>
          <button
            type="button"
            onClick={() => openNewEvent({ stage: 'prologue' })}
            className="inline-flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-[var(--color-astral)] text-white text-xs font-semibold hover:bg-[var(--color-astral-soft)] transition-colors cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>{strings.t('Khởi tạo sự kiện đầu tiên', 'Create First Event')}</span>
          </button>
        </div>
      ) : filteredTimeline.length === 0 ? (
        <div className="p-8 rounded-2xl border border-[var(--color-border)] bg-[var(--color-paper-raised)] text-center space-y-2">
          <p className="text-sm font-medium text-[var(--color-ink)]">
            {strings.t(
              'Không tìm thấy sự kiện nào khớp với bộ lọc hiện tại.',
              'No events match the current filter.'
            )}
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedStage('all');
              setSelectedSignificance('all');
              setSearchQuery('');
            }}
            className="text-xs font-semibold text-[var(--color-astral)] hover:underline cursor-pointer"
          >
            {strings.t('Xóa bộ lọc', 'Reset filters')}
          </button>
        </div>
      ) : viewMode === 'chronological' ? (
        /* MODE 1: CHRONOLOGICAL STREAM AXIS */
        <div className="relative pl-6 sm:pl-10">
          {/* Vertical Spine Line */}
          <div
            className="absolute left-2.5 sm:left-4 top-3 bottom-6 w-0.5 bg-gradient-to-b from-[var(--color-astral)] via-[var(--color-astral)]/50 to-transparent"
            aria-hidden="true"
          />

          <div className="space-y-5">
            {filteredTimeline.map((item, idx) => {
              const { event: ev, chronologicalIndex, anchorEvent, dependentEvents } = item;
              const sigMeta = getSignificanceMeta(ev.significance, strings.t);
              const isFirst = chronologicalIndex === 1;
              const isLast = chronologicalIndex === resolvedTimeline.length;
              const prevStage = idx > 0 ? filteredTimeline[idx - 1].event.stage : null;
              const showStageTransition = prevStage !== ev.stage;

              return (
                <div key={ev.id} className="relative">
                  {/* Stage Transition Banner along the chronological stream */}
                  {showStageTransition && (
                    <div className="mb-3 flex items-center">
                      <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--color-astral)] bg-[var(--color-astral)]/10 px-2.5 py-0.5 rounded-md border border-[var(--color-astral)]/25">
                        {strings.lifeStageLabel(ev.stage)}
                      </span>
                    </div>
                  )}

                  {/* Timeline Node Dot */}
                  <div
                    className={`absolute -left-[19px] sm:-left-[29px] top-5 w-3.5 h-3.5 rounded-full ring-4 ${sigMeta.dotClass} z-10`}
                  />

                  {/* Event Card */}
                  <div
                    onClick={() => openEditEvent(ev)}
                    className="group p-4 sm:p-5 rounded-2xl border border-[var(--color-border)] bg-[var(--color-paper-raised)] hover:bg-[var(--color-hover-bg)] hover:border-[var(--color-hover-border)] transition-all cursor-pointer shadow-xs hover:shadow-md"
                  >
                    {/* Top Metadata Row */}
                    <div className="space-y-1.5 mb-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-md bg-[var(--color-paper-sunken)] text-[var(--color-ink-muted)] font-mono text-[10px] font-bold">
                            #{chronologicalIndex}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-[var(--color-paper)] border border-[var(--color-border)] text-[10px] font-semibold text-[var(--color-ink-secondary)]">
                            {strings.lifeStageLabel(ev.stage)}
                          </span>
                          {ev.significance &&
                            ev.significance !== 'milestone' &&
                            sigMeta.label !== strings.lifeStageLabel(ev.stage) && (
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${sigMeta.badgeClass}`}
                              >
                                {sigMeta.label}
                              </span>
                            )}
                        </div>

                        {/* Fixed Top-Right Move Arrows + Action Buttons */}
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="flex items-center space-x-1 shrink-0"
                        >
                          <div className="hidden sm:flex items-center space-x-0.5 opacity-0 group-hover:opacity-100 transition-opacity mr-1">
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
                              title={strings.t(
                                'Thêm sự kiện nối tiếp sau sự kiện này',
                                'Add follow-up event after this'
                              )}
                              className="p-1 rounded-lg text-[var(--color-astral)] hover:bg-[var(--color-astral)]/15 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => handleDeleteSingleEvent(ev, e)}
                              title={strings.deleteEvent}
                              className="p-1 rounded-lg text-[var(--color-ink-muted)] hover:text-red-500 hover:bg-red-500/10 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="inline-flex items-center space-x-0.5">
                            <button
                              type="button"
                              disabled={isFirst}
                              onClick={() => handleMoveEvent(ev.id, 'up')}
                              title={strings.t('Đẩy lên sớm hơn', 'Move earlier')}
                              className="p-1 rounded-lg text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-paper-sunken)] disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={isLast}
                              onClick={() => handleMoveEvent(ev.id, 'down')}
                              title={strings.t('Đẩy xuống muộn hơn', 'Move later')}
                              className="p-1 rounded-lg text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-paper-sunken)] disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>

                      {((ev.placementType === 'absolute' && ev.absoluteDateLabel) ||
                        ev.characterAge ||
                        ev.location) && (
                        <div className="flex flex-wrap items-center gap-3 pt-0.5">
                          {/* Character Age (no background, no border) */}
                          {ev.characterAge && (
                            <span className="inline-flex items-center space-x-1 text-xs text-[var(--color-ink-secondary)]">
                              <User className="w-3 h-3 text-[var(--color-astral)]" />
                              <span>{ev.characterAge}</span>
                            </span>
                          )}

                          {/* Date / Era (no background, no border) */}
                          {ev.placementType === 'absolute' && ev.absoluteDateLabel && (
                            <span className="inline-flex items-center space-x-1 text-xs font-semibold text-[var(--color-astral)]">
                              <Calendar className="w-3 h-3" />
                              <span>{ev.absoluteDateLabel}</span>
                            </span>
                          )}

                          {/* Location (no background, no border) */}
                          {ev.location && (
                            <span className="inline-flex items-center space-x-1 text-xs text-[var(--color-ink-muted)]">
                              <MapPin className="w-3 h-3 text-[var(--color-astral)]" />
                              <span>{ev.location}</span>
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Relative Placement Connector Info */}
                    {ev.placementType === 'relative' && (anchorEvent || ev.relativeNote) && (
                      <div className="mb-2 inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--color-paper-sunken)] border border-[var(--color-border)] text-xs text-[var(--color-ink-secondary)]">
                        <CornerDownRight className="w-3.5 h-3.5 text-[var(--color-astral)] shrink-0" />
                        {anchorEvent && (
                          <span>
                            {getRelativeDirectionLabel(ev.relativeDirection, strings.t)}:{' '}
                            <strong className="text-[var(--color-ink)]">{anchorEvent.title}</strong>
                          </span>
                        )}
                        {anchorEvent && ev.relativeNote && <span>·</span>}
                        {ev.relativeNote && (
                          <span className="italic text-[var(--color-astral)]">
                            {ev.relativeNote}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Title */}
                    <h3 className="font-reading text-lg sm:text-xl font-bold text-[var(--color-ink)] group-hover:text-[var(--color-astral)] transition-colors">
                      {ev.title}
                    </h3>

                    {/* Description (collapsed preview) */}
                    {ev.description && (
                      <p className="text-xs sm:text-sm text-[var(--color-ink-secondary)] mt-1.5 leading-relaxed line-clamp-2">
                        {ev.description}
                      </p>
                    )}

                    {/* Linked World Records / Characters & Dependent Events */}
                    {((ev.links && ev.links.length > 0) || dependentEvents.length > 0) && (
                      <div className="mt-3.5 pt-3 border-t border-[var(--color-border)]/70 flex flex-wrap items-center justify-between gap-2">
                        {ev.links && ev.links.length > 0 ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {ev.links.map((link) => (
                              <button
                                key={link.targetId}
                                type="button"
                                onClick={(e) => handleNavigateLink(link, e)}
                                className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-[var(--color-paper)] border border-[var(--color-border)] hover:border-[var(--color-astral)] text-xs font-medium text-[var(--color-ink)] hover:text-[var(--color-astral)] transition-colors cursor-pointer"
                              >
                                {link.targetType === 'life' || link.targetId.startsWith('life_') ? (
                                  <User className="w-3 h-3 text-[var(--color-astral)]" />
                                ) : (
                                  <BookOpen className="w-3 h-3 text-[var(--color-astral)]" />
                                )}
                                <span>{link.label}</span>
                              </button>
                            ))}
                          </div>
                        ) : (
                          <div />
                        )}

                        {dependentEvents.length > 0 && (
                          <span className="text-[11px] text-[var(--color-ink-muted)] flex items-center gap-1">
                            <GitCommit className="w-3.5 h-3.5 text-[var(--color-astral)]" />
                            <span>
                              {strings.t(
                                `Mốc gốc của ${dependentEvents.length} sự kiện khác`,
                                `Anchor for ${dependentEvents.length} event(s)`
                              )}
                            </span>
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* MODE 2: GROUPED BY LIFE STAGE CHAPTERS */
        <div className="space-y-6">
          {LIFE_STAGE_ORDER.filter((st) => selectedStage === 'all' || selectedStage === st).map(
            (st, stageIdx) => {
              const stageEvents = filteredTimeline.filter((item) => item.event.stage === st);
              return (
                <div
                  key={st}
                  className="p-5 sm:p-6 rounded-2xl border border-[var(--color-border)] bg-[var(--color-paper-raised)] shadow-xs"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-[var(--color-border)]">
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-[var(--color-astral)]/15 text-[var(--color-astral)]">
                          0{stageIdx + 1}
                        </span>
                        <h2 className="font-reading text-xl font-bold text-[var(--color-ink)]">
                          {strings.lifeStageLabel(st)}
                        </h2>
                        <span className="text-xs text-[var(--color-ink-muted)]">
                          ({stageEvents.length})
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => openNewEvent({ stage: st })}
                      className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl border border-[var(--color-astral)]/40 bg-[var(--color-astral)]/10 text-[var(--color-astral)] text-xs font-semibold hover:bg-[var(--color-astral)] hover:text-white transition-colors cursor-pointer self-start sm:self-auto shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{strings.addEvent}</span>
                    </button>
                  </div>

                  {stageEvents.length === 0 ? (
                    <p className="text-xs italic text-[var(--color-ink-muted)] py-2">
                      {strings.noEventsYet}
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {stageEvents.map(({ event: ev, chronologicalIndex, anchorEvent }) => {
                        const sigMeta = getSignificanceMeta(ev.significance, strings.t);
                        return (
                          <div
                            key={ev.id}
                            onClick={() => openEditEvent(ev)}
                            className="group p-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-paper)] hover:bg-[var(--color-hover-bg)] hover:border-[var(--color-hover-border)] transition-all cursor-pointer"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[10px] font-mono font-bold text-[var(--color-ink-muted)]">
                                  #{chronologicalIndex}
                                </span>
                                {ev.significance &&
                                  ev.significance !== 'milestone' &&
                                  sigMeta.label !== strings.lifeStageLabel(ev.stage) && (
                                    <span
                                      className={`px-2 py-0.5 rounded text-[10px] font-bold border ${sigMeta.badgeClass}`}
                                    >
                                      {sigMeta.label}
                                    </span>
                                  )}
                                {ev.placementType === 'absolute' && ev.absoluteDateLabel && (
                                  <span className="inline-flex items-center space-x-1 text-xs font-semibold text-[var(--color-astral)]">
                                    <Calendar className="w-3 h-3" />
                                    <span>{ev.absoluteDateLabel}</span>
                                  </span>
                                )}
                                {ev.characterAge && (
                                  <span className="text-xs text-[var(--color-ink-secondary)]">
                                    · {ev.characterAge}
                                  </span>
                                )}
                                {ev.location && (
                                  <span className="inline-flex items-center space-x-1 text-xs text-[var(--color-ink-muted)]">
                                    <MapPin className="w-3 h-3" />
                                    <span>{ev.location}</span>
                                  </span>
                                )}
                              </div>

                              <button
                                type="button"
                                onClick={(e) => handleDeleteSingleEvent(ev, e)}
                                className="p-1 rounded text-[var(--color-ink-muted)] hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                                title={strings.deleteEvent}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            {ev.placementType === 'relative' && (anchorEvent || ev.relativeNote) && (
                              <div className="text-xs text-[var(--color-ink-secondary)] mb-1 flex items-center gap-1">
                                <CornerDownRight className="w-3 h-3 text-[var(--color-astral)]" />
                                <span>
                                  {anchorEvent
                                    ? `${getRelativeDirectionLabel(ev.relativeDirection, strings.t)}: ${anchorEvent.title}`
                                    : ''}
                                  {anchorEvent && ev.relativeNote ? ' · ' : ''}
                                  {ev.relativeNote}
                                </span>
                              </div>
                            )}

                            <div className="font-reading text-base font-bold text-[var(--color-ink)] group-hover:text-[var(--color-astral)] transition-colors">
                              {ev.title}
                            </div>

                            {ev.description && (
                              <p className="text-xs text-[var(--color-ink-secondary)] mt-1 leading-relaxed line-clamp-2">
                                {ev.description}
                              </p>
                            )}

                            {ev.links && ev.links.length > 0 && (
                              <div className="mt-2.5 flex flex-wrap gap-1.5">
                                {ev.links.map((link) => (
                                  <button
                                    key={link.targetId}
                                    type="button"
                                    onClick={(e) => handleNavigateLink(link, e)}
                                    className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-[var(--color-paper-raised)] border border-[var(--color-border)] hover:border-[var(--color-astral)] text-[11px] font-medium text-[var(--color-ink)] hover:text-[var(--color-astral)] cursor-pointer"
                                  >
                                    <BookOpen className="w-3 h-3 text-[var(--color-astral)]" />
                                    <span>{link.label}</span>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }
          )}
        </div>
      )}

      {/* Event Editor Modal */}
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
