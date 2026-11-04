import React, { createContext, useContext, useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  AppSettings,
  IdentityStateData,
  LivesCollection,
  LifeProfile,
  LifeEvent,
  ScriptDraft,
  ScriptVersion,
  LinkCandidate,
  BookshelfStateData,
  BookshelfItem,
  RecordsRuntimeData,
  PositionBookmark,
  WorldUpdateStateData,
  WorldUpdatePackage,
  WorldRecordPayload,
  RemoteWorldManifest,
  WorldCodexBackup,
  RecognitionMode,
  LingervoxMedia,
  CreatorCredential,
  IdentityAuthority,
} from '../types';
import {
  checkOnlineWorldUpdate,
  downloadAndVerifyOnlinePackage,
} from '../services/worldSyncService';
import {
  STORAGE_KEYS,
  DEFAULT_SETTINGS,
  DEFAULT_SCRIPT_DRAFT,
  DEFAULT_BOOKSHELF_STATE,
  DEFAULT_IDENTITY_STATE,
  DEFAULT_RECORDS_RUNTIME,
  DEFAULT_WORLD_UPDATES,
  BASELINE_V2_WORLD_UPDATES,
  DEFAULT_REMOTE_MANIFEST_URL,
  mergeWithCanonicalWorldState,
  loadItem,
  saveItem,
} from '../services/storage';
import { initialLives } from '../data/initialLives';
import { recordCatalog, recordRouteOrIndex } from '../data/recordCatalog';
import { richRecordCatalog } from '../data/richRecordCatalog';
import baselineRecordIds from '../data/baselineRecordIds.json';
import { bookshelfCatalog } from '../data/bookshelfCatalog';
import { linkCatalog } from '../data/linkCatalog';
import { ACHIEVEMENTS, Achievement } from '../data/achievements';
import { CODEX_RECORDS } from '../data/codex';
import { normalizeCodexAssetSlug } from '../data/codex-images';
import { getFrameUrl, registerDynamicFrames } from '../data/frames';
import { getStrings, StringDictionary } from '../l10n/strings';
import { verifyCreatorCredential } from '../services/creatorCredential';
import { repairLegacyBlackJpegImage } from '../services/imageUtils';
import {
  cacheRemoteCodexImagesInBackground,
  loadOfflineCodexImagesIntoMemory,
} from '../services/offlineImageCache';

function createCanonicalRecordFingerprint(
  rec: Partial<WorldRecordPayload> | undefined | null
): string {
  if (!rec) return '';
  const rawRec = rec as Record<string, any>;
  const title = String(rawRec.title || '').trim();
  const subtitle = String(rawRec.subtitle || '').trim();
  const lead = String(rawRec.lead || '').trim();
  const rawSummary = String(rawRec.summary || '').trim();
  // Bỏ qua sự khác biệt giả tạo khi parser tự động điền summary từ subtitle/lead/title
  const effectiveSummary =
    rawSummary &&
    rawSummary !== subtitle &&
    rawSummary !== lead &&
    rawSummary !== title
      ? rawSummary
      : '';

  const sections = Array.isArray(rawRec.sections)
    ? rawRec.sections
        .filter((s: any) => s && !s.deleted && s.operation !== 'delete')
        .map((sec: any) => ({
          title: String(sec.title || '').trim(),
          title_en: String(sec.title_en || '').trim(),
          blocks: Array.isArray(sec.blocks)
            ? sec.blocks.map((b: any) => ({
                kind: String(b?.kind || 'paragraph').trim(),
                text: String(b?.text || '').trim(),
                text_en: String(b?.text_en || '').trim(),
                speaker: String(b?.speaker || '').trim(),
                speaker_en: String(b?.speaker_en || '').trim(),
                label: String(b?.label || '').trim(),
                label_en: String(b?.label_en || '').trim(),
                value: String(b?.value || '').trim(),
                value_en: String(b?.value_en || '').trim(),
                url:
                  b?.kind === 'image'
                    ? normalizeCodexAssetSlug(b?.url) || String(b?.url || '').trim()
                    : '',
              }))
            : [],
        }))
    : [];

  const relationships = Array.isArray(rawRec.relationships)
    ? rawRec.relationships.map((r: any) => ({
        targetId: String(r?.targetId || '').trim(),
        name: String(r?.name || '').trim(),
        relation: String(r?.relation || '').trim(),
        detail: String(r?.detail || '').trim(),
      }))
    : [];

  return JSON.stringify({
    deleted: Boolean(rawRec.deleted),
    title,
    title_en: String(rawRec.title_en || '').trim(),
    subtitle,
    subtitle_en: String(rawRec.subtitle_en || '').trim(),
    category: String(rawRec.category || '').trim().toLowerCase(),
    lead,
    lead_en: String(rawRec.lead_en || '').trim(),
    summary: effectiveSummary,
    summary_en: String(rawRec.summary_en || '').trim(),
    aliases: Array.isArray(rawRec.aliases)
      ? rawRec.aliases.map((a: any) => String(a || '').trim()).filter(Boolean)
      : [],
    aliases_en: Array.isArray(rawRec.aliases_en)
      ? rawRec.aliases_en.map((a: any) => String(a || '').trim()).filter(Boolean)
      : [],
    relationships,
    sections,
  });
}

export interface RouteState {
  tab: 'home' | 'records' | 'scripts' | 'bookshelf';
  subpage?:
    | 'search'
    | 'settings'
    | 'settings/backup'
    | 'settings/about'
    | 'settings/world-updates'
    | 'settings/storage-media'
    | 'identity'
    | 'identity/recognition'
    | 'records/reader'
    | 'records/relationships'
    | 'bookshelf/bookmarks'
    | 'bookshelf/reading-bookmarks'
    | 'bookshelf/collection'
    | 'bookshelf/item'
    | 'scripts/editor'
    | 'scripts/life-profile'
    | 'scripts/life-timeline';
  params?: Record<string, string>;
  scrollPosition?: number;
  savedPage?: number;
  savedSectionId?: string;
}

interface ToastMessage {
  id: string;
  message: string;
}

interface AppContextType {
  // Navigation
  route: RouteState;
  navigationDirection: 'forward' | 'backward';
  navigate: (
    tab: 'home' | 'records' | 'scripts' | 'bookshelf',
    subpage?: RouteState['subpage'],
    params?: Record<string, string>
  ) => void;
  goBack: () => void;
  historyStack: RouteState[];

  // Settings
  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => void;
  strings: StringDictionary;

  // Identity
  identity: IdentityStateData;
  createDigitalIdentity: (bearer: string) => void;
  updateBearerName: (name: string) => void;
  updateProfile: (updates: {
    bearer?: string;
    avatarUrl?: string | null;
    avatarFrame?: string | null;
    achievementTitle?: string | null;
  }) => void;
  activateGuardianIdentity: (
    bearer: string,
    title?: string,
    source?: string,
    extra?: {
      authorityLevel?: string;
      achievementTitle?: string;
      avatarFrameCode?: string;
      domain?: string;
      sealHash?: string;
    }
  ) => void;
  clearIdentity: () => void;
  claimGenesisSeal: (source?: string) => Promise<{ isValid: boolean; status: string }>;
  unlinkCard: () => void;
  completeRecognition: (mode: RecognitionMode) => void;
  redeemCode: (code: string) => boolean;

  // Records & Runtime
  recordsRuntime: RecordsRuntimeData;
  updateReadingProgress: (
    recordId: string,
    sectionId: string,
    sectionLabel: string,
    scrollOffset: number
  ) => void;
  markCurrentRevisionViewed: (recordId: string) => void;
  addPositionBookmark: (
    recordId: string,
    recordTitle: string,
    sectionId: string,
    sectionLabel: string
  ) => void;
  removePositionBookmark: (id: string) => void;
  markDiscoveryViewed: (viewKey: string) => void;
  markDiscoveryRevealPlayed: (viewKey: string) => void;

  // Scripts
  scriptDraft: ScriptDraft;
  scriptVersions: ScriptVersion[];
  updateScriptTitle: (title: string) => void;
  updateScriptBody: (body: string) => void;
  deleteScriptDraft: () => void;
  confirmScriptLink: (surfaceText: string, target: LinkCandidate) => void;
  removeScriptLink: (surfaceText: string) => void;
  ignoreScriptTerm: (term: string) => void;
  createScriptVersion: () => void;
  restoreScriptVersion: (version: ScriptVersion) => void;
  clearScriptVersions: () => void;
  detectedTerms: string[];
  candidatesForTerm: (term: string) => LinkCandidate[];
  allCandidates: () => LinkCandidate[];

  // Lives
  livesCollection: LivesCollection;
  createLife: () => string;
  updateLife: (lifeId: string, profile: LifeProfile) => void;
  deleteLife: (lifeId: string) => void;
  upsertLifeEvent: (lifeId: string, event: LifeEvent) => void;
  deleteLifeEvent: (lifeId: string, eventId: string) => void;
  reorderLifeEvents: (lifeId: string, orderedEvents: LifeEvent[]) => void;

  // Bookshelf
  bookshelfState: BookshelfStateData;
  createCollection: (name: string, description: string) => void;
  renameCollection: (id: string, name: string, description: string) => void;
  deleteCollection: (id: string) => void;
  addItemToCollection: (collectionId: string, itemId: string) => void;
  removeItemFromCollection: (collectionId: string, itemId: string) => void;
  toggleBookmark: (itemId: string) => void;
  markRecentItem: (itemId: string) => void;
  resolveBookshelfItem: (id: string) => BookshelfItem | null;

  // World Updates
  worldUpdates: WorldUpdateStateData;
  applyWorldUpdate: (pkg: WorldUpdatePackage, source?: 'online' | 'manual') => boolean;
  worldOverlayRecords: Record<string, WorldRecordPayload>;
  allAchievements: Achievement[];
  isCreatorAdmin: boolean;
  pendingOnlineUpdate: {
    manifest: RemoteWorldManifest;
    directPackage?: WorldUpdatePackage;
  } | null;
  isCheckingOnlineUpdate: boolean;
  isDownloadingOnlineUpdate: boolean;
  checkForOnlineWorldUpdate: (options?: {
    silent?: boolean;
    customUrl?: string;
    forceShowDismissed?: boolean;
  }) => Promise<boolean>;
  acceptOnlineWorldUpdate: () => Promise<boolean>;
  dismissOnlineWorldUpdate: () => void;
  updateWorldSyncConfig: (patch: {
    remoteEndpointUrl?: string;
    autoCheckEnabled?: boolean;
  }) => void;
  resetWorldUpdatesToBaseline: () => void;
  lastBackup: WorldCodexBackup | null;
  restoreWorldBackup: () => boolean;
  syncWorldCodexFromCloud: (customUrl?: string) => Promise<{
    success: boolean;
    message: string;
    version?: number;
  }>;
  totalActiveRecordsCount: number;

  // Media Viewer modal
  activeMediaList: LingervoxMedia[] | null;
  activeMediaIndex: number;
  openMediaViewer: (items: LingervoxMedia[], index?: number) => void;
  closeMediaViewer: () => void;


  // Toast
  toast: ToastMessage | null;
  showToast: (msg: string) => void;
  dismissToast: () => void;
  reloadAllFromStorage: () => void;
}

const GLOBAL_CTX_KEY = '__LINGERVOX_APP_CONTEXT_SINGLETON__';
const GLOBAL_VAL_KEY = '__LINGERVOX_APP_CONTEXT_LAST_VALUE__';

