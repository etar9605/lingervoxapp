import {
  AppSettings,
  IdentityStateData,
  ScriptDraft,
  BookshelfStateData,
  RecordsRuntimeData,
  WorldUpdateStateData,
} from '../types';
import canonicalWorldJson from '../data/worldCanonicalState.json';
import { CODEX_RECORDS } from '../data/codex';
import { registerDynamicFrames } from '../data/frames';
import { parseVersionValue } from '../utils/worldVersion';
import { newBearerCode } from '../utils/bearerCode';

export const STORAGE_KEYS = {
  SCRIPTS_DRAFT: 'lingervox.scripts.draft',
  SCRIPTS_VERSIONS: 'lingervox.scripts.versions',
  LIVES_COLLECTION: 'lingervox.lives.collection',
  BOOKSHELF_STATE: 'lingervox.bookshelf.state',
  IDENTITY_STATE: 'lingervox.identity.state',
  SETTINGS: 'lingervox.settings',
  RECORDS_RUNTIME: 'lingervox.records.runtime',
  WORLD_UPDATES: 'lingervox.world_updates.state',
  WORLD_BACKUP: 'lingervox.world_updates.previous_backup',
  RECOVERY_SNAPSHOT: 'lingervox.recovery.last_snapshot',
};

/**
 * Nhánh của kho codex-data-lingervox mà app đọc. Mặc định là main; đặt
 * VITE_CODEX_REF=<tên nhánh> khi chạy `npm run dev` để xem trước dữ liệu
 * của một nhánh chưa gộp.
 */
export const CODEX_REF: string = import.meta.env.VITE_CODEX_REF || 'main';

export const DEFAULT_REMOTE_MANIFEST_URL = `https://raw.githubusercontent.com/etar9605/codex-data-lingervox/${CODEX_REF}/manifest.json`;

export const DEFAULT_SETTINGS: AppSettings = {
  appearance: 'system',
  readerMode: 'continuous',
  reduceMotion: false,
  blueLightReminder: false,
  languageCode: 'vi',
  suggestLinks: true,
  pageTurnEffect: true,
  mobileNavStyle: 'bottom_bar',
  readerTitleFont: 'EB Garamond',
  readerDropcapFont: 'kus-SingleGhost',
  readerBodyFont: 'EB Garamond',
  readerFontPresetVersion: 3,
};

export const DEFAULT_SCRIPT_DRAFT: ScriptDraft = {
  title: '',
  body: '',
  confirmedLinks: [],
  ignoredTerms: [],
  savedAt: new Date().toISOString(),
};

export const DEFAULT_BOOKSHELF_STATE: BookshelfStateData = {
  collections: [],
  bookmarks: [],
  recentItemIds: [],
};

export const DEFAULT_IDENTITY_STATE: IdentityStateData = {
  digitalIdentity: {
    identityId: newBearerCode(),
    bearer: 'Bearer',
    title: 'Người gìn giữ ký ức',
    createdAt: new Date().toISOString(),
    greetingVi: 'Chào mừng trở lại, Ký giả.',
    greetingEn: 'Welcome back, Bearer.',
    authorities: ['bearer'],
  },
  card: {
    edition: 'First',
    issueNumber: 12,
    issueTotal: 500,
    recognitionDate: '2026-01-15T00:00:00.000Z',
    signature: 'Ayin Vire',
    cardId: 'NFC-AYIN-012',
  },
  hasSeenFirstRecognition: true,
  replayGrants: 1,
  redeemedReplayCodes: [],
  lastRecognitionAt: new Date().toISOString(),
  creatorCredential: null,
};

export const DEFAULT_RECORDS_RUNTIME: RecordsRuntimeData = {
  progress: {},
  positionBookmarks: [],
  viewedDiscoveryIds: [],
  revealedDiscoveryIds: [],
};

