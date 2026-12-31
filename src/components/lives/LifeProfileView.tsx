import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../../context/AppContext';
import {
  ArrowLeft,
  ChevronDown,
  Edit2,
  Share2,
  Trash2,
  Clock,
  Star,
  Plus,
  X,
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
import { TextPreview } from './PaperSheet';
import { EventEditorModal } from './EventEditorModal';
import { AstralDivider } from '../layout/AstralDivider';
import { Collapse,
  PageHeader,
  LabelAction,
  ListFrame,
  InfoRow,
  EmptyNote,
  ConfirmDialog,
  primaryBtn,
  iconBtn,
  iconBtnDanger,
} from '../common/PageKit';
import { buildOcFile } from '../../services/ocFile';
import { saveTextFile } from '../../utils/nativePlatform';
import { LifeEvent, LifeStage, LifeEventLink, LifeLinkedItem } from '../../types';
import {
  LIFE_STAGE_ORDER,
  getSignificanceMeta,
  getRelativeDirectionLabel,
  resolveChronologicalEvents,
  analyzeCharacterLinks,
} from './timelineUtils';

/** Tiêu đề mục lớn: chữ đậm kiểu sách + vạch kẻ kéo dài */
const SectionTitle: React.FC<{
  children: React.ReactNode;
  count?: number;
  right?: React.ReactNode;
  open: boolean;
  onToggle: () => void;
}> = ({ children, count, right, open, onToggle }) => (
  <div className={`flex items-center gap-3 ${open ? 'mb-4' : ''}`}>
    <button
      type="button"
      onClick={onToggle}
      className="flex-1 min-w-0 flex items-center gap-3 text-left cursor-pointer select-none group"
    >
      <h2 className="font-reading text-lg font-semibold text-[var(--color-ink)] group-hover:text-[var(--color-astral)] transition-colors shrink-0">
        {children}
      </h2>
      {typeof count === 'number' && (
        <span className="text-[11px] font-mono text-[var(--color-ink-muted)] shrink-0">{count}</span>
      )}
      <span aria-hidden="true" className="flex-1 border-b border-[var(--color-border-strong)]" />
      <ChevronDown
        className={`w-4 h-4 shrink-0 text-[var(--color-ink-muted)] transition-transform duration-200 ${
          open ? 'rotate-180 text-[var(--color-astral)]' : ''
        }`}
      />
    </button>
    {right && open && <div className="flex items-center gap-3 shrink-0">{right}</div>}
  </div>
);

/** Ảnh vừa khung (object-contain) với dấu sao đặt đúng góc trên-trái của phần ảnh hiển thị */
const ImageWithStar: React.FC<{ src: string; alt: string; starred: boolean; onClick: () => void }> = ({
  src,
  alt,
  starred,
  onClick,
}) => {
  const boxRef = React.useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = React.useState<{ left: number; top: number } | null>(null);

  const measure = React.useCallback((img: HTMLImageElement) => {
    const box = boxRef.current;
    if (!box || !img.naturalWidth || !img.naturalHeight) return;
    const bw = box.clientWidth;
    const bh = box.clientHeight;
    const scale = Math.min(bw / img.naturalWidth, bh / img.naturalHeight);
    const w = img.naturalWidth * scale;
    const h = img.naturalHeight * scale;
    setPos({ left: (bw - w) / 2, top: (bh - h) / 2 });
  }, []);

  return (
    <div ref={boxRef} className="absolute inset-0">
      <img
        src={src}
        alt={alt}
        onLoad={(e) => measure(e.currentTarget)}
        onClick={onClick}
        className="w-full h-full object-contain cursor-pointer alpha-image-shadow"
      />
      {starred && pos && (
        <Star
          style={{ left: pos.left + 2, top: pos.top + 2 }}
          className="absolute w-3.5 h-3.5 text-[var(--color-star)] fill-current pointer-events-none drop-shadow"
        />
      )}
    </div>
  );
};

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

  // Gallery state
  const [viewingPhoto, setViewingPhoto] = useState<string | null>(null);
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});
  const sec = (id: string) => ({
    open: !collapsedSections[id],
    onToggle: () => setCollapsedSections((p) => ({ ...p, [id]: !p[id] })),
  });

  const life = livesCollection.lives[lifeId];

  if (!life) {
    return (
      <div className="max-w-3xl mx-auto px-5 pt-6 animate-fade-in">
        <PageHeader backLabel={strings.scripts} onBack={goBack} title={strings.lifeNoLongerExists} />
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

  const handleExportOc = async () => {
    try {
      const { filename, content } = buildOcFile(life);
      const result = await saveTextFile(filename, content);
      if (result === 'cancelled') return;
      showToast(
        result === 'saved'
          ? strings.t('Đã lưu tệp OC vào thư mục Documents', 'OC file saved to Documents')
          : strings.t('Đã tạo tệp OC', 'OC file created')
      );
    } catch (err: any) {
      showToast(`${strings.t('Không tạo được tệp', 'Export failed')}: ${err?.message || ''}`);
    }
  };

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

  const newEventDraft = (stage: LifeStage): LifeEvent => ({
    id: `ev_${Date.now()}`,
    title: '',
    description: '',
    stage,
    significance: 'milestone',
    placementType: 'absolute',
    absoluteDateLabel: '',
    relativeNote: '',
    links: [],
  });

  const openNewEvent = (stage: LifeStage = 'journeys') => {
    setEditingEvent(newEventDraft(stage));
    setShowNewEventModal(true);
  };

  const openEvent = (ev: LifeEvent) => {
    setEditingEvent(ev);
    setShowNewEventModal(true);
  };

  const metaLine = [
    life.gender,
    life.age ? strings.t(`${life.age} tuổi`, `${life.age} years old`) : '',
    life.occupation,
  ]
    .filter((v) => v && String(v).trim())
    .join(' · ');



  const renderEventRow = (
    e: LifeEvent,
    opts: { index?: number; anchor?: LifeEvent; isFirst?: boolean; isLast?: boolean; showStage?: boolean; spine?: boolean }
  ) => {
    const sigMeta = getSignificanceMeta(e.significance, strings.t);
    const metaParts = [
      opts.showStage ? strings.lifeStageLabel(e.stage) : '',
      e.placementType === 'absolute' ? e.absoluteDateLabel : '',
      e.characterAge,
      e.location,
    ].filter((v) => v && String(v).trim());

    return (
      <div
        key={e.id}
        onClick={() => openEvent(e)}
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
            {typeof opts.index === 'number' && (
              <span className="text-[11px] font-mono text-[var(--color-ink-muted)]">#{opts.index}</span>
            )}
            <span className="font-reading font-semibold text-sm text-[var(--color-ink)] group-hover:text-[var(--color-astral)] transition-colors">
              {e.title || strings.t('Chưa đặt tên', 'Untitled')}
            </span>
            {e.significance && e.significance !== 'milestone' && (
              <span className={`px-1.5 py-px rounded text-[11px] font-semibold border ${sigMeta.badgeClass}`}>
                {sigMeta.label}
              </span>
            )}
          </div>
          {metaParts.length > 0 && (
            <div className="text-[11px] text-[var(--color-ink-muted)] mt-0.5">{metaParts.join(' · ')}</div>
          )}
          {e.placementType === 'relative' && (opts.anchor || e.relativeNote) && (
            <div className="text-[11px] text-[var(--color-ink-secondary)] mt-0.5 flex items-center gap-1">
              <CornerDownRight className="w-3 h-3 text-[var(--color-astral)] shrink-0" />
              <span className="truncate">
                {opts.anchor ? `${getRelativeDirectionLabel(e.relativeDirection, strings.t)}: ${opts.anchor.title}` : ''}
                {opts.anchor && e.relativeNote ? ' · ' : ''}
                {e.relativeNote}
              </span>
            </div>
          )}
          {e.description && (
            <p className="text-xs text-[var(--color-ink-secondary)] mt-1 leading-relaxed line-clamp-2 font-reading">
              {e.description}
            </p>
          )}
          {e.links && e.links.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {e.links.map((link) => (
                <button
                  key={link.targetId}
                  type="button"
                  onClick={(ev) => handleNavigateLink(link, ev)}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border border-[var(--color-border)] hover:border-[var(--color-hover-border)] text-[11px] text-[var(--color-ink-secondary)] hover:text-[var(--color-astral)] transition-colors cursor-pointer"
                >
                  <BookOpen className="w-2.5 h-2.5" />
                  <span>{link.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {typeof opts.index === 'number' && (
          <div onClick={(ev) => ev.stopPropagation()} className="flex flex-col shrink-0 -my-1">
            <button
              type="button"
              disabled={opts.isFirst}
              onClick={(ev) => handleMoveEvent(e.id, 'up', ev)}
              title={strings.t('Sớm hơn', 'Earlier')}
              className="p-2 rounded text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] disabled:opacity-25 disabled:pointer-events-none cursor-pointer"
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={opts.isLast}
              onClick={(ev) => handleMoveEvent(e.id, 'down', ev)}
              title={strings.t('Muộn hơn', 'Later')}
              className="p-2 rounded text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] disabled:opacity-25 disabled:pointer-events-none cursor-pointer"
            >
              <ArrowDown className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    );
  };

  const segBtn = (active: boolean) =>
    `p-1.5 rounded-md transition-colors cursor-pointer border ${
      active ? 'grimoire-toggle-active' : 'border-transparent text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
    }`;

  return (
    <div className="max-w-3xl mx-auto px-5 pt-6 pb-36 animate-fade-in">
      {/* Đầu trang */}
      <div className="flex items-center justify-between gap-2">
        <button
          onClick={goBack}
          className="tap-area inline-flex items-center gap-2 text-xs text-[var(--color-ink-secondary)] hover:text-[var(--color-astral)] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{strings.scripts}</span>
        </button>
        <div className="flex items-center gap-0.5">
          <button onClick={() => setShowEditModal(true)} title={strings.editLife} className={iconBtn}>
            <Edit2 className="w-4 h-4" />
          </button>
          <button onClick={() => void handleExportOc()} title={strings.t('Xuất tệp OC', 'Export OC file')} className={iconBtn}>
            <Share2 className="w-4 h-4" />
          </button>
          <button onClick={handleDeleteLife} title={strings.deleteLife} className={iconBtnDanger}>
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-4">
        <div className="flex-1 min-w-0">
          <h1 className="font-reading text-3xl sm:text-4xl font-semibold text-[var(--color-ink)] break-words">
            {life.name || strings.t('Chưa đặt tên', 'Unnamed')}
          </h1>
          {metaLine && <p className="mt-1.5 text-sm text-[var(--color-ink-secondary)]">{metaLine}</p>}
        </div>
        {portraitImg && portraitImg.trim() ? (
          <button
            type="button"
            onClick={() => setViewingPhoto(portraitImg.trim())}
            className="group/img w-2/5 sm:w-1/3 max-w-[180px] shrink-0 cursor-pointer"
            title={strings.t('Xem ảnh', 'View image')}
          >
            <img
              src={portraitImg.trim()}
              alt={life.name}
              className="w-full max-h-44 sm:max-h-52 object-contain transition-transform duration-300 group-hover/img:scale-105 select-none alpha-image-shadow"
            />
          </button>
        ) : null}
      </div>
      <AstralDivider verticalPadding="pt-3" />

      {/* Hồ sơ */}
      {facts.length > 0 && (
        <section className="mt-10">
          <SectionTitle {...sec('profile')}>{strings.t('Hồ sơ', 'Profile')}</SectionTitle>
          <Collapse open={sec('profile').open}>
            <div className="pl-4">
          <div className="space-y-3">
            {facts.map((f, i) => (
              <InfoRow key={i} label={f.label} value={f.value} block={String(f.value).length > 28 || String(f.value).includes('\n')} />
            ))}
          </div>
            </div>
          </Collapse>
        </section>
      )}

      {/* Ngoại hình */}
      {life.appearance && life.appearance.trim() && (
        <section className="mt-10">
          <SectionTitle {...sec('appearance')}>{strings.t('Ngoại hình', 'Appearance')}</SectionTitle>
          <Collapse open={sec('appearance').open}>
            <div className="pl-4">
              <TextPreview
                title={`${life.name} · ${strings.t('Ngoại hình', 'Appearance')}`}
                text={life.appearance}
                moreLabel={strings.t('Đọc tiếp…', 'Read more…')}
                className="font-reading text-[15px] leading-relaxed text-[var(--color-ink-secondary)]"
              />
            </div>
          </Collapse>
        </section>
      )}

      {/* Phe phái */}
      {life.faction && life.faction.trim() && (
        <section className="mt-10">
          <SectionTitle {...sec('faction')}>{strings.t('Phe phái', 'Faction')}</SectionTitle>
          <Collapse open={sec('faction').open}>
            <div className="pl-4">
              <TextPreview
                title={`${life.name} · ${strings.t('Phe phái', 'Faction')}`}
                text={life.faction}
                moreLabel={strings.t('Đọc tiếp…', 'Read more…')}
                className="font-reading text-[15px] leading-relaxed text-[var(--color-ink-secondary)]"
              />
            </div>
          </Collapse>
        </section>
      )}

      {/* Tín ngưỡng */}
      {life.faith && life.faith.trim() && (
        <section className="mt-10">
          <SectionTitle {...sec('faith')}>{strings.t('Tín ngưỡng', 'Faith')}</SectionTitle>
          <Collapse open={sec('faith').open}>
            <div className="pl-4">
              <TextPreview
                title={`${life.name} · ${strings.t('Tín ngưỡng', 'Faith')}`}
                text={life.faith}
                moreLabel={strings.t('Đọc tiếp…', 'Read more…')}
                className="font-reading text-[15px] leading-relaxed text-[var(--color-ink-secondary)]"
              />
            </div>
          </Collapse>
        </section>
      )}

      {/* Quan hệ */}
      {(life.relationships || []).length > 0 && (
        <section className="mt-10">
          <SectionTitle {...sec('relations')} count={(life.relationships || []).length}>{strings.t('Quan hệ', 'Relationships')}</SectionTitle>
          <Collapse open={sec('relations').open}>
            <div className="pl-4">
          <div className="space-y-3">
            {(life.relationships || []).map((rel) => (
              <InfoRow
                key={rel.id}
                label={<span className="font-reading text-sm text-[var(--color-ink)]">{rel.name || strings.t('Chưa rõ tên', 'Unnamed')}</span>}
                value={<span className="font-normal text-[var(--color-astral)]">{rel.relation || '—'}</span>}
              />
            ))}
          </div>
            </div>
          </Collapse>
        </section>
      )}

      {/* Liên kết */}
      {(confirmedLinks.length > 0 || linkSuggestions.length > 0) && (
        <section className="mt-10">
          <SectionTitle {...sec('links')} count={confirmedLinks.length}>{strings.t('Liên kết', 'Links')}</SectionTitle>
          <Collapse open={sec('links').open}>
            <div className="pl-4">

          {linkSuggestions.length > 0 && (
            <div className="mb-4">
              <div className="text-[11px] font-semibold text-[var(--color-astral)] mb-1.5 flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                {strings.t('Gợi ý', 'Suggested')}
              </div>
              <div className="divide-y divide-[var(--color-border)] border-y border-[var(--color-border)]">
                {linkSuggestions.map((sug) => (
                  <div key={sug.targetId} className="px-1 py-2 flex items-center gap-2.5">
                    <div className="flex-1 min-w-0">
                      <div className="font-reading text-sm text-[var(--color-ink)] truncate">{sug.label}</div>
                      <div className="text-[11px] text-[var(--color-ink-muted)] truncate">
                        {[
                          sug.targetType === 'script' ? strings.t('Bản thảo', 'Script') : strings.t('Điển tịch', 'Record'),
                          sug.matchedTerm ? `“${sug.matchedTerm}”` : '',
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAcceptLinkSuggestion(sug)}
                      className="p-1.5 rounded-lg text-[var(--color-astral)] hover:bg-[var(--color-hover-tint)] cursor-pointer"
                      title={strings.t('Liên kết', 'Link')}
                    >
                      <Check className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleIgnoreLinkSuggestion(sug.targetId)}
                      className="p-1.5 rounded-lg text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] cursor-pointer"
                      title={strings.t('Bỏ qua', 'Dismiss')}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {confirmedLinks.length > 0 && (
            <div className="divide-y divide-[var(--color-border)] border-y border-[var(--color-border)]">
              {confirmedLinks.map((item) => (
                <div
                  key={item.targetId}
                  onClick={() => handleOpenLinkedItem(item)}
                  className="group px-1 py-2 flex items-center gap-2.5 cursor-pointer hover:bg-[var(--color-hover-bg)] transition-colors"
                >
                  {item.targetType === 'script' ? (
                    <FileText className="w-3.5 h-3.5 text-[var(--color-astral)] shrink-0" />
                  ) : (
                    <BookOpen className="w-3.5 h-3.5 text-[var(--color-astral)] shrink-0" />
                  )}
                  <span className="flex-1 min-w-0 font-reading text-sm text-[var(--color-ink)] group-hover:text-[var(--color-astral)] truncate">
                    {item.label}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => handleRemoveConfirmedLink(item, e)}
                    title={strings.t('Gỡ liên kết', 'Remove link')}
                    className="p-2 rounded text-[var(--color-ink-muted)] hover:text-rose-500 cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
            </div>
          </Collapse>
        </section>
      )}

      {/* Hình ảnh */}
      {images.length > 0 && (
        <section className="mt-10">
          <SectionTitle {...sec('images')} count={images.length}>{strings.t('Hình ảnh', 'Images')}</SectionTitle>
          <Collapse open={sec('images').open}>
            <div className="pl-4">
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
            {images.map((img, idx) => {
              const isStarred = life.featuredImage === img || (!life.featuredImage && idx === 0);
              return (
                <div key={idx} className="group relative aspect-square flex items-center justify-center">
                  {img && img.trim() ? (
                    <ImageWithStar
                      src={img.trim()}
                      alt={`${life.name} ${idx + 1}`}
                      starred={isStarred}
                      onClick={() => setViewingPhoto(img.trim())}
                    />
                  ) : null}
                  <div className="absolute inset-x-0 bottom-0 flex justify-center gap-1 p-1 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 pointer-coarse:opacity-100 transition-opacity">
                    <button
                      type="button"
                      onClick={() => handleSetPortrait(img)}
                      title={strings.t('Chân dung', 'Portrait')}
                      className={`p-2 rounded-md cursor-pointer ${
                        isStarred ? 'bg-[var(--color-star)] text-white' : 'bg-black/60 text-white hover:bg-[var(--color-star)]'
                      }`}
                    >
                      <Star className={`w-4 h-4 ${isStarred ? 'fill-current' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeletePhoto(img)}
                      title={strings.t('Xoá ảnh', 'Delete')}
                      className="p-2 rounded-md bg-black/60 text-white hover:bg-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
            </div>
          </Collapse>
        </section>
      )}

      {/* Dòng đời */}
      <section className="mt-10">
        <SectionTitle {...sec('timeline')}
          right={
            <>
              <div className="flex p-0.5 gap-0.5 rounded-lg bg-[var(--color-paper-sunken)] border border-[var(--color-border)]">
                <button
                  type="button"
                  onClick={() => setStructureMode('timeline')}
                  className={segBtn(structureMode === 'timeline')}
                  title={strings.t('Theo thứ tự', 'In order')}
                >
                  <ListOrdered className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setStructureMode('stages')}
                  className={segBtn(structureMode === 'stages')}
                  title={strings.t('Theo giai đoạn', 'By stage')}
                >
                  <Layers className="w-3.5 h-3.5" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => navigate('scripts', 'scripts/life-timeline', { lifeId: life.id })}
                className="p-2 -m-1 text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] cursor-pointer"
                title={strings.t('Xem dòng thời gian', 'Open timeline')}
              >
                <Clock className="w-4 h-4" />
              </button>
              {(life.events || []).length > 0 && (
                <LabelAction onClick={() => openNewEvent()} icon={<Plus className="w-3.5 h-3.5" />}>
                  {strings.t('Thêm', 'Add')}
                </LabelAction>
              )}
            </>
          }
        >
          {strings.t('Dòng đời', 'Life')}
        </SectionTitle>
          <Collapse open={sec('timeline').open}>
            <div className="pl-4">

        {structureMode === 'timeline' ? (
          resolvedTimeline.length === 0 ? (
            <EmptyNote
              action={
                <button type="button" onClick={() => openNewEvent('prologue')} className={primaryBtn}>
                  <Plus className="w-3.5 h-3.5" />
                  <span>{strings.addEvent}</span>
                </button>
              }
            >
              {strings.t('Chưa có sự kiện.', 'No events yet.')}
            </EmptyNote>
          ) : (
            <div className="relative pl-7">
              <div
                className="absolute left-[8px] top-3 bottom-4 w-0.5 bg-gradient-to-b from-[var(--color-astral)] via-[var(--color-astral)]/50 to-transparent"
                aria-hidden="true"
              />
              <div className="space-y-1">
                {resolvedTimeline.map(({ event: e, chronologicalIndex, anchorEvent }) =>
                  renderEventRow(e, {
                    index: chronologicalIndex,
                    anchor: anchorEvent,
                    isFirst: chronologicalIndex === 1,
                    isLast: chronologicalIndex === resolvedTimeline.length,
                    showStage: true,
                    spine: true,
                  })
                )}
              </div>
            </div>
          )
        ) : (
          <ListFrame>
            {stages.map((st) => {
              const evs = eventsByStage[st] || [];
              return (
                <div key={st}>
                  <div className="px-3 py-2 flex items-center gap-2">
                    <span className="flex-1 text-[11px] font-semibold text-[var(--color-astral)]">
                      {strings.lifeStageLabel(st)}
                    </span>
                    <span className="text-[11px] font-mono text-[var(--color-ink-muted)]">{evs.length}</span>
                    <button
                      type="button"
                      onClick={() => openNewEvent(st)}
                      className="p-2 rounded text-[var(--color-ink-muted)] hover:text-[var(--color-astral)] cursor-pointer"
                      title={strings.addEvent}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {evs.length > 0 && (
                    <div className="divide-y divide-[var(--color-border)] border-t border-[var(--color-border)]">
                      {evs.map((e) =>
                        renderEventRow(e, {
                          anchor:
                            e.placementType === 'relative' && e.relativeToEventId
                              ? (life.events || []).find((o) => o.id === e.relativeToEventId)
                              : undefined,
                        })
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </ListFrame>
        )}
            </div>
          </Collapse>
        </section>

      {/* Xem ảnh */}
      {viewingPhoto &&
        createPortal(
          <div
            onClick={() => setViewingPhoto(null)}
            className="fixed inset-0 z-[9990] bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center p-4 cursor-pointer"
          >
            <img
              src={viewingPhoto.trim()}
              alt={life.name}
              onClick={(e) => e.stopPropagation()}
              className="max-w-full max-h-[78vh] object-contain alpha-image-shadow cursor-default"
            />
            <div onClick={(e) => e.stopPropagation()} className="mt-4 flex items-center gap-2 cursor-default">
              <button
                type="button"
                onClick={() => handleSetPortrait(viewingPhoto)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  life.featuredImage === viewingPhoto
                    ? 'bg-[var(--color-star)] text-white'
                    : 'bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                <Star className={`w-3.5 h-3.5 ${life.featuredImage === viewingPhoto ? 'fill-current' : ''}`} />
                <span>{strings.t('Chân dung', 'Portrait')}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewingPhoto(null)}
                className="p-1.5 rounded-lg bg-white/10 text-white hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>,
          document.body
        )}

      {showEditModal && <LifeEditorModal life={life} onClose={() => setShowEditModal(false)} />}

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

      {showDeleteConfirmModal && (
        <ConfirmDialog
          title={strings.t(`Xoá “${life.name}”?`, `Delete “${life.name}”?`)}
          description={strings.deleteLifeExplanation({
            name: life.name,
            scriptLinks: scriptLinksCount,
            collections: containingCollections.length,
            collectionNames: containingCollections.map((c) => c.name).join(', '),
            bookmarked: isBookmarked,
          })}
          confirmLabel={strings.delete}
          cancelLabel={strings.cancel}
          onCancel={() => setShowDeleteConfirmModal(false)}
          onConfirm={handleConfirmDelete}
        />
      )}
    </div>
  );
};
