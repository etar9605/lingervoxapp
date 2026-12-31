import {
  DEFAULT_BOOKSHELF_STATE,
  DEFAULT_RECORDS_RUNTIME,
  DEFAULT_SCRIPT_DRAFT,
  DEFAULT_WORLD_UPDATES,
  STORAGE_KEYS,
  clearUnsaved,
  loadItem,
  readLatestRaw,
} from './storage';
import { ACHIEVEMENTS } from '../data/achievements';
import type { Achievement } from '../data/achievements';
import { getFrameUrl } from '../data/frames';
import { initialLives } from '../data/initialLives';
import type {
  BookshelfStateData,
  DigitalIdentity,
  IdentityStateData,
  LifeProfile,
  LivesCollection,
  RecordsRuntimeData,
  ScriptDraft,
  ScriptVersion,
} from '../types';

export const BACKUP_FORMAT = 'lingervox-backup';
export const BACKUP_SCHEMA_VERSION = 4;

/** Không có điển tịch: điển tịch chỉ do Etar phát hành, tệp của người dùng không được đụng tới. */
export const BACKUP_DOMAINS: Record<string, string[]> = {
  Scripts: [STORAGE_KEYS.SCRIPTS_DRAFT, STORAGE_KEYS.SCRIPTS_VERSIONS],
  Lives: [STORAGE_KEYS.LIVES_COLLECTION],
  Bookshelf: [STORAGE_KEYS.BOOKSHELF_STATE],
  Identity: [STORAGE_KEYS.IDENTITY_STATE],
  Settings: [STORAGE_KEYS.SETTINGS],
  'Reading State': [STORAGE_KEYS.RECORDS_RUNTIME],
};

export const ALLOWED_KEYS = Object.values(BACKUP_DOMAINS).flat();

/** Tệp cũ có kèm điển tịch: vẫn tính vào checksum để mở được, rồi bỏ đi. */
const CHECKSUM_KEYS = [...ALLOWED_KEYS, STORAGE_KEYS.WORLD_UPDATES];

export interface BackupDomainCount {
  label: string;
  presentKeys: number;
  totalKeys: number;
}

export interface BackupPreview {
  format: string;
  schemaVersion: number;
  createdAt: string;
  checksum: string;
  domainCounts: BackupDomainCount[];
  keysToRestore: string[];
}

export interface ValidatedBackup {
  preview: BackupPreview;
  userData: Record<string, string | null>;
}

export function fnv1a32(input: string): string {
  const offset = 0x811c9dc5;
  const prime = 0x01000193;

  let hash = offset;
  const encoder = new TextEncoder();
  const bytes = encoder.encode(input);

  for (let i = 0; i < bytes.length; i++) {
    hash ^= bytes[i];
    hash = Math.imul(hash, prime) >>> 0;
  }

  return hash.toString(16).padStart(8, '0');
}

function canonicalPayloadWithKeys(
  schemaVersion: number,
  createdAt: string,
  data: Record<string, string | null>,
  keys: string[]
): string {
  const sortedKeys = [...keys].sort();
  const sortedUserData: Record<string, string | null> = {};
  for (const k of sortedKeys) {
    sortedUserData[k] = data[k] ?? null;
  }

  return JSON.stringify({
    schemaVersion,
    createdAt,
    userData: sortedUserData,
  });
}

/** Mã cũ của thành tựu danh vị, không còn trong danh sách thành tựu. */
const LEGACY_AUTHORITY_IDS = new Set(['huyet-nguyet-ma-than', 'ach_h55zbc4', 'ach-h55zbc4']);

/** Thành tựu có sẵn và thành tựu Etar phát hành thêm, theo mã. */
function knownAchievements(): Map<string, Achievement> {
  const published = loadItem(STORAGE_KEYS.WORLD_UPDATES, DEFAULT_WORLD_UPDATES).achievements ?? {};
  const known = new Map(ACHIEVEMENTS.map((a) => [a.id, a]));
  for (const [id, ach] of Object.entries(published)) known.set(id, { ...known.get(id), ...ach });
  return known;
}

/**
 * Chỉ giữ phần của chính ký giả: tên, ảnh, thành tựu, khung và dấu sách.
 * Danh vị, và mọi thứ chỉ có nhờ tệp xác thực, không đi theo tệp sao lưu.
 */
