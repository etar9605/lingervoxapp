import { Collapse } from '../common/PageKit';
import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { AstralDivider } from '../layout/AstralDivider';
import { GrimoireCornerFiligree } from '../layout/CodexFrame';
import {
  Search,
  ArrowRight,
  ChevronDown,
  User,
  MapPin,
  Box,
  Sparkles,
  BookOpen,
  ChevronsUpDown,
  Skull,
  Users,
  Wand2,
  Swords,
} from 'lucide-react';
import { recordCatalog, recordCategories, RecordCategoryItem } from '../../data/recordCatalog';
import { normalizeCodexCategoryId, CODEX_RECORDS } from '../../data/codex';

// Persist open categories across subpage navigations so returning keeps the exact expanded state & scroll height
let cachedRecordsIndexOpenCategories: Record<string, boolean> = {};

export const RecordsIndexView: React.FC = () => {
  const { strings, navigate, recordsRuntime, worldOverlayRecords, isCreatorAdmin, worldUpdates } = useApp();

  const latestProgress = React.useMemo(() => {
    const progressMap = recordsRuntime?.progress || {};
    const deletedIds = new Set(worldUpdates.deletedRecordIds || []);
    let latestEntry: {
      recordId: string;
      lastSectionId: string;
      lastSectionLabel: string;
      lastReadAt?: number;
      title: string;
      subtitle: string;
    } | null = null;

    for (const [recId, prog] of Object.entries(progressMap)) {
      if (!prog || !prog.lastSectionLabel) continue;
      if (deletedIds.has(recId)) continue;

      const overlay = worldOverlayRecords[recId];
      if (overlay?.deleted) continue;

      const recDoc = overlay || recordCatalog[recId] || CODEX_RECORDS[recId];
      if (!recDoc || (recDoc as any).deleted) continue;

      const progTime = prog.updatedAt ? new Date(prog.updatedAt).getTime() : 0;
      if (!latestEntry || progTime > (latestEntry.lastReadAt || 0)) {
        latestEntry = {
          recordId: recId,
          lastSectionId: prog.lastSectionId,
          lastSectionLabel: prog.lastSectionLabel,
          lastReadAt: progTime,
          title: recDoc.title || recId,
          subtitle: recDoc.subtitle || '',
        };
      }
    }
    return latestEntry;
  }, [recordsRuntime?.progress, worldOverlayRecords, worldUpdates.deletedRecordIds]);

  const getCategoryDisplayName = React.useCallback(
    (cat: RecordCategoryItem) => {
      switch (cat.id) {
        case 'characters':
          return strings.t('Nhân vật', 'Character');
        case 'places':
          return strings.t('Địa điểm', 'Location');
        case 'items':
          return strings.t('Vật phẩm', 'Item');
        case 'factions':
          return strings.t('Thế lực', 'Faction');
        case 'lore':
          return strings.t('Tri thức', 'Lore');
        case 'monsters':
          return strings.t('Ma vật', 'Monster');
        case 'races':
          return strings.t('Chủng tộc', 'Race');
        case 'spells':
          return strings.t('Ma thuật', 'Spell');
        case 'classes':
          return strings.t('Lưu phái', 'Class');
        default:
          return cat.name;
      }
    },
    [strings]
  );

  // Combine default categories with any custom categories added via World Updates, sorted alphabetically by active language
  const allCategories = React.useMemo<RecordCategoryItem[]>(() => {
    const baseIds = new Set(recordCategories.map((c) => c.id));
    const customMap = new Map<string, RecordCategoryItem>();

    Object.values(worldOverlayRecords).forEach((ov) => {
      if (ov.deleted) return;
      const rawCat = ov.category?.trim();
      if (!rawCat) return;
      const catId = normalizeCodexCategoryId(rawCat);
      if (!catId || baseIds.has(catId)) return;
      if (!customMap.has(catId)) {
        customMap.set(catId, {
          id: catId,
          name: ov.categoryName || catId,
          iconName: ov.categoryIcon || 'book',
          description: ov.categoryDescription || '',
          recordIds: [],
        });
      } else {
        const existing = customMap.get(catId)!;
        if (ov.categoryName && existing.name === catId) existing.name = ov.categoryName;
        if (ov.categoryDescription && !existing.description) {
          existing.description = ov.categoryDescription;
        }
        if (ov.categoryIcon) existing.iconName = ov.categoryIcon;
      }
    });

    const combined = [...recordCategories, ...Array.from(customMap.values())].filter(
      (cat) => !cat.hidden && cat.id !== 'subclasses' && cat.id !== 'subclass'
    );
    const locale = strings.isVietnamese ? 'vi' : 'en';

    return combined.sort((a, b) =>
      getCategoryDisplayName(a).localeCompare(getCategoryDisplayName(b), locale, {
        sensitivity: 'base',
      })
    );
  }, [worldOverlayRecords, strings.isVietnamese, getCategoryDisplayName]);

  // Collapsible dropdown state for categories - persists across subpage navigations
  const [openCategories, setOpenCategoriesState] = useState<Record<string, boolean>>(
    () => ({ ...cachedRecordsIndexOpenCategories })
  );

  const setOpenCategories = React.useCallback(
    (action: React.SetStateAction<Record<string, boolean>>) => {
      setOpenCategoriesState((prev) => {
        const next = typeof action === 'function' ? action(prev) : action;
        cachedRecordsIndexOpenCategories = next;
        return next;
      });
    },
    []
  );

  const toggleCategory = (catId: string) => {
    setOpenCategories((prev) => ({
      ...prev,
      [catId]: !prev[catId],
    }));
  };

  const allOpen =
    allCategories.length > 0 && allCategories.every((cat) => Boolean(openCategories[cat.id]));

  const toggleAll = () => {
    const nextState = !allOpen;
    const updated: Record<string, boolean> = {};
    allCategories.forEach((cat) => {
      updated[cat.id] = nextState;
    });
    setOpenCategories(updated);
  };

  const getCategoryIcon = (iconName: string) => {
    switch (iconName) {
      case 'user':
        return <User className="w-4 h-4 text-[var(--color-astral)]" />;
      case 'mapPin':
        return <MapPin className="w-4 h-4 text-[var(--color-astral)]" />;
      case 'box':
        return <Box className="w-4 h-4 text-[var(--color-astral)]" />;
      case 'sparkles':
        return <Sparkles className="w-4 h-4 text-[var(--color-astral)]" />;
      case 'skull':
        return <Skull className="w-4 h-4 text-[var(--color-astral)]" />;
      case 'users':
        return <Users className="w-4 h-4 text-[var(--color-astral)]" />;
      case 'wand':
        return <Wand2 className="w-4 h-4 text-[var(--color-astral)]" />;
      case 'swords':
        return <Swords className="w-4 h-4 text-[var(--color-astral)]" />;
      case 'book':
      default:
        return <BookOpen className="w-4 h-4 text-[var(--color-astral)]" />;
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-5 pt-6 pb-28">
      {/* Search Bar - Sized consistently with Bookshelf search bar */}
      <div
        onClick={() => navigate('home', 'search')}
        className="flex items-center pl-3.5 pr-4 py-2 text-xs rounded-xl border border-[var(--color-border)] bg-[var(--color-paper-card)] hover:bg-[var(--color-hover-bg)] hover:border-[var(--color-hover-border)] cursor-pointer transition-all shadow-2xs mb-6"
      >
        <Search className="w-4 h-4 text-[var(--color-ink-muted)] mr-2.5 shrink-0" />
        <span className="text-xs text-[var(--color-ink-muted)]">
          {strings.searchRecords}
        </span>
      </div>

      {/* Continue reading row if available */}
      {latestProgress && (
        <div className="mb-6">
          <div
            onClick={() =>
              navigate('records', 'records/reader', {
                recordId: latestProgress.recordId,
                anchor: latestProgress.lastSectionId,
              })
            }
            className="group relative flex items-center justify-between p-4 rounded-xl grimoire-double-frame bg-[var(--color-paper-card)] hover:bg-[var(--color-hover-bg)] hover:border-[var(--color-hover-border)] transition-all cursor-pointer shadow-xs hover:shadow-sm"
          >
            <GrimoireCornerFiligree position="tl" />
            <GrimoireCornerFiligree position="tr" />
            <GrimoireCornerFiligree position="bl" />
            <GrimoireCornerFiligree position="br" />
            <div>
              <div className="font-reading text-xl sm:text-2xl font-bold text-[var(--color-ink)] group-hover:text-[var(--color-astral)] transition-colors">
                {latestProgress.title}
              </div>
              {isCreatorAdmin && (
                <div className="text-[10px] font-mono text-[var(--color-astral)]/85 mt-0.5 select-all">
                  ID: {latestProgress.recordId}
                </div>
              )}
              {latestProgress.subtitle && (
                <div className="text-xs text-[var(--color-ink-secondary)] mt-0.5">
                  {latestProgress.subtitle}
                </div>
              )}
              <div className="inline-block mt-2 px-2.5 py-0.5 rounded text-[11px] font-semibold bg-[var(--color-astral)]/15 text-[var(--color-astral)]">
                {strings.continueFrom(latestProgress.lastSectionLabel)}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Action bar for categories list - Placed below continue reading panel */}
      <div className="flex items-center justify-end mb-3">
        <button
          onClick={toggleAll}
          className="inline-flex items-center space-x-1.5 text-xs font-semibold text-[var(--color-astral)] hover:text-[var(--color-astral-soft)] hover:underline cursor-pointer"
        >
          <ChevronsUpDown className="w-3.5 h-3.5" />
          <span>{allOpen ? strings.t('Thu gọn tất cả', 'Collapse all') : strings.t('Mở rộng tất cả', 'Expand all')}</span>
        </button>
      </div>

      {/* Collapsible Dropdown Lists for Each Category */}
      <div className="space-y-4">
        {allCategories.map((cat: RecordCategoryItem) => {
          const isOpen = Boolean(openCategories[cat.id]);
          const baseRecords = cat.recordIds
            .map((id) => {
              const base = recordCatalog[id];
              const ov = worldOverlayRecords[id];
              if (ov?.deleted) return null;
              if (ov?.category && normalizeCodexCategoryId(ov.category) !== cat.id) return null;
              const codexRec = CODEX_RECORDS[id];
              if (!ov?.category && codexRec?.category && normalizeCodexCategoryId(codexRec.category) !== cat.id) {
                return null;
              }
              if (!base && !ov) return null;
              const validOvTitle =
                ov?.title &&
                ov.title.trim().toLowerCase() !== 'điển tịch mới' &&
                ov.title.trim().toLowerCase() !== 'dien tich moi'
                  ? ov.title
                  : '';
              return {
                id,
                title: validOvTitle || base?.title || ov?.title || id,
                subtitle: ov?.subtitle || base?.subtitle || '',
                typeLabel: ov?.typeLabel || base?.typeLabel || 'OFFICIAL RECORD',
              };
            })
            .filter(Boolean) as Array<{
            id: string;
            title: string;
            subtitle: string;
            typeLabel: string;
          }>;

          // Include brand-new records added via World Updates (or base records moved to this category)
          const addedOverlayRecords = Object.values(worldOverlayRecords)
            .filter((ov) => {
              if (ov.deleted) return false;
              const isAlreadyInBaseCat = cat.recordIds.includes(ov.recordId);
              if (isAlreadyInBaseCat) return false;
              if (recordCatalog[ov.recordId] && !ov.category) return false;
              const targetCat = normalizeCodexCategoryId(ov.category);
              return targetCat === cat.id;
            })
            .map((ov) => ({
              id: ov.recordId,
              title: ov.title,
              subtitle: ov.subtitle,
              typeLabel: ov.typeLabel || 'OFFICIAL RECORD · EXPANSION',
            }));

          const locale = strings.isVietnamese ? 'vi' : 'en';
          const recordsInCat = [...baseRecords, ...addedOverlayRecords].sort((a, b) =>
            (a.title || '').localeCompare(b.title || '', locale, { sensitivity: 'base' })
          );

          return (
            <div
              key={cat.id}
              className="rounded-2xl grimoire-double-frame bg-[var(--color-paper-card)] overflow-hidden transition-all"
            >
              {/* Category Dropdown Header */}
              <button
                type="button"
                onClick={() => toggleCategory(cat.id)}
                className="w-full flex items-center justify-between px-5 py-4 cursor-pointer hover:bg-[var(--color-hover-bg)] transition-colors text-left select-none"
              >
                <div className="flex items-center space-x-3 min-w-0 flex-1 pr-3">
                  <div className="p-2 rounded-lg bg-[var(--color-paper-sunken)] border border-[var(--color-border)]/50 flex items-center justify-center shrink-0">
                    {getCategoryIcon(cat.iconName)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-base text-[var(--color-ink)] leading-snug">
                        {getCategoryDisplayName(cat)}
                      </span>
                      {isCreatorAdmin && (
                        <span className="text-[10px] font-mono text-[var(--color-astral)]/85 select-all ml-1">
                          ID: {cat.id}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-[var(--color-ink-muted)] mt-0.5 font-reading">
                      {strings.itemCount(recordsInCat.length)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center space-x-2 ml-3">
                  <div
                    className={`p-1.5 rounded-lg text-[var(--color-ink-muted)] transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[var(--color-astral)]' : ''
                    }`}
                  >
                    <ChevronDown className="w-5 h-5" />
                  </div>
                </div>
              </button>

              {/* Collapsible Content */}
              <Collapse open={isOpen}>
                <div className="px-5 pb-5 pt-1 space-y-2.5">
                  <AstralDivider verticalPadding="pb-1.5" />
                  {recordsInCat.length === 0 ? (
                    <div className="py-4 text-center text-xs text-[var(--color-ink-muted)]">
                      {strings.t('Chưa có ghi chép nào trong mục này.', 'No entries recorded in this category yet.')}
                    </div>
                  ) : (
                    recordsInCat.map((rec) => {
                      const prog = recordsRuntime.progress[rec.id];
                      return (
                        <div
                          key={rec.id}
                          onClick={() =>
                            navigate('records', 'records/reader', { recordId: rec.id })
                          }
                          className="group flex items-center justify-between p-3.5 rounded-xl border border-[var(--color-border)]/70 bg-[var(--color-paper)] hover:bg-[var(--color-hover-bg)] hover:border-[var(--color-hover-border)] transition-all cursor-pointer shadow-2xs hover:shadow-xs"
                        >
                          <div className="min-w-0 pr-3">
                            <div className="font-reading text-lg font-semibold text-[var(--color-ink)] group-hover:text-[var(--color-astral)] transition-colors truncate">
                              {rec.title}
                            </div>
                            {isCreatorAdmin && (
                              <div className="text-[10px] font-mono text-[var(--color-astral)]/85 mt-0.5 truncate select-all">
                                ID: {rec.id}
                              </div>
                            )}
                            <div className="text-xs text-[var(--color-ink-secondary)] mt-0.5 truncate">
                              {rec.subtitle || strings.recordCategoryLabel(rec.typeLabel)}
                            </div>
                            {prog?.isUpdated && !prog?.hasViewedCurrentRevision && (
                              <div className="inline-block mt-1.5 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-[var(--color-star)]/25 text-[var(--color-ink)]">
                                {strings.t('Nét mực mới', 'New Ink')}
                              </div>
                            )}
                          </div>
                          <ArrowRight className="w-4 h-4 text-[var(--color-ink-muted)] group-hover:text-[var(--color-astral)] group-hover:translate-x-1 transition-all shrink-0" />
                        </div>
                      );
                    })
                  )}
                </div>
              </Collapse>
            </div>
          );
        })}
      </div>
    </div>
  );
};