export const BASELINE_V2_WORLD_UPDATES: WorldUpdateStateData = {
  worldVersion: 2,
  history: [
    {
      packageId: 'world-update-init-v2',
      title: 'Khởi tạo Dữ liệu Thế giới v2',
      fromVersion: 1,
      toVersion: 2,
      appliedAt: '2026-09-30T00:00:00.000Z',
      changedRecordIds: Object.keys(CODEX_RECORDS),
      source: 'manual',
    },
  ],
  overlays: {},
  achievements: {},
  deletedRecordIds: [],
  deletedAchievementIds: [],
  remoteEndpointUrl: DEFAULT_REMOTE_MANIFEST_URL,
  autoCheckEnabled: true,
  lastCheckedAt: null,
  dismissedVersion: null,
};

export const DEFAULT_WORLD_UPDATES: WorldUpdateStateData = {
  ...BASELINE_V2_WORLD_UPDATES,
  ...(canonicalWorldJson as unknown as Partial<WorldUpdateStateData>),
};

export function mergeWithCanonicalWorldState(
  local: WorldUpdateStateData,
  canonical: Partial<WorldUpdateStateData> & {
    codexRecords?: Record<string, any>;
    frameMap?: Record<string, string>;
  } = DEFAULT_WORLD_UPDATES
): WorldUpdateStateData {
  if (canonical.frameMap && typeof canonical.frameMap === 'object') {
    registerDynamicFrames(canonical.frameMap);
  }

  const canonVer = parseVersionValue(canonical.worldVersion || 2);
  const localVer = parseVersionValue(local.worldVersion || 2);
  const canonWins = canonVer >= localVer;

  const localOverlays = local.overlays || {};
  // Harvest any Base64 data:image/ URLs present in localStorage overlays so they are registered in runtime memory
  const harvestedFrames: Record<string, string> = {};
  for (const [recId, locOv] of Object.entries<any>(localOverlays)) {
    if (!locOv || !Array.isArray(locOv.sections)) continue;
    const baseSlug = recId.replace(/^record_/, '').replace(/_/g, '-');
    let imgIdx = 0;
    for (const sec of locOv.sections) {
      if (!sec || !Array.isArray(sec.blocks)) continue;
      for (const blk of sec.blocks) {
        if (blk && blk.kind === 'image' && typeof blk.url === 'string') {
          const trimmedUrl = blk.url.trim();
          if (trimmedUrl.startsWith('data:image/')) {
            imgIdx += 1;
            const slugKey = imgIdx === 1 ? baseSlug : `${baseSlug}-${imgIdx}`;
            harvestedFrames[slugKey] = trimmedUrl;
          }
        }
      }
    }
  }
  if (Object.keys(harvestedFrames).length > 0) {
    registerDynamicFrames(harvestedFrames);
  }

  const mergedOverlays: Record<string, any> =
    canonVer > localVer
      ? { ...localOverlays, ...(canonical.overlays || {}) }
      : { ...localOverlays };

  // Also include any newly written or updated records from server's codexRecords if server is newer or equal
  if (canonical.codexRecords) {
    for (const [recId, canonRec] of Object.entries(canonical.codexRecords)) {
      if (!canonRec || canonRec.deleted) continue;
      const bundled = CODEX_RECORDS[recId];
      const differsFromBundled =
        !bundled ||
        JSON.stringify(canonRec.sections) !== JSON.stringify(bundled.sections) ||
        canonRec.title !== bundled.title ||
        canonRec.lead !== bundled.lead;

      if (differsFromBundled && (!mergedOverlays[recId] || canonVer >= localVer)) {
        mergedOverlays[recId] = canonRec;
      }
    }
  }

  // Enrich any overlay with missing _en fields from bundled CODEX_RECORDS so bilingual local files are never lost
  for (const [recId, ov] of Object.entries(mergedOverlays)) {
    const bundled = CODEX_RECORDS[recId];
    if (!bundled || !ov) continue;
    if (!ov.title_en && bundled.title_en) ov.title_en = bundled.title_en;
    if (!ov.subtitle_en && bundled.subtitle_en) ov.subtitle_en = bundled.subtitle_en;
    if (!ov.lead_en && bundled.lead_en) ov.lead_en = bundled.lead_en;
    if (!ov.categoryName_en && bundled.categoryName_en) ov.categoryName_en = bundled.categoryName_en;
    if (Array.isArray(ov.sections) && Array.isArray(bundled.sections)) {
      ov.sections = ov.sections.map((sec: any, sIdx: number) => {
        const bSec =
          bundled.sections?.find((bs) => bs.id === sec.id) || bundled.sections?.[sIdx];
        if (!bSec) return sec;
        return {
          ...sec,
          ...(bSec.title_en && !sec.title_en ? { title_en: bSec.title_en } : {}),
          blocks: Array.isArray(sec.blocks)
            ? sec.blocks.map((blk: any, bIdx: number) => {
                const bBlk = bSec.blocks?.[bIdx] as any;
                if (!bBlk || bBlk.kind !== blk.kind) return blk;
                return {
                  ...blk,
                  ...(bBlk.text_en && !blk.text_en ? { text_en: bBlk.text_en } : {}),
                  ...(bBlk.title_en && !blk.title_en ? { title_en: bBlk.title_en } : {}),
                  ...(bBlk.body_en && !blk.body_en ? { body_en: bBlk.body_en } : {}),
                  ...(bBlk.label_en && !blk.label_en ? { label_en: bBlk.label_en } : {}),
                  ...(bBlk.value_en && !blk.value_en ? { value_en: bBlk.value_en } : {}),
                  ...(bBlk.note_en && !blk.note_en ? { note_en: bBlk.note_en } : {}),
                  ...(bBlk.caption_en && !blk.caption_en ? { caption_en: bBlk.caption_en } : {}),
                };
              })
            : sec.blocks,
        };
      });
    }
  }

  const mergedAchievements = canonWins
    ? { ...(local.achievements || {}), ...(canonical.achievements || {}) }
    : { ...(canonical.achievements || {}), ...(local.achievements || {}) };

  // Unify legacy achievement IDs (ach_h55zbc4, ach-h55zbc4, huyet-nguyet-ma-than) to huyet-nguyet-phong-quang
  for (const legacyId of ['ach_h55zbc4', 'ach-h55zbc4', 'huyet-nguyet-ma-than']) {
    if (mergedAchievements[legacyId]) {
      if (!mergedAchievements['huyet-nguyet-phong-quang']) {
        mergedAchievements['huyet-nguyet-phong-quang'] = {
          ...mergedAchievements[legacyId],
          id: 'huyet-nguyet-phong-quang',
          frameUrl: 'huyet-nguyet-phong-quang',
          unlockCondition: {
            ...(mergedAchievements[legacyId].unlockCondition || { type: 'guardian_lgv' }),
            value: 'huyet-nguyet-phong-quang',
          },
        };
      }
      delete mergedAchievements[legacyId];
    }
  }

  const deletedAchSet = new Set<string>([
    ...(local.deletedAchievementIds || []),
    ...(canonical.deletedAchievementIds || []),
    'ach_h55zbc4',
    'ach-h55zbc4',
    'huyet-nguyet-ma-than',
  ]);
  for (const [id, ach] of Object.entries(mergedAchievements)) {
    if (ach && !ach.deleted && ach.operation !== 'delete') {
      deletedAchSet.delete(id);
    } else if (ach && (ach.deleted || ach.operation === 'delete')) {
      deletedAchSet.add(id);
    }
  }

  const historyMap = new Map<string, any>();
  for (const h of [...(canonical.history || []), ...(local.history || [])]) {
    if (h && h.packageId && !historyMap.has(h.packageId)) {
      historyMap.set(h.packageId, h);
    }
  }
  const latestHistory = Array.from(historyMap.values())
    .sort((a, b) => {
      const tA = new Date(a?.appliedAt || 0).getTime() || 0;
      const tB = new Date(b?.appliedAt || 0).getTime() || 0;
      return tB - tA;
    })
    .slice(0, 3);

  // Bản app cũ cất thêm một bản sao ở đây; nay chỉ giữ ở khoá WORLD_BACKUP
  const { lastBackup: _legacyBackup, ...localState } = local as WorldUpdateStateData & {
    lastBackup?: unknown;
  };

  return {
    ...localState,
    worldVersion: Math.max(canonVer, localVer),
    dismissedVersion: local.dismissedVersion ? parseVersionValue(local.dismissedVersion) : null,
    overlays: mergedOverlays,
    achievements: mergedAchievements,
    deletedAchievementIds: Array.from(deletedAchSet),
    history: latestHistory,
  };
}