export function sanitizeIdentityWithoutAuthority(source: string | null): string | null {
  if (!source || !source.trim()) return source;
  try {
    const { creatorCredential, ...identity } = JSON.parse(source);
    const di = identity.digitalIdentity;
    if (!di) return JSON.stringify({ ...identity, creatorCredential: null });

    const known = knownAchievements();
    const redeemed: string[] = identity.redeemedReplayCodes ?? [];
    // Danh vị mở sẵn cả thành tựu chưa đạt, nên người có danh vị chỉ mang theo thành tựu đổi bằng mã.
    // Thành tựu đọc, viết, tạo nhân vật thì app tự tính lại từ dữ liệu trong tệp.
    const isOwn = (id: string) => {
      const condition = known.get(id)?.unlockCondition;
      return creatorCredential
        ? condition?.type === 'redeem_code' &&
            redeemed.includes(condition.value?.trim().toUpperCase() ?? '')
        : condition?.type !== 'guardian_lgv' && !LEGACY_AUTHORITY_IDS.has(id);
    };
    const unlockedAchievements: string[] = (di.unlockedAchievements ?? []).filter(isOwn);
    const own = unlockedAchievements.flatMap((id) => known.get(id) ?? []);
    const framed = own.find(
      (a) =>
        a.id === di.avatarFrame ||
        (a.frameUrl && getFrameUrl(a.frameUrl) === getFrameUrl(di.avatarFrame))
    );
    const bearer = typeof di.bearer === 'string' && di.bearer.trim() ? di.bearer.trim() : 'Ký giả';

    return JSON.stringify({
      ...identity,
      creatorCredential: null,
      digitalIdentity: {
        identityId: String(di.identityId ?? '').replace(/^LVX-(DEMON|GUARDIAN)-/i, 'LVX-BEARER-'),
        bearer,
        title: 'Bearer',
        createdAt: di.createdAt,
        greetingVi: `Chào mừng trở lại, ${bearer}.`,
        greetingEn: `Welcome back, ${bearer}.`,
        authorities: ['bearer'],
        avatarUrl: di.avatarUrl,
        avatarFrame: di.avatarFrame === 'none' ? 'none' : framed?.id,
        bookmarkId: unlockedAchievements.find((id) => id === di.bookmarkId),
        achievementTitle: own.find((a) => a.title === di.achievementTitle)?.title,
        unlockedAchievements,
      },
    });
  } catch {
    return null; // không lọc được thì bỏ, tránh để lọt danh vị
  }
}

export function buildBackup(includeCreatorCredential = false): Record<string, unknown> {
  const data: Record<string, string | null> = {};

  for (const key of ALLOWED_KEYS) {
    data[key] = readLatestRaw(key);
  }

  if (!includeCreatorCredential) {
    data[STORAGE_KEYS.IDENTITY_STATE] = sanitizeIdentityWithoutAuthority(
      data[STORAGE_KEYS.IDENTITY_STATE]
    );
  }

  const createdAt = new Date().toISOString();
  const canonical = canonicalPayloadWithKeys(
    BACKUP_SCHEMA_VERSION,
    createdAt,
    data,
    CHECKSUM_KEYS
  );
  const checksum = fnv1a32(canonical);

  return {
    format: BACKUP_FORMAT,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    createdAt,
    checksum,
    domains: BACKUP_DOMAINS,
    userData: data,
  };
}

export function encodeBackup(backup: Record<string, unknown>): string {
  return JSON.stringify(backup, null, 2);
}

