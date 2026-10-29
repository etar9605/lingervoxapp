import {
  LifeEvent,
  LifeStage,
  EventSignificance,
  RelativeDirection,
  LifeRelationship,
  LifeLinkedItem,
  WorldUpdateStateData,
  ScriptDraft,
} from '../../types';
import { recordCatalog } from '../../data/recordCatalog';
import { linkCatalog } from '../../data/linkCatalog';

export const LIFE_STAGE_ORDER: LifeStage[] = [
  'prologue',
  'early',
  'turningPoints',
  'journeys',
  'bonds',
  'finale',
];

export function getSignificanceMeta(
  significance: EventSignificance | undefined,
  t: (vi: string, en: string) => string
): {
  id: EventSignificance;
  label: string;
  badgeClass: string;
  dotClass: string;
} {
  const sig = significance || 'milestone';
  switch (sig) {
    case 'turning_point':
      return {
        id: 'turning_point',
        label: t('Bước ngoặt', 'Turning Point'),
        badgeClass:
          'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
        dotClass: 'bg-amber-500 ring-amber-500/30',
      };
    case 'crisis':
      return {
        id: 'crisis',
        label: t('Biến cố', 'Crisis'),
        badgeClass:
          'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
        dotClass: 'bg-rose-500 ring-rose-500/30',
      };
    case 'memory':
      return {
        id: 'memory',
        label: t('Ký ức', 'Memory'),
        badgeClass:
          'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
        dotClass: 'bg-sky-500 ring-sky-500/30',
      };
    case 'milestone':
    default:
      return {
        id: 'milestone',
        label: t('Cột mốc', 'Milestone'),
        badgeClass:
          'bg-[var(--color-astral)]/15 text-[var(--color-astral)] border-[var(--color-astral)]/30',
        dotClass: 'bg-[var(--color-astral)] ring-[var(--color-astral)]/30',
      };
  }
}

export function getRelativeDirectionLabel(
  direction: RelativeDirection | undefined,
  t: (vi: string, en: string) => string
): string {
  switch (direction) {
    case 'before':
      return t('Diễn ra trước', 'Before');
    case 'concurrent':
      return t('Cùng thời điểm với', 'Concurrent with');
    case 'after':
    default:
      return t('Diễn ra sau', 'After');
  }
}

function extractNumericNumber(text?: string): number | null {
  if (!text) return null;
  const match = text.match(/-?\d+/);
  if (!match) return null;
  const parsed = parseInt(match[0], 10);
  return Number.isNaN(parsed) ? null : parsed;
}

export interface ResolvedTimelineEvent {
  event: LifeEvent;
  chronologicalIndex: number;
  anchorEvent?: LifeEvent;
  dependentEvents: LifeEvent[];
}

/**
 * Resolves a character's events into a coherent chronological sequence.
 * - Respects explicit manual `orderIndex` when present on events.
 * - Otherwise sorts by life stage -> extracted age/year -> creation order,
 *   and positions relative events (`before` / `after` / `concurrent`) next to their anchor event.
 */
