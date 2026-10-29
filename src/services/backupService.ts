import { STORAGE_KEYS } from './storage';

export const BACKUP_FORMAT = 'lingervox-backup';
export const BACKUP_SCHEMA_VERSION = 4;

export const BACKUP_DOMAINS: Record<string, string[]> = {
  Scripts: [STORAGE_KEYS.SCRIPTS_DRAFT, STORAGE_KEYS.SCRIPTS_VERSIONS],
  Lives: [STORAGE_KEYS.LIVES_COLLECTION],
  Bookshelf: [STORAGE_KEYS.BOOKSHELF_STATE],
  Identity: [STORAGE_KEYS.IDENTITY_STATE],
  Settings: [STORAGE_KEYS.SETTINGS],
  'Reading State': [STORAGE_KEYS.RECORDS_RUNTIME],
  'World Update State': [STORAGE_KEYS.WORLD_UPDATES],
};

export const ALLOWED_KEYS = Object.values(BACKUP_DOMAINS).flat();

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

const AUTHORITY_ONLY_ACHIEVEMENT_IDS = new Set([
  'ma-than-giang-lam',
  'huyet-nguyet-phong-quang',
  'huyet-nguyet-ma-than',
  'ach_h55zbc4',
  'ach-h55zbc4',
]);

const AUTHORITY_ONLY_TITLES = new Set([
  'ma thần giáng lâm',
  'huyết nguyệt phong quang',
  'huyết nguyệt thống ngự',
  'phong quang huyết nguyệt',
  'ma thần',
  'sáng thế thần',
  'kẻ gác sao',
  'giám hộ',
  'ký giả giám hộ',
  'guardian scribe',
  'guardian',
]);

const AUTHORITY_ONLY_FRAMES = new Set([
  'huyet-nguyet-phong-quang',
  'frame-huyet-nguyet-phong-quang',
  'frame-huyet-nguyet-ma-than',
  'huyet-nguyet-ma-than',
  'ach_h55zbc4',
  'ach-h55zbc4',
]);

export function sanitizeIdentityWithoutAuthority(source: string | null): string | null {
  if (!source || !source.trim()) return source;
  try {
    const parsed = JSON.parse(source);
    if (typeof parsed === 'object' && parsed !== null) {
      // Never include or restore the authority credential file payload
      parsed.creatorCredential = null;

      if (parsed.digitalIdentity && typeof parsed.digitalIdentity === 'object') {
        const di = { ...parsed.digitalIdentity };
        const bearerName =
          typeof di.bearer === 'string' && di.bearer.trim() ? di.bearer.trim() : 'Ký giả';

        // Keep Ký giả name & personal profile, strip all authority levels & permissions
        di.bearer = bearerName;
        di.title = 'Bearer';
        delete di.authorityLevel;
        delete di.domain;
        di.authorities = ['bearer'];
        di.greetingVi = `Chào mừng trở lại, ${bearerName}.`;
        di.greetingEn = `Welcome back, ${bearerName}.`;

        if (
          typeof di.identityId === 'string' &&
          /^LVX-(DEMON|GUARDIAN)-/i.test(di.identityId)
        ) {
          di.identityId = di.identityId.replace(/^LVX-(DEMON|GUARDIAN)-/i, 'LVX-BEARER-');
        }

        if (Array.isArray(di.unlockedAchievements)) {
          di.unlockedAchievements = di.unlockedAchievements.filter(
            (id: unknown) => typeof id === 'string' && !AUTHORITY_ONLY_ACHIEVEMENT_IDS.has(id)
          );
        }

        if (
          typeof di.achievementTitle === 'string' &&
          AUTHORITY_ONLY_TITLES.has(di.achievementTitle.trim().toLowerCase())
        ) {
          di.achievementTitle = 'Tân Ký Giả';
        }

        if (
          typeof di.avatarFrame === 'string' &&
          AUTHORITY_ONLY_FRAMES.has(di.avatarFrame.trim().toLowerCase())
        ) {
          delete di.avatarFrame;
        }

        parsed.digitalIdentity = di;
      }

      return JSON.stringify(parsed);
    }
    return source;
  } catch {
    return source;
  }
}

export function buildBackup(includeCreatorCredential = false): Record<string, unknown> {
  const data: Record<string, string | null> = {};

  for (const key of ALLOWED_KEYS) {
    data[key] = localStorage.getItem(key);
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
    ALLOWED_KEYS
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
  for (const key of ALLOWED_KEYS) {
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
    canonicalPayloadWithKeys(version, createdAt, sourceData, ALLOWED_KEYS)
  );

  if (checksum !== expected) {
    throw new Error('Checksum không khớp. Backup có thể đã bị sửa hoặc hỏng.');
  }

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

export function loadRecoverySnapshot(): ValidatedBackup | null {
  const val = localStorage.getItem(STORAGE_KEYS.RECOVERY_SNAPSHOT);
  if (!val || !val.trim()) return null;
  try {
    return validateBackup(val);
  } catch {
    return null;
  }
}

export function clearRecoverySnapshot(): void {
  localStorage.removeItem(STORAGE_KEYS.RECOVERY_SNAPSHOT);
}

function writeRecoverySnapshot(): void {
  const snapshot = buildBackup(false);
  localStorage.setItem(
    STORAGE_KEYS.RECOVERY_SNAPSHOT,
    encodeBackup(snapshot)
  );
}

export function restoreAtomically(backup: ValidatedBackup): void {
  writeRecoverySnapshot();

  const before: Record<string, string | null> = {};
  for (const key of ALLOWED_KEYS) {
    before[key] = localStorage.getItem(key);
  }

  try {
    for (const key of ALLOWED_KEYS) {
      let val = backup.userData[key];
      // Always strip authority levels & credentials when restoring from a user data backup file
      if (key === STORAGE_KEYS.IDENTITY_STATE && val) {
        val = sanitizeIdentityWithoutAuthority(val);
      }
      if (val === null || val === undefined) {
        localStorage.removeItem(key);
      } else {
        localStorage.setItem(key, val);
      }
    }
  } catch (err) {
    // Rollback
    for (const key of ALLOWED_KEYS) {
      const oldVal = before[key];
      if (oldVal === null) {
        localStorage.removeItem(key);
      } else {
        localStorage.setItem(key, oldVal);
      }
    }
    throw err;
  }
}