export function validateBackup(source: string): ValidatedBackup {
  let decoded: any;
  try {
    decoded = JSON.parse(source);
  } catch {
    throw new Error('JSON không hợp lệ.');
  }

  if (!decoded || typeof decoded !== 'object' || Array.isArray(decoded)) {
    throw new Error('Backup phải là một JSON object.');
  }

  if (decoded.format !== BACKUP_FORMAT) {
    throw new Error('Đây không phải backup Lingervox được hỗ trợ.');
  }

  const version = parseInt(decoded.schemaVersion, 10);
  if (isNaN(version)) {
    throw new Error('Backup thiếu schemaVersion.');
  }

  if (version > BACKUP_SCHEMA_VERSION) {
    throw new Error(
      `Backup dùng schema mới hơn ứng dụng hiện tại (backup v${version}, app hỗ trợ tới v${BACKUP_SCHEMA_VERSION}).`
    );
  }

  if (version < 1) {
    throw new Error('schemaVersion không hợp lệ.');
  }

  const createdAt = decoded.createdAt;
  if (!createdAt || isNaN(Date.parse(createdAt))) {
    throw new Error('Backup thiếu thời gian tạo hợp lệ.');
  }

  const rawData = decoded.userData;
  if (!rawData || typeof rawData !== 'object') {
    throw new Error('Backup thiếu userData.');
  }

  const sourceData: Record<string, string | null> = {};
  for (const key of CHECKSUM_KEYS) {
    if (!(key in rawData)) {
      sourceData[key] = null;
      continue;
    }
    const val = rawData[key];
    if (val !== null && typeof val !== 'string') {
      throw new Error(`Giá trị của "${key}" không hợp lệ.`);
    }
    sourceData[key] = val;
  }

  // Validate that any key in rawData is an allowed key
  for (const k of Object.keys(rawData)) {
    if (!ALLOWED_KEYS.includes(k) && !k.startsWith('lingervox.')) {
      throw new Error(`Backup chứa key không được phép: ${k}`);
    }
  }

  // Checksum validation
  const checksum = String(decoded.checksum || '');
  if (!checksum) {
    throw new Error('Backup thiếu checksum.');
  }

  const expected = fnv1a32(
    canonicalPayloadWithKeys(version, createdAt, sourceData, CHECKSUM_KEYS)
  );

  if (checksum !== expected) {
    throw new Error('Checksum không khớp. Backup có thể đã bị sửa hoặc hỏng.');
  }
  delete sourceData[STORAGE_KEYS.WORLD_UPDATES];

  const counts: BackupDomainCount[] = Object.entries(BACKUP_DOMAINS).map(
    ([domainName, keys]) => {
      const present = keys.filter((k) => sourceData[k] && sourceData[k]?.trim()).length;
      return {
        label: domainName,
        presentKeys: present,
        totalKeys: keys.length,
      };
    }
  );

  return {
    preview: {
      format: BACKUP_FORMAT,
      schemaVersion: version,
      createdAt,
      checksum,
      domainCounts: counts,
      keysToRestore: [...ALLOWED_KEYS],
    },
    userData: sourceData,
  };
}

// Bản dự phòng nằm ở IndexedDB: localStorage chỉ khoảng 5 MB, không chứa nổi hai bản dữ liệu
function withRecoveryStore<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('lingervox_recovery', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('snapshot');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('snapshot', mode);
      const req = run(tx.objectStore('snapshot'));
      tx.oncomplete = () => {
        db.close();
        resolve(req.result);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    };
  });
}

export async function loadRecoverySnapshot(): Promise<ValidatedBackup | null> {
  try {
    const saved = await withRecoveryStore<string | undefined>('readonly', (s) => s.get('last'));
    // Bản app cũ cất ở localStorage
    const val = saved || localStorage.getItem(STORAGE_KEYS.RECOVERY_SNAPSHOT);
    return val ? validateBackup(val) : null;
  } catch {
    return null;
  }
}

async function writeRecoverySnapshot(): Promise<void> {
  const snapshot = encodeBackup(buildBackup(false));
  await withRecoveryStore('readwrite', (s) => s.put(snapshot, 'last'));
  localStorage.removeItem(STORAGE_KEYS.RECOVERY_SNAPSHOT);
}

/** Xoá hết rồi mới ghi, để dữ liệu cũ và mới không cùng chiếm chỗ. */
function replaceUserData(data: Record<string, string | null>): void {
  for (const key of ALLOWED_KEYS) localStorage.removeItem(key);
  for (const key of ALLOWED_KEYS) {
    const val = data[key];
    if (typeof val === 'string') localStorage.setItem(key, val);
  }
}

async function commitUserData(next: Record<string, string | null>): Promise<void> {
  await writeRecoverySnapshot();

  const before: Record<string, string | null> = {};
  for (const key of ALLOWED_KEYS) {
    before[key] = localStorage.getItem(key);
  }

  try {
    replaceUserData(next);
    clearUnsaved(ALLOWED_KEYS);
  } catch (err) {
    replaceUserData(before);
    throw err;
  }
}

/** Thay dữ liệu trong máy bằng dữ liệu trong tệp. */
export async function restoreAtomically(backup: ValidatedBackup): Promise<void> {
  const next = { ...backup.userData };
  // Always strip authority levels & credentials when restoring from a user data backup file
  const identity = next[STORAGE_KEYS.IDENTITY_STATE];
  if (identity) next[STORAGE_KEYS.IDENTITY_STATE] = sanitizeIdentityWithoutAuthority(identity);

  await commitUserData(next);
}