const AppContext: React.Context<AppContextType | null> =
  (globalThis as any)[GLOBAL_CTX_KEY] ||
  ((globalThis as any)[GLOBAL_CTX_KEY] = createContext<AppContextType | null>(null));

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Navigation stack
  const [route, setRoute] = useState<RouteState>({ tab: 'home' });
  const [historyStack, setHistoryStack] = useState<RouteState[]>([{ tab: 'home' }]);
  const [navigationDirection, setNavigationDirection] = useState<'forward' | 'backward'>('forward');

  // Persistent States
  const [settings, setSettings] = useState<AppSettings>(() => {
    const loaded = loadItem<AppSettings>(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS);
    const rawStored = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    let hasExplicitAppearance = false;
    try {
      if (rawStored) {
        const parsed = JSON.parse(rawStored);
        if (parsed?.appearance && parsed.appearance !== 'system') {
          hasExplicitAppearance = true;
        }
      }
    } catch {
      // ignore
    }

    if (!hasExplicitAppearance && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      loaded.appearance = 'dark';
    }

    const pageTurnEnabled =
      loaded.pageTurnEffect !== undefined ? loaded.pageTurnEffect : !loaded.reduceMotion;
    const isLegacyFontDefault = (loaded.readerFontPresetVersion || 0) < 3;
    return {
      ...DEFAULT_SETTINGS,
      ...loaded,
      ...(isLegacyFontDefault
        ? {
            readerTitleFont: 'EB Garamond',
            readerDropcapFont: 'kus-SingleGhost',
            readerBodyFont: 'EB Garamond',
            readerFontPresetVersion: 3,
          }
        : {}),
      pageTurnEffect: pageTurnEnabled,
      reduceMotion: !pageTurnEnabled,
    };
  });
  const [identity, setIdentity] = useState<IdentityStateData>(() => {
    const loaded = loadItem<IdentityStateData>(STORAGE_KEYS.IDENTITY_STATE, DEFAULT_IDENTITY_STATE);
    const legacyTitles = ['Huyết Nguyệt Thống Ngự', 'Phong Quang Huyết Nguyệt'];
    if (loaded.digitalIdentity) {
      if (legacyTitles.includes(loaded.digitalIdentity.achievementTitle || '')) {
        loaded.digitalIdentity.achievementTitle = 'Huyết Nguyệt Phong Quang';
      }
      if (legacyTitles.includes(loaded.digitalIdentity.title || '')) {
        loaded.digitalIdentity.title = 'Huyết Nguyệt Phong Quang';
      }
      if (!loaded.creatorCredential) {
        const bearerName = loaded.digitalIdentity.bearer || 'Ký giả';
        loaded.digitalIdentity.title = 'Bearer';
        delete loaded.digitalIdentity.authorityLevel;
        delete loaded.digitalIdentity.domain;
        loaded.digitalIdentity.authorities = ['bearer'];
        loaded.digitalIdentity.greetingVi = `Chào mừng trở lại, ${bearerName}.`;
        loaded.digitalIdentity.greetingEn = `Welcome back, ${bearerName}.`;
      }
    }
    if (loaded.creatorCredential) {
      if (legacyTitles.includes(loaded.creatorCredential.achievementTitle || '')) {
        loaded.creatorCredential.achievementTitle = 'Huyết Nguyệt Phong Quang';
      }
      if (legacyTitles.includes(loaded.creatorCredential.title || '')) {
        loaded.creatorCredential.title = 'Huyết Nguyệt Phong Quang';
      }
    }
    return loaded;
  });
  const [recordsRuntime, setRecordsRuntime] = useState<RecordsRuntimeData>(() => {
    const loaded = loadItem<RecordsRuntimeData>(
      STORAGE_KEYS.RECORDS_RUNTIME,
      DEFAULT_RECORDS_RUNTIME
    );
    const rawUpdates = loadItem<WorldUpdateStateData>(
      STORAGE_KEYS.WORLD_UPDATES,
      DEFAULT_WORLD_UPDATES
    );
    const deletedSet = new Set(rawUpdates?.deletedRecordIds || []);
    if (loaded?.progress) {
      for (const key of Object.keys(loaded.progress)) {
        if (deletedSet.has(key) || rawUpdates?.overlays?.[key]?.deleted) {
          delete loaded.progress[key];
          continue;
        }
        const entry = loaded.progress[key];
        if (entry && entry.hasViewedCurrentRevision && entry.isUpdated) {
          loaded.progress[key] = { ...entry, isUpdated: false };
        }
      }
    }
    return loaded;
  });
  const [scriptDraft, setScriptDraft] = useState<ScriptDraft>(() => {
    const loaded = loadItem<ScriptDraft>(STORAGE_KEYS.SCRIPTS_DRAFT, DEFAULT_SCRIPT_DRAFT);
    if (
      (loaded.title === 'The Night We Met' &&
        loaded.body.startsWith('Đêm ấy tại bìa rừng Zerbrechens')) ||
      loaded.title.includes('Aria') ||
      loaded.body.includes('Aria')
    ) {
      saveItem(STORAGE_KEYS.SCRIPTS_DRAFT, DEFAULT_SCRIPT_DRAFT);
      return DEFAULT_SCRIPT_DRAFT;
    }
    return loaded;
  });
  const [scriptVersions, setScriptVersions] = useState<ScriptVersion[]>(() =>
    loadItem<ScriptVersion[]>(STORAGE_KEYS.SCRIPTS_VERSIONS, [])
  );
  const [livesCollection, setLivesCollection] = useState<LivesCollection>(() => {
    const loaded = loadItem<LivesCollection>(STORAGE_KEYS.LIVES_COLLECTION, initialLives);
    if (loaded && loaded.lives && loaded.lives['life_aria']) {
      const nextLives = { ...loaded.lives };
      delete nextLives['life_aria'];
      const nextOrder = (loaded.order || []).filter((id) => id !== 'life_aria');
      const cleaned = { lives: nextLives, order: nextOrder };
      saveItem(STORAGE_KEYS.LIVES_COLLECTION, cleaned);
      return cleaned;
    }
    return loaded || initialLives;
  });

  // Automatically repair legacy character portraits whose transparent backgrounds were turned black by JPEG encoding
  useEffect(() => {
    let cancelled = false;
    const runRepair = async () => {
      const entries = Object.entries(livesCollection.lives || {});
      let changed = false;
      const updatedLives: Record<string, LifeProfile> = { ...livesCollection.lives };

      for (const [id, life] of entries) {
        if (!life) continue;
        const hasJpegFeatured =
          typeof life.featuredImage === 'string' &&
          life.featuredImage.startsWith('data:image/jpeg');
        const hasJpegInList =
          Array.isArray(life.images) &&
          life.images.some((img) => typeof img === 'string' && img.startsWith('data:image/jpeg'));

        if (!hasJpegFeatured && !hasJpegInList) continue;

        let lifeChanged = false;
        let nextFeatured = life.featuredImage;
        if (hasJpegFeatured && life.featuredImage) {
          const fixed = await repairLegacyBlackJpegImage(life.featuredImage, life.name);
          if (fixed !== life.featuredImage) {
            nextFeatured = fixed;
            lifeChanged = true;
          }
        }

        let nextImages = life.images;
        if (hasJpegInList && Array.isArray(life.images)) {
          const repairedArr: string[] = [];
          for (const img of life.images) {
            if (typeof img === 'string' && img.startsWith('data:image/jpeg')) {
              const fixed = await repairLegacyBlackJpegImage(img, life.name);
              if (fixed !== img) lifeChanged = true;
              repairedArr.push(fixed);
            } else {
              repairedArr.push(img);
            }
          }
          nextImages = repairedArr;
        }

        if (lifeChanged) {
          changed = true;
          updatedLives[id] = {
            ...life,
            featuredImage: nextFeatured,
            images: nextImages,
          };
        }
      }

      if (changed && !cancelled) {
        setLivesCollection((prev) => {
          const next = { ...prev, lives: { ...prev.lives, ...updatedLives } };
          saveItem(STORAGE_KEYS.LIVES_COLLECTION, next);
          return next;
        });
      }
    };
    runRepair();
    return () => {
      cancelled = true;
    };
  }, [livesCollection.order.length]);
  const [bookshelfState, setBookshelfState] = useState<BookshelfStateData>(() => {
    const loaded = loadItem<BookshelfStateData>(STORAGE_KEYS.BOOKSHELF_STATE, DEFAULT_BOOKSHELF_STATE);
    let modified = false;
    let nextBookmarks = (loaded?.bookmarks || []).filter((b) => {
      if (b.id === 'bm_ayinviel' || b.itemId === 'life_aria' || b.itemId === 'script_night_we_met') {
        modified = true;
        return false;
      }
      return true;
    });
    let nextCollections = (loaded?.collections || []).map((col) => {
      const filtered = (col.itemIds || []).filter(
        (id) => id !== 'life_aria' && id !== 'script_night_we_met'
      );
      if (filtered.length !== (col.itemIds || []).length) {
        modified = true;
        return { ...col, itemIds: filtered };
      }
      return col;
    });
    let nextRecent = (loaded?.recentItemIds || []).filter(
      (id) => id !== 'life_aria' && id !== 'script_night_we_met'
    );
    if (nextRecent.length !== (loaded?.recentItemIds || []).length) {
      modified = true;
    }
    if (modified) {
      const cleaned = {
        collections: nextCollections,
        bookmarks: nextBookmarks,
        recentItemIds: nextRecent,
      };
      saveItem(STORAGE_KEYS.BOOKSHELF_STATE, cleaned);
      return cleaned;
    }
    return loaded || DEFAULT_BOOKSHELF_STATE;
  });
  const [worldUpdates, setWorldUpdates] = useState<WorldUpdateStateData>(() =>
    mergeWithCanonicalWorldState(
      loadItem<WorldUpdateStateData>(STORAGE_KEYS.WORLD_UPDATES, DEFAULT_WORLD_UPDATES),
      DEFAULT_WORLD_UPDATES
    )
  );

  const [lastBackup, setLastBackup] = useState<WorldCodexBackup | null>(() =>
    loadItem<WorldCodexBackup | null>(STORAGE_KEYS.WORLD_BACKUP, null)
  );

  // In-text keyword link confirmation rules state


  // Sync with canonical world file on mount so any server-side world update applies to all users/devices
  useEffect(() => {
    let active = true;
    fetch(`/api/world-canonical?t=${Date.now()}`)
      .then((r) => (r.ok ? r.json() : fetch(`/world-updates/world-canonical.json?t=${Date.now()}`).then((r2) => (r2.ok ? r2.json() : null))))
      .then((canon) => {
        if (!active || !canon || typeof canon !== 'object') return;
        if (canon.frameMap && typeof canon.frameMap === 'object') {
          registerDynamicFrames(canon.frameMap);
        }
        const rawLocal = loadItem<WorldUpdateStateData>(
          STORAGE_KEYS.WORLD_UPDATES,
          DEFAULT_WORLD_UPDATES
        );
        const localOverlays = rawLocal?.overlays || {};
        let hasUnsavedLocalData = false;
        for (const [recId, locOv] of Object.entries<any>(localOverlays)) {
          if (!recId || !locOv || locOv.deleted) continue;
          if (!canon.codexRecords || !canon.codexRecords[recId]) {
            hasUnsavedLocalData = true;
          }
          if (Array.isArray(locOv.sections)) {
            for (const sec of locOv.sections) {
              for (const blk of sec?.blocks || []) {
                if (
                  blk?.kind === 'image' &&
                  typeof blk.url === 'string' &&
                  blk.url.trim().startsWith('data:image/')
                ) {
                  hasUnsavedLocalData = true;
                }
              }
            }
          }
        }
        if (hasUnsavedLocalData) {
          fetch('/api/world-canonical', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Lingervox-Canonical-Write': 'lingervox-local-sync',
            },
            body: JSON.stringify(rawLocal),
          })
            .then((r) => (r.ok ? r.json() : null))
            .then((saved) => {
              if (active && saved && saved.ok) {
                if (saved.frameMap) registerDynamicFrames(saved.frameMap);
                setWorldUpdates((prev) => mergeWithCanonicalWorldState(prev, saved));
              }
            })
            .catch(() => {
              // ignore
            });
        }
        if (canon.worldVersion) {
          setWorldUpdates((prev) => mergeWithCanonicalWorldState(prev, canon));
        }
      })
      .catch(() => {
        // ignore offline or static fallback
      });
    return () => {
      active = false;
    };
  }, []);

  // Khôi phục ảnh Điển tịch đã lưu Offline (IndexedDB) khi mở app & tự động tải ngầm ảnh mới về máy
  useEffect(() => {
    let active = true;
    loadOfflineCodexImagesIntoMemory()
      .then((cached) => {
        if (!active) return;
        if (Object.keys(cached).length > 0) {
          // Kích hoạt render lại nhẹ nếu có ảnh vừa được khôi phục vào bộ nhớ
          setWorldUpdates((prev) => ({ ...prev }));
        }
        return cacheRemoteCodexImagesInBackground(worldUpdates.overlays, () => {
          if (active) {
            setWorldUpdates((prev) => ({ ...prev }));
          }
        });
      })
      .catch(() => {
        // ignore
      });

    // Dọn dẹp các nhãn "Nét mực mới" (isUpdated) bị gắn nhầm từ các bản full-bundle trước đó
    // nếu nội dung thực tế trong overlay giống hệt bản gốc CODEX_RECORDS
    setRecordsRuntime((prev) => {
      const currentOverlays = worldUpdates.overlays || {};
      let modified = false;
      const nextProgress = { ...prev.progress };
      for (const [recId, prog] of Object.entries(nextProgress)) {
        if (!prog?.isUpdated) continue;
        const baseRec = CODEX_RECORDS[recId];
        const ovRec = currentOverlays[recId];
        if (
          baseRec &&
          (!ovRec ||
            createCanonicalRecordFingerprint(ovRec) ===
              createCanonicalRecordFingerprint(baseRec))
        ) {
          nextProgress[recId] = {
            ...prog,
            isUpdated: false,
            hasViewedCurrentRevision: true,
          };
          modified = true;
        }
      }
      return modified ? { ...prev, progress: nextProgress } : prev;
    });

    return () => {
      active = false;
    };
  }, []);

  // Persistent World Overlays derived from worldUpdates.overlays
  const worldOverlayRecords = useMemo<Record<string, WorldRecordPayload>>(
    () => worldUpdates.overlays || {},
    [worldUpdates.overlays]
  );

  const totalActiveRecordsCount = useMemo(() => {
    const baseKeys = new Set(Object.keys(richRecordCatalog || {}));
    const deletedKeys = new Set(worldUpdates.deletedRecordIds || []);
    for (const [k, ov] of Object.entries(worldOverlayRecords)) {
      if (ov.deleted) {
        deletedKeys.add(k);
      } else {
        baseKeys.add(k);
      }
    }
    for (const d of deletedKeys) {
      baseKeys.delete(d);
    }
    return baseKeys.size;
  }, [worldOverlayRecords, worldUpdates.deletedRecordIds]);

  // Combine built-in achievements with any achievements added/updated via World Updates (filtering out deleted ones)
  const allAchievements = useMemo<Achievement[]>(() => {
    const resolveAchFrame = (ach: Achievement): string | undefined => {
      if (ach.frameUrl) {
        const resolved = getFrameUrl(ach.frameUrl);
        if (resolved) return resolved;
      }
      if (ach.unlockCondition?.value) {
        const fromCond = getFrameUrl(ach.unlockCondition.value);
        if (fromCond) return fromCond;
      }
      if (/huyết nguyệt|huyet nguyet/i.test(ach.title || '')) {
        return getFrameUrl('huyet-nguyet-phong-quang');
      }
      if (/kẻ dệt ánh sao|ke det anh sao/i.test(ach.title || '')) {
        return getFrameUrl('ke-det-anh-sao');
      }
      return ach.frameUrl ? getFrameUrl(ach.frameUrl) : undefined;
    };

    const customMap = worldUpdates.achievements || {};
    const deletedSet = new Set(worldUpdates.deletedAchievementIds || []);
    const merged: Achievement[] = ACHIEVEMENTS.filter((base) => {
      const custom = customMap[base.id];
      return !deletedSet.has(base.id) && !custom?.deleted && custom?.operation !== 'delete';
    }).map((base) => {
      const combined = customMap[base.id] ? { ...base, ...customMap[base.id] } : base;
      const frameSrc = resolveAchFrame(combined);
      return frameSrc ? { ...combined, frameUrl: frameSrc } : combined;
    });
    const baseIds = new Set(ACHIEVEMENTS.map((a) => a.id));
    for (const [id, ach] of Object.entries(customMap)) {
      if (
        !baseIds.has(id) &&
        !deletedSet.has(id) &&
        ach &&
        ach.id &&
        ach.title &&
        !ach.deleted &&
        ach.operation !== 'delete'
      ) {
        const frameSrc = resolveAchFrame(ach);
        merged.push(frameSrc ? { ...ach, frameUrl: frameSrc } : ach);
      }
    }
    return merged;
  }, [worldUpdates.achievements, worldUpdates.deletedAchievementIds]);

  const isCreatorAdmin = useMemo<boolean>(() => {
    if (!identity.creatorCredential) {
      return false;
    }
    const authLevel = identity.creatorCredential.authorityLevel || '';
    if (authLevel) {
      return /sáng thế|sang the|genesis|creator|admin/i.test(authLevel);
    }
    const credTitle = identity.creatorCredential.title || '';
    if (/ma thần|ma than|giám hộ|giam ho/i.test(credTitle)) {
      return false;
    }
    return Boolean(identity.creatorCredential.authorities?.includes('creator'));
  }, [identity.creatorCredential]);

  // Online World Update States
  const [pendingOnlineUpdate, setPendingOnlineUpdate] = useState<{
    manifest: RemoteWorldManifest;
    directPackage?: WorldUpdatePackage;
  } | null>(null);
  const [isCheckingOnlineUpdate, setIsCheckingOnlineUpdate] = useState(false);
  const [isDownloadingOnlineUpdate, setIsDownloadingOnlineUpdate] = useState(false);

  // Media Viewer modal
  const [activeMediaList, setActiveMediaList] = useState<LingervoxMedia[] | null>(null);
  const [activeMediaIndex, setActiveMediaIndex] = useState(0);

  // Toast
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  const showToast = useCallback((message: string) => {
    const id = String(Date.now());
    setToast({ id, message });
    setTimeout(() => {
      setToast((cur) => (cur?.id === id ? null : cur));
    }, 10000);
  }, []);

  // Sync to localStorage
  useEffect(() => {
    saveItem(STORAGE_KEYS.SETTINGS, settings);
  }, [settings]);

  useEffect(() => {
    saveItem(STORAGE_KEYS.IDENTITY_STATE, identity);
  }, [identity]);

  useEffect(() => {
    saveItem(STORAGE_KEYS.RECORDS_RUNTIME, recordsRuntime);
  }, [recordsRuntime]);

  useEffect(() => {
    saveItem(STORAGE_KEYS.SCRIPTS_DRAFT, scriptDraft);
  }, [scriptDraft]);

  useEffect(() => {
    saveItem(STORAGE_KEYS.SCRIPTS_VERSIONS, scriptVersions);
  }, [scriptVersions]);

  useEffect(() => {
    saveItem(STORAGE_KEYS.LIVES_COLLECTION, livesCollection);
  }, [livesCollection]);

  useEffect(() => {
    saveItem(STORAGE_KEYS.BOOKSHELF_STATE, bookshelfState);
  }, [bookshelfState]);

  useEffect(() => {
    saveItem(STORAGE_KEYS.WORLD_UPDATES, worldUpdates);
  }, [worldUpdates]);

  // Handle system dark mode vs explicit
  useEffect(() => {
    const root = document.documentElement;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = (isDark: boolean) => {
      if (isDark) {
        root.classList.add('dark');
        root.style.colorScheme = 'dark';
      } else {
        root.classList.remove('dark');
        root.style.colorScheme = 'only light';
      }
      const metaColorScheme = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
      if (metaColorScheme) {
        metaColorScheme.content = isDark ? 'dark' : 'only light';
      }
    };

    if (settings.appearance === 'dark') {
      applyTheme(true);
    } else if (settings.appearance === 'light') {
      applyTheme(false);
    } else {
      applyTheme(mediaQuery.matches);
    }

    const handleChange = (e: MediaQueryListEvent) => {
      if (settings.appearance === 'system' || !settings.appearance) {
        applyTheme(e.matches);
      }
    };

    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, [settings.appearance]);

  const reloadAllFromStorage = useCallback(() => {
    setSettings(loadItem<AppSettings>(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS));
    setIdentity(loadItem<IdentityStateData>(STORAGE_KEYS.IDENTITY_STATE, DEFAULT_IDENTITY_STATE));
    setRecordsRuntime(loadItem<RecordsRuntimeData>(STORAGE_KEYS.RECORDS_RUNTIME, DEFAULT_RECORDS_RUNTIME));
    setScriptDraft(loadItem<ScriptDraft>(STORAGE_KEYS.SCRIPTS_DRAFT, DEFAULT_SCRIPT_DRAFT));
    setScriptVersions(loadItem<ScriptVersion[]>(STORAGE_KEYS.SCRIPTS_VERSIONS, []));
    setLivesCollection(loadItem<LivesCollection>(STORAGE_KEYS.LIVES_COLLECTION, initialLives));
    setBookshelfState(loadItem<BookshelfStateData>(STORAGE_KEYS.BOOKSHELF_STATE, DEFAULT_BOOKSHELF_STATE));
    setWorldUpdates(loadItem<WorldUpdateStateData>(STORAGE_KEYS.WORLD_UPDATES, DEFAULT_WORLD_UPDATES));
  }, []);

  const strings = useMemo(
    () => getStrings(settings.languageCode),
    [settings.languageCode]
  );

  // Navigation handlers and reading scroll position preservation
  const getRouteKey = (r: RouteState): string => {
    return `${r.tab}:${r.subpage || ''}:${JSON.stringify(r.params || {})}`;
  };

  const routeRef = useRef<RouteState>(route);
  routeRef.current = route;

  const scrollPositionsRef = useRef<
    Map<string, { scrollY: number; page?: number; sectionId?: string }>
  >(new Map());

  const restoreWindowScroll = useCallback((targetTop: number) => {
    if (targetTop <= 0) {
      window.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }
    window.scrollTo({ top: targetTop, behavior: 'auto' });
    setTimeout(() => {
      if ((window.scrollY || document.documentElement.scrollTop || 0) === 0 && targetTop > 0) {
        window.scrollTo({ top: targetTop, behavior: 'auto' });
      }
    }, 80);
  }, []);

  const captureCurrentScroll = useCallback(() => {
    const activeRoute = routeRef.current;
    let scrollY = 0;
    let page: number | undefined = undefined;
    let sectionId: string | undefined = undefined;

    if (activeRoute.subpage === 'records/reader') {
      const readerContainer = document.querySelector('[data-scrollable="reader"]') as HTMLElement | null;
      if (readerContainer) {
        scrollY = readerContainer.scrollTop;
      } else {
        scrollY = window.scrollY || document.documentElement.scrollTop || 0;
      }
      const pageAttr = document.querySelector('[data-reader-page]')?.getAttribute('data-reader-page');
      if (pageAttr !== null && pageAttr !== undefined) {
        const parsed = parseInt(pageAttr, 10);
        if (!isNaN(parsed)) page = parsed;
      }
      const activeSecAttr = document.querySelector('[data-active-section-id]')?.getAttribute('data-active-section-id');
      if (activeSecAttr) {
        sectionId = activeSecAttr;
      }
    } else {
      scrollY = window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;
    }

    const key = getRouteKey(activeRoute);
    scrollPositionsRef.current.set(key, { scrollY, page, sectionId });
    return { scrollY, page, sectionId };
  }, []);

  const navigate = useCallback(
    (
      tab: 'home' | 'records' | 'scripts' | 'bookshelf',
      subpage?: RouteState['subpage'],
      params?: Record<string, string>
    ) => {
      const activeRoute = routeRef.current;
      // 1. Capture current route scroll and reading position before navigating away
      const currentScrollData = captureCurrentScroll();

      const nextRoute: RouteState = { tab, subpage, params };

      // Persist captured scroll into the previous route's history entry and push next route atomically
      setHistoryStack((prev) => {
        if (prev.length === 0) return [nextRoute];
        const updated = [...prev];
        const lastIdx = updated.length - 1;
        updated[lastIdx] = {
          ...updated[lastIdx],
          scrollPosition: currentScrollData.scrollY,
          savedPage: currentScrollData.page,
          savedSectionId: currentScrollData.sectionId,
        };
        return [...updated, nextRoute];
      });

      // Determine flip direction
      let dir: 'forward' | 'backward' = 'forward';
      if (activeRoute.subpage && !subpage) {
        dir = 'backward';
      } else if (!activeRoute.subpage && !subpage) {
        const TAB_ORDER: Record<string, number> = {
          home: 0,
          records: 1,
          scripts: 2,
          bookshelf: 3,
        };
        const currentIdx = TAB_ORDER[activeRoute.tab] ?? 0;
        const nextIdx = TAB_ORDER[tab] ?? 0;
        dir = nextIdx < currentIdx ? 'backward' : 'forward';
      } else {
        dir = 'forward';
      }

      setNavigationDirection(dir);
      setRoute(nextRoute);

      // Reset scroll to 0 when navigating forward without an explicit anchor
      if (!params?.sectionId) {
        const isBookFlipOn = settings.pageTurnEffect !== false && !settings.reduceMotion;
        window.scrollTo({ top: 0, behavior: isBookFlipOn ? 'smooth' : 'auto' });
      }
    },
    [captureCurrentScroll, settings.pageTurnEffect, settings.reduceMotion]
  );

  const goBack = useCallback(() => {
    const activeRoute = routeRef.current;
    captureCurrentScroll();
    setNavigationDirection('backward');

    setHistoryStack((prev) => {
      if (prev.length <= 1) {
        const fallbackRoute: RouteState =
          activeRoute.subpage === 'records/reader' ? { tab: 'records' } : { tab: 'home' };
        setRoute(fallbackRoute);
        window.scrollTo({ top: 0, behavior: 'auto' });
        return [fallbackRoute];
      }

      const newStack = prev.slice(0, prev.length - 1);
      const targetRoute = newStack[newStack.length - 1];

      // Retrieve saved scroll position from targetRoute or cache
      const key = getRouteKey(targetRoute);
      const cached = scrollPositionsRef.current.get(key);
      const scrollPos = targetRoute.scrollPosition ?? cached?.scrollY ?? 0;
      const savedPage = targetRoute.savedPage ?? cached?.page;
      const savedSectionId = targetRoute.savedSectionId ?? cached?.sectionId;

      const restoredRoute: RouteState = {
        ...targetRoute,
        scrollPosition: scrollPos,
        savedPage,
        savedSectionId,
      };

      setRoute(restoredRoute);

      // Restore window scroll if returning to a non-reader standard page
      if (restoredRoute.subpage !== 'records/reader') {
        restoreWindowScroll(scrollPos);
      }

      return newStack;
    });
  }, [captureCurrentScroll, restoreWindowScroll]);

  // Settings (synchronize pageTurnEffect and reduceMotion app-wide)
  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      if (patch.pageTurnEffect !== undefined) {
        next.reduceMotion = !patch.pageTurnEffect;
      } else if (patch.reduceMotion !== undefined) {
        next.pageTurnEffect = !patch.reduceMotion;
      }
      return next;
    });
  }, []);

  // Identity methods
  const createDigitalIdentity = useCallback((bearer: string) => {
    const id = `LVX-BEARER-${Math.floor(Math.random() * 900 + 100)}`;
    const newId = {
      identityId: id,
      bearer,
      title: 'Bearer',
      createdAt: new Date().toISOString(),
      greetingVi: `Chào mừng trở lại, ${bearer}.`,
      greetingEn: `Welcome back, ${bearer}.`,
      authorities: ['bearer' as const],
    };
    setIdentity((prev) => ({
      ...prev,
      digitalIdentity: newId,
      hasSeenFirstRecognition: true,
      lastRecognitionAt: new Date().toISOString(),
    }));
  }, []);

  const updateBearerName = useCallback((name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setIdentity((prev) => {
      if (!prev.digitalIdentity) {
        return {
          ...prev,
          digitalIdentity: {
            identityId: `LVX-BEARER-${Math.floor(Math.random() * 900 + 100)}`,
            bearer: trimmed,
            title: 'Bearer',
            createdAt: new Date().toISOString(),
            greetingVi: `Chào mừng trở lại, ${trimmed}.`,
            greetingEn: `Welcome back, ${trimmed}.`,
            authorities: ['bearer' as const],
          },
          hasSeenFirstRecognition: true,
          lastRecognitionAt: new Date().toISOString(),
        };
      }
      return {
        ...prev,
        digitalIdentity: {
          ...prev.digitalIdentity,
          bearer: trimmed,
          greetingVi: `Chào mừng trở lại, ${trimmed}.`,
          greetingEn: `Welcome back, ${trimmed}.`,
        },
        creatorCredential: prev.creatorCredential
          ? {
              ...prev.creatorCredential,
              bearer: trimmed,
            }
          : null,
      };
    });
    showToast(strings.t('Đã cập nhật tên người dùng!', 'User name updated!'));
  }, [showToast, strings]);

  const updateProfile = useCallback(
    (updates: {
      bearer?: string;
      avatarUrl?: string | null;
      avatarFrame?: string | null;
      achievementTitle?: string | null;
    }) => {
      setIdentity((prev) => {
        const trimmed = updates.bearer !== undefined ? updates.bearer.trim() : undefined;
        const currentId = prev.digitalIdentity?.identityId || `LVX-BEARER-${Math.floor(Math.random() * 900 + 100)}`;
        const newBearer = trimmed !== undefined ? (trimmed || (strings.isVietnamese ? 'Ký giả' : 'Bearer')) : (prev.digitalIdentity?.bearer || 'Ký giả');
        const newAvatarUrl = updates.avatarUrl !== undefined ? (updates.avatarUrl || undefined) : prev.digitalIdentity?.avatarUrl;
        const newAvatarFrame = updates.avatarFrame !== undefined ? (updates.avatarFrame || undefined) : prev.digitalIdentity?.avatarFrame;
        const newAchievement = updates.achievementTitle !== undefined ? (updates.achievementTitle || undefined) : prev.digitalIdentity?.achievementTitle;

        if (!prev.digitalIdentity) {
          return {
            ...prev,
            digitalIdentity: {
              identityId: currentId,
              bearer: newBearer,
              title: 'Bearer',
              createdAt: new Date().toISOString(),
              greetingVi: `Chào mừng trở lại, ${newBearer}.`,
              greetingEn: `Welcome back, ${newBearer}.`,
              authorities: ['bearer' as const],
              avatarUrl: newAvatarUrl,
              avatarFrame: newAvatarFrame,
              achievementTitle: newAchievement || (strings.isVietnamese ? 'Tân Ký Giả' : 'Novice Scribe'),
              unlockedAchievements: ['ky-gia-khoi-ban'],
            },
            hasSeenFirstRecognition: true,
            lastRecognitionAt: new Date().toISOString(),
          };
        }

        return {
          ...prev,
          digitalIdentity: {
            ...prev.digitalIdentity,
            bearer: newBearer,
            greetingVi: `Chào mừng trở lại, ${newBearer}.`,
            greetingEn: `Welcome back, ${newBearer}.`,
            avatarUrl: newAvatarUrl,
            avatarFrame: newAvatarFrame,
            achievementTitle: newAchievement !== undefined ? newAchievement : prev.digitalIdentity.achievementTitle,
          },
          creatorCredential: prev.creatorCredential
            ? {
                ...prev.creatorCredential,
                bearer: newBearer,
              }
            : null,
        };
      });
      showToast(strings.t('Đã cập nhật hồ sơ người dùng!', 'User profile updated!'));
    },
    [showToast, strings]
  );

  const clearIdentity = useCallback(() => {
    try {
      localStorage.removeItem('lingervox_first_used_date');
    } catch {
      // ignore
    }
    setIdentity({
      digitalIdentity: null,
      card: null,
      hasSeenFirstRecognition: false,
      replayGrants: 0,
      redeemedReplayCodes: [],
      lastRecognitionAt: null,
      creatorCredential: null,
    });
    showToast(strings.t('Đã giải trừ danh tính thành công!', 'Identity cleared successfully!'));
  }, [showToast, strings]);

  const claimGenesisSeal = useCallback(
    async (source?: string): Promise<{ isValid: boolean; status: string }> => {
      if (!source || !source.trim()) {
        return { status: 'malformed', isValid: false };
      }

      try {
        const res = await verifyCreatorCredential(source);
        if (res.isValid && res.credential) {
          setIdentity((prev) => ({
            ...prev,
            digitalIdentity: {
              identityId: res.credential!.identityId,
              bearer: res.credential!.bearer,
              title: res.credential!.title || (strings.isVietnamese ? 'Giám Hộ' : 'Guardian'),
              createdAt: res.credential!.issuedAt,
              greetingVi: `Chào mừng trở lại, Đấng Giám Hộ ${res.credential!.bearer}.`,
              greetingEn: `Welcome back, Guardian ${res.credential!.bearer}.`,
              authorities: ['bearer', 'creator'],
            },
            creatorCredential: res.credential || null,
          }));
          showToast(strings.t('Đã kích hoạt Ấn Giám Hộ thành công!', 'Guardian Seal activated successfully!'));
        }
        return { isValid: res.isValid, status: res.status };
      } catch {
        return { status: 'malformed', isValid: false };
      }
    },
    [showToast, strings]
  );

  const activateGuardianIdentity = useCallback(
    (
      bearer: string,
      title = 'Ma Thần',
      source = 'lgv_file',
      extra?: {
        authorityLevel?: string;
        achievementTitle?: string;
        avatarFrameCode?: string;
        domain?: string;
        sealHash?: string;
      }
    ) => {
      const issuedAt = new Date().toISOString();
      const trimmedBearer = bearer.trim() || (strings.isVietnamese ? 'Ký Giả' : 'Bearer');
      const trimmedTitle = title.trim() || 'Ma Thần';
      const authorityLevel =
        extra?.authorityLevel?.trim() ||
        (/kẻ gác sao|ke gac sao|sáng thế|sang the/i.test(trimmedTitle)
          ? 'Sáng Thế Thần'
          : 'Giám Hộ');
      const isGenesisCreator = /sáng thế|sang the|genesis|creator|admin/i.test(authorityLevel);
      const grantedAuthorities: IdentityAuthority[] = isGenesisCreator
        ? ['bearer', 'creator']
        : ['bearer', 'editor'];

      const rawAchTitle = extra?.achievementTitle?.trim() || 'Ma Thần Giáng Lâm';
      const achievementTitle =
        rawAchTitle === 'Phong Quang Huyết Nguyệt' || rawAchTitle === 'Huyết Nguyệt Thống Ngự'
          ? 'Huyết Nguyệt Phong Quang'
          : rawAchTitle;
      const rawFrameCode = extra?.avatarFrameCode || 'huyet-nguyet-phong-quang';
      const avatarFrameCode =
        rawFrameCode === 'frame-huyet-nguyet-ma-than' ||
        rawFrameCode === 'huyet-nguyet-ma-than' ||
        rawFrameCode === 'ach_h55zbc4' ||
        rawFrameCode === 'ach-h55zbc4'
          ? 'huyet-nguyet-phong-quang'
          : rawFrameCode;
      const currentId =
        identity.digitalIdentity?.identityId ||
        `LVX-DEMON-${Math.floor(Math.random() * 9000 + 1000)}`;

      const guardianCred: CreatorCredential = {
        format: 'lingervox-demon-god-lgv',
        version: 1,
        keyId: 'demon-guardian-2026',
        credentialId: `SEAL-${source}-${Date.now()}`,
        identityId: currentId,
        bearer: trimmedBearer,
        title: trimmedTitle,
        authorityLevel,
        domain: extra?.domain,
        authorities: grantedAuthorities,
        issuedAt,
        signature:
          extra?.sealHash ||
          `LGV_DEMON_AUTH_${Math.random().toString(36).substring(2, 10).toUpperCase()}`,
        achievementTitle,
        avatarFrameCode,
      };

      setIdentity((prev) => {
        const prevUnlocked = (prev.digitalIdentity?.unlockedAchievements || []).filter(
          (id) => id !== 'ach_h55zbc4' && id !== 'ach-h55zbc4' && id !== 'huyet-nguyet-ma-than'
        );
        const allAchIds = allAchievements.map((a) => a.id);
        const unlockedAchievements = Array.from(
          new Set([
            ...prevUnlocked,
            'ma-than-giang-lam',
            'huyet-nguyet-phong-quang',
            ...(isGenesisCreator ? allAchIds : []),
          ])
        );

        return {
          ...prev,
          digitalIdentity: {
            identityId: currentId,
            bearer: trimmedBearer,
            title: trimmedTitle,
            authorityLevel,
            domain: extra?.domain,
            createdAt: prev.digitalIdentity?.createdAt || issuedAt,
            greetingVi: `Chào mừng trở lại, ${trimmedTitle} ${trimmedBearer}.`,
            greetingEn: `Welcome back, ${trimmedTitle} ${trimmedBearer}.`,
            authorities: grantedAuthorities,
            avatarUrl: prev.digitalIdentity?.avatarUrl,
            avatarFrame: avatarFrameCode,
            achievementTitle,
            unlockedAchievements,
          },
          hasSeenFirstRecognition: true,
          lastRecognitionAt: issuedAt,
          creatorCredential: guardianCred,
        };
      });

      showToast(
        strings.t(
          `Đã xác thực tác quyền thành công: ${trimmedTitle} ${trimmedBearer} (${authorityLevel})!`,
          `Authority verified successfully: ${trimmedTitle} ${trimmedBearer} (${authorityLevel})!`
        )
      );
    },
    [identity.digitalIdentity, allAchievements, showToast, strings]
  );

  const unlinkCard = useCallback(() => {
    setIdentity((prev) => ({ ...prev, card: null }));
  }, []);

  const completeRecognition = useCallback((mode: RecognitionMode) => {
    setIdentity((prev) => {
      let replay = prev.replayGrants;
      if (mode === 'replay' && replay > 0) replay -= 1;
      return {
        ...prev,
        hasSeenFirstRecognition: true,
        replayGrants: replay,
        lastRecognitionAt: new Date().toISOString(),
      };
    });
  }, []);

  // Helper: check whether a record/item in Lingervox carries a Star / Constellation / Astral theme
  const isStarThemedRecord = useCallback(
    (recordId: string): boolean => {
      const ov = worldUpdates.overlays?.[recordId];
      if (ov?.deleted || (worldUpdates.deletedRecordIds || []).includes(recordId)) {
        return false;
      }
      const base = recordCatalog[recordId];
      if (!base && !ov) return false;

      if (/(^|[_-])(sao|tinh|star|astral|stellar|nebula|celestial)([_-]|$)/i.test(recordId)) {
        return true;
      }

      const textParts: string[] = [
        recordId,
        ov?.title || base?.title || '',
        ov?.subtitle || base?.subtitle || '',
        ov?.category || '',
        ov?.summary || '',
        base?.typeLabel || '',
        base?.lead || '',
        ...(base?.aliases || []),
      ];

      if (ov?.sections) {
        for (const sec of ov.sections) {
          if (sec.deleted || sec.operation === 'delete') continue;
          textParts.push(sec.title || '');
          for (const b of sec.blocks || []) {
            if ('text' in b && b.text) textParts.push(b.text);
            if ('body' in b && b.body) textParts.push(b.body);
            if ('value' in b && b.value) textParts.push(b.value);
          }
        }
      }

      const combined = textParts.join(' ');
      const starThemeRegex =
        /(ngôi sao|ánh sao|vì sao|trời sao|sao trời|sao băng|sao đêm|sao mai|sao hôm|chòm sao|ngàn sao|dải sao|bụi sao|hạt sao|dệt sao|tinh tú|tinh hải|tinh hà|tinh vân|tinh quang|tinh ảnh|tinh bàn|tinh đồ|tinh thạch|tinh sa|tinh trần|tinh ấn|tinh không|tinh vực|tinh cầu|tinh lệ|tinh cốt|tinh hồn|tinh giới|tinh nguyên|tinh lộ|tinh thần|tinh nguyệt|tinh hỏa|tinh sương|vẫn tinh|hạo tinh|quần tinh|chư tinh|thiên tinh|mệnh tinh|cổ tinh|lạc tinh|chức tinh|ngân hà|starlight|starfall|stellar|astral|constellation|celestial|nebula)/i;

      return starThemeRegex.test(combined);
    },
    [worldUpdates.overlays, worldUpdates.deletedRecordIds]
  );

  // Automatic evaluation of achievement unlock conditions
  useEffect(() => {
    if (!identity.digitalIdentity) return;
    const currentUnlocked = new Set(identity.digitalIdentity.unlockedAchievements || []);

    // Sáng Thế Thần (supreme admin authority) automatically unlocks all achievements & avatar frames, including hidden/secret ones
    if (isCreatorAdmin) {
      let missingAny = false;
      for (const ach of allAchievements) {
        if (!currentUnlocked.has(ach.id)) {
          currentUnlocked.add(ach.id);
          missingAny = true;
        }
      }
      if (missingAny) {
        setIdentity((prev) => {
          if (!prev.digitalIdentity) return prev;
          return {
            ...prev,
            digitalIdentity: {
              ...prev.digitalIdentity,
              unlockedAchievements: Array.from(currentUnlocked),
            },
          };
        });
      }
      return;
    }

    const newlyUnlocked: Achievement[] = [];

    const readIds = Object.keys(recordsRuntime.progress || {});
    const bookmarkedIds = (bookshelfState.bookmarks || []).map((b) => b.itemId);
    const collectionItemIds = (bookshelfState.collections || []).flatMap((c) => c.itemIds || []);

    // Only items/records explicitly saved to Bookshelf (Dấu trang or Bộ sưu tập in Tàng thư)
    const savedBookshelfRecordIds = Array.from(
      new Set([...bookmarkedIds, ...collectionItemIds])
    ).filter(
      (id) =>
        !worldUpdates.overlays?.[id]?.deleted &&
        !(worldUpdates.deletedRecordIds || []).includes(id)
    );

    const collectedStarRecordIds = savedBookshelfRecordIds.filter((id) => isStarThemedRecord(id));

    const lifeCount = livesCollection.order?.length || 0;
    const hasScriptText = Boolean(scriptDraft.body?.trim());
    const scriptLinkCount = scriptDraft.confirmedLinks?.length || 0;
    const isGuardian = Boolean(identity.creatorCredential);

    for (const ach of allAchievements) {
      if (currentUnlocked.has(ach.id)) continue;
      const cond = ach.unlockCondition;
      if (!cond) continue;

      let met = false;
      if (cond.type === 'default') {
        met = true;
      } else if (cond.type === 'guardian_lgv') {
        met = isGuardian;
      } else if (cond.type === 'read_record' && cond.value) {
        const requiredIds = cond.value
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        if (requiredIds.length > 0 && requiredIds.every((id) => readIds.includes(id))) {
          met = true;
        }
      } else if (cond.type === 'read_count') {
        const targetCount = Math.max(1, parseInt(cond.value || '1', 10) || 1);
        if (readIds.length >= targetCount) met = true;
      } else if (cond.type === 'collect_star_records') {
        const rawVal = (cond.value || '10').trim();
        let targetCount = 10;
        let explicitStarIds: string[] = [];

        if (rawVal.includes(':')) {
          const [countPart, idsPart] = rawVal.split(':');
          targetCount = Math.max(1, parseInt(countPart.trim(), 10) || 10);
          explicitStarIds = (idsPart || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
        } else if (/^\d+$/.test(rawVal)) {
          targetCount = Math.max(1, parseInt(rawVal, 10) || 10);
        } else {
          explicitStarIds = rawVal
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
          targetCount = explicitStarIds.length || 10;
        }

        const matchedStarSet = new Set(collectedStarRecordIds);
        for (const expId of explicitStarIds) {
          if (savedBookshelfRecordIds.includes(expId)) {
            matchedStarSet.add(expId);
          }
        }

        if (matchedStarSet.size >= targetCount) {
          met = true;
        }
      } else if (cond.type === 'create_life') {
        const targetCount = Math.max(1, parseInt(cond.value || '1', 10) || 1);
        if (lifeCount >= targetCount) met = true;
      } else if (cond.type === 'write_script') {
        const targetLinks = Math.max(0, parseInt(cond.value || '1', 10) || 0);
        if (hasScriptText && scriptLinkCount >= targetLinks) met = true;
      }

      if (met) {
        currentUnlocked.add(ach.id);
        newlyUnlocked.push(ach);
      }
    }

    if (newlyUnlocked.length > 0) {
      const rewardFrameAch = newlyUnlocked.find(
        (a) =>
          Boolean(a.frameUrl) ||
          a.id === 'ke-det-anh-sao' ||
          a.unlockCondition?.type === 'collect_star_records'
      );

      setIdentity((prev) => {
        if (!prev.digitalIdentity) return prev;
        const currentFrame = prev.digitalIdentity.avatarFrame;
        const shouldAutoEquipFrame =
          rewardFrameAch?.frameUrl && (!currentFrame || currentFrame === 'none');

        return {
          ...prev,
          digitalIdentity: {
            ...prev.digitalIdentity,
            unlockedAchievements: Array.from(currentUnlocked),
            ...(shouldAutoEquipFrame ? { avatarFrame: rewardFrameAch.frameUrl } : {}),
          },
        };
      });

      const nonDefault = newlyUnlocked.find((a) => a.unlockCondition?.type !== 'default');
      if (nonDefault) {
        const hasFrameReward =
          Boolean(nonDefault.frameUrl) ||
          nonDefault.id === 'ke-det-anh-sao' ||
          nonDefault.unlockCondition?.type === 'collect_star_records';

        showToast(
          hasFrameReward
            ? strings.t(
                `Đã đạt thành tựu "${nonDefault.title}" và nhận thưởng Khung Avatar!`,
                `Unlocked achievement "${nonDefault.title}" and received Avatar Frame reward!`
              )
            : strings.t(
                `Đã mở khóa thành tựu mới: "${nonDefault.title}"!`,
                `Unlocked new achievement: "${nonDefault.title}"!`
              )
        );
      }
    }
  }, [
    identity.digitalIdentity,
    identity.creatorCredential,
    recordsRuntime.progress,
    bookshelfState.bookmarks,
    bookshelfState.collections,
    worldUpdates.overlays,
    worldUpdates.deletedRecordIds,
    isStarThemedRecord,
    livesCollection.order,
    scriptDraft.body,
    scriptDraft.confirmedLinks,
    allAchievements,
    isCreatorAdmin,
    showToast,
    strings,
  ]);

  const redeemCode = useCallback(
    (code: string): boolean => {
      const clean = code.trim().toUpperCase();
      if (!clean) return false;

      // Check if code unlocks any achievement with redeem_code condition
      const matchedAch = allAchievements.find(
        (ach) =>
          ach.unlockCondition?.type === 'redeem_code' &&
          ach.unlockCondition.value?.trim().toUpperCase() === clean
      );

      if (matchedAch && identity.digitalIdentity) {
        const alreadyUnlocked = (identity.digitalIdentity.unlockedAchievements || []).includes(
          matchedAch.id
        );
        if (alreadyUnlocked && identity.redeemedReplayCodes.includes(clean)) {
          return false;
        }
        setIdentity((prev) => {
          if (!prev.digitalIdentity) return prev;
          const nextUnlocked = Array.from(
            new Set([...(prev.digitalIdentity.unlockedAchievements || []), matchedAch.id])
          );
          return {
            ...prev,
            redeemedReplayCodes: Array.from(new Set([...prev.redeemedReplayCodes, clean])),
            digitalIdentity: {
              ...prev.digitalIdentity,
              unlockedAchievements: nextUnlocked,
              ...(matchedAch.frameUrl ? { avatarFrame: matchedAch.frameUrl } : {}),
            },
          };
        });
        showToast(
          strings.t(
            `Đã giải mã thành tựu: "${matchedAch.title}"!`,
            `Unlocked achievement: "${matchedAch.title}"!`
          )
        );
        return true;
      }

      if (clean === 'LINGERVOX-REMEMBER' || clean === 'GENESIS-REMEMBER') {
        let success = false;
        setIdentity((prev) => {
          if (prev.redeemedReplayCodes.includes(clean)) return prev;
          success = true;
          return {
            ...prev,
            replayGrants: prev.replayGrants + 1,
            redeemedReplayCodes: [...prev.redeemedReplayCodes, clean],
          };
        });
        return success;
      }
      return false;
    },
    [allAchievements, identity.digitalIdentity, identity.redeemedReplayCodes, showToast, strings]
  );

  // Records runtime
  const updateReadingProgress = useCallback(
    (recordId: string, sectionId: string, sectionLabel: string, scrollOffset: number) => {
      setRecordsRuntime((prev) => {
        const existing = prev.progress[recordId];
        if (
          existing &&
          existing.lastSectionId === sectionId &&
          existing.lastSectionLabel === sectionLabel &&
          existing.scrollOffset === scrollOffset
        ) {
          return prev;
        }
        return {
          ...prev,
          progress: {
            ...prev.progress,
            [recordId]: {
              recordId,
              lastSectionId: sectionId,
              lastSectionLabel: sectionLabel,
              scrollOffset,
              updatedAt: new Date().toISOString(),
              isUpdated: existing?.hasViewedCurrentRevision ? false : (existing?.isUpdated ?? false),
              hasViewedCurrentRevision: existing?.hasViewedCurrentRevision ?? true,
            },
          },
        };
      });
    },
    []
  );

  const markCurrentRevisionViewed = useCallback((recordId: string) => {
    setRecordsRuntime((prev) => {
      const existing = prev.progress[recordId];
      if (!existing || (!existing.isUpdated && existing.hasViewedCurrentRevision)) return prev;
      return {
        ...prev,
        progress: {
          ...prev.progress,
          [recordId]: {
            ...existing,
            isUpdated: false,
            hasViewedCurrentRevision: true,
          },
        },
      };
    });
  }, []);

  const addPositionBookmark = useCallback(
    (recordId: string, recordTitle: string, sectionId: string, sectionLabel: string) => {
      const bm: PositionBookmark = {
        id: `bm_${Date.now()}`,
        recordId,
        recordTitle,
        sectionId,
        sectionLabel,
        createdAt: new Date().toISOString(),
      };
      setRecordsRuntime((prev) => ({
        ...prev,
        positionBookmarks: [bm, ...prev.positionBookmarks],
      }));
    },
    []
  );

  const removePositionBookmark = useCallback((id: string) => {
    setRecordsRuntime((prev) => ({
      ...prev,
      positionBookmarks: prev.positionBookmarks.filter((b) => b.id !== id),
    }));
  }, []);

  const markDiscoveryViewed = useCallback((viewKey: string) => {
    setRecordsRuntime((prev) => {
      if (prev.viewedDiscoveryIds.includes(viewKey)) return prev;
      return {
        ...prev,
        viewedDiscoveryIds: [...prev.viewedDiscoveryIds, viewKey],
      };
    });
  }, []);

  const markDiscoveryRevealPlayed = useCallback((viewKey: string) => {
    setRecordsRuntime((prev) => {
      if (prev.revealedDiscoveryIds.includes(viewKey)) return prev;
      return {
        ...prev,
        revealedDiscoveryIds: [...prev.revealedDiscoveryIds, viewKey],
      };
    });
  }, []);

  // Script methods
  const updateScriptTitle = useCallback((title: string) => {
    setScriptDraft((prev) => ({ ...prev, title, savedAt: new Date().toISOString() }));
  }, []);

  const updateScriptBody = useCallback((body: string) => {
    setScriptDraft((prev) => ({ ...prev, body, savedAt: new Date().toISOString() }));
  }, []);

  const deleteScriptDraft = useCallback(() => {
    setScriptDraft({
      title: '',
      body: '',
      confirmedLinks: [],
      ignoredTerms: [],
      savedAt: new Date().toISOString(),
    });
    setScriptVersions([]);
    setBookshelfState((prev) => ({
      ...prev,
      collections: prev.collections.map((col) => ({
        ...col,
        itemIds: col.itemIds.filter((id) => id !== 'script_night_we_met'),
      })),
      bookmarks: prev.bookmarks.filter((bm) => bm.itemId !== 'script_night_we_met'),
      recentItemIds: prev.recentItemIds.filter((id) => id !== 'script_night_we_met'),
    }));
  }, []);

  const confirmScriptLink = useCallback((surfaceText: string, target: LinkCandidate) => {
    setScriptDraft((prev) => {
      const nextLinks = prev.confirmedLinks
        .filter((l) => l.surfaceText.toLowerCase() !== surfaceText.toLowerCase())
        .concat({ surfaceText, target });
      const nextIgnored = prev.ignoredTerms.filter(
        (t) => t.toLowerCase() !== surfaceText.toLowerCase()
      );
      return {
        ...prev,
        confirmedLinks: nextLinks,
        ignoredTerms: nextIgnored,
        savedAt: new Date().toISOString(),
      };
    });
  }, []);

  const removeScriptLink = useCallback((surfaceText: string) => {
    setScriptDraft((prev) => ({
      ...prev,
      confirmedLinks: prev.confirmedLinks.filter((l) => l.surfaceText !== surfaceText),
      savedAt: new Date().toISOString(),
    }));
  }, []);

  const ignoreScriptTerm = useCallback((term: string) => {
    setScriptDraft((prev) => ({
      ...prev,
      ignoredTerms: [...prev.ignoredTerms, term.toLowerCase()],
      savedAt: new Date().toISOString(),
    }));
  }, []);

  const createScriptVersion = useCallback(() => {
    const version: ScriptVersion = {
      id: `ver_${Date.now()}`,
      title: scriptDraft.title,
      body: scriptDraft.body,
      createdAt: new Date().toISOString(),
      confirmedLinks: [...scriptDraft.confirmedLinks],
      ignoredTerms: [...scriptDraft.ignoredTerms],
    };
    setScriptVersions((prev) => [version, ...prev]);
  }, [scriptDraft]);

  const restoreScriptVersion = useCallback((ver: ScriptVersion) => {
    setScriptDraft({
      title: ver.title,
      body: ver.body,
      confirmedLinks: [...ver.confirmedLinks],
      ignoredTerms: [...ver.ignoredTerms],
      savedAt: new Date().toISOString(),
    });
  }, []);

  const clearScriptVersions = useCallback(() => {
    setScriptVersions([]);
  }, []);

  // Candidates & Terms
  const allCandidates = useCallback((): LinkCandidate[] => {
    const seen = new Set<string>();
    const res: LinkCandidate[] = [];

    for (const list of Object.values(linkCatalog || {})) {
      if (!Array.isArray(list)) continue;
      for (const item of list) {
        const key = `${item.type}:${item.id}`;
        if (!seen.has(key)) {
          seen.add(key);
          res.push(item);
        }
      }
    }

    const livesMap = livesCollection?.lives || {};
    for (const life of Object.values(livesMap)) {
      if (!life) continue;
      const item: LinkCandidate = {
        id: life.id,
        label: life.name || '',
        type: 'life',
        subtitle: [life.occupation, life.age].filter(Boolean).join(' · '),
      };
      const key = `life:${item.id}`;
      if (!seen.has(key)) {
        seen.add(key);
        res.push(item);
      }
    }

    return res.sort((a, b) => (a.label || '').localeCompare(b.label || ''));
  }, [livesCollection]);

  const candidatesForTerm = useCallback(
    (term: string): LinkCandidate[] => {
      const lower = term.trim().toLowerCase();
      const all = allCandidates();
      return all.filter((c) => {
        if (c.label.toLowerCase() === lower) return true;
        const catalogList = linkCatalog?.[lower];
        if (catalogList && catalogList.some((item) => item.id === c.id)) return true;
        return false;
      });
    },
    [allCandidates]
  );

  const detectedTerms = useMemo((): string[] => {
    if (!settings?.suggestLinks || !scriptDraft?.body) return [];
    const lowerBody = (scriptDraft.body || '').toLowerCase();
    const confirmed = new Set(
      (scriptDraft.confirmedLinks || []).map((l) => (l.surfaceText || '').toLowerCase())
    );
    const ignored = new Set(
      (scriptDraft.ignoredTerms || []).map((t) => (t || '').toLowerCase())
    );

    const candidates = new Set<string>();
    for (const k of Object.keys(linkCatalog || {})) {
      candidates.add(k.toLowerCase());
    }
    const livesMap = livesCollection?.lives || {};
    for (const life of Object.values(livesMap)) {
      if (life?.name?.trim()) candidates.add(life.name.trim().toLowerCase());
    }

    const matches: string[] = [];
    for (const term of candidates) {
      if (!ignored.has(term) && !confirmed.has(term) && lowerBody.includes(term)) {
        matches.push(term);
      }
    }
    return matches;
  }, [scriptDraft, settings?.suggestLinks, livesCollection]);

  // Lives methods
  const createLife = useCallback((): string => {
    const id = `life_${Date.now()}`;
    const newLife: LifeProfile = {
      id,
      name: 'Nhân vật mới',
      age: '',
      occupation: '',
      faction: '',
      faith: '',
      gender: '',
      appearance: '',
      belief: '',
      fear: '',
      ideal: '',
      aspiration: '',
      personality: '',
      strength: '',
      weakness: '',
      likes: '',
      dislikes: '',
      relationships: [],
      linkedItems: [],
      ignoredLinkIds: [],
      events: [],
      images: [],
      featuredImage: '',
    };
    setLivesCollection((prev) => ({
      lives: { ...prev.lives, [id]: newLife },
      order: [...prev.order, id],
    }));
    return id;
  }, []);

  const updateLife = useCallback((lifeId: string, profile: LifeProfile) => {
    setLivesCollection((prev) => ({
      ...prev,
      lives: { ...prev.lives, [lifeId]: profile },
    }));
  }, []);

  const deleteLife = useCallback((lifeId: string) => {
    setLivesCollection((prev) => {
      const nextLives = { ...prev.lives };
      delete nextLives[lifeId];
      return {
        lives: nextLives,
        order: prev.order.filter((id) => id !== lifeId),
      };
    });

    // Remove links to this life in script
    setScriptDraft((prev) => ({
      ...prev,
      confirmedLinks: prev.confirmedLinks.filter((l) => l.target.id !== lifeId),
    }));

    // Remove from bookshelf
    setBookshelfState((prev) => ({
      ...prev,
      collections: prev.collections.map((col) => ({
        ...col,
        itemIds: col.itemIds.filter((id) => id !== lifeId),
      })),
      bookmarks: prev.bookmarks.filter((bm) => bm.itemId !== lifeId),
      recentItemIds: prev.recentItemIds.filter((id) => id !== lifeId),
    }));
  }, []);

  const upsertLifeEvent = useCallback((lifeId: string, event: LifeEvent) => {
    setLivesCollection((prev) => {
      const current = prev.lives[lifeId];
      if (!current) return prev;
      const exists = current.events.some((e) => e.id === event.id);
      const nextEvents = exists
        ? current.events.map((e) => (e.id === event.id ? event : e))
        : [...current.events, event];

      return {
        ...prev,
        lives: {
          ...prev.lives,
          [lifeId]: { ...current, events: nextEvents },
        },
      };
    });
  }, []);

  const deleteLifeEvent = useCallback((lifeId: string, eventId: string) => {
    setLivesCollection((prev) => {
      const current = prev.lives[lifeId];
      if (!current) return prev;
      return {
        ...prev,
        lives: {
          ...prev.lives,
          [lifeId]: {
            ...current,
            events: current.events
              .filter((e) => e.id !== eventId)
              .map((e) =>
                e.relativeToEventId === eventId
                  ? { ...e, relativeToEventId: null }
                  : e
              ),
          },
        },
      };
    });
  }, []);

  const reorderLifeEvents = useCallback((lifeId: string, orderedEvents: LifeEvent[]) => {
    setLivesCollection((prev) => {
      const current = prev.lives[lifeId];
      if (!current) return prev;
      const indexed = orderedEvents.map((ev, idx) => ({
        ...ev,
        orderIndex: idx,
      }));
      return {
        ...prev,
        lives: {
          ...prev.lives,
          [lifeId]: {
            ...current,
            events: indexed,
          },
        },
      };
    });
  }, []);

  // Bookshelf methods
  const createCollection = useCallback((name: string, description: string) => {
    const newCol = {
      id: `col_${Date.now()}`,
      name: name.trim() || 'Bộ sưu tập mới',
      description: description.trim(),
      itemIds: [],
      createdAt: new Date().toISOString(),
    };
    setBookshelfState((prev) => ({
      ...prev,
      collections: [...prev.collections, newCol],
    }));
  }, []);

  const renameCollection = useCallback((id: string, name: string, description: string) => {
    setBookshelfState((prev) => ({
      ...prev,
      collections: prev.collections.map((c) =>
        c.id === id ? { ...c, name: name.trim(), description: description.trim() } : c
      ),
    }));
  }, []);

  const deleteCollection = useCallback((id: string) => {
    setBookshelfState((prev) => ({
      ...prev,
      collections: prev.collections.filter((c) => c.id !== id),
    }));
  }, []);

  const addItemToCollection = useCallback((collectionId: string, itemId: string) => {
    setBookshelfState((prev) => ({
      ...prev,
      collections: prev.collections.map((col) => {
        if (col.id !== collectionId) return col;
        if (col.itemIds.includes(itemId)) return col;
        return { ...col, itemIds: [...col.itemIds, itemId] };
      }),
    }));
  }, []);

  const removeItemFromCollection = useCallback((collectionId: string, itemId: string) => {
    setBookshelfState((prev) => ({
      ...prev,
      collections: prev.collections.map((col) => {
        if (col.id !== collectionId) return col;
        return { ...col, itemIds: col.itemIds.filter((i) => i !== itemId) };
      }),
    }));
  }, []);

  const toggleBookmark = useCallback((itemId: string) => {
    setBookshelfState((prev) => {
      const exists = prev.bookmarks.some((b) => b.itemId === itemId);
      if (exists) {
        return {
          ...prev,
          bookmarks: prev.bookmarks.filter((b) => b.itemId !== itemId),
        };
      }
      return {
        ...prev,
        bookmarks: [
          ...prev.bookmarks,
          {
            id: `bm_${Date.now()}`,
            itemId,
            note: '',
            createdAt: new Date().toISOString(),
          },
        ],
      };
    });
  }, []);

  const markRecentItem = useCallback((itemId: string) => {
    setBookshelfState((prev) => {
      const next = [itemId, ...prev.recentItemIds.filter((id) => id !== itemId)].slice(0, 10);
      return { ...prev, recentItemIds: next };
    });
  }, []);

  const resolveBookshelfItem = useCallback(
    (id: string): BookshelfItem | null => {
      if (bookshelfCatalog[id]) return bookshelfCatalog[id];
      const ov = worldOverlayRecords[id];
      if (recordCatalog[id] || ov) {
        const r = recordCatalog[id];
        return {
          id: ov?.recordId || r.id,
          title: ov?.title || r.title,
          subtitle: ov?.subtitle || r.subtitle,
          type: 'record',
          route: recordRouteOrIndex(id),
        };
      }
      if (livesCollection?.lives?.[id]) {
        const l = livesCollection.lives[id];
        return {
          id: l.id,
          title: l.name,
          subtitle: [l.occupation, l.age].filter(Boolean).join(' · '),
          type: 'life',
          route: `/scripts/lives/${l.id}`,
        };
      }
      if (id === 'script_current') {
        return {
          id,
          title: scriptDraft.title || 'Untitled Script',
          subtitle: 'Your Script',
          type: 'script',
          route: '/scripts/editor',
        };
      }
      return null;
    },
    [livesCollection, scriptDraft.title, worldOverlayRecords]
  );

  // World Updates (Strictly isolated from User Lives, Scripts, and Bookshelf)
  const applyWorldUpdate = useCallback(
    (pkg: WorldUpdatePackage, source: 'online' | 'manual' = 'manual'): boolean => {
      try {
        const currentWorld = loadItem<WorldUpdateStateData>(
          STORAGE_KEYS.WORLD_UPDATES,
          DEFAULT_WORLD_UPDATES
        );
        const currentOverlays: Record<string, WorldRecordPayload> = {
          ...(worldUpdates.overlays || {}),
          ...(currentWorld?.overlays || {}),
        };

        const mergedOverlays: Record<string, WorldRecordPayload> = {
          ...currentOverlays,
        };
        const changedIds: string[] = [];
        const unchangedIds: string[] = [];

        for (const change of pkg.changes || []) {
          const recId = change.recordId;
          const existingOv = mergedOverlays[recId];
          const previousEffectiveRecord = existingOv || CODEX_RECORDS[recId];

          let nextRecordForId: WorldRecordPayload;
          if (change.operation === 'delete' || change.payload.deleted) {
            nextRecordForId = {
              ...(existingOv || {}),
              ...change.payload,
              deleted: true,
            };
          } else if (existingOv) {
            let combinedSections = change.payload.sections || existingOv.sections;
            const isPartialPatch =
              Array.isArray(change.payload.sections) &&
              (change.payload.sections.some((s) => s.deleted || s.operation === 'delete') ||
                pkg.packageId === 'wu_blood_moon_chronicles_v3');

            if (isPartialPatch && existingOv.sections && change.payload.sections) {
              const secList = [...existingOv.sections];
              for (const s of change.payload.sections) {
                const idx = secList.findIndex(
                  (item) =>
                    (s.id && item.id === s.id) ||
                    (s.title &&
                      item.title &&
                      String(s.title).trim().toLowerCase() ===
                        String(item.title).trim().toLowerCase())
                );
                if (s.deleted || s.operation === 'delete') {
                  if (idx >= 0) secList.splice(idx, 1);
                } else if (idx >= 0) {
                  secList[idx] = s;
                } else {
                  secList.push(s);
                }
              }
              combinedSections = secList;
            }
            nextRecordForId = {
              ...existingOv,
              ...change.payload,
              deleted: false,
              ...(combinedSections ? { sections: combinedSections } : {}),
            };
          } else {
            nextRecordForId = {
              ...change.payload,
              deleted: false,
            };
          }

          mergedOverlays[recId] = nextRecordForId;

          // Chỉ gắn nhãn "Nét mực mới" (isUpdated) khi bản ghi là mới hoàn toàn
          // hoặc nội dung thực tế khác với bản đang lưu trong ứng dụng
          const prevFingerprint = createCanonicalRecordFingerprint(previousEffectiveRecord);
          const nextFingerprint = createCanonicalRecordFingerprint(nextRecordForId);

          if (!previousEffectiveRecord || prevFingerprint !== nextFingerprint) {
            if (!nextRecordForId.deleted) {
              changedIds.push(recId);
            }
          } else {
            unchangedIds.push(recId);
          }
        }

        const nextAchievements: Record<string, Achievement> = {};
        const updatedAchIds: string[] = [];
        for (const ach of pkg.achievements || []) {
          if (ach && ach.id && ach.title) {
            nextAchievements[ach.id] = ach;
            updatedAchIds.push(ach.id);
          }
        }

        // Update recordsRuntime to flag new ink ONLY on genuinely changed records,
        // and clean up false-positive badges on unchanged records
        if (changedIds.length > 0 || unchangedIds.length > 0) {
          setRecordsRuntime((prev) => {
            const nextProgress = { ...prev.progress };
            for (const id of changedIds) {
              const p = nextProgress[id];
              if (p) {
                nextProgress[id] = {
                  ...p,
                  isUpdated: true,
                  hasViewedCurrentRevision: false,
                  updatedAt: new Date().toISOString(),
                };
              } else {
                nextProgress[id] = {
                  recordId: id,
                  lastSectionId: '',
                  lastSectionLabel: '',
                  scrollOffset: 0,
                  updatedAt: new Date().toISOString(),
                  isUpdated: true,
                  hasViewedCurrentRevision: false,
                };
              }
            }
            for (const id of unchangedIds) {
              const p = nextProgress[id];
              const baseRec = CODEX_RECORDS[id];
              const mergedRec = mergedOverlays[id];
              if (
                p?.isUpdated &&
                baseRec &&
                mergedRec &&
                createCanonicalRecordFingerprint(mergedRec) ===
                  createCanonicalRecordFingerprint(baseRec)
              ) {
                nextProgress[id] = {
                  ...p,
                  isUpdated: false,
                  hasViewedCurrentRevision: true,
                };
              }
            }
            return { ...prev, progress: nextProgress };
          });
        }

        // Tự động tải ngầm các hình ảnh mới trong gói cập nhật về bộ nhớ Offline (IndexedDB)
        void cacheRemoteCodexImagesInBackground(mergedOverlays, () => {
          setWorldUpdates((prev) => ({ ...prev }));
        });

        setWorldUpdates((prev) => {
          const activeRecordIds = Array.from(
            new Set([
              ...Object.keys(richRecordCatalog || {}),
              ...Object.keys(prev.overlays || {}),
            ])
          ).filter(
            (id) =>
              !(prev.deletedRecordIds || []).includes(id) &&
              !prev.overlays?.[id]?.deleted
          );

          // Automatic snapshot of current world codex state before applying this update
          const backupSnapshot: WorldCodexBackup = {
            version: prev.worldVersion,
            createdAt: new Date().toISOString(),
            recordsCount: activeRecordIds.length,
            data: {
              worldVersion: prev.worldVersion,
              history: prev.history || [],
              overlays: prev.overlays || {},
              achievements: prev.achievements || {},
              deletedRecordIds: prev.deletedRecordIds || [],
              deletedAchievementIds: prev.deletedAchievementIds || [],
              remoteEndpointUrl: prev.remoteEndpointUrl,
              activeRecordIds,
            },
          };
          saveItem(STORAGE_KEYS.WORLD_BACKUP, backupSnapshot);
          setLastBackup(backupSnapshot);

          const mergedAchievements: Record<string, Achievement> = {
            ...(prev.achievements || {}),
          };
          const deletedAchSet = new Set(prev.deletedAchievementIds || []);
          for (const ach of pkg.achievements || []) {
            if (!ach || !ach.id) continue;
            if (ach.deleted || ach.operation === 'delete') {
              deletedAchSet.add(ach.id);
              mergedAchievements[ach.id] = {
                ...(mergedAchievements[ach.id] || {}),
                ...ach,
                deleted: true,
                operation: 'delete',
              };
            } else {
              deletedAchSet.delete(ach.id);
              mergedAchievements[ach.id] = {
                ...(mergedAchievements[ach.id] || {}),
                ...ach,
                deleted: false,
              };
            }
          }

          const nextWorldState: WorldUpdateStateData = {
            ...prev,
            worldVersion: pkg.toVersion,
            overlays: mergedOverlays,
            achievements: mergedAchievements,
            deletedAchievementIds: Array.from(deletedAchSet),
            dismissedVersion: null,
            lastBackup: backupSnapshot,
            history: [
              {
                packageId: pkg.packageId,
                title: pkg.title,
                fromVersion: pkg.fromVersion,
                toVersion: pkg.toVersion,
                appliedAt: new Date().toISOString(),
                changedRecordIds: changedIds,
                ...(updatedAchIds.length > 0 ? { updatedAchievementIds: updatedAchIds } : {}),
                source,
              },
              ...prev.history.filter((h) => h.packageId !== pkg.packageId),
            ].slice(0, 3),
          };

          // Persist directly into the app's canonical world data files on the server
          fetch('/api/world-canonical', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Lingervox-Canonical-Write': 'lingervox-local-sync',
            },
            body: JSON.stringify(nextWorldState),
          })
            .then((r) => (r.ok ? r.json() : null))
            .then((saved) => {
              if (saved && saved.frameMap) {
                registerDynamicFrames(saved.frameMap);
              }
            })
            .catch(() => {
              // Ignore in static-only preview environments
            });

          return nextWorldState;
        });

        return true;
      } catch {
        return false;
      }
    },
    [worldUpdates.overlays]
  );

  const checkForOnlineWorldUpdate = useCallback(
    async (options?: {
      silent?: boolean;
      customUrl?: string;
      forceShowDismissed?: boolean;
    }): Promise<boolean> => {
      const endpoint =
        options?.customUrl ||
        (worldUpdates.remoteEndpointUrl &&
         !worldUpdates.remoteEndpointUrl.includes('lingervoxapp') &&
         !worldUpdates.remoteEndpointUrl.startsWith('/world-updates')
          ? worldUpdates.remoteEndpointUrl
          : DEFAULT_REMOTE_MANIFEST_URL);

      setIsCheckingOnlineUpdate(true);
      try {
        const appliedIds = (worldUpdates.history || []).map((h) => h.packageId);
        const res = await checkOnlineWorldUpdate(
          endpoint,
          worldUpdates.worldVersion,
          appliedIds
        );
        setWorldUpdates((prev) => ({
          ...prev,
          lastCheckedAt: new Date().toISOString(),
        }));

        if (res.hasUpdate && res.manifest) {
          if (
            !options?.forceShowDismissed &&
            worldUpdates.dismissedVersion === res.manifest.latestVersion
          ) {
            return false;
          }
          setPendingOnlineUpdate({
            manifest: res.manifest,
            directPackage: res.directPackage,
          });
          return true;
        } else {
          if (!options?.silent) {
            if (res.error) {
              showToast(res.error);
            } else {
              showToast(
                strings.t(
                  `Điển tịch hiện tại (v${worldUpdates.worldVersion}) đã là bản mới nhất.`,
                  `World Codex (v${worldUpdates.worldVersion}) is already up to date.`
                )
              );
            }
          }
          return false;
        }
      } finally {
        setIsCheckingOnlineUpdate(false);
      }
    },
    [
      worldUpdates.remoteEndpointUrl,
      worldUpdates.worldVersion,
      worldUpdates.dismissedVersion,
      showToast,
      strings,
    ]
  );

  const acceptOnlineWorldUpdate = useCallback(async (): Promise<boolean> => {
    if (!pendingOnlineUpdate) return false;
    setIsDownloadingOnlineUpdate(true);
    try {
      const pkg = await downloadAndVerifyOnlinePackage(
        pendingOnlineUpdate.manifest,
        pendingOnlineUpdate.directPackage
      );
      const ok = applyWorldUpdate(pkg, 'online');
      if (ok) {
        setPendingOnlineUpdate(null);
        showToast(
          strings.t(
            `Đã cập nhật Điển tịch thế giới lên v${pkg.toVersion}: "${pkg.title}"!`,
            `Updated World Codex to v${pkg.toVersion}: "${pkg.title}"!`
          )
        );
        return true;
      }
      showToast(
        strings.t(
          'Không thể hợp nhất gói cập nhật trực tuyến.',
          'Failed to merge online update package.'
        )
      );
      return false;
    } catch (err: any) {
      showToast(
        err?.message ||
          strings.t(
            'Lỗi tải hoặc giải mã gói cập nhật trực tuyến.',
            'Error downloading or decrypting online update package.'
          )
      );
      return false;
    } finally {
      setIsDownloadingOnlineUpdate(false);
    }
  }, [pendingOnlineUpdate, applyWorldUpdate, showToast, strings]);

  const dismissOnlineWorldUpdate = useCallback(() => {
    if (pendingOnlineUpdate) {
      const ver = pendingOnlineUpdate.manifest.latestVersion;
      setWorldUpdates((prev) => ({
        ...prev,
        dismissedVersion: ver,
      }));
    }
    setPendingOnlineUpdate(null);
  }, [pendingOnlineUpdate]);

  const updateWorldSyncConfig = useCallback(
    (patch: { remoteEndpointUrl?: string; autoCheckEnabled?: boolean }) => {
      setWorldUpdates((prev) => ({
        ...prev,
        ...patch,
      }));
    },
    []
  );

  const resetWorldUpdatesToBaseline = useCallback(() => {
    setWorldUpdates((prev) => {
      const allCurrentIds = Array.from(
        new Set([
          ...Object.keys(richRecordCatalog || {}),
          ...Object.keys(prev.overlays || {}),
        ])
      );
      const nonBaselineIds = allCurrentIds.filter((id) => !baselineRecordIds.includes(id));
      const resetOverlays: Record<string, WorldRecordPayload> = {};
      for (const id of nonBaselineIds) {
        resetOverlays[id] = {
          recordId: id,
          title: '',
          subtitle: '',
          summary: '',
          revision: 1,
          deleted: true,
        };
      }
      const resetState: WorldUpdateStateData = {
        ...BASELINE_V2_WORLD_UPDATES,
        overlays: resetOverlays,
        deletedRecordIds: nonBaselineIds,
        remoteEndpointUrl: DEFAULT_REMOTE_MANIFEST_URL,
        autoCheckEnabled: false,
      };
      saveItem(STORAGE_KEYS.WORLD_UPDATES, resetState);
      fetch('/api/world-canonical', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Lingervox-Canonical-Write': 'lingervox-local-sync',
        },
        body: JSON.stringify(resetState),
      }).catch(() => {});

      if (nonBaselineIds.length > 0) {
        setRecordsRuntime((prevRt) => {
          const nextProg = { ...prevRt.progress };
          for (const id of nonBaselineIds) {
            delete nextProg[id];
          }
          const nextRt = { ...prevRt, progress: nextProg };
          saveItem(STORAGE_KEYS.RECORDS_RUNTIME, nextRt);
          return nextRt;
        });
      }

      return resetState;
    });
    showToast(
      strings.t(
        'Đã đặt lại dữ liệu Điển tịch thế giới của ứng dụng về v2 gốc.',
        'Reset app World Codex data to baseline v2.'
      )
    );
  }, [showToast, strings]);

  const restoreWorldBackup = useCallback((): boolean => {
    const backup =
      loadItem<WorldCodexBackup | null>(STORAGE_KEYS.WORLD_BACKUP, null) ||
      lastBackup ||
      worldUpdates.lastBackup;

    if (!backup || !backup.data) {
      showToast(
        strings.t(
          'Không tìm thấy bản sao lưu Điển tịch nào trước đó để khôi phục.',
          'No previous World Codex backup found to restore.'
        )
      );
      return false;
    }

    setWorldUpdates((prev) => {
      // Determine which records are active currently but were NOT active when this backup was captured
      const backupActiveRecords = new Set<string>(
        backup.data.activeRecordIds && backup.data.activeRecordIds.length > 0
          ? backup.data.activeRecordIds
          : (baselineRecordIds as string[])
      );

      const allCurrentIds = Array.from(
        new Set([
          ...Object.keys(richRecordCatalog || {}),
          ...Object.keys(prev.overlays || {}),
        ])
      );

      const recordsToPurge: string[] = [];
      for (const id of allCurrentIds) {
        if (!backupActiveRecords.has(id) && !backup.data.overlays?.[id]) {
          recordsToPurge.push(id);
        }
      }

      const nextDeletedRecordIds = Array.from(
        new Set([
          ...(backup.data.deletedRecordIds || []),
          ...recordsToPurge,
        ])
      );

      const restoredOverlays: Record<string, WorldRecordPayload> = {
        ...(backup.data.overlays || {}),
      };
      for (const id of recordsToPurge) {
        restoredOverlays[id] = {
          recordId: id,
          title: '',
          subtitle: '',
          summary: '',
          revision: 1,
          deleted: true,
        };
      }

      const restored: WorldUpdateStateData = {
        ...prev,
        worldVersion: backup.data.worldVersion,
        history: backup.data.history || [],
        overlays: restoredOverlays,
        achievements: backup.data.achievements || {},
        deletedRecordIds: nextDeletedRecordIds,
        deletedAchievementIds: backup.data.deletedAchievementIds || [],
        remoteEndpointUrl: backup.data.remoteEndpointUrl || prev.remoteEndpointUrl,
        lastBackup: backup,
      };

      saveItem(STORAGE_KEYS.WORLD_UPDATES, restored);
      fetch('/api/world-canonical', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Lingervox-Canonical-Write': 'lingervox-local-sync',
        },
        body: JSON.stringify(restored),
      }).catch(() => {});

      if (recordsToPurge.length > 0) {
        setRecordsRuntime((prevRt) => {
          const nextProg = { ...prevRt.progress };
          for (const id of recordsToPurge) {
            delete nextProg[id];
          }
          const nextRt = { ...prevRt, progress: nextProg };
          saveItem(STORAGE_KEYS.RECORDS_RUNTIME, nextRt);
          return nextRt;
        });
      }

      return restored;
    });

    showToast(
      strings.t(
        `Đã khôi phục thành công Điển tịch về bản sao lưu v${backup.version}!`,
        `Successfully restored World Codex to backup v${backup.version}!`
      )
    );
    return true;
  }, [lastBackup, worldUpdates.lastBackup, showToast, strings]);

  const syncWorldCodexFromCloud = useCallback(
    async (
      customUrl?: string
    ): Promise<{ success: boolean; message: string; version?: number }> => {
      setIsCheckingOnlineUpdate(true);
      try {
        const endpoint =
          customUrl ||
          (worldUpdates.remoteEndpointUrl &&
           !worldUpdates.remoteEndpointUrl.includes('lingervoxapp') &&
           !worldUpdates.remoteEndpointUrl.startsWith('/world-updates')
            ? worldUpdates.remoteEndpointUrl
            : DEFAULT_REMOTE_MANIFEST_URL);
        const appliedIds = (worldUpdates.history || []).map((h) => h.packageId);
        const res = await checkOnlineWorldUpdate(
          endpoint,
          worldUpdates.worldVersion,
          appliedIds
        );
        setWorldUpdates((prev) => ({
          ...prev,
          lastCheckedAt: new Date().toISOString(),
        }));

        if (res.hasUpdate && res.manifest) {
          setIsDownloadingOnlineUpdate(true);
          try {
            const pkg = await downloadAndVerifyOnlinePackage(
              res.manifest,
              res.directPackage
            );
            const ok = applyWorldUpdate(pkg, 'online');
            if (ok) {
              const msg = strings.t(
                `Đã tải và cập nhật Điển tịch thành công lên v${pkg.toVersion}: "${pkg.title}"! (Bản cũ đã lưu sao lưu an toàn)`,
                `Successfully downloaded & updated Codex to v${pkg.toVersion}: "${pkg.title}"! (Previous version backed up safely)`
              );
              showToast(msg);
              return { success: true, message: msg, version: pkg.toVersion };
            } else {
              const msg = strings.t(
                'Không thể áp dụng dữ liệu Điển tịch mới.',
                'Failed to apply new World Codex data.'
              );
              showToast(msg);
              return { success: false, message: msg };
            }
          } finally {
            setIsDownloadingOnlineUpdate(false);
          }
        } else {
          if (res.error) {
            showToast(res.error);
            return { success: false, message: res.error };
          } else {
            const msg = strings.t(
              `Điển tịch hiện tại (v${worldUpdates.worldVersion}) đã là phiên bản mới nhất từ đám mây.`,
              `Current World Codex (v${worldUpdates.worldVersion}) is already the latest version from cloud.`
            );
            showToast(msg);
            return { success: true, message: msg, version: worldUpdates.worldVersion };
          }
        }
      } catch (err: any) {
        const msg =
          err?.message ||
          strings.t(
            'Lỗi kiểm tra hoặc tải dữ liệu Điển tịch từ đám mây.',
            'Error checking or downloading Codex data from cloud.'
          );
        showToast(msg);
        return { success: false, message: msg };
      } finally {
        setIsCheckingOnlineUpdate(false);
      }
    },
    [
      worldUpdates.remoteEndpointUrl,
      worldUpdates.worldVersion,
      worldUpdates.history,
      applyWorldUpdate,
      showToast,
      strings,
    ]
  );

  // Media Viewer modal
  const openMediaViewer = useCallback((items: LingervoxMedia[], index = 0) => {
    setActiveMediaList(items);
    setActiveMediaIndex(index);
  }, []);

  const closeMediaViewer = useCallback(() => {
    setActiveMediaList(null);
  }, []);

  const value = useMemo<AppContextType>(
    () => ({
      route,
      navigationDirection,
      navigate,
      goBack,
      historyStack,
      settings,
      updateSettings,
      strings,
      identity,
      createDigitalIdentity,
      updateBearerName,
      updateProfile,
      activateGuardianIdentity,
      clearIdentity,
      claimGenesisSeal,
      unlinkCard,
      completeRecognition,
      redeemCode,
      recordsRuntime,
      updateReadingProgress,
      markCurrentRevisionViewed,
      addPositionBookmark,
      removePositionBookmark,
      markDiscoveryViewed,
      markDiscoveryRevealPlayed,
      scriptDraft,
      scriptVersions,
      updateScriptTitle,
      updateScriptBody,
      deleteScriptDraft,
      confirmScriptLink,
      removeScriptLink,
      ignoreScriptTerm,
      createScriptVersion,
      restoreScriptVersion,
      clearScriptVersions,
      detectedTerms,
      candidatesForTerm,
      allCandidates,
      livesCollection,
      createLife,
      updateLife,
      deleteLife,
      upsertLifeEvent,
      deleteLifeEvent,
      reorderLifeEvents,
      bookshelfState,
      createCollection,
      renameCollection,
      deleteCollection,
      addItemToCollection,
      removeItemFromCollection,
      toggleBookmark,
      markRecentItem,
      resolveBookshelfItem,
      worldUpdates,
      applyWorldUpdate,
      worldOverlayRecords,
      allAchievements,
      isCreatorAdmin,
      pendingOnlineUpdate,
      isCheckingOnlineUpdate,
      isDownloadingOnlineUpdate,
      checkForOnlineWorldUpdate,
      acceptOnlineWorldUpdate,
      dismissOnlineWorldUpdate,
      updateWorldSyncConfig,
      resetWorldUpdatesToBaseline,
      lastBackup,
      restoreWorldBackup,
      syncWorldCodexFromCloud,
      totalActiveRecordsCount,
      activeMediaList,
      activeMediaIndex,
      openMediaViewer,
      closeMediaViewer,
      toast,
      showToast,
      dismissToast,
      reloadAllFromStorage,
    }),
    [
      route,
      navigationDirection,
      navigate,
      goBack,
      historyStack,
      settings,
      updateSettings,
      strings,
      identity,
      createDigitalIdentity,
      updateBearerName,
      updateProfile,
      activateGuardianIdentity,
      clearIdentity,
      claimGenesisSeal,
      unlinkCard,
      completeRecognition,
      redeemCode,
      recordsRuntime,
      updateReadingProgress,
      markCurrentRevisionViewed,
      addPositionBookmark,
      removePositionBookmark,
      markDiscoveryViewed,
      markDiscoveryRevealPlayed,
      scriptDraft,
      scriptVersions,
      updateScriptTitle,
      updateScriptBody,
      deleteScriptDraft,
      confirmScriptLink,
      removeScriptLink,
      ignoreScriptTerm,
      createScriptVersion,
      restoreScriptVersion,
      clearScriptVersions,
      detectedTerms,
      candidatesForTerm,
      allCandidates,
      livesCollection,
      createLife,
      updateLife,
      deleteLife,
      upsertLifeEvent,
      deleteLifeEvent,
      reorderLifeEvents,
      bookshelfState,
      createCollection,
      renameCollection,
      deleteCollection,
      addItemToCollection,
      removeItemFromCollection,
      toggleBookmark,
      markRecentItem,
      resolveBookshelfItem,
      worldUpdates,
      applyWorldUpdate,
      worldOverlayRecords,
      allAchievements,
      isCreatorAdmin,
      pendingOnlineUpdate,
      isCheckingOnlineUpdate,
      isDownloadingOnlineUpdate,
      checkForOnlineWorldUpdate,
      acceptOnlineWorldUpdate,
      dismissOnlineWorldUpdate,
      updateWorldSyncConfig,
      resetWorldUpdatesToBaseline,
      lastBackup,
      restoreWorldBackup,
      syncWorldCodexFromCloud,
      totalActiveRecordsCount,
      activeMediaList,
      activeMediaIndex,
      openMediaViewer,
      closeMediaViewer,
      toast,
      showToast,
      dismissToast,
      reloadAllFromStorage,
    ]
  );

  (globalThis as any)[GLOBAL_VAL_KEY] = value;

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextType {
  const ctx =
    useContext(AppContext) ||
    ((globalThis as any)[GLOBAL_VAL_KEY] as AppContextType | null);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
