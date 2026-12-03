import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { AstralDivider } from '../layout/AstralDivider';
import { GrimoireCornerFiligree } from '../layout/CodexFrame';
import {
  Check,
  ArrowRight,
  BookOpen,
  Edit3,
  User,
} from 'lucide-react';
import { recordCatalog } from '../../data/recordCatalog';
import { getFrameUrl } from '../../data/frames';
import { richRecordCatalog } from '../../data/richRecordCatalog';

export const LivingPageView: React.FC = () => {
  const {
    strings,
    navigate,
    recordsRuntime,
    worldOverlayRecords,
    worldUpdates,
    markDiscoveryViewed,
    markDiscoveryRevealPlayed,
    bookshelfState,
    settings,
    scriptDraft,
    livesCollection,
  } = useApp();

  const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});

  // Continue reading item calculation - strictly filter out deleted records
  const deletedIds = useMemo(
    () => new Set(worldUpdates.deletedRecordIds || []),
    [worldUpdates.deletedRecordIds]
  );

  const validProgressList = useMemo(() => {
    const entries = recordsRuntime?.progress ? Object.values(recordsRuntime.progress) : [];
    return entries
      .filter((p) => {
        if (!p || !p.recordId) return false;
        if (deletedIds.has(p.recordId)) return false;
        const overlay = worldOverlayRecords[p.recordId];
        if (overlay?.deleted) return false;
        const rec = overlay || recordCatalog[p.recordId];
        if (!rec || (rec as any).deleted) return false;
        return true;
      })
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }, [recordsRuntime?.progress, deletedIds, worldOverlayRecords]);

  const continueReading = validProgressList.length > 0 ? validProgressList[0] : null;
  const continueRecord = useMemo(() => {
    if (!continueReading) return null;
    const overlay = worldOverlayRecords[continueReading.recordId];
    if (overlay && !overlay.deleted) return overlay;
    const base = recordCatalog[continueReading.recordId];
    if (base && !(base as any).deleted) return base;
    return null;
  }, [continueReading, worldOverlayRecords]);

  // World update notice calculation (records with new ink)
  const updatedProgress = useMemo(() => {
    const entries = recordsRuntime?.progress ? Object.values(recordsRuntime.progress) : [];
    return entries.filter(
      (p) =>
        p &&
        p.isUpdated &&
        !p.hasViewedCurrentRevision &&
        !deletedIds.has(p.recordId) &&
        !worldOverlayRecords[p.recordId]?.deleted &&
        (worldOverlayRecords[p.recordId] || recordCatalog[p.recordId]) &&
        !(worldOverlayRecords[p.recordId] as any)?.deleted
    );
  }, [recordsRuntime?.progress, deletedIds, worldOverlayRecords]);

  const featuredUpdatedRecord = useMemo(() => {
    if (updatedProgress.length === 0) return null;
    const recId = updatedProgress[0].recordId;
    return worldOverlayRecords[recId] || recordCatalog[recId] || null;
  }, [updatedProgress, worldOverlayRecords]);

  // Daily discovery calculation - filter out deleted records
  const catalogList = useMemo(() => {
    return Object.values(recordCatalog || {}).filter(
      (r) => r && !deletedIds.has(r.id) && !worldOverlayRecords[r.id]?.deleted
    );
  }, [deletedIds, worldOverlayRecords]);
  const now = new Date();
  const dayNumber = Math.floor(
    Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000
  );
  const discoveryIndex = catalogList.length > 0 ? dayNumber % catalogList.length : 0;
  const discoveryRecord = catalogList[discoveryIndex];
  const discoveryKey = discoveryRecord
    ? `daily_${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
        now.getDate()
      ).padStart(2, '0')}_${discoveryRecord.id}`
    : '';

  const hasBeenViewed = Boolean(
    discoveryKey && recordsRuntime?.viewedDiscoveryIds?.includes(discoveryKey)
  );
  const isRevealed = Boolean(
    settings?.reduceMotion ||
      (discoveryKey && recordsRuntime?.revealedDiscoveryIds?.includes(discoveryKey)) ||
      (discoveryKey && revealedKeys[discoveryKey])
  );

  const resolveRecordThumbnail = (recId: string): string | null => {
    if (!recId) return null;

    // 1. Check worldOverlayRecords
    const ov = worldOverlayRecords?.[recId] as any;
    if (ov) {
      if (ov.imageUrl && getFrameUrl(ov.imageUrl)) {
        return getFrameUrl(ov.imageUrl);
      }
      if (Array.isArray(ov.sections)) {
        for (const sec of ov.sections) {
          for (const blk of sec?.blocks || []) {
            if (blk?.kind === 'image') {
              const raw = String(blk.url || blk.src || blk.assetPath || '').trim();
              const resolved = getFrameUrl(raw);
              if (resolved) return resolved;
            }
          }
        }
      }
    }

    // 2. Check richRecordCatalog
    const rich = richRecordCatalog[recId];
    if (rich && Array.isArray(rich.sections)) {
      for (const sec of rich.sections) {
        for (const blk of sec?.blocks || []) {
          if (blk?.kind === 'image') {
            const raw = String(blk.url || (blk as any).src || (blk as any).assetPath || '').trim();
            const resolved = getFrameUrl(raw);
            if (resolved) return resolved;
          }
        }
      }
    }

    return null;
  };

  const discoveryImage = useMemo(() => {
    if (!discoveryRecord) return null;
    return resolveRecordThumbnail(discoveryRecord.id);
  }, [discoveryRecord, worldOverlayRecords]);

  const featuredUpdatedImage = useMemo(() => {
    if (!featuredUpdatedRecord || updatedProgress.length === 0) return null;
    return resolveRecordThumbnail(updatedProgress[0].recordId);
  }, [featuredUpdatedRecord, updatedProgress, worldOverlayRecords]);

  const continueImage = useMemo(() => {
    if (!continueRecord) return null;
    const recId =
      continueReading?.recordId ||
      ('id' in continueRecord
        ? (continueRecord as any).id
        : (continueRecord as any).recordId);
    return resolveRecordThumbnail(recId);
  }, [continueRecord, continueReading, worldOverlayRecords]);

  // Gần đây: bản thảo gần đây, OC gần đây và các điển tịch vừa mở đọc (tối đa 5 mục).
  // Bỏ qua điển tịch đang hiện ở thẻ "Tiếp tục đọc" để không lặp lại.
  const MAX_RECENT_ITEMS = 5;
  const recentItems: {
    id: string;
    title: string;
    subtitle: string;
    detail: string;
    action: () => void;
    icon: React.ComponentType<{ className?: string }>;
    avatarUrl?: string;
  }[] = [];

  // Bản thảo gần đây
  if (scriptDraft?.title?.trim() || scriptDraft?.body?.trim()) {
    const preview = (scriptDraft.body || '').replace(/\s+/g, ' ').trim();
    const compactPreview =
      preview.length > 84 ? `${preview.substring(0, 84).trimEnd()}…` : preview || strings.yourScripts;
    recentItems.push({
      id: 'recent_script',
      title: scriptDraft.title?.trim() || strings.untitledScript,
      subtitle: strings.recentScript,
      detail: compactPreview,
      action: () => navigate('scripts', 'scripts/editor'),
      icon: Edit3,
    });
  }

  // OC gần đây
  if (livesCollection?.order && livesCollection.order.length > 0) {
    const lastLifeId = livesCollection.order[livesCollection.order.length - 1];
    const life = livesCollection?.lives?.[lastLifeId];
    if (life) {
      const portrait =
        life.featuredImage ||
        (life.images && life.images.length > 0 ? life.images[0] : null);
      recentItems.push({
        id: life.id,
        title: life.name,
        subtitle: strings.recentLife,
        detail:
          [life.gender, life.occupation].filter(Boolean).join(' · ') ||
          strings.yourLife,
        action: () => navigate('scripts', 'scripts/life-profile', { lifeId: life.id }),
        icon: User,
        avatarUrl: portrait && portrait.trim() ? portrait.trim() : undefined,
      });
    }
  }

  // Điển tịch vừa mở đọc (mới nhất trước)
  const continueRecordId = continueReading?.recordId;
  for (const recId of bookshelfState?.recentItemIds || []) {
    if (recentItems.length >= MAX_RECENT_ITEMS) break;
    if (recId === continueRecordId || deletedIds.has(recId)) continue;
    const ov = worldOverlayRecords[recId];
    if (ov?.deleted) continue;
    const rec = recordCatalog[recId];
    const title = ov?.title || rec?.title;
    if (!title) continue;
    const subtitle = ov?.subtitle || rec?.subtitle || '';
    recentItems.push({
      id: `recent_${recId}`,
      title,
      subtitle: strings.recentlyReadRecord,
      detail: subtitle ? `${strings.t('Điển tịch', 'Record')} · ${subtitle}` : strings.t('Điển tịch', 'Record'),
      action: () => navigate('records', 'records/reader', { recordId: recId }),
      icon: BookOpen,
    });
  }
  const visibleRecentItems = recentItems.slice(0, MAX_RECENT_ITEMS);

  return (
    <div className="max-w-3xl mx-auto px-5 pt-6 pb-28">
      {/* World Update Notice (if new revision available) */}
      {featuredUpdatedRecord && (() => {
        const featuredRecId =
          updatedProgress[0]?.recordId ||
          ('id' in featuredUpdatedRecord
            ? (featuredUpdatedRecord as any).id
            : (featuredUpdatedRecord as any).recordId);

        return (
          <div
            onClick={() =>
              navigate('records', 'records/reader', {
                recordId: featuredRecId,
              })
            }
            className={`group my-8 p-6 rounded-2xl grimoire-double-frame bg-[var(--color-paper-card)] hover:bg-[var(--color-hover-bg)] hover:border-[var(--color-hover-border)] transition-all cursor-pointer shadow-xs hover:shadow-md relative overflow-hidden ${
              featuredUpdatedImage ? 'min-h-[154px] sm:min-h-[168px]' : ''
            }`}
          >
            <GrimoireCornerFiligree position="tl" />
            <GrimoireCornerFiligree position="tr" />
            <GrimoireCornerFiligree position="bl" />
            <GrimoireCornerFiligree position="br" />

            {featuredUpdatedImage && (
              <div
                aria-hidden="true"
                className="absolute top-[4px] right-[4px] w-[54%] sm:w-[44%] max-w-[260px] h-[142px] sm:h-[160px] pointer-events-none select-none overflow-hidden z-0"
                style={{
                  WebkitMaskImage:
                    'radial-gradient(ellipse 96% 94% at 86% 14%, rgba(0,0,0,1) 26%, rgba(0,0,0,0.82) 48%, rgba(0,0,0,0.28) 72%, transparent 96%)',
                  maskImage:
                    'radial-gradient(ellipse 96% 94% at 86% 14%, rgba(0,0,0,1) 26%, rgba(0,0,0,0.82) 48%, rgba(0,0,0,0.28) 72%, transparent 96%)',
                }}
              >
                <img
                  src={featuredUpdatedImage}
                  alt={featuredUpdatedRecord.title}
                  style={{ objectPosition: '50% 6%' }}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 opacity-90 group-hover:opacity-100"
                  loading="lazy"
                />
              </div>
            )}

            <div className={`relative z-10 ${featuredUpdatedImage ? 'pr-[44%] sm:pr-[38%]' : ''}`}>
              <div className="flex items-center gap-2 mb-3">
                <span className="text-xs uppercase tracking-[0.2em] text-[var(--color-astral-soft)] font-semibold">
                  {strings.t('Nét mực mới', 'New Ink')}
                </span>
              </div>
              <h3 className="font-grimoire-title text-2xl sm:text-3xl font-bold text-[var(--color-ink)] mb-1 group-hover:text-[var(--color-astral)] transition-colors">
                {featuredUpdatedRecord.title}
              </h3>
              {featuredUpdatedRecord.subtitle && (
                <p className="text-sm text-[var(--color-ink-muted)]">
                  {featuredUpdatedRecord.subtitle}
                </p>
              )}
            </div>
          </div>
        );
      })()}

      {/* Daily Discovery Section */}
      {discoveryRecord && (
        <div className="my-8">
          <div className="flex items-center gap-2 mb-3">
            <span className="text-xs uppercase tracking-[0.2em] text-[var(--color-ink-muted)] font-semibold">
              {strings.dailyDiscovery}
            </span>
            {hasBeenViewed && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-ink-muted)]">
                <Check className="w-3.5 h-3.5 text-[var(--color-astral)] shrink-0" />
                <span>{strings.t('Đã xem', 'Viewed')}</span>
              </span>
            )}
          </div>
        <div
          onClick={() => {
            if (!isRevealed) {
              setRevealedKeys((prev) => ({ ...prev, [discoveryKey]: true }));
              markDiscoveryRevealPlayed(discoveryKey);
            } else {
              markDiscoveryViewed(discoveryKey);
              navigate('records', 'records/reader', { recordId: discoveryRecord.id });
            }
          }}
          className={`group p-6 rounded-2xl grimoire-double-frame bg-[var(--color-paper-card)] hover:bg-[var(--color-hover-bg)] hover:border-[var(--color-hover-border)] transition-all cursor-pointer shadow-xs hover:shadow-md relative overflow-hidden ${
            discoveryImage ? 'min-h-[140px] sm:min-h-[150px]' : ''
          }`}
        >
          <GrimoireCornerFiligree position="tl" />
          <GrimoireCornerFiligree position="tr" />
          <GrimoireCornerFiligree position="bl" />
          <GrimoireCornerFiligree position="br" />

          {discoveryImage && (
            <div
              aria-hidden="true"
              className="absolute top-[4px] right-[4px] w-[54%] sm:w-[44%] max-w-[260px] h-[132px] sm:h-[142px] pointer-events-none select-none overflow-hidden z-0"
              style={{
                WebkitMaskImage:
                  'radial-gradient(ellipse 96% 94% at 86% 14%, rgba(0,0,0,1) 26%, rgba(0,0,0,0.82) 48%, rgba(0,0,0,0.28) 72%, transparent 96%)',
                maskImage:
                  'radial-gradient(ellipse 96% 94% at 86% 14%, rgba(0,0,0,1) 26%, rgba(0,0,0,0.82) 48%, rgba(0,0,0,0.28) 72%, transparent 96%)',
              }}
            >
              <img
                src={discoveryImage}
                alt={discoveryRecord.title}
                style={{ objectPosition: '50% 6%' }}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 opacity-90 group-hover:opacity-100"
                loading="lazy"
              />
            </div>
          )}

          <div className="relative z-10">
            <div className={discoveryImage ? 'pr-[44%] sm:pr-[38%]' : ''}>
              <h3 className="font-grimoire-title text-2xl sm:text-3xl font-bold text-[var(--color-ink)] mb-1 group-hover:text-[var(--color-astral)] transition-colors">
                {discoveryRecord.title}
              </h3>
              {discoveryRecord.subtitle && (
                <p
                  className={`text-sm text-[var(--color-ink-muted)] ${
                    !isRevealed || (discoveryRecord.lead && discoveryRecord.lead.trim() !== '')
                      ? 'mb-4'
                      : ''
                  }`}
                >
                  {discoveryRecord.subtitle}
                </p>
              )}
            </div>

            {isRevealed ? (
              <div>
                <p className="font-reading text-base sm:text-lg leading-relaxed text-[var(--color-ink-secondary)]">
                  {discoveryRecord.lead}
                </p>
              </div>
            ) : (
              <div className={`pt-2 ${discoveryImage ? 'pr-[40%] sm:pr-[34%]' : ''}`}>
                <p className="font-reading italic text-sm text-[var(--color-ink-muted)]">
                  {strings.t(
                    'Một nét mực cổ xưa đang chờ được mở ra…',
                    'An ancient ink sigil awaits reveal…'
                  )}
                </p>
              </div>
            )}
          </div>
        </div>
        </div>
      )}

      {/* Continue Reading Section (placed below Daily Discovery) */}
      {continueRecord && (
        <div className="my-8">
          <div className="text-xs uppercase tracking-[0.2em] text-[var(--color-ink-muted)] font-semibold mb-3">
            {continueReading?.lastSectionLabel
              ? strings.continueFrom(continueReading.lastSectionLabel)
              : strings.continueReading}
          </div>
        <div
          onClick={() =>
            navigate('records', 'records/reader', {
              recordId:
                continueReading?.recordId ||
                ('id' in continueRecord
                  ? (continueRecord as any).id
                  : (continueRecord as any).recordId),
              anchor: continueReading?.lastSectionId || '',
            })
          }
          className={`group p-6 rounded-2xl grimoire-double-frame bg-[var(--color-paper-card)] hover:bg-[var(--color-hover-bg)] hover:border-[var(--color-hover-border)] transition-all cursor-pointer shadow-xs hover:shadow-md relative overflow-hidden ${
            continueImage ? 'min-h-[140px] sm:min-h-[150px]' : ''
          }`}
        >
          <GrimoireCornerFiligree position="tl" />
          <GrimoireCornerFiligree position="tr" />
          <GrimoireCornerFiligree position="bl" />
          <GrimoireCornerFiligree position="br" />

          {continueImage && (
            <div
              aria-hidden="true"
              className="absolute top-[4px] right-[4px] w-[54%] sm:w-[44%] max-w-[260px] h-[132px] sm:h-[142px] pointer-events-none select-none overflow-hidden z-0"
              style={{
                WebkitMaskImage:
                  'radial-gradient(ellipse 96% 94% at 86% 14%, rgba(0,0,0,1) 26%, rgba(0,0,0,0.82) 48%, rgba(0,0,0,0.28) 72%, transparent 96%)',
                maskImage:
                  'radial-gradient(ellipse 96% 94% at 86% 14%, rgba(0,0,0,1) 26%, rgba(0,0,0,0.82) 48%, rgba(0,0,0,0.28) 72%, transparent 96%)',
              }}
            >
              <img
                src={continueImage}
                alt={continueRecord.title}
                style={{ objectPosition: '50% 6%' }}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 opacity-90 group-hover:opacity-100"
                loading="lazy"
              />
            </div>
          )}

          <div className="relative z-10">
            <div className={continueImage ? 'pr-[44%] sm:pr-[38%]' : ''}>
              <h3 className="font-grimoire-title text-2xl sm:text-3xl font-bold text-[var(--color-ink)] mb-1 group-hover:text-[var(--color-astral)] transition-colors">
                {continueRecord.title}
              </h3>
              {continueRecord.subtitle && (
                <p
                  className={`text-sm text-[var(--color-ink-muted)] ${
                    continueRecord.lead &&
                    continueRecord.lead.trim() !== '' &&
                    continueRecord.lead.trim() !== continueRecord.subtitle.trim()
                      ? 'mb-4'
                      : ''
                  }`}
                >
                  {continueRecord.subtitle}
                </p>
              )}
            </div>
            {continueRecord.lead &&
              continueRecord.lead.trim() !== '' &&
              continueRecord.lead.trim() !== continueRecord.subtitle?.trim() && (
                <p className="font-reading text-base sm:text-lg leading-relaxed text-[var(--color-ink-secondary)]">
                  {continueRecord.lead}
                </p>
              )}
          </div>
        </div>
        </div>
      )}

      {/* Gần đây */}
      {visibleRecentItems.length > 0 && (
        <div className="my-8">
          <div className="text-xs uppercase tracking-[0.2em] text-[var(--color-ink-muted)] font-semibold mb-3">
            {strings.recentLabel}
          </div>
          <div className="space-y-3">
            {visibleRecentItems.map((item) => {
              const IconComp = item.icon;
              return (
                <div
                  key={item.id}
                  onClick={item.action}
                  className="group flex items-center justify-between p-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-paper-card)] hover:bg-[var(--color-hover-bg)] hover:border-[var(--color-hover-border)] transition-all cursor-pointer shadow-xs hover:shadow-sm gap-3.5"
                >
                  <div className="flex items-center space-x-3.5 min-w-0">
                    {item.avatarUrl ? (
                      <div className="w-10 h-10 shrink-0 flex items-center justify-center">
                        <img
                          src={item.avatarUrl}
                          alt={item.title}
                          className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-200 alpha-image-shadow-sm"
                        />
                      </div>
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-[var(--color-paper-sunken)] border border-transparent group-hover:bg-[var(--color-hover-tint)] group-hover:border-[var(--color-hover-border)] text-[var(--color-ink-secondary)] group-hover:text-[var(--color-astral)] transition-all flex items-center justify-center shrink-0">
                        <IconComp className="w-4 h-4" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-[var(--color-astral-soft)] uppercase tracking-wider mb-0.5">
                        {item.subtitle}
                      </div>
                      <div className="font-reading text-lg font-semibold text-[var(--color-ink)] group-hover:text-[var(--color-astral)] transition-colors truncate">
                        {item.title}
                      </div>
                      <div className="text-xs text-[var(--color-ink-muted)] mt-0.5 line-clamp-1">
                        {item.detail}
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[var(--color-ink-muted)] group-hover:text-[var(--color-astral)] group-hover:translate-x-0.5 transition-all shrink-0" />
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Collect Snapshot Section */}
      <div className="my-8">
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs uppercase tracking-[0.2em] text-[var(--color-ink-muted)] font-semibold">
            {strings.collect}
          </span>
          <button
            onClick={() => navigate('bookshelf')}
            className="text-xs font-semibold text-[var(--color-astral)] hover:underline flex items-center space-x-1 cursor-pointer"
          >
            <span>{strings.bookshelf}</span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>
        </div>
        <div className="p-5 rounded-xl border border-[var(--color-border)] bg-[var(--color-paper-card)]">
        <div className="grid grid-cols-3 gap-3 text-center">
          <div
            onClick={() => navigate('bookshelf')}
            className="p-3 rounded-lg bg-[var(--color-paper-sunken)]/60 cursor-pointer hover:bg-[var(--color-paper-sunken)] transition-colors"
          >
            <div className="font-reading text-2xl font-semibold text-[var(--color-ink)]">
              {bookshelfState.collections.length}
            </div>
            <div className="text-xs text-[var(--color-ink-secondary)] mt-0.5">
              {strings.collections}
            </div>
          </div>
          <div
            onClick={() => navigate('bookshelf', 'bookshelf/bookmarks')}
            className="p-3 rounded-lg bg-[var(--color-paper-sunken)]/60 cursor-pointer hover:bg-[var(--color-paper-sunken)] transition-colors"
          >
            <div className="font-reading text-2xl font-semibold text-[var(--color-ink)]">
              {bookshelfState.bookmarks.length}
            </div>
            <div className="text-xs text-[var(--color-ink-secondary)] mt-0.5">
              {strings.bookmarks}
            </div>
          </div>
          <div
            onClick={() => navigate('bookshelf')}
            className="p-3 rounded-lg bg-[var(--color-paper-sunken)]/60 cursor-pointer hover:bg-[var(--color-paper-sunken)] transition-colors"
          >
            <div className="font-reading text-2xl font-semibold text-[var(--color-ink)]">
              {bookshelfState.recentItemIds.length}
            </div>
            <div className="text-xs text-[var(--color-ink-secondary)] mt-0.5">
              {strings.recent}
            </div>
          </div>
        </div>
      </div>
      </div>

      <AstralDivider compact />

      {/* Core Destinations (Book Spine / Ways in) */}
      <div className="my-8">
        <div className="text-xs uppercase tracking-[0.2em] text-[var(--color-ink-muted)] font-semibold mb-4">
          {strings.t('GÁY SÁCH', 'BOOK SPINE')}
        </div>
        <div className="space-y-3">
          <div
            onClick={() => navigate('records')}
            className="group p-4 sm:p-5 rounded-xl border border-[var(--color-border)] bg-[var(--color-paper-card)] hover:bg-[var(--color-hover-bg)] hover:border-[var(--color-hover-border)] transition-all cursor-pointer flex items-center justify-between shadow-xs hover:shadow-sm"
          >
            <div className="font-reading text-lg sm:text-xl font-semibold text-[var(--color-ink)] group-hover:text-[var(--color-astral)] transition-colors">
              {strings.records}
            </div>
            <ArrowRight className="w-4 h-4 text-[var(--color-ink-muted)] group-hover:text-[var(--color-astral)] group-hover:translate-x-1 transition-all ml-4 shrink-0" />
          </div>

          <div
            onClick={() => navigate('scripts')}
            className="group p-4 sm:p-5 rounded-xl border border-[var(--color-border)] bg-[var(--color-paper-card)] hover:bg-[var(--color-hover-bg)] hover:border-[var(--color-hover-border)] transition-all cursor-pointer flex items-center justify-between shadow-xs hover:shadow-sm"
          >
            <div className="font-reading text-lg sm:text-xl font-semibold text-[var(--color-ink)] group-hover:text-[var(--color-astral)] transition-colors">
              {strings.scripts}
            </div>
            <ArrowRight className="w-4 h-4 text-[var(--color-ink-muted)] group-hover:text-[var(--color-astral)] group-hover:translate-x-1 transition-all ml-4 shrink-0" />
          </div>

          <div
            onClick={() => navigate('bookshelf')}
            className="group p-4 sm:p-5 rounded-xl border border-[var(--color-border)] bg-[var(--color-paper-card)] hover:bg-[var(--color-hover-bg)] hover:border-[var(--color-hover-border)] transition-all cursor-pointer flex items-center justify-between shadow-xs hover:shadow-sm"
          >
            <div className="font-reading text-lg sm:text-xl font-semibold text-[var(--color-ink)] group-hover:text-[var(--color-astral)] transition-colors">
              {strings.bookshelf}
            </div>
            <ArrowRight className="w-4 h-4 text-[var(--color-ink-muted)] group-hover:text-[var(--color-astral)] group-hover:translate-x-1 transition-all ml-4 shrink-0" />
          </div>
        </div>
      </div>
    </div>
  );
};