function parseSaved<T>(raw: string | null, empty: T): T {
  return raw ? { ...empty, ...JSON.parse(raw) } : empty;
}

/** Thêm những mục mà `mine` chưa có. */
function addMissing<T>(mine: T[], theirs: T[], keyOf: (item: T) => unknown): T[] {
  const seen = new Set(mine.map(keyOf));
  return [...mine, ...theirs.filter((item) => !seen.has(keyOf(item)))];
}

function mergeLives(
  mine: LivesCollection,
  theirs: LivesCollection,
  copyLabel: string,
  isOwn: boolean
): LivesCollection {
  const lives = { ...mine.lives };
  const order = [...mine.order];
  const textOf = (life: LifeProfile) => JSON.stringify({ ...life, imported: undefined });
  for (const id of new Set([...theirs.order, ...Object.keys(theirs.lives)])) {
    if (!theirs.lives[id]) continue;
    const life = isOwn ? theirs.lives[id] : { ...theirs.lives[id], imported: true };
    const text = textOf(life);
    if (!lives[id]) {
      lives[id] = life;
      order.push(id);
      continue;
    }
    // Mã bản sao lấy từ nội dung: gộp lại cùng một tệp không sinh thêm bản nữa
    const copyId = `${id}_${fnv1a32(text)}`;
    if (textOf(lives[id]) === text || lives[copyId]) continue;
    lives[copyId] = { ...life, id: copyId, name: `${life.name} (${copyLabel})` };
    order.push(copyId);
  }
  return { lives, order };
}

function mergeScripts(
  mine: ScriptDraft,
  theirs: ScriptDraft,
  myVersions: ScriptVersion[],
  theirVersions: ScriptVersion[]
): { draft: ScriptDraft; versions: ScriptVersion[] } {
  const isBlank = (d: ScriptDraft) => !d.title.trim() && !d.body.trim();
  const versions = addMissing(myVersions, theirVersions, (v) => v.id);
  if (isBlank(mine)) return { draft: isBlank(theirs) ? mine : theirs, versions };
  if (isBlank(theirs) || (theirs.title === mine.title && theirs.body === mine.body)) {
    return { draft: mine, versions };
  }
  // App chỉ có một bản thảo đang viết, nên bản trong tệp vào danh sách phiên bản
  const { savedAt, ...content } = theirs;
  const id = `ver_${fnv1a32(`${theirs.title}\n${theirs.body}`)}`;
  return {
    draft: mine,
    versions: addMissing(versions, [{ ...content, id, createdAt: savedAt }], (v) => v.id),
  };
}

function mergeBookshelf(mine: BookshelfStateData, theirs: BookshelfStateData): BookshelfStateData {
  const theirItems = new Map(theirs.collections.map((c) => [c.id, c.itemIds]));
  return {
    collections: addMissing(
      mine.collections.map((c) => ({
        ...c,
        itemIds: [...new Set([...c.itemIds, ...(theirItems.get(c.id) ?? [])])],
      })),
      theirs.collections,
      (c) => c.id
    ),
    bookmarks: addMissing(mine.bookmarks, theirs.bookmarks, (b) => b.itemId),
    recentItemIds: [...new Set([...mine.recentItemIds, ...theirs.recentItemIds])].slice(0, 10),
  };
}

function mergeReading(mine: RecordsRuntimeData, theirs: RecordsRuntimeData): RecordsRuntimeData {
  const progress = { ...mine.progress };
  for (const [id, entry] of Object.entries(theirs.progress)) {
    if (!progress[id] || entry.updatedAt > progress[id].updatedAt) progress[id] = entry;
  }
  return {
    progress,
    positionBookmarks: addMissing(mine.positionBookmarks, theirs.positionBookmarks, (b) => b.id),
    viewedDiscoveryIds: [...new Set([...mine.viewedDiscoveryIds, ...theirs.viewedDiscoveryIds])],
    revealedDiscoveryIds: [
      ...new Set([...mine.revealedDiscoveryIds, ...theirs.revealedDiscoveryIds]),
    ],
  };
}

const isNamed = (di?: DigitalIdentity | null) =>
  Boolean(di?.bearer) && !['Bearer', 'Ký giả'].includes(di!.bearer);