const CORRUPT_SUFFIX = '.corrupt';
let corruptNotice = false;

/** Dời dữ liệu không đọc được sang khoá khác, để lần lưu sau không ghi đè lên nó. */
function keepCorrupt(key: string, raw: string): void {
  try {
    localStorage.removeItem(key); // xoá trước: bộ nhớ có thể không chứa nổi hai bản
    localStorage.setItem(key + CORRUPT_SUFFIX, raw);
    corruptNotice = true;
  } catch (err) {
    console.error(`Failed to keep corrupt data of ${key}:`, err);
  }
}

/** true một lần sau khi vừa gặp dữ liệu hỏng. */
export function takeCorruptNotice(): boolean {
  const had = corruptNotice;
  corruptNotice = false;
  return had;
}

export function loadCorruptData(): Record<string, string> {
  return Object.fromEntries(
    Object.values(STORAGE_KEYS).flatMap((key) => {
      const raw = localStorage.getItem(key + CORRUPT_SUFFIX);
      return raw ? [[key, raw]] : [];
    })
  );
}

export function deleteCorruptData(): void {
  for (const key of Object.values(STORAGE_KEYS)) localStorage.removeItem(key + CORRUPT_SUFFIX);
}

export function loadItem<T>(key: string, fallback: T): T {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(key);
    if (!raw || raw === 'undefined' || raw === 'null') return fallback;
    const parsed = JSON.parse(raw);
    if (parsed === null || parsed === undefined) return fallback;
    if (Array.isArray(fallback)) {
      if (!Array.isArray(parsed)) keepCorrupt(key, raw);
      return (Array.isArray(parsed) ? parsed : fallback) as T;
    }
    if (typeof fallback === 'object' && fallback !== null) {
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        keepCorrupt(key, raw);
        return fallback;
      }
      // Deep merge one level for sub-objects like progress, lives, etc.
      const merged: any = { ...fallback };
      for (const [k, v] of Object.entries(parsed)) {
        if (v !== undefined && v !== null) {
          const fallbackVal = (fallback as any)[k];
          if (
            typeof v === 'object' &&
            !Array.isArray(v) &&
            typeof fallbackVal === 'object' &&
            fallbackVal !== null &&
            !Array.isArray(fallbackVal)
          ) {
            merged[k] = { ...fallbackVal, ...v };
          } else {
            merged[k] = v;
          }
        }
      }
      return merged as T;
    }
    return parsed as T;
  } catch {
    if (raw) keepCorrupt(key, raw);
    return fallback;
  }
}

