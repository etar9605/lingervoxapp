import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../../context/AppContext';
import {
  ArrowLeft,
  Edit2,
  Trash2,
  Clock,
  Star,
  Plus,
  X,
  Maximize2,
  ChevronDown,
  Calendar,
  MapPin,
  User,
  BookOpen,
  CornerDownRight,
  ListOrdered,
  Layers,
  ArrowUp,
  ArrowDown,
  Check,
  FileText,
  Sparkles,
} from 'lucide-react';
import { LifeEditorModal } from './LifeEditorModal';
import { EventEditorModal } from './EventEditorModal';
import { AstralDivider } from '../layout/AstralDivider';
import { LifeEvent, LifeStage, LifeEventLink, LifeLinkedItem } from '../../types';
import {
  LIFE_STAGE_ORDER,
  getSignificanceMeta,
  getRelativeDirectionLabel,
  resolveChronologicalEvents,
  analyzeCharacterLinks,
} from './timelineUtils';

interface LifeProfileViewProps {
  lifeId: string;
  initialEdit?: boolean;
}

export const LifeProfileView: React.FC<LifeProfileViewProps> = ({ lifeId, initialEdit = false }) => {
  const {
    strings,
    goBack,
    navigate,
    livesCollection,
    updateLife,
    deleteLife,
    reorderLifeEvents,
    scriptDraft,
    confirmScriptLink,
    removeScriptLink,
    worldUpdates,
    bookshelfState,
    showToast,
  } = useApp();

  const [showEditModal, setShowEditModal] = useState(initialEdit);
  const [editingEvent, setEditingEvent] = useState<LifeEvent | null>(null);
  const [showNewEventModal, setShowNewEventModal] = useState(false);
  const [showDeleteConfirmModal, setShowDeleteConfirmModal] = useState(false);
  const [structureMode, setStructureMode] = useState<'timeline' | 'stages'>('timeline');
  const [isAppearanceOpen, setIsAppearanceOpen] = useState(false);
  const [isForcesOpen, setIsForcesOpen] = useState(false);
  const [isRelationshipsOpen, setIsRelationshipsOpen] = useState(false);
  const [isLinksOpen, setIsLinksOpen] = useState(false);

  // Gallery state
  const [isGalleryOpen, setIsGalleryOpen] = useState(false);
  const [viewingPhoto, setViewingPhoto] = useState<string | null>(null);

  const life = livesCollection.lives[lifeId];

  if (!life) {
    return (
      <div className="max-w-2xl mx-auto px-5 pt-8 text-center">
        <h2 className="font-reading text-2xl font-semibold text-[var(--color-ink)] mb-2">
          {strings.lifeNoLongerExists}
        </h2>
        <button
          onClick={goBack}
          className="mt-4 px-4 py-2 rounded-lg bg-[var(--color-astral)] text-white text-sm"
        >
          {strings.t('Quay lại', 'Go back')}
        </button>
      </div>
    );
  }

  const images = life.images || [];
  // Portrait is the starred image, or fallback to the first image if not set
  const portraitImg = life.featuredImage || (images.length > 0 ? images[0] : null);

  const handleSetPortrait = (imgUrl: string) => {
    const isAlreadyStarred = life.featuredImage === imgUrl;
    const nextFeatured = isAlreadyStarred ? '' : imgUrl;
    updateLife(life.id, {
      ...life,
      featuredImage: nextFeatured,
    });
    showToast(
      isAlreadyStarred
        ? strings.t('Đã bỏ chọn ảnh chân dung', 'Unset starred portrait')
        : strings.t('Đã đặt làm chân dung đại diện ★', 'Set as starred portrait ★')
    );
  };

  const handleDeletePhoto = (imgToRemove: string) => {
    const updatedImages = images.filter((img) => img !== imgToRemove);
    const updatedFeatured =
      life.featuredImage === imgToRemove ? updatedImages[0] || '' : life.featuredImage;
    updateLife(life.id, {
      ...life,
      images: updatedImages,
      featuredImage: updatedFeatured,
    });
    if (viewingPhoto === imgToRemove) {
      setViewingPhoto(null);
    }
    showToast(strings.t('Đã xóa ảnh', 'Photo deleted'));
  };

  // Group events by stage & resolve chronological timeline
  const stages: LifeStage[] = LIFE_STAGE_ORDER;
  const resolvedTimeline = resolveChronologicalEvents(life.events || []);

  const eventsByStage = stages.reduce((acc, st) => {
    acc[st] = resolvedTimeline
      .filter((item) => item.event.stage === st)
      .map((item) => item.event);
    return acc;
  }, {} as Record<LifeStage, LifeEvent[]>);

  const handleMoveEvent = (eventId: string, direction: 'up' | 'down', e: React.MouseEvent) => {
    e.stopPropagation();
    const currentOrder = resolvedTimeline.map((r) => r.event);
    const idx = currentOrder.findIndex((ev) => ev.id === eventId);
    if (idx === -1) return;
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= currentOrder.length) return;

    const next = [...currentOrder];
    const temp = next[idx];
    next[idx] = next[swapIdx];
    next[swapIdx] = temp;
    reorderLifeEvents(life.id, next);
    showToast(strings.t('Đã cập nhật thứ tự sự kiện', 'Event order updated'));
  };

  const handleNavigateLink = (link: LifeEventLink, e: React.MouseEvent) => {
    e.stopPropagation();
    if (link.targetType === 'life' || link.targetId.startsWith('life_')) {
      navigate('scripts', 'scripts/life-profile', { lifeId: link.targetId });
    } else {
      navigate('records', 'records/reader', { recordId: link.targetId });
    }
  };

  // References check for deletion
  const scriptLinksCount = scriptDraft.confirmedLinks.filter((l) => l.target.id === life.id).length;
  const containingCollections = bookshelfState.collections.filter((c) => c.itemIds.includes(life.id));
  const isBookmarked = bookshelfState.bookmarks.some((b) => b.itemId === life.id);

  const handleDeleteLife = () => {
    setShowDeleteConfirmModal(true);
  };

  const handleConfirmDelete = () => {
    deleteLife(life.id);
    setShowDeleteConfirmModal(false);
    showToast(strings.t('Đã xóa nhân vật', 'Life deleted'));
    goBack();
  };

  const facts = [
    { label: strings.belief, value: life.belief },
    { label: strings.fear, value: life.fear },
    { label: strings.ideal, value: life.ideal },
    { label: strings.aspiration, value: life.aspiration },
    { label: strings.personality, value: life.personality },
    { label: strings.strength, value: life.strength },
    { label: strings.weakness, value: life.weakness },
    { label: strings.likes, value: life.likes },
    { label: strings.dislikes, value: life.dislikes },
  ].filter((f) => f.value && f.value.trim());

  const { suggestions: linkSuggestions, confirmed: confirmedLinks } = analyzeCharacterLinks(
    life,
    worldUpdates,
    scriptDraft,
    strings.t
  );

  const handleAcceptLinkSuggestion = (item: LifeLinkedItem) => {
    const currentLinked = life.linkedItems || [];
    if (!currentLinked.some((x) => x.targetId === item.targetId)) {
      updateLife(life.id, {
        ...life,
        linkedItems: [...currentLinked, item],
      });
    }
    if (item.targetType === 'script') {
      const charName = life.name.trim() || 'Nhân vật';
      confirmScriptLink(charName, {
        id: life.id,
        label: charName,
        type: 'life',
        subtitle: [life.gender, life.age ? `${life.age} tuổi` : '', life.occupation]
          .filter(Boolean)
          .join(' · '),
      });
    }
    showToast(
      strings.t(`Đã liên kết với “${item.label}”`, `Linked with “${item.label}”`)
    );
  };

  const handleIgnoreLinkSuggestion = (targetId: string) => {
    const currentIgnored = life.ignoredLinkIds || [];
    if (!currentIgnored.includes(targetId)) {
      updateLife(life.id, {
        ...life,
        ignoredLinkIds: [...currentIgnored, targetId],
      });
    }
  };

  const handleRemoveConfirmedLink = (item: LifeLinkedItem, e: React.MouseEvent) => {
    e.stopPropagation();
    const nextLinked = (life.linkedItems || []).filter((x) => x.targetId !== item.targetId);
    const nextIgnored = [...(life.ignoredLinkIds || [])];
    if (item.targetType === 'script') {
      const match = (scriptDraft?.confirmedLinks || []).find(
        (l) => l.target.id === life.id
      );
      if (match) {
        removeScriptLink(match.surfaceText);
      }
      if (!nextIgnored.includes('script_draft')) {
        nextIgnored.push('script_draft');
      }
    }
    updateLife(life.id, {
      ...life,
      linkedItems: nextLinked,
      ignoredLinkIds: nextIgnored,
    });
    showToast(strings.t('Đã gỡ liên kết', 'Link removed'));
  };

  const handleOpenLinkedItem = (item: LifeLinkedItem) => {
    if (item.targetType === 'script') {
      navigate('scripts', 'scripts/editor');
    } else {
      navigate('records', 'records/reader', { recordId: item.targetId });
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-5 pt-4 pb-36">
      {/* Top Header */}
      <div className="mb-6">
        <div className="flex items-center justify-between py-2">
          <div className="flex items-center space-x-2">
            <button
              onClick={goBack}
              aria-label={strings.scripts}
              className="p-1.5 rounded-lg text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-paper-raised)] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <span className="text-xs uppercase tracking-[0.2em] text-[var(--color-ink-muted)] font-semibold">
              {strings.life}
            </span>
          </div>

          <div className="flex items-center space-x-1">
            <button
              onClick={() => setShowEditModal(true)}
              title={strings.editLife}
              className="p-2 rounded-lg text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-paper-raised)] transition-colors cursor-pointer"
            >
              <Edit2 className="w-5 h-5" />
            </button>
            <button
              onClick={handleDeleteLife}
              title={strings.deleteLife}
              className="p-2 rounded-lg text-[var(--color-ink-secondary)] hover:text-red-500 hover:bg-[var(--color-paper-raised)] transition-colors cursor-pointer"
            >
              <Trash2 className="w-5 h-5" />
            </button>
          </div>
        </div>
        <AstralDivider verticalPadding="pt-1" />
      </div>

      {/* Main Profile Heading - Info on left, starred portrait on right (1/3 to 1/2 width) */}
      <div className="flex flex-row items-center justify-between gap-4 sm:gap-6 mb-8">
        <div className="flex-1 min-w-0">
          <h1 className="font-reading text-3xl sm:text-4xl font-semibold text-[var(--color-ink)] mb-2 break-words">
            {life.name}
          </h1>
          {[
            life.gender,
            life.age ? strings.t(`${life.age} tuổi`, `${life.age} years old`) : '',
          ]
            .filter(Boolean)
            .join(' · ') ? (
            <p className="text-base text-[var(--color-ink-secondary)] font-medium">
              {[
                life.gender,
                life.age ? strings.t(`${life.age} tuổi`, `${life.age} years old`) : '',
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          ) : !life.occupation ? (
            <p className="text-base text-[var(--color-ink-secondary)] font-medium">
              {strings.t('Nhân vật sáng tác', 'Created character')}
            </p>
          ) : null}
          {life.occupation && life.occupation.trim() && (
            <div className="text-[11px] uppercase tracking-[0.2em] text-[var(--color-astral-soft)] font-semibold mt-1.5">
              {life.occupation}
            </div>
          )}
        </div>

        {portraitImg && portraitImg.trim() ? (
          <div className="w-2/5 sm:w-1/3 max-w-[180px] sm:max-w-[220px] shrink-0 flex items-center justify-center">
            <button
              type="button"
              onClick={() => setViewingPhoto(portraitImg.trim())}
              className="group/img relative flex items-center justify-center w-full focus:outline-hidden cursor-pointer"
              title={strings.t('Bấm để xem ảnh phóng to', 'Click to zoom portrait')}
            >
              <img
                src={portraitImg.trim()}
                alt={life.name}
                className="w-full max-h-44 sm:max-h-52 object-contain transition-transform duration-300 group-hover/img:scale-105 select-none alpha-image-shadow"
              />
            </button>
          </div>
        ) : null}
      </div>

      {/* Appearance, Facts, Forces, Relationships, Links & Images */}
      <div className="mb-10 space-y-4">
        {/* Appearance Card (Collapsible, default collapsed) */}
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-paper-raised)] overflow-hidden">
          <button
            type="button"
            onClick={() => setIsAppearanceOpen(!isAppearanceOpen)}
            className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-[var(--color-hover-bg)] transition-colors cursor-pointer"
          >
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-astral-soft)]">
              {strings.t('Ngoại hình', 'Appearance')}
            </span>
            <ChevronDown
              className={`w-4 h-4 text-[var(--color-ink-muted)] transition-transform duration-200 ${
                isAppearanceOpen ? 'rotate-180 text-[var(--color-astral)]' : ''
              }`}
            />
          </button>

          {isAppearanceOpen && (
            <div className="px-4 pb-4 pt-3 border-t border-[var(--color-border)]">
              <div
                className={`font-reading text-base whitespace-pre-line ${
                  life.appearance && life.appearance.trim()
                    ? 'text-[var(--color-ink)]'
                    : 'italic text-[var(--color-ink-muted)]'
                }`}
              >
                {life.appearance && life.appearance.trim()
                  ? life.appearance
                  : strings.t('Chưa có mô tả', 'No description yet')}
              </div>
            </div>
          )}
        </div>

        {/* Facts grid */}
        {facts.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {facts.map((f, i) => (
              <div
                key={i}
                className="p-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-paper-raised)]"
              >
                <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-astral-soft)] mb-1">
                  {f.label}
                </div>
                <div className="font-reading text-base text-[var(--color-ink)]">{f.value}</div>
              </div>
            ))}
          </div>
        )}

        {/* Thế lực (Phe phái & Tín ngưỡng — Collapsible, default collapsed) */}
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-paper-raised)] overflow-hidden">
          <button
            type="button"
            onClick={() => setIsForcesOpen(!isForcesOpen)}
            className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-[var(--color-hover-bg)] transition-colors cursor-pointer"
          >
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-astral-soft)]">
              {strings.t('Thế lực', 'Forces & Faith')}
            </span>
            <ChevronDown
              className={`w-4 h-4 text-[var(--color-ink-muted)] transition-transform duration-200 ${
                isForcesOpen ? 'rotate-180 text-[var(--color-astral)]' : ''
              }`}
            />
          </button>

          {isForcesOpen && (
            <div className="px-4 pb-4 pt-3 border-t border-[var(--color-border)]">
              {(!life.faction || !life.faction.trim()) && (!life.faith || !life.faith.trim()) ? (
                <p className="text-xs italic text-[var(--color-ink-muted)]">
                  {strings.t('Chưa có thông tin thế lực hoặc tín ngưỡng.', 'No faction or faith recorded yet.')}
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {life.faction && life.faction.trim() && (
                    <div>
                      <div className="text-[11px] font-semibold text-[var(--color-ink-muted)] mb-0.5">
                        {strings.faction}
                      </div>
                      <div className="font-reading text-base text-[var(--color-ink)]">
                        {life.faction}
                      </div>
                    </div>
                  )}
                  {life.faith && life.faith.trim() && (
                    <div>
                      <div className="text-[11px] font-semibold text-[var(--color-ink-muted)] mb-0.5">
                        {strings.t('Tín ngưỡng', 'Faith')}
                      </div>
                      <div className="font-reading text-base text-[var(--color-ink)] whitespace-pre-line">
                        {life.faith}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Các mối quan hệ (Relationships — Collapsible, default collapsed) */}
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-paper-raised)] overflow-hidden">
          <button
            type="button"
            onClick={() => setIsRelationshipsOpen(!isRelationshipsOpen)}
            className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-[var(--color-hover-bg)] transition-colors cursor-pointer"
          >
            <div className="flex items-center space-x-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-astral-soft)]">
                {strings.t('Các mối quan hệ', 'Relationships')}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--color-paper-sunken)] text-[var(--color-ink-muted)] border border-[var(--color-border)]/50">
                {(life.relationships || []).length}
              </span>
            </div>
            <ChevronDown
              className={`w-4 h-4 text-[var(--color-ink-muted)] transition-transform duration-200 ${
                isRelationshipsOpen ? 'rotate-180 text-[var(--color-astral)]' : ''
              }`}
            />
          </button>

          {isRelationshipsOpen && (
            <div className="px-4 pb-4 pt-3 border-t border-[var(--color-border)]">
              {!life.relationships || life.relationships.length === 0 ? (
                <p className="text-xs italic text-[var(--color-ink-muted)]">
                  {strings.t(
                    'Chưa có mối quan hệ nào được ghi nhận.',
                    'No relationships added yet.'
                  )}
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {life.relationships.map((rel) => (
                    <div
                      key={rel.id}
                      className="px-3.5 py-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-paper)] flex items-center justify-between gap-2"
                    >
                      <span className="font-reading font-semibold text-sm text-[var(--color-ink)]">
                        {rel.name || strings.t('Chưa rõ tên', 'Unnamed')}
                      </span>
                      {rel.relation && (
                        <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-[var(--color-astral)]/10 text-[var(--color-astral)] border border-[var(--color-astral)]/25">
                          {rel.relation}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Links Section (Liên kết — Điển tịch & Bản thảo — Collapsible, default collapsed) */}
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-paper-raised)] overflow-hidden">
          <button
            type="button"
            onClick={() => setIsLinksOpen(!isLinksOpen)}
            className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-[var(--color-hover-bg)] transition-colors cursor-pointer"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-astral-soft)]">
                {strings.t('Liên kết', 'Links')}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--color-paper-sunken)] text-[var(--color-ink-muted)] border border-[var(--color-border)]/50">
                {confirmedLinks.length}
              </span>
              {linkSuggestions.length > 0 && (
                <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[var(--color-astral)]/15 text-[var(--color-astral)] border border-[var(--color-astral)]/30">
                  <Sparkles className="w-2.5 h-2.5" />
                  <span>
                    {linkSuggestions.length} {strings.t('đề xuất', 'suggested')}
                  </span>
                </span>
              )}
            </div>
            <ChevronDown
              className={`w-4 h-4 text-[var(--color-ink-muted)] transition-transform duration-200 ${
                isLinksOpen ? 'rotate-180 text-[var(--color-astral)]' : ''
              }`}
            />
          </button>

          {isLinksOpen && (
            <div className="px-4 pb-4 pt-3 space-y-4 border-t border-[var(--color-border)]">
              {/* 1. Suggestions at the TOP of the list */}
              {linkSuggestions.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center space-x-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--color-astral)]">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>
                      {strings.t(
                        'Đề xuất phát hiện liên kết',
                        'Suggested Links Detected'
                      )}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {linkSuggestions.map((sug) => (
                      <div
                        key={sug.targetId}
                        className="p-3 rounded-xl border border-[var(--color-astral)]/40 bg-[var(--color-astral)]/5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      >
                        <div className="flex items-start space-x-2.5 min-w-0">
                          <div className="p-1.5 rounded-lg bg-[var(--color-astral)]/15 text-[var(--color-astral)] shrink-0 mt-0.5">
                            {sug.targetType === 'script' ? (
                              <FileText className="w-3.5 h-3.5" />
                            ) : (
                              <BookOpen className="w-3.5 h-3.5" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-reading font-semibold text-sm text-[var(--color-ink)]">
                                {sug.label}
                              </span>
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[var(--color-paper-raised)] text-[var(--color-astral)] border border-[var(--color-astral)]/30">
                                {sug.targetType === 'script'
                                  ? strings.t('Bản thảo', 'Script')
                                  : strings.t('Điển tịch', 'Record')}
                              </span>
                            </div>
                            <div className="text-[11px] text-[var(--color-ink-secondary)] mt-0.5">
                              {sug.subtitle}
                              {sug.matchedTerm
                                ? ` · ${strings.t(
                                    `Phát hiện: “${sug.matchedTerm}”`,
                                    `Detected: “${sug.matchedTerm}”`
                                  )}`
                                : ''}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center space-x-1.5 shrink-0 self-end sm:self-center">
                          <button
                            type="button"
                            onClick={() => handleAcceptLinkSuggestion(sug)}
                            className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg bg-[var(--color-astral)] text-white text-xs font-semibold hover:bg-[var(--color-astral-soft)] transition-colors cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{strings.t('Đồng ý', 'Link')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleIgnoreLinkSuggestion(sug.targetId)}
                            title={strings.t('Bỏ qua đề xuất', 'Dismiss suggestion')}
                            className="p-1.5 rounded-lg text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-paper-sunken)] transition-colors cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 2. Confirmed Links below */}
              <div className="space-y-2">
                {linkSuggestions.length > 0 && (
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-ink-muted)]">
                    {strings.t(
                      'Điển tịch & Bản thảo đã liên kết',
                      'Linked Records & Scripts'
                    )}
                  </div>
                )}

                {confirmedLinks.length === 0 ? (
                  <p className="text-xs italic text-[var(--color-ink-muted)]">
                    {strings.t(
                      'Chưa có Điển tịch hoặc Bản thảo nào được liên kết với nhân vật này.',
                      'No Records or Scripts linked to this character yet.'
                    )}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {confirmedLinks.map((item) => (
                      <div
                        key={item.targetId}
                        onClick={() => handleOpenLinkedItem(item)}
                        className="group p-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-paper)] hover:border-[var(--color-astral)] transition-colors flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <div className="flex items-center space-x-2.5 min-w-0">
                          <div className="p-1.5 rounded-lg bg-[var(--color-paper-sunken)] text-[var(--color-astral)] shrink-0">
                            {item.targetType === 'script' ? (
                              <FileText className="w-3.5 h-3.5" />
                            ) : (
                              <BookOpen className="w-3.5 h-3.5" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-reading font-semibold text-sm text-[var(--color-ink)] group-hover:text-[var(--color-astral)] transition-colors truncate">
                                {item.label}
                              </span>
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-[var(--color-paper-sunken)] text-[var(--color-ink-muted)] border border-[var(--color-border)]/50">
                                {item.targetType === 'script'
                                  ? strings.t('Bản thảo', 'Script')
                                  : strings.t('Điển tịch', 'Record')}
                              </span>
                            </div>
                            {item.subtitle && (
                              <div className="text-[11px] text-[var(--color-ink-muted)] truncate">
                                {item.subtitle}
                              </div>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => handleRemoveConfirmedLink(item, e)}
                          title={strings.t('Gỡ liên kết', 'Remove link')}
                          className="p-1.5 rounded-lg text-[var(--color-ink-muted)] hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Dedicated Character Image Gallery (Mục riêng chứa tất cả ảnh của nhân vật) */}
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-paper-raised)] overflow-hidden">
          <button
            type="button"
            onClick={() => setIsGalleryOpen(!isGalleryOpen)}
            className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-[var(--color-hover-bg)] transition-colors cursor-pointer"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-astral-soft)]">
                {strings.t('Hình ảnh', 'Images')}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--color-paper-sunken)] text-[var(--color-ink-muted)] border border-[var(--color-border)]/50">
                {images.length}
              </span>
            </div>
            <ChevronDown
              className={`w-4 h-4 text-[var(--color-ink-muted)] transition-transform duration-200 ${
                isGalleryOpen ? 'rotate-180 text-[var(--color-astral)]' : ''
              }`}
            />
          </button>

          {isGalleryOpen && (
            <div className="px-4 pb-4 pt-3 border-t border-[var(--color-border)]">
              {images.length === 0 ? (
                <p className="text-xs italic text-[var(--color-ink-muted)]">
                  {strings.t(
                    'Chưa có ảnh nào trong mục này.',
                    'No photos in this section yet.'
                  )}
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3.5">
                  {images.map((img, idx) => {
                    const isStarred = (life.featuredImage === img) || (!life.featuredImage && idx === 0);
                    return (
                      <div
                        key={idx}
                        className="group relative aspect-square flex items-center justify-center transition-all"
                      >
                        {img && img.trim() ? (
                          <img
                            src={img.trim()}
                            alt={`${life.name} ${idx + 1}`}
                            className="w-full h-full object-contain cursor-pointer alpha-image-shadow"
                            onClick={() => setViewingPhoto(img.trim())}
                          />
                        ) : null}

                        {/* Starred badge */}
                        {isStarred && (
                          <div className="absolute top-1.5 left-1.5 bg-[#C2A97A] text-white text-[9px] font-bold px-1.5 py-0.5 rounded flex items-center space-x-0.5 shadow-sm pointer-events-none">
                            <Star className="w-2.5 h-2.5 fill-white" />
                            <span>{strings.t('Chân dung', 'Portrait')}</span>
                          </div>
                        )}

                        {/* Action buttons overlay */}
                        <div className="absolute inset-0 rounded-xl bg-black/35 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center space-x-1.5 p-1">
                          <button
                            type="button"
                            onClick={() => handleSetPortrait(img)}
                            title={
                              isStarred
                                ? strings.t('Bỏ chân dung đại diện', 'Unset portrait')
                                : strings.t('Đánh dấu sao làm chân dung đại diện', 'Star as portrait')
                            }
                            className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                              isStarred
                                ? 'bg-[var(--color-star)] text-white'
                                : 'bg-black/60 text-white hover:bg-[var(--color-star)]'
                            }`}
                          >
                            <Star className={`w-3.5 h-3.5 ${isStarred ? 'fill-current' : ''}`} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setViewingPhoto(img)}
                            title={strings.t('Xem kích thước lớn', 'View full size')}
                            className="p-1.5 rounded-lg bg-black/60 text-white hover:bg-black/80 transition-colors cursor-pointer"
                          >
                            <Maximize2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePhoto(img)}
                            title={strings.t('Xóa ảnh', 'Delete photo')}
                            className="p-1.5 rounded-lg bg-black/60 text-white hover:bg-red-600 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Life Structure & Timeline */}
      <div className="mb-8">
        <div className="space-y-3 mb-4">
          <div className="text-xs uppercase tracking-[0.2em] text-[var(--color-ink-muted)] font-semibold">
            {strings.lifeStructure} · {(life.events || []).length}{' '}
            {strings.t('sự kiện', 'events')}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
            {/* Inline Switcher: Timeline Axis vs By Stage */}
            <div className="flex w-full p-1 rounded-xl bg-[var(--color-paper-sunken)] border border-[var(--color-border)]">
              <button
                type="button"
                onClick={() => setStructureMode('timeline')}
                className={`flex-1 inline-flex items-center justify-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  structureMode === 'timeline'
                    ? 'bg-[var(--color-paper-raised)] text-[var(--color-astral)] shadow-2xs border border-[var(--color-border)]'
                    : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                }`}
              >
                <ListOrdered className="w-3.5 h-3.5 shrink-0" />
                <span>{strings.t('Trục thời gian', 'Timeline Axis')}</span>
              </button>
              <button
                type="button"
                onClick={() => setStructureMode('stages')}
                className={`flex-1 inline-flex items-center justify-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  structureMode === 'stages'
                    ? 'bg-[var(--color-paper-raised)] text-[var(--color-astral)] shadow-2xs border border-[var(--color-border)]'
                    : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                }`}
              >
                <Layers className="w-3.5 h-3.5 shrink-0" />
                <span>{strings.t('Giai đoạn', 'By Stage')}</span>
              </button>
            </div>

            <div className="flex items-center sm:justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingEvent({
                    id: `ev_${Date.now()}`,
                    title: '',
                    description: '',
                    stage: 'journeys',
                    significance: 'milestone',
                    placementType: 'absolute',
                    absoluteDateLabel: '',
                    relativeNote: '',
                    links: [],
                  });
                  setShowNewEventModal(true);
                }}
                className="flex-1 sm:flex-initial inline-flex items-center justify-center space-x-1 px-3 py-2 rounded-xl border border-[var(--color-astral)]/40 bg-[var(--color-astral)]/10 text-xs font-semibold text-[var(--color-astral)] hover:bg-[var(--color-astral)] hover:text-white transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{strings.addEvent}</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('scripts', 'scripts/life-timeline', { lifeId: life.id })}
                className="flex-1 sm:flex-initial inline-flex items-center justify-center space-x-1.5 px-3 py-2 rounded-xl bg-[var(--color-astral)] text-white text-xs font-semibold hover:bg-[var(--color-astral-soft)] transition-colors cursor-pointer shadow-2xs"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{strings.t('Dòng thời gian', 'Timeline')}</span>
              </button>
            </div>
          </div>
        </div>

        {structureMode === 'timeline' ? (
          /* INLINE CHRONOLOGICAL TIMELINE AXIS */
          resolvedTimeline.length === 0 ? (
            <div className="p-8 rounded-2xl border border-dashed border-[var(--color-border-strong)] bg-[var(--color-paper-raised)] text-center space-y-3">
              <p className="text-xs sm:text-sm text-[var(--color-ink-secondary)]">
                {strings.t(
                  'Chưa có sự kiện nào trong dòng thời gian của nhân vật. Hãy thêm cột mốc đầu tiên!',
                  'No events in this character’s timeline yet. Add the first milestone!'
                )}
              </p>
              <button
                type="button"
                onClick={() => {
                  setEditingEvent({
                    id: `ev_${Date.now()}`,
                    title: '',
                    description: '',
                    stage: 'prologue',
                    significance: 'milestone',
                    placementType: 'absolute',
                    absoluteDateLabel: '',
                    relativeNote: '',
                    links: [],
                  });
                  setShowNewEventModal(true);
                }}
                className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-[var(--color-astral)] text-white text-xs font-semibold hover:bg-[var(--color-astral-soft)] transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{strings.addEvent}</span>
              </button>
            </div>
          ) : (
            <div className="relative pl-6 sm:pl-8 pt-1">
              <div
                className="absolute left-2 sm:left-3 top-3 bottom-4 w-0.5 bg-gradient-to-b from-[var(--color-astral)] via-[var(--color-astral)]/50 to-transparent"
                aria-hidden="true"
              />
              <div className="space-y-4">
                {resolvedTimeline.map(({ event: e, chronologicalIndex, anchorEvent }) => {
                  const sigMeta = getSignificanceMeta(e.significance, strings.t);
                  const isFirst = chronologicalIndex === 1;
                  const isLast = chronologicalIndex === resolvedTimeline.length;

                  return (
                    <div key={e.id} className="relative">
                      <div
                        className={`absolute -left-[20px] sm:-left-[24px] top-4 w-3 h-3 rounded-full ring-4 ${sigMeta.dotClass} z-10`}
                      />
                      <div
                        onClick={() => {
                          setEditingEvent(e);
                          setShowNewEventModal(true);
                        }}
                        className="group p-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-paper-raised)] hover:bg-[var(--color-hover-bg)] hover:border-[var(--color-hover-border)] transition-all cursor-pointer shadow-2xs hover:shadow-xs"
                      >
                        <div className="space-y-1.5 mb-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="px-1.5 py-0.5 rounded bg-[var(--color-paper-sunken)] text-[var(--color-ink-muted)] font-mono text-[10px] font-bold">
                                #{chronologicalIndex}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-[var(--color-paper)] border border-[var(--color-border)] text-[10px] font-semibold text-[var(--color-ink-secondary)]">
                                {strings.lifeStageLabel(e.stage)}
                              </span>
                              {e.significance &&
                                e.significance !== 'milestone' &&
                                sigMeta.label !== strings.lifeStageLabel(e.stage) && (
                                  <span
                                    className={`px-2 py-0.5 rounded text-[10px] font-bold border ${sigMeta.badgeClass}`}
                                  >
                                    {sigMeta.label}
                                  </span>
                                )}
                            </div>

                            <div
                              onClick={(ev) => ev.stopPropagation()}
                              className="inline-flex items-center space-x-0.5 shrink-0"
                            >
                              <button
                                type="button"
                                disabled={isFirst}
                                onClick={(ev) => handleMoveEvent(e.id, 'up', ev)}
                                title={strings.t('Đẩy lên sớm hơn', 'Move earlier')}
                                className="p-1 rounded text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-paper-sunken)] disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={isLast}
                                onClick={(ev) => handleMoveEvent(e.id, 'down', ev)}
                                title={strings.t('Đẩy xuống muộn hơn', 'Move later')}
                                className="p-1 rounded text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-paper-sunken)] disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {((e.placementType === 'absolute' && e.absoluteDateLabel) ||
                            e.characterAge ||
                            e.location) && (
                            <div className="flex flex-wrap items-center gap-3 pt-0.5">
                              {e.characterAge && (
                                <span className="inline-flex items-center space-x-1 text-xs text-[var(--color-ink-secondary)]">
                                  <User className="w-3 h-3 text-[var(--color-astral)]" />
                                  <span>{e.characterAge}</span>
                                </span>
                              )}
                              {e.placementType === 'absolute' && e.absoluteDateLabel && (
                                <span className="inline-flex items-center space-x-1 text-xs font-semibold text-[var(--color-astral)]">
                                  <Calendar className="w-3 h-3" />
                                  <span>{e.absoluteDateLabel}</span>
                                </span>
                              )}
                              {e.location && (
                                <span className="inline-flex items-center space-x-1 text-xs text-[var(--color-ink-muted)]">
                                  <MapPin className="w-3 h-3 text-[var(--color-astral)]" />
                                  <span>{e.location}</span>
                                </span>
                              )}
                            </div>
                          )}
                        </div>

                        {e.placementType === 'relative' && (anchorEvent || e.relativeNote) && (
                          <div className="mb-1.5 inline-flex flex-wrap items-center gap-1 px-2 py-0.5 rounded bg-[var(--color-paper-sunken)] text-[11px] text-[var(--color-ink-secondary)]">
                            <CornerDownRight className="w-3 h-3 text-[var(--color-astral)] shrink-0" />
                            {anchorEvent && (
                              <span>
                                {getRelativeDirectionLabel(e.relativeDirection, strings.t)}:{' '}
                                <strong className="text-[var(--color-ink)]">{anchorEvent.title}</strong>
                              </span>
                            )}
                            {anchorEvent && e.relativeNote && <span>·</span>}
                            {e.relativeNote && (
                              <span className="italic text-[var(--color-astral)]">{e.relativeNote}</span>
                            )}
                          </div>
                        )}

                        <div className="font-reading font-bold text-base text-[var(--color-ink)] group-hover:text-[var(--color-astral)] transition-colors">
                          {e.title}
                        </div>

                        {e.description && (
                          <p className="text-xs sm:text-sm text-[var(--color-ink-secondary)] mt-1 leading-relaxed line-clamp-2">
                            {e.description}
                          </p>
                        )}

                        {e.links && e.links.length > 0 && (
                          <div className="mt-2.5 pt-2 border-t border-[var(--color-border)]/60 flex flex-wrap gap-1.5">
                            {e.links.map((link) => (
                              <button
                                key={link.targetId}
                                type="button"
                                onClick={(ev) => handleNavigateLink(link, ev)}
                                className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-[var(--color-paper)] border border-[var(--color-border)] hover:border-[var(--color-astral)] text-[11px] font-medium text-[var(--color-ink)] hover:text-[var(--color-astral)] transition-colors cursor-pointer"
                              >
                                <BookOpen className="w-3 h-3 text-[var(--color-astral)]" />
                                <span>{link.label}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )
        ) : (
          /* GROUPED BY LIFE STAGE */
          <div className="space-y-4">
            {stages.map((st) => {
              const evs = eventsByStage[st] || [];
              return (
                <div
                  key={st}
                  className="p-5 rounded-2xl border border-[var(--color-border)] bg-[var(--color-paper-raised)]"
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-astral)]">
                      {strings.lifeStageLabel(st)} ({evs.length})
                    </span>
                    <button
                      onClick={() => {
                        setEditingEvent({
                          id: `ev_${Date.now()}`,
                          title: '',
                          description: '',
                          stage: st,
                          significance: 'milestone',
                          placementType: 'absolute',
                          absoluteDateLabel: '',
                          relativeNote: '',
                          links: [],
                        });
                        setShowNewEventModal(true);
                      }}
                      className="inline-flex items-center space-x-1 text-xs font-semibold text-[var(--color-astral)] hover:underline cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{strings.addEvent}</span>
                    </button>
                  </div>

                  {evs.length === 0 ? (
                    <p className="text-xs italic text-[var(--color-ink-muted)]">
                      {strings.noEventsYet}
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {evs.map((e) => {
                        const sigMeta = getSignificanceMeta(e.significance, strings.t);
                        const anchorEv =
                          e.placementType === 'relative' && e.relativeToEventId
                            ? (life.events || []).find((other) => other.id === e.relativeToEventId)
                            : undefined;
                        return (
                          <div
                            key={e.id}
                            onClick={() => {
                              setEditingEvent(e);
                              setShowNewEventModal(true);
                            }}
                            className="group p-3.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-paper)] hover:bg-[var(--color-hover-bg)] hover:border-[var(--color-hover-border)] transition-all cursor-pointer shadow-2xs hover:shadow-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {e.significance &&
                                  e.significance !== 'milestone' &&
                                  sigMeta.label !== strings.lifeStageLabel(e.stage) && (
                                    <span
                                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${sigMeta.badgeClass}`}
                                    >
                                      {sigMeta.label}
                                    </span>
                                  )}
                                <span className="font-semibold text-sm text-[var(--color-ink)] group-hover:text-[var(--color-astral)] transition-colors">
                                  {e.title}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-ink-muted)]">
                                {e.placementType === 'absolute' && e.absoluteDateLabel && (
                                  <span className="text-[var(--color-astral)] font-medium">
                                    {e.absoluteDateLabel}
                                  </span>
                                )}
                                {e.characterAge && <span>· {e.characterAge}</span>}
                                {e.location && <span>· {e.location}</span>}
                              </div>
                            </div>

                            {e.placementType === 'relative' && (anchorEv || e.relativeNote) && (
                              <div className="text-[11px] text-[var(--color-ink-secondary)] mt-1 flex items-center gap-1">
                                <CornerDownRight className="w-3 h-3 text-[var(--color-astral)]" />
                                <span>
                                  {anchorEv
                                    ? `${getRelativeDirectionLabel(e.relativeDirection, strings.t)}: ${anchorEv.title}`
                                    : ''}
                                  {anchorEv && e.relativeNote ? ' · ' : ''}
                                  {e.relativeNote}
                                </span>
                              </div>
                            )}

                            {e.description && (
                              <p className="text-xs text-[var(--color-ink-secondary)] mt-1.5 line-clamp-2">
                                {e.description}
                              </p>
                            )}

                            {e.links && e.links.length > 0 && (
                              <div className="mt-2 flex flex-wrap gap-1.5">
                                {e.links.map((link) => (
                                  <button
                                    key={link.targetId}
                                    type="button"
                                    onClick={(ev) => handleNavigateLink(link, ev)}
                                    className="inline-flex items-center space-x-1 px-2 py-0.5 rounded bg-[var(--color-paper-raised)] border border-[var(--color-border)] hover:border-[var(--color-astral)] text-[10px] font-medium text-[var(--color-ink)] hover:text-[var(--color-astral)] cursor-pointer"
                                  >
                                    <BookOpen className="w-2.5 h-2.5 text-[var(--color-astral)]" />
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
            })}
          </div>
        )}
      </div>

      {/* Lightbox Modal for Full View */}
      {viewingPhoto &&
        createPortal(
          <div
            onClick={() => setViewingPhoto(null)}
            className="fixed inset-0 z-[9990] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 cursor-pointer"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-3xl max-h-[88vh] bg-[var(--color-paper-raised)] rounded-2xl overflow-hidden border border-[var(--color-border)] shadow-2xl flex flex-col cursor-default"
            >
              <div className="p-3 border-b border-[var(--color-border)] flex items-center justify-between bg-[var(--color-paper)]">
                <span className="text-xs font-semibold text-[var(--color-ink)] truncate px-2">
                  {life.name} · {strings.t('Hình ảnh chi tiết', 'Image detail')}
                </span>
                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={() => handleSetPortrait(viewingPhoto)}
                    className={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                      life.featuredImage === viewingPhoto
                        ? 'bg-[var(--color-star)] text-white'
                        : 'bg-[var(--color-paper-sunken)] text-[var(--color-ink)] hover:bg-[var(--color-hover-bg)]'
                    }`}
                  >
                    <Star className={`w-3.5 h-3.5 ${life.featuredImage === viewingPhoto ? 'fill-current' : ''}`} />
                    <span>
                      {life.featuredImage === viewingPhoto
                        ? strings.t('Chân dung đại diện ★', 'Starred Portrait ★')
                        : strings.t('Đặt làm chân dung', 'Set as Portrait')}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewingPhoto(null)}
                    className="p-1 rounded-lg text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="p-4 bg-[var(--color-paper)] flex items-center justify-center overflow-auto max-h-[75vh]">
                {viewingPhoto && viewingPhoto.trim() ? (
                  <img
                    src={viewingPhoto.trim()}
                    alt={life.name}
                    className="max-w-full max-h-[72vh] object-contain rounded-lg alpha-image-shadow"
                  />
                ) : null}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Edit Life Profile Modal */}
      {showEditModal && (
        <LifeEditorModal life={life} onClose={() => setShowEditModal(false)} />
      )}

      {/* Edit / New Event Modal */}
      {showNewEventModal && editingEvent && (
        <EventEditorModal
          lifeId={life.id}
          event={editingEvent}
          onClose={() => {
            setShowNewEventModal(false);
            setEditingEvent(null);
          }}
        />
      )}

      {/* Delete Life Confirmation Modal */}
      {showDeleteConfirmModal &&
        createPortal(
          <div
            onClick={() => setShowDeleteConfirmModal(false)}
            className="fixed inset-0 z-[9990] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 cursor-pointer"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-[var(--color-paper-raised)] rounded-2xl border border-[var(--color-border)] shadow-2xl p-6 space-y-4 cursor-default animate-in fade-in zoom-in-95 duration-150"
            >
              <div className="flex items-start space-x-3.5">
                <div className="p-2.5 rounded-xl bg-red-500/10 text-red-600 dark:text-red-400 shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <h3 className="text-base font-bold text-[var(--color-ink)]">
                    {strings.t(`Xóa nhân vật “${life.name}”?`, `Delete life “${life.name}”?`)}
                  </h3>
                  <p className="text-xs text-[var(--color-ink-secondary)] mt-2 whitespace-pre-line leading-relaxed">
                    {strings.deleteLifeExplanation({
                      name: life.name,
                      scriptLinks: scriptLinksCount,
                      collections: containingCollections.length,
                      collectionNames: containingCollections.map((c) => c.name).join(', '),
                      bookmarked: isBookmarked,
                    })}
                  </p>
                </div>
              </div>

              <div>
                <AstralDivider verticalPadding="pb-2" />
                <div className="flex items-center justify-end space-x-2">
                  <button
                    type="button"
                    onClick={() => setShowDeleteConfirmModal(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-[var(--color-ink-secondary)] hover:bg-[var(--color-paper-sunken)] transition-colors cursor-pointer"
                  >
                    {strings.cancel}
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmDelete}
                    className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors cursor-pointer shadow-xs"
                  >
                    {strings.delete}
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