/** Máy chưa có ký giả nào thì nhận hồ sơ trong tệp. */
const takesProfile = (mine: IdentityStateData | null, theirs: IdentityStateData | null) =>
  !mine?.creatorCredential && !isNamed(mine?.digitalIdentity) && isNamed(theirs?.digitalIdentity);

/** Ngày tạo danh tính giữ nguyên khi đổi tên hay chuyển máy, nên dùng để nhận ra cùng một ký giả. */
const isSameBearer = (mine: IdentityStateData | null, theirs: IdentityStateData | null) =>
  Boolean(theirs?.digitalIdentity?.createdAt) &&
  mine?.digitalIdentity?.createdAt === theirs?.digitalIdentity?.createdAt;

function readIdentities(backup: ValidatedBackup) {
  const parse = (raw: string | null): IdentityStateData | null => JSON.parse(raw || 'null');
  const key = STORAGE_KEYS.IDENTITY_STATE;
  const mine = parse(readLatestRaw(key));
  const theirs = parse(sanitizeIdentityWithoutAuthority(backup.userData[key]));
  return { mine, theirs, isOwn: isSameBearer(mine, theirs) || takesProfile(mine, theirs) };
}

/** Tệp có hồ sơ của một ký giả khác với người trong máy. */
export function isFromOtherBearer(backup: ValidatedBackup): boolean {
  const { theirs, isOwn } = readIdentities(backup);
  return Boolean(theirs?.digitalIdentity) && !isOwn;
}

function mergeIdentity(
  mine: IdentityStateData | null,
  theirs: IdentityStateData
): IdentityStateData {
  const me = mine?.digitalIdentity;
  const them = theirs.digitalIdentity!;
  if (!mine || !me) return theirs;
  return {
    ...mine,
    digitalIdentity: {
      ...(takesProfile(mine, theirs) ? them : me),
      unlockedAchievements: [
        ...new Set([...(me.unlockedAchievements ?? []), ...(them.unlockedAchievements ?? [])]),
      ],
    },
  };
}

/**
 * Thêm dữ liệu trong tệp vào dữ liệu trong máy, không bỏ gì đang có.
 * Cài đặt giữ theo máy. Tệp của ký giả khác không góp gì vào thành tựu của ký giả trong máy.
 */
export async function mergeBackup(backup: ValidatedBackup, copyLabel: string): Promise<void> {
  const file = backup.userData;
  const { mine, theirs, isOwn } = readIdentities(backup);
  const next: Record<string, string | null> = {};
  for (const key of ALLOWED_KEYS) next[key] = readLatestRaw(key);

  const merge = <T>(key: string, empty: T, run: (mine: T, theirs: T) => T) => {
    if (!file[key]) return;
    next[key] = JSON.stringify(run(parseSaved(next[key], empty), parseSaved(file[key], empty)));
  };

  merge(STORAGE_KEYS.LIVES_COLLECTION, initialLives, (a, b) =>
    mergeLives(a, b, copyLabel, isOwn)
  );
  merge(STORAGE_KEYS.BOOKSHELF_STATE, DEFAULT_BOOKSHELF_STATE, mergeBookshelf);
  // Tiến độ đọc tự mở thành tựu, nên chỉ gộp của chính mình
  if (isOwn) merge(STORAGE_KEYS.RECORDS_RUNTIME, DEFAULT_RECORDS_RUNTIME, mergeReading);

  // shortcut: bản thảo của người khác vẫn tính cho thành tựu `write_script`, đánh dấu như nhân vật khi có thành tựu loại này
  const versionsOf = (raw: string | null): ScriptVersion[] => JSON.parse(raw || '[]');
  const { draft, versions } = mergeScripts(
    parseSaved(next[STORAGE_KEYS.SCRIPTS_DRAFT], DEFAULT_SCRIPT_DRAFT),
    parseSaved(file[STORAGE_KEYS.SCRIPTS_DRAFT], DEFAULT_SCRIPT_DRAFT),
    versionsOf(next[STORAGE_KEYS.SCRIPTS_VERSIONS]),
    versionsOf(file[STORAGE_KEYS.SCRIPTS_VERSIONS])
  );
  versions.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  next[STORAGE_KEYS.SCRIPTS_DRAFT] = JSON.stringify(draft);
  next[STORAGE_KEYS.SCRIPTS_VERSIONS] = JSON.stringify(versions);

  if (theirs && isOwn) {
    next[STORAGE_KEYS.IDENTITY_STATE] = JSON.stringify(mergeIdentity(mine, theirs));
  }

  await commitUserData(next);
}