export const SAVE_FAILED_EVENT = 'lingervox:save-failed';

/** Dữ liệu chưa ghi được (thường vì bộ nhớ đầy), giữ lại để tự ghi khi có chỗ trống. */
const unsaved = new Map<string, string>();

export function saveItem<T>(key: string, value: T): void {
  unsaved.set(key, JSON.stringify(value));
  // Ghi khoá vừa đổi trước: nó có thể là thứ giải phóng chỗ cho các khoá còn lại
  for (const k of new Set([key, ...unsaved.keys()])) {
    try {
      localStorage.setItem(k, unsaved.get(k)!);
      unsaved.delete(k);
    } catch (err) {
      console.error(`Failed to save key ${k}:`, err);
    }
  }
  // Hoãn một nhịp để lần lưu ngay lúc mở app cũng có nơi nghe
  if (unsaved.size > 0) setTimeout(() => window.dispatchEvent(new Event(SAVE_FAILED_EVENT)));
}

/** Bản mới nhất của một khoá, kể cả khi chưa ghi được. */
export function readLatestRaw(key: string): string | null {
  return unsaved.get(key) ?? localStorage.getItem(key);
}

export function clearUnsaved(keys: string[]): void {
  for (const key of keys) unsaved.delete(key);
}

export function removeItem(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch (err) {
    console.error(`Failed to remove key ${key}:`, err);
  }
}


