import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../../context/AppContext';
import {
  LifeEvent,
  LifeStage,
  EventPlacementType,
  LifeEventLink,
  EventSignificance,
  RelativeDirection,
} from '../../types';
import {
  X,
  Check,
  Trash2,
  Link as LinkIcon,
  Calendar,
  MapPin,
  User,
  Sparkles,
  Search,
  BookOpen,
  Edit2,
  CornerDownRight,
} from 'lucide-react';
import { AstralDivider } from '../layout/AstralDivider';
import { PaperSheetDialog } from './PaperSheet';
import { recordCatalog } from '../../data/recordCatalog';
import {
  LIFE_STAGE_ORDER,
  getSignificanceMeta,
  getRelativeDirectionLabel,
} from './timelineUtils';

interface EventEditorModalProps {
  lifeId: string;
  event?: LifeEvent;
  onClose: () => void;
}

export const EventEditorModal: React.FC<EventEditorModalProps> = ({
  lifeId,
  event,
  onClose,
}) => {
  const {
    strings,
    navigate,
    livesCollection,
    upsertLifeEvent,
    deleteLifeEvent,
    worldUpdates,
    showToast,
  } = useApp();
  const life = livesCollection.lives[lifeId];

  const isExisting = useMemo(
    () => Boolean(event?.id && (life?.events || []).some((e) => e.id === event.id)),
    [event?.id, life?.events]
  );

  // Open existing events in read/preview mode first; open new events directly in edit mode
  const [mode, setMode] = useState<'view' | 'edit'>(() => (isExisting ? 'view' : 'edit'));

  const [title, setTitle] = useState(event?.title || '');
  const [description, setDescription] = useState(event?.description || '');
  const [stage, setStage] = useState<LifeStage>(event?.stage || 'journeys');
  const [significance, setSignificance] = useState<EventSignificance>(
    event?.significance || 'milestone'
  );
  const [characterAge, setCharacterAge] = useState(event?.characterAge || '');
  const [location, setLocation] = useState(event?.location || '');
  const [placementType, setPlacementType] = useState<EventPlacementType>(
    event?.placementType || 'absolute'
  );
  const [absoluteDateLabel, setAbsoluteDateLabel] = useState(event?.absoluteDateLabel || '');
  const [relativeToEventId, setRelativeToEventId] = useState<string | null>(
    event?.relativeToEventId || null
  );
  const [relativeDirection, setRelativeDirection] = useState<RelativeDirection>(
    event?.relativeDirection || 'after'
  );
  const [relativeNote, setRelativeNote] = useState(event?.relativeNote || '');
  const [links, setLinks] = useState<LifeEventLink[]>(event?.links || []);
  const [linkSearchQuery, setLinkSearchQuery] = useState('');

  const otherEvents = useMemo(
    () => (life?.events || []).filter((e) => e.id !== event?.id),
    [life?.events, event?.id]
  );

  // Build searchable pool of Records and other Characters for linking
  const linkableItems = useMemo(() => {
    const items: {
      id: string;
      label: string;
      typeLabel: string;
      targetType: 'record' | 'life';
      subtitle?: string;
    }[] = [];

    const deletedIds = new Set(worldUpdates?.deletedRecordIds || []);
    const seenIds = new Set<string>();

    // Official + Overlay Records
    Object.values(recordCatalog || {}).forEach((rec) => {
      if (!rec || deletedIds.has(rec.id) || worldUpdates?.overlays?.[rec.id]?.deleted) return;
      const ov = worldUpdates?.overlays?.[rec.id];
      seenIds.add(rec.id);
      items.push({
        id: rec.id,
        label: ov?.title || rec.title,
        typeLabel: strings.t('Điển tịch', 'Record'),
        targetType: 'record',
        subtitle: ov?.subtitle || rec.subtitle || rec.typeLabel,
      });
    });

    Object.entries(worldUpdates?.overlays || {}).forEach(([id, ov]) => {
      if (!ov || ov.deleted || deletedIds.has(id) || seenIds.has(id)) return;
      if (ov.title) {
        seenIds.add(id);
        items.push({
          id,
          label: ov.title,
          typeLabel: strings.t('Điển tịch', 'Record'),
          targetType: 'record',
          subtitle: ov.subtitle || ov.category || '',
        });
      }
    });

    // Other Characters / Lives
    Object.values(livesCollection?.lives || {}).forEach((otherLife) => {
      if (!otherLife || otherLife.id === lifeId) return;
      items.push({
        id: otherLife.id,
        label: otherLife.name,
        typeLabel: strings.t('Nhân vật', 'Character'),
        targetType: 'life',
        subtitle: otherLife.occupation || '',
      });
    });

    return items;
  }, [worldUpdates, livesCollection, lifeId, strings]);

  const filteredLinkableItems = useMemo(() => {
    const linkedIds = new Set(links.map((l) => l.targetId));
    const available = linkableItems.filter((item) => !linkedIds.has(item.id));
    const q = linkSearchQuery.trim().toLowerCase();
    if (!q) {
      return [];
    }
    return available
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          (item.subtitle && item.subtitle.toLowerCase().includes(q))
      )
      .slice(0, 8);
  }, [linkableItems, links, linkSearchQuery]);

  const handleSave = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const finalEvent: LifeEvent = {
      id: event?.id || `event_${Date.now()}`,
      title: title.trim() || strings.t('Sự kiện chưa đặt tên', 'Untitled Event'),
      description: description.trim(),
      stage,
      significance,
      characterAge: characterAge.trim(),
      location: location.trim(),
      placementType,
      absoluteDateLabel: placementType === 'absolute' ? absoluteDateLabel.trim() : '',
      relativeToEventId: placementType === 'relative' ? relativeToEventId : null,
      relativeDirection: placementType === 'relative' ? relativeDirection : 'after',
      relativeNote: placementType === 'relative' ? relativeNote.trim() : '',
      orderIndex: event?.orderIndex,
      links,
    };

    upsertLifeEvent(lifeId, finalEvent);
    showToast(
      isExisting
        ? strings.t('Đã cập nhật sự kiện', 'Event updated')
        : strings.t('Đã thêm sự kiện vào dòng thời gian', 'Event added to timeline')
    );
    onClose();
  };

  const handleDelete = () => {
    if (isExisting && event?.id) {
      deleteLifeEvent(lifeId, event.id);
      showToast(strings.t('Đã xóa sự kiện', 'Event deleted'));
      onClose();
    }
  };

  const addLinkItem = (item: {
    id: string;
    label: string;
    typeLabel: string;
    targetType: 'record' | 'life';
  }) => {
    if (!links.some((l) => l.targetId === item.id)) {
      setLinks([
        ...links,
        {
          targetId: item.id,
          label: item.label,
          typeLabel: item.typeLabel,
          targetType: item.targetType,
        },
      ]);
      setLinkSearchQuery('');
    }
  };

  const removeLink = (targetId: string) => {
    setLinks(links.filter((l) => l.targetId !== targetId));
  };

  const significances: EventSignificance[] = [
    'milestone',
    'turning_point',
    'crisis',
    'memory',
  ];

  const sigMeta = getSignificanceMeta(significance, strings.t);
  const anchorEvent = useMemo(
    () =>
      placementType === 'relative' && relativeToEventId
        ? otherEvents.find((oe) => oe.id === relativeToEventId)
        : undefined,
    [placementType, relativeToEventId, otherEvents]
  );

  const handleNavigateLinkedItem = (link: LifeEventLink) => {
    onClose();
    if (link.targetType === 'life' || link.targetId.startsWith('life_')) {
      navigate('scripts', 'scripts/life-profile', { lifeId: link.targetId });
    } else {
      navigate('records', 'records/reader', { recordId: link.targetId });
    }
  };

  if (mode === 'view') {
    const isLifeLink = (l: LifeEventLink) => l.targetType === 'life' || l.targetId.startsWith('life_');
    return (
      <PaperSheetDialog
        onClose={onClose}
        actions={
          <button
            type="button"
            onClick={() => setMode('edit')}
            title={strings.t('Chỉnh sửa', 'Edit')}
            className="p-1.5 rounded-md opacity-60 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/10 transition cursor-pointer"
          >
            <Edit2 className="w-4 h-4" />
          </button>
        }
      >
        {/* Băng dán giai đoạn + con dấu tính chất */}
        <div className="flex items-center gap-3 flex-wrap pt-2 pr-14">
          <span className="paper-tape">{strings.lifeStageLabel(stage)}</span>
          {significance !== 'milestone' && (
            <span className={`paper-stamp ${sigMeta.badgeClass.split(' ').filter((c) => c.startsWith('text-') || c.startsWith('dark:text-')).join(' ')}`}>
              {sigMeta.label}
            </span>
          )}
          {placementType === 'absolute' && absoluteDateLabel && (
            <span className="ml-auto font-handwriting not-italic text-xl opacity-80">{absoluteDateLabel}</span>
          )}
        </div>

        {/* Tiêu đề */}
        <h2 className="mt-3 font-reading text-2xl sm:text-3xl font-semibold leading-[56px]">
          {title || strings.t('Sự kiện chưa đặt tên', 'Untitled Event')}
        </h2>

        {/* Tuổi · địa điểm — chữ thường, ngăn bằng dấu chấm tròn */}
        {(characterAge || location) && (
          <p className="mb-3 font-reading text-sm opacity-75">
            {[
              characterAge
                ? `${strings.t('Tuổi', 'Age')} ${characterAge
                    .replace(/\s*(tuổi|years?\s*old)\s*$/i, '')
                    .replace(/^\s*(age)\s*/i, '')}`
                : '',
              location || '',
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        )}

        {/* Giấy ghi chú: mốc tương đối */}
        {placementType === 'relative' && (anchorEvent || relativeNote) && (
          <div className="my-3">
            <span className="paper-note">
              <CornerDownRight className="w-3.5 h-3.5 inline -mt-0.5 mr-1 opacity-70" />
              {anchorEvent && (
                <>
                  {getRelativeDirectionLabel(relativeDirection, strings.t)}: <strong>{anchorEvent.title}</strong>
                </>
              )}
              {anchorEvent && relativeNote && ' · '}
              {relativeNote && <em>{relativeNote}</em>}
            </span>
          </div>
        )}

        {/* Nội dung */}
        {description ? (
          <p className="sheet-text font-reading text-[15px] sm:text-base whitespace-pre-line mt-2">{description}</p>
        ) : (
          <p className="sheet-text font-reading italic opacity-50 mt-2">{strings.t('Chưa có mô tả.', 'No description.')}</p>
        )}

        {/* Liên kết: kẹp như mẩu giấy */}
        {links.length > 0 && (
          <div className="mt-8 flex flex-wrap gap-2">
            {links.map((l) => (
              <button
                key={l.targetId}
                type="button"
                onClick={() => handleNavigateLinkedItem(l)}
                className="paper-tag hover:brightness-95 cursor-pointer"
              >
                {isLifeLink(l) ? <User className="w-3 h-3 opacity-70" /> : <BookOpen className="w-3 h-3 opacity-70" />}
                <span className="font-semibold">{l.label}</span>
              </button>
            ))}
          </div>
        )}
      </PaperSheetDialog>
    );
  }

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-[9990] bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-fade-in cursor-pointer"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[92vh] bg-[var(--color-paper-raised)] rounded-2xl border border-[var(--color-border)] shadow-2xl overflow-hidden flex flex-col cursor-default"
      >
          <>
            {/* Edit Mode Header */}
            <div className="px-5 py-4 flex items-center justify-between bg-[var(--color-paper)]">
              <div className="flex items-center space-x-2">
                <Sparkles className="w-4 h-4 text-[var(--color-astral)]" />
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-ink)]">
                  {isExisting
                    ? strings.t('Chỉnh sửa sự kiện', 'Edit Event')
                    : strings.t('Thêm sự kiện mới', 'New Event')}
                </span>
              </div>
              <div className="flex items-center space-x-2">
                {isExisting && (
                  <button
                    type="button"
                    onClick={handleDelete}
                    title={strings.deleteEvent}
                    className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{strings.t('Xóa', 'Delete')}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="p-1.5 rounded-lg text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-paper-sunken)] cursor-pointer transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleSave()}
                  className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--color-astral)] text-white text-xs font-semibold hover:bg-[var(--color-astral-soft)] transition-colors cursor-pointer shadow-xs"
                >
                  <Check className="w-4 h-4" />
                  <span>{strings.t('Lưu sự kiện', 'Save Event')}</span>
                </button>
              </div>
            </div>
            <AstralDivider verticalPadding="py-0" className="px-5" />

            {/* Edit Mode Body */}
            <form onSubmit={handleSave} className="overflow-y-auto p-5 sm:p-6 space-y-5">
          {/* 1. Title */}
          <div>
            <label className="block text-xs font-semibold text-[var(--color-ink-secondary)] mb-1.5">
              {strings.t('Tên sự kiện', 'Event Title')}
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={strings.t(
                'Tên sự kiện',
                'Event title'
              )}
              autoFocus
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-paper)] text-sm font-medium text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-astral)]"
            />
          </div>

          {/* 2. Life Stage & Event Significance */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[var(--color-ink-secondary)] mb-1.5">
                {strings.t('Giai đoạn', 'Stage')}
              </label>
              <select
                value={stage}
                onChange={(e) => setStage(e.target.value as LifeStage)}
                className="w-full px-3 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-paper)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-astral)]"
              >
                {LIFE_STAGE_ORDER.map((st) => (
                  <option key={st} value={st}>
                    {strings.lifeStageLabel(st)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--color-ink-secondary)] mb-1.5">
                {strings.t('Tính chất', 'Significance')}
              </label>
              <div className="grid grid-cols-2 gap-2">
                {significances.map((sig) => {
                  const meta = getSignificanceMeta(sig, strings.t);
                  const active = significance === sig;
                  return (
                    <button
                      key={sig}
                      type="button"
                      onClick={() => setSignificance(sig)}
                      className={`px-2.5 py-2 rounded-xl text-xs font-semibold border text-left flex items-center space-x-2 transition-all cursor-pointer ${
                        active
                          ? `${meta.badgeClass} ring-1 ring-current`
                          : 'border-[var(--color-border)] bg-[var(--color-paper)] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                      }`}
                    >
                      <span className={`w-2 h-2 rounded-full shrink-0 ${meta.dotClass}`} />
                      <span className="truncate">{meta.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 3. Character Age & Location */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="flex items-center space-x-1.5 text-xs font-semibold text-[var(--color-ink-secondary)] mb-1.5">
                <User className="w-3.5 h-3.5 text-[var(--color-astral)]" />
                <span>{strings.t('Độ tuổi nhân vật lúc đó', 'Character Age at Event')}</span>
              </label>
              <input
                type="text"
                value={characterAge}
                onChange={(e) => setCharacterAge(e.target.value)}
                placeholder={strings.t('VD: 14 tuổi, Lúc mới sinh...', 'e.g. Age 14, At birth...')}
                className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-paper)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-astral)]"
              />
            </div>

            <div>
              <label className="flex items-center space-x-1.5 text-xs font-semibold text-[var(--color-ink-secondary)] mb-1.5">
                <MapPin className="w-3.5 h-3.5 text-[var(--color-astral)]" />
                <span>{strings.t('Địa điểm diễn ra', 'Location')}</span>
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder={strings.t(
                  'VD: Tháp Tinh Văn',
                  'e.g. Astral Spire'
                )}
                className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-paper)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-astral)]"
              />
            </div>
          </div>

          {/* 4. Time Placement */}
          <div className="p-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-paper)] space-y-3.5">
            <label className="flex items-center space-x-1.5 text-xs font-semibold text-[var(--color-ink-secondary)]">
              <Calendar className="w-3.5 h-3.5 text-[var(--color-astral)]" />
              <span>{strings.t('Xác định mốc thời gian trên trục', 'Timeline Placement')}</span>
            </label>

            <div className="grid grid-cols-3 gap-2">
              {(['absolute', 'relative', 'unplaced'] as EventPlacementType[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPlacementType(p)}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    placementType === p
                      ? 'grimoire-toggle-active'
                      : 'border-[var(--color-border)] bg-[var(--color-paper-card)] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                  }`}
                >
                  {p === 'absolute'
                    ? strings.t('Mốc cụ thể', 'Exact Date / Era')
                    : p === 'relative'
                    ? strings.t('Mốc tương đối', 'Relative to Event')
                    : strings.t('Chưa rõ mốc', 'Unplaced')}
                </button>
              ))}
            </div>

            {placementType === 'absolute' && (
              <div className="pt-1">
                <label className="block text-xs font-medium text-[var(--color-ink-secondary)] mb-1">
                  {strings.t('Năm / Kỷ nguyên / Ngày tháng', 'Year / Era / Date Label')}
                </label>
                <input
                  type="text"
                  value={absoluteDateLabel}
                  onChange={(e) => setAbsoluteDateLabel(e.target.value)}
                  placeholder={strings.t(
                    'VD: Năm 142 Amon',
                    'e.g. Year 142 Amon'
                  )}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-paper-card)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-astral)]"
                />
              </div>
            )}

            {placementType === 'relative' && (
              <div className="space-y-3 pt-1">
                {otherEvents.length === 0 ? (
                  <p className="text-xs italic text-[var(--color-ink-muted)]">
                    {strings.t(
                      'Chưa có sự kiện khác để đối chiếu.',
                      'No other events to anchor to.'
                    )}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-xs font-medium text-[var(--color-ink-secondary)] mb-1">
                        {strings.t('Trật tự thời gian', 'Order')}
                      </label>
                      <select
                        value={relativeDirection}
                        onChange={(e) => setRelativeDirection(e.target.value as RelativeDirection)}
                        className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-paper-card)] text-xs font-semibold text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-astral)]"
                      >
                        <option value="after">
                          {strings.t('Diễn ra SAU', 'Happens AFTER')}
                        </option>
                        <option value="before">
                          {strings.t('Diễn ra TRƯỚC', 'Happens BEFORE')}
                        </option>
                        <option value="concurrent">
                          {strings.t('Cùng thời điểm với', 'Concurrent with')}
                        </option>
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-[var(--color-ink-secondary)] mb-1">
                        {strings.t('Sự kiện làm mốc đối chiếu', 'Anchor Event')}
                      </label>
                      <select
                        value={relativeToEventId || ''}
                        onChange={(e) => setRelativeToEventId(e.target.value || null)}
                        className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-paper-card)] text-xs text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-astral)]"
                      >
                        <option value="">{strings.chooseEvent}</option>
                        {otherEvents.map((oe) => (
                          <option key={oe.id} value={oe.id}>
                            {oe.title} ({strings.lifeStageLabel(oe.stage)})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-[var(--color-ink-secondary)] mb-1">
                    {strings.t('Khoảng cách thời gian / Ghi chú', 'Time Interval / Relative Note')}
                  </label>
                  <input
                    type="text"
                    value={relativeNote}
                    onChange={(e) => setRelativeNote(e.target.value)}
                    placeholder={strings.t(
                      'VD: Hai năm sau',
                      'e.g. Two years later'
                    )}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-paper-card)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-astral)]"
                  />
                </div>
              </div>
            )}
          </div>

          {/* 5. Detailed Narrative Description */}
          <div>
            <label className="block text-xs font-semibold text-[var(--color-ink-secondary)] mb-1.5">
              {strings.t('Mô tả chi tiết', 'Detailed Description')}
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              placeholder={strings.t(
                'Chuyện gì đã xảy ra…',
                'What happened…'
              )}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-paper)] text-sm text-[var(--color-ink)] leading-relaxed focus:outline-none focus:border-[var(--color-astral)]"
            />
          </div>

          {/* 6. Linked World Records & Characters */}
          <div>
            <AstralDivider verticalPadding="pb-2" />
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center space-x-1.5 text-xs font-bold uppercase tracking-wider text-[var(--color-ink-muted)]">
                <LinkIcon className="w-3.5 h-3.5 text-[var(--color-astral)]" />
                <span>
                  {strings.t(
                    'Liên kết Điển tịch & Nhân vật liên quan',
                    'Linked Records & Characters'
                  )}
                </span>
              </div>
              <span className="text-[11px] text-[var(--color-ink-muted)]">
                {links.length} {strings.t('liên kết', 'linked')}
              </span>
            </div>

            {/* Existing links */}
            {links.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-3">
                {links.map((l) => (
                  <div
                    key={l.targetId}
                    className="inline-flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-[var(--color-paper)] border border-[var(--color-astral)]/40 text-xs"
                  >
                    {l.targetType === 'life' || l.targetId.startsWith('life_') ? (
                      <User className="w-3.5 h-3.5 text-[var(--color-astral)] shrink-0" />
                    ) : (
                      <BookOpen className="w-3.5 h-3.5 text-[var(--color-astral)] shrink-0" />
                    )}
                    <span className="font-semibold text-[var(--color-ink)]">{l.label}</span>
                    <span className="text-[10px] text-[var(--color-ink-muted)]">
                      ({l.typeLabel})
                    </span>
                    <button
                      type="button"
                      onClick={() => removeLink(l.targetId)}
                      className="text-[var(--color-ink-muted)] hover:text-red-500 cursor-pointer ml-1"
                      title={strings.remove}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Search & Add Links */}
            <div className="relative mb-2.5">
              <Search className="w-3.5 h-3.5 text-[var(--color-ink-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={linkSearchQuery}
                onChange={(e) => setLinkSearchQuery(e.target.value)}
                placeholder={strings.t(
                  'Tìm Điển tịch, nhân vật…',
                  'Search records, lives…'
                )}
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-paper)] text-xs text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-astral)]"
              />
            </div>

            {filteredLinkableItems.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {filteredLinkableItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => addLinkItem(item)}
                    className="inline-flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-paper)] hover:border-[var(--color-astral)] hover:bg-[var(--color-hover-bg)] text-xs text-[var(--color-ink)] transition-colors cursor-pointer"
                  >
                    <span className="text-[var(--color-astral)] font-bold">+</span>
                    <span className="font-medium">{item.label}</span>
                    <span className="text-[10px] text-[var(--color-ink-muted)]">
                      · {item.typeLabel}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {linkSearchQuery.trim().length > 0 && filteredLinkableItems.length === 0 && (
              <div className="text-xs text-[var(--color-ink-muted)] py-1 italic">
                {strings.t(
                  'Không tìm thấy Điển tịch hoặc Nhân vật phù hợp.',
                  'No matching Records or Characters found.'
                )}
              </div>
            )}
          </div>
        </form>
          </>
      </div>
    </div>,
    document.body
  );
};