export function resolveChronologicalEvents(events: LifeEvent[]): ResolvedTimelineEvent[] {
  if (!events || events.length === 0) return [];

  const eventMap = new Map<string, LifeEvent>();
  events.forEach((e) => eventMap.set(e.id, e));

  const allHaveManualOrder = events.every((e) => typeof e.orderIndex === 'number');

  let ordered: LifeEvent[];

  if (allHaveManualOrder) {
    ordered = [...events].sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0));
  } else {
    // Separate events that are relative to an existing event (without manual orderIndex)
    // vs base events
    const relativeChildren = new Map<string, { before: LifeEvent[]; after: LifeEvent[] }>();
    const baseEvents: LifeEvent[] = [];

    // Check for simple cycles before attaching
    const isRelativeValid = (ev: LifeEvent): boolean => {
      if (
        ev.placementType !== 'relative' ||
        !ev.relativeToEventId ||
        !eventMap.has(ev.relativeToEventId) ||
        ev.relativeToEventId === ev.id
      ) {
        return false;
      }
      // Prevent 2-step cycle
      const target = eventMap.get(ev.relativeToEventId);
      if (target?.placementType === 'relative' && target.relativeToEventId === ev.id) {
        return false;
      }
      return typeof ev.orderIndex !== 'number';
    };

    events.forEach((ev) => {
      if (isRelativeValid(ev)) {
        const targetId = ev.relativeToEventId!;
        if (!relativeChildren.has(targetId)) {
          relativeChildren.set(targetId, { before: [], after: [] });
        }
        const group = relativeChildren.get(targetId)!;
        if (ev.relativeDirection === 'before') {
          group.before.push(ev);
        } else {
          group.after.push(ev);
        }
      } else {
        baseEvents.push(ev);
      }
    });

    // Sort base events by manual orderIndex if set, otherwise by stage -> age -> date year -> original position
    const origIndex = new Map<string, number>();
    events.forEach((e, idx) => origIndex.set(e.id, idx));

    baseEvents.sort((a, b) => {
      if (typeof a.orderIndex === 'number' && typeof b.orderIndex === 'number') {
        return a.orderIndex - b.orderIndex;
      }
      const stageDiff =
        LIFE_STAGE_ORDER.indexOf(a.stage) - LIFE_STAGE_ORDER.indexOf(b.stage);
      if (stageDiff !== 0) return stageDiff;

      const ageA = extractNumericNumber(a.characterAge);
      const ageB = extractNumericNumber(b.characterAge);
      if (ageA !== null && ageB !== null && ageA !== ageB) {
        return ageA - ageB;
      }

      const yearA = extractNumericNumber(a.absoluteDateLabel);
      const yearB = extractNumericNumber(b.absoluteDateLabel);
      if (yearA !== null && yearB !== null && yearA !== yearB) {
        return yearA - yearB;
      }

      return (origIndex.get(a.id) ?? 0) - (origIndex.get(b.id) ?? 0);
    });

    // Recursively flatten base events with their relative before/after children
    const visited = new Set<string>();
    const flattened: LifeEvent[] = [];

    const visit = (ev: LifeEvent) => {
      if (visited.has(ev.id)) return;
      visited.add(ev.id);

      const rel = relativeChildren.get(ev.id);
      if (rel) {
        rel.before.forEach((child) => visit(child));
      }
      flattened.push(ev);
      if (rel) {
        rel.after.forEach((child) => visit(child));
      }
    };

    baseEvents.forEach((ev) => visit(ev));
    // Any remaining unvisited events (e.g. multi-step cycles)
    events.forEach((ev) => {
      if (!visited.has(ev.id)) {
        visit(ev);
      }
    });

    ordered = flattened;
  }

  return ordered.map((ev, index) => {
    const anchorEvent =
      ev.placementType === 'relative' && ev.relativeToEventId
        ? eventMap.get(ev.relativeToEventId)
        : undefined;
    const dependentEvents = events.filter(
      (other) => other.placementType === 'relative' && other.relativeToEventId === ev.id
    );
    return {
      event: ev,
      chronologicalIndex: index + 1,
      anchorEvent,
      dependentEvents,
    };
  });
}

export interface CharacterLinkAnalysisInput {
  id: string;
  name: string;
  occupation?: string;
  faction?: string;
  faith?: string;
  appearance?: string;
  belief?: string;
  fear?: string;
  ideal?: string;
  aspiration?: string;
  personality?: string;
  strength?: string;
  weakness?: string;
  likes?: string;
  dislikes?: string;
  relationships?: LifeRelationship[];
  events?: LifeEvent[];
  linkedItems?: LifeLinkedItem[];
  ignoredLinkIds?: string[];
}

export function analyzeCharacterLinks(
  profile: CharacterLinkAnalysisInput,
  worldUpdates: WorldUpdateStateData | undefined,
  scriptDraft: ScriptDraft | undefined,
  t: (vi: string, en: string) => string
): {
  suggestions: LifeLinkedItem[];
  confirmed: LifeLinkedItem[];
} {
  const ignoredIds = new Set(profile.ignoredLinkIds || []);
  const confirmed: LifeLinkedItem[] = [...(profile.linkedItems || [])];
  const confirmedIds = new Set(confirmed.map((c) => c.targetId));

  // If scriptDraft already confirmed a link to this character, include it in confirmed
  const hasScriptContent =
    Boolean(scriptDraft?.title?.trim()) || Boolean(scriptDraft?.body?.trim());
  const scriptConfirmMatch = (scriptDraft?.confirmedLinks || []).find(
    (l) => l.target.id === profile.id
  );
  if (
    hasScriptContent &&
    scriptConfirmMatch &&
    !confirmedIds.has('script_draft') &&
    !ignoredIds.has('script_draft')
  ) {
    const scriptItem: LifeLinkedItem = {
      targetId: 'script_draft',
      label: scriptDraft?.title?.trim() || t('Bản thảo chưa đặt tên', 'Untitled Script'),
      subtitle: t('Bản thảo', 'Script'),
      targetType: 'script',
      matchedTerm: scriptConfirmMatch.surfaceText,
    };
    confirmed.push(scriptItem);
    confirmedIds.add('script_draft');
  }

  // Build full searchable text from all character fields
  const textParts: string[] = [
    profile.occupation || '',
    profile.faction || '',
    profile.faith || '',
    profile.appearance || '',
    profile.belief || '',
    profile.fear || '',
    profile.ideal || '',
    profile.aspiration || '',
    profile.personality || '',
    profile.strength || '',
    profile.weakness || '',
    profile.likes || '',
    profile.dislikes || '',
  ];

  (profile.relationships || []).forEach((rel) => {
    if (rel.name) textParts.push(rel.name);
    if (rel.relation) textParts.push(rel.relation);
  });

  (profile.events || []).forEach((ev) => {
    if (ev.title) textParts.push(ev.title);
    if (ev.description) textParts.push(ev.description);
    if (ev.location) textParts.push(ev.location);
    if (ev.relativeNote) textParts.push(ev.relativeNote);
  });

  const fullTextLower = textParts.join(' \n ').toLowerCase();
  const charNameTrimmed = (profile.name || '').trim();
  const charNameValid =
    charNameTrimmed.length >= 2 &&
    charNameTrimmed.toLowerCase() !== 'nhân vật mới' &&
    charNameTrimmed.toLowerCase() !== 'new character';

  const suggestions: LifeLinkedItem[] = [];
  const deletedIds = new Set(worldUpdates?.deletedRecordIds || []);
  const seenRecords = new Set<string>();

  const checkRecordCandidate = (
    id: string,
    title: string,
    subtitle: string,
    aliases: string[],
    leadAndSummary: string
  ) => {
    if (seenRecords.has(id) || confirmedIds.has(id) || ignoredIds.has(id)) return;
    seenRecords.add(id);

    const keywords: string[] = [title, ...aliases];
    Object.entries(linkCatalog || {}).forEach(([termKey, list]) => {
      if (Array.isArray(list) && list.some((item) => item.id === id)) {
        keywords.push(termKey);
      }
    });

    let matchedKeyword: string | undefined;
    for (const kw of keywords) {
      const cleanKw = (kw || '').trim();
      if (cleanKw.length >= 2 && fullTextLower.includes(cleanKw.toLowerCase())) {
        matchedKeyword = cleanKw;
        break;
      }
    }

    // Also check if an event linked this record
    if (!matchedKeyword) {
      const eventHasLink = (profile.events || []).some((ev) =>
        (ev.links || []).some((l) => l.targetId === id)
      );
      if (eventHasLink) {
        matchedKeyword = title;
      }
    }

    // Also check if the record mentions the character's name
    if (!matchedKeyword && charNameValid) {
      if (leadAndSummary.toLowerCase().includes(charNameTrimmed.toLowerCase())) {
        matchedKeyword = charNameTrimmed;
      }
    }

    if (matchedKeyword) {
      suggestions.push({
        targetId: id,
        label: title,
        subtitle: subtitle || t('Điển tịch', 'Official Record'),
        targetType: 'record',
        matchedTerm: matchedKeyword,
      });
    }
  };

  Object.values(recordCatalog || {}).forEach((rec) => {
    if (!rec || deletedIds.has(rec.id) || worldUpdates?.overlays?.[rec.id]?.deleted) return;
    const ov = worldUpdates?.overlays?.[rec.id];
    checkRecordCandidate(
      rec.id,
      ov?.title || rec.title,
      ov?.subtitle || rec.subtitle || rec.typeLabel,
      ov?.aliases || rec.aliases || [],
      `${ov?.lead || rec.lead || ''} ${ov?.summary || ''}`
    );
  });

  Object.entries(worldUpdates?.overlays || {}).forEach(([id, ov]) => {
    if (!ov || ov.deleted || deletedIds.has(id) || seenRecords.has(id)) return;
    if (ov.title) {
      checkRecordCandidate(
        id,
        ov.title,
        ov.subtitle || ov.typeLabel || ov.categoryName || '',
        ov.aliases || [],
        `${ov.lead || ''} ${ov.summary || ''}`
      );
    }
  });

  // Check Script Draft candidate
  if (
    hasScriptContent &&
    !confirmedIds.has('script_draft') &&
    !ignoredIds.has('script_draft')
  ) {
    const scriptTitle = (scriptDraft?.title || '').trim();
    const scriptFullLower = `${scriptTitle} ${scriptDraft?.body || ''}`.toLowerCase();
    let matchedScriptTerm: string | undefined;

    if (charNameValid && scriptFullLower.includes(charNameTrimmed.toLowerCase())) {
      matchedScriptTerm = charNameTrimmed;
    } else if (scriptTitle.length >= 2 && fullTextLower.includes(scriptTitle.toLowerCase())) {
      matchedScriptTerm = scriptTitle;
    }

    if (matchedScriptTerm) {
      suggestions.push({
        targetId: 'script_draft',
        label: scriptTitle || t('Bản thảo chưa đặt tên', 'Untitled Script'),
        subtitle: t('Bản thảo', 'Script'),
        targetType: 'script',
        matchedTerm: matchedScriptTerm,
      });
    }
  }

  return { suggestions, confirmed };
}
