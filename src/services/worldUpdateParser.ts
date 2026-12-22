import {
  WorldUpdatePackage,
  WorldUpdateChange,
  WorldRecordPayload,
  RecordCategoryId,
  RichRecordSection,
  RecordRelationshipEntry,
} from '../types';
import { ACHIEVEMENTS, Achievement, AchievementUnlockType } from '../data/achievements';
import { recordCatalog } from '../data/recordCatalog';
import { fnv1a32 } from './backupService';
import { findRecordIdByName } from '../utils/relationshipResolver';
import { registerDynamicFrames } from '../data/frames';
import { saveOfflineCodexImageMap } from './offlineImageCache';
import { normalizeRecordThemes } from '../utils/recordThemes';

export const VALID_WORLD_SIGNATURES = [
  'prototype-ayin-signature-v1',
  'LVX-CREATOR-SIG-ETAR-2026',
  'LVX-STARKEEPER-GENESIS-SIG-V1',
  'LVX-AUTO-GEN-SIG',
];

/**
 * Parses either an integer version (e.g. 2, 3) or semantic version string (e.g. "1.0.0", "1.1.0", "1.0.1")
 * into a comparable numeric value.
 */
export function parseVersionValue(raw: any): number {
  if (typeof raw === 'number' && !isNaN(raw)) return Number(raw.toFixed(6));
  const str = String(raw ?? '').trim().replace(/^v/i, '');
  if (!str) return NaN;
  if (/^\d+(\.\d+)+$/.test(str)) {
    const parts = str.split('.').map((n) => parseInt(n, 10) || 0);
    const val =
      parts[0] +
      (parts[1] || 0) * 0.1 +
      (parts[2] || 0) * 0.001 +
      (parts[3] || 0) * 0.00001;
    return Number(val.toFixed(6));
  }
  const num = parseFloat(str);
  return isNaN(num) ? NaN : Number(num.toFixed(6));
}

const ASTRAL_CIPHER_KEY = 'LVX-STARKEEPER-GENESIS-SEAL-KEY-2026-AYINVIEL';

export class WorldUpdateParseException extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WorldUpdateParseException';
  }
}

/**
 * Decrypts an armored cipher back into UTF-8 JSON string
 */
export function decryptLorePayload(cipher: string, iv: string, cipherChecksum?: string): string {
  if (cipherChecksum) {
    const expected = fnv1a32(`${iv}:${cipher}`);
    if (expected !== cipherChecksum) {
      throw new WorldUpdateParseException(
        'Toàn vẹn mật mã (Cipher Checksum) không khớp. File cập nhật trực tuyến có dấu hiệu bị can thiệp.'
      );
    }
  }

  let binary: string;
  try {
    binary = atob(cipher.trim());
  } catch {
    throw new WorldUpdateParseException('Dữ liệu mã hóa Base64 không hợp lệ.');
  }

  const fullKey = `${ASTRAL_CIPHER_KEY}:${iv}`;
  const encoder = new TextEncoder();
  const keyBytes = encoder.encode(fullKey);
  const outBytes = new Uint8Array(binary.length);

  for (let i = 0; i < binary.length; i++) {
    const k = keyBytes[i % keyBytes.length];
    const salt = (i * 31 + 17) & 0xff;
    outBytes[i] = binary.charCodeAt(i) ^ k ^ salt;
  }

  const decoder = new TextDecoder();
  return decoder.decode(outBytes);
}

export function normalizeRelationshipEntry(raw: any): RecordRelationshipEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const targetObj = raw.target && typeof raw.target === 'object' ? raw.target : null;
  const rawTargetId = String(
    raw.targetId || raw.targetRecordId || raw.id || targetObj?.id || ''
  ).trim();
  const name = String(
    raw.name || raw.title || targetObj?.title || rawTargetId
  ).trim();
  const relation = String(
    raw.relation || raw.relationship || ''
  ).trim();
  const detail = raw.detail
    ? String(raw.detail).trim()
    : raw.description
      ? String(raw.description).trim()
      : targetObj?.summary
        ? String(targetObj.summary).trim()
        : undefined;
  const subtitle = raw.subtitle
    ? String(raw.subtitle).trim()
    : targetObj?.typeLabel
      ? String(targetObj.typeLabel).trim()
      : undefined;

  if (!rawTargetId && !name) return null;

  // If targetId/targetRecordId was left blank, auto-match by character name against recordCatalog
  const resolvedId =
    rawTargetId ||
    findRecordIdByName(name) ||
    `record_${name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;

  return {
    targetId: resolvedId,
    name: name || resolvedId,
    relation: relation || 'Liên kết',
    ...(detail ? { detail } : {}),
    ...(subtitle ? { subtitle } : {}),
  };
}

export function buildCanonicalChanges(changes: WorldUpdateChange[]) {
  return changes.map((ch) => {
    const basePayload: Record<string, any> = {
      recordId: ch.payload.recordId,
      title: ch.payload.title,
      subtitle: ch.payload.subtitle,
      summary: ch.payload.summary,
      revision: ch.payload.revision,
    };
    if (ch.payload.category) basePayload.category = ch.payload.category;
    if (ch.payload.typeLabel) basePayload.typeLabel = ch.payload.typeLabel;
    if (ch.payload.lead) basePayload.lead = ch.payload.lead;
    if (ch.payload.aliases && ch.payload.aliases.length > 0) {
      basePayload.aliases = ch.payload.aliases;
    }
    if (ch.payload.relationships && ch.payload.relationships.length > 0) {
      basePayload.relationships = ch.payload.relationships;
    }
    if (ch.payload.sections && ch.payload.sections.length > 0) {
      basePayload.sections = ch.payload.sections;
    }

    return {
      operation: ch.operation,
      recordId: ch.recordId,
      recordTitle: ch.recordTitle,
      summary: ch.summary,
      payload: basePayload,
    };
  });
}

export function computePackageChecksum(params: {
  packageId: string;
  fromVersion: number;
  toVersion: number;
  title: string;
  description: string;
  createdAt: string;
  signature: string;
  changes: WorldUpdateChange[];
}): string {
  const canonicalChanges = buildCanonicalChanges(params.changes);
  const expectedPayload = JSON.stringify({
    packageId: params.packageId,
    fromVersion: params.fromVersion,
    toVersion: params.toVersion,
    title: params.title,
    description: params.description,
    createdAt: new Date(params.createdAt).toISOString(),
    signature: params.signature,
    changes: canonicalChanges,
  });
  return fnv1a32(expectedPayload);
}

export function createSignedWorldUpdatePackage(params: {
  packageId: string;
  fromVersion: number;
  toVersion: number;
  title: string;
  description: string;
  changes: WorldUpdateChange[];
  achievements?: Achievement[];
  createdAt?: string;
  signature?: string;
}): WorldUpdatePackage & { format: string; schemaVersion: number } {
  const createdAt = params.createdAt
    ? new Date(params.createdAt).toISOString()
    : new Date().toISOString();
  const signature = params.signature || 'LVX-STARKEEPER-GENESIS-SIG-V1';
  const checksum = computePackageChecksum({
    packageId: params.packageId,
    fromVersion: params.fromVersion,
    toVersion: params.toVersion,
    title: params.title,
    description: params.description,
    createdAt,
    signature,
    changes: params.changes,
  });

  return {
    format: 'lingervox-world-update',
    schemaVersion: 2,
    packageId: params.packageId,
    fromVersion: params.fromVersion,
    toVersion: params.toVersion,
    title: params.title,
    description: params.description,
    createdAt,
    signature,
    checksum,
    changes: params.changes,
    ...(params.achievements && params.achievements.length > 0
      ? { achievements: params.achievements }
      : {}),
  };
}

export function parseWorldUpdatePackage(
  source: string,
  manifestMeta?: {
    latestVersion?: number | string;
    minVersion?: number | string;
    packageId?: string;
    title?: string;
    description?: string;
    releasedAt?: string;
  }
): WorldUpdatePackage {
  const trimmed = source.trim();
  let decoded: any;

  // Support raw LVX-ENC-V1:<iv>:<checksum>:<cipher> string format as well
  if (trimmed.startsWith('LVX-ENC-V1:')) {
    const parts = trimmed.split(':');
    if (parts.length < 4) {
      throw new WorldUpdateParseException('Chuỗi mã hóa LVX-ENC-V1 không hợp lệ.');
    }
    const iv = parts[1];
    const cipherChecksum = parts[2];
    const cipher = parts.slice(3).join(':');
    const decryptedJson = decryptLorePayload(cipher, iv, cipherChecksum);
    return parseWorldUpdatePackage(decryptedJson, manifestMeta);
  }

  try {
    decoded = JSON.parse(trimmed);
  } catch {
    throw new WorldUpdateParseException('JSON không hợp lệ hoặc tệp cập nhật bị lỗi.');
  }

  if (!decoded || typeof decoded !== 'object') {
    throw new WorldUpdateParseException('Gói cập nhật phải là một JSON object hoặc mảng danh sách record.');
  }

  // Gracefully handle if user provided an array of records directly [ {...}, {...} ]
  if (Array.isArray(decoded)) {
    const records: any[] = [];
    const achievements: any[] = [];
    for (const item of decoded) {
      if (item && typeof item === 'object') {
        if (
          item.unlockType ||
          item.rewardTitle ||
          (item.id && !item.recordId && ['sovereign', 'codex', 'scribe'].includes(item.category))
        ) {
          achievements.push(item);
        } else {
          records.push(item);
        }
      }
    }
    const fallbackVer = manifestMeta?.latestVersion ?? 2.1;
    decoded = {
      format: 'lingervox-world-update',
      version: fallbackVer,
      toVersion: fallbackVer,
      ...(manifestMeta?.minVersion !== undefined ? { fromVersion: manifestMeta.minVersion } : {}),
      ...(manifestMeta?.packageId ? { packageId: manifestMeta.packageId } : {}),
      title: manifestMeta?.title || 'Bản Cập Nhật Điển Tịch',
      description: manifestMeta?.description || 'Gói cập nhật điển tịch và thành tựu',
      ...(manifestMeta?.releasedAt ? { createdAt: manifestMeta.releasedAt } : {}),
      changes: records,
      achievements: achievements,
    };
  }

  // If this is an encrypted world update envelope, decrypt it first
  if (decoded.format === 'lingervox-encrypted-world-update') {
    const iv = String(decoded.iv || '').trim();
    const cipher = String(decoded.payloadCipher || '').trim();
    const cipherChecksum = String(decoded.cipherChecksum || '').trim();
    if (!iv || !cipher) {
      throw new WorldUpdateParseException('Gói cập nhật mã hóa thiếu khóa khởi tạo (IV) hoặc dữ liệu mật mã.');
    }
    const decryptedJson = decryptLorePayload(cipher, iv, cipherChecksum || undefined);
    try {
      decoded = JSON.parse(decryptedJson);
    } catch {
      throw new WorldUpdateParseException('Giải mã gói cập nhật thất bại: dữ liệu bên trong không hợp lệ.');
    }
  }

  if (decoded.format && decoded.format !== 'lingervox-world-update' && decoded.format !== 'world-update') {
    throw new WorldUpdateParseException('Đây không phải gói cập nhật Điển tịch Lingervox hợp lệ.');
  }

  // Register any bundled image/frame maps included in the update package
  const dynamicImgMap = decoded.images || decoded.codexImages || decoded.frameMap;
  if (dynamicImgMap && typeof dynamicImgMap === 'object' && !Array.isArray(dynamicImgMap)) {
    registerDynamicFrames(dynamicImgMap);
    void saveOfflineCodexImageMap(dynamicImgMap);
  }

  const toVersion = parseVersionValue(decoded.toVersion ?? decoded.version ?? 2.1);
  const fromVersion = decoded.fromVersion !== undefined
    ? parseVersionValue(decoded.fromVersion)
    : Math.max(1, Math.floor(toVersion));
  const packageId = String(decoded.packageId || `wu_update_v${toVersion}`).trim();
  const title = String(decoded.title || decoded.name || `Bản Cập Nhật Điển Tịch v${toVersion}`).trim();
  const description = String(decoded.description || 'Gói cập nhật điển tịch và thành tựu').trim();
  const signature = String(decoded.signature || 'LVX-GENESIS-SIG-V1').trim();
  const checksum = String(decoded.checksum || 'custom').trim();
  const createdAt = decoded.createdAt || new Date().toISOString();

  if (
    !packageId ||
    !title ||
    isNaN(fromVersion) ||
    isNaN(toVersion)
  ) {
    throw new WorldUpdateParseException('Gói cập nhật thiếu thông tin phiên bản hoặc tiêu đề.');
  }

  const isSignatureRecognized =
    VALID_WORLD_SIGNATURES.includes(signature) || signature.startsWith('LVX-');

  if (!isSignatureRecognized) {
    throw new WorldUpdateParseException('Chữ ký Sáng Thế Thần (Signature) không được công nhận.');
  }

  if (toVersion <= fromVersion && decoded.fromVersion !== undefined) {
    throw new WorldUpdateParseException('Phiên bản đích (toVersion) phải lớn hơn phiên bản nguồn (fromVersion).');
  }

  const rawChanges = Array.isArray(decoded.changes) ? decoded.changes : Array.isArray(decoded.records) ? decoded.records : [];
  const rawAchievements = Array.isArray(decoded.achievements) ? decoded.achievements : [];

  if (rawChanges.length === 0 && rawAchievements.length === 0) {
    throw new WorldUpdateParseException(
      'Gói cập nhật không có thay đổi hồ sơ (changes) hoặc thành tựu (achievements) nào.'
    );
  }

  const achievements: Achievement[] = [];
  const validAchCategories = ['sovereign', 'codex', 'scribe'] as const;
  const validUnlockTypes: AchievementUnlockType[] = [
    'default',
    'guardian_lgv',
    'redeem_code',
    'read_record',
    'read_count',
    'collect_star_records',
    'create_life',
    'write_script',
  ];

  for (const rawAch of rawAchievements) {
    if (!rawAch || typeof rawAch !== 'object') continue;
    const achId = String(rawAch.id || '').trim();
    if (!achId) continue;

    const baseAch = ACHIEVEMENTS.find((a) => a.id === achId);
    const rawAchOp = String(rawAch.operation || (baseAch ? 'update' : 'add'))
      .trim()
      .toLowerCase();
    const isDeleteAch =
      rawAchOp === 'delete' || rawAchOp === 'remove' || rawAch.deleted === true;

    if (isDeleteAch) {
      achievements.push({
        id: achId,
        title: String(rawAch.title || baseAch?.title || achId).trim(),
        description: String(rawAch.description || 'Đã xóa thành tựu').trim(),
        category: baseAch?.category || 'codex',
        operation: 'delete',
        deleted: true,
      });
      continue;
    }

    const achTitle = String(rawAch.title || baseAch?.title || '').trim();
    if (!achTitle) continue;

    const achDesc =
      rawAch.description !== undefined
        ? String(rawAch.description).trim()
        : baseAch?.description || achTitle;

    const rawCat = String(rawAch.category || baseAch?.category || 'codex').trim() as any;
    const achCategory = validAchCategories.includes(rawCat)
      ? rawCat
      : baseAch?.category || 'codex';
    const badgeLabel =
      rawAch.badgeLabel !== undefined
        ? String(rawAch.badgeLabel).trim()
        : baseAch?.badgeLabel || 'Thành Tựu';

    const hasExplicitFrame =
      rawAch.frameUrl !== undefined ||
      rawAch.frameImage !== undefined ||
      rawAch.avatarFrame !== undefined;
    const frameUrl = hasExplicitFrame
      ? String(rawAch.frameUrl ?? rawAch.frameImage ?? rawAch.avatarFrame ?? '').trim()
      : baseAch?.frameUrl || '';

    const rawCond =
      rawAch.unlockCondition && typeof rawAch.unlockCondition === 'object'
        ? rawAch.unlockCondition
        : null;
    const hasExplicitUnlock =
      Boolean(rawCond) ||
      rawAch.unlockType !== undefined ||
      rawAch.unlockValue !== undefined ||
      rawAch.unlockHint !== undefined;

    const rawUnlockType = String(
      rawCond?.type || rawAch.unlockType || baseAch?.unlockCondition?.type || 'default'
    ).trim() as AchievementUnlockType;
    const unlockType: AchievementUnlockType = validUnlockTypes.includes(rawUnlockType)
      ? rawUnlockType
      : baseAch?.unlockCondition?.type || 'default';
    const unlockValue = String(
      rawCond?.value ?? rawAch.unlockValue ?? baseAch?.unlockCondition?.value ?? ''
    ).trim();
    const unlockHint = String(
      rawCond?.hint ?? rawAch.unlockHint ?? baseAch?.unlockCondition?.hint ?? ''
    ).trim();

    achievements.push({
      id: achId,
      title: achTitle,
      description: achDesc || achTitle,
      category: achCategory,
      badgeLabel,
      operation:
        rawAchOp === 'update' || rawAchOp === 'modify' || rawAchOp === 'edit'
          ? 'update'
          : 'add',
      ...(hasExplicitFrame ? { frameUrl } : frameUrl ? { frameUrl } : {}),
      ...(rawAch.bookmarkUrl !== undefined ? { bookmarkUrl: String(rawAch.bookmarkUrl).trim() } : {}),
      ...(hasExplicitUnlock || baseAch?.unlockCondition
        ? {
            unlockCondition: {
              type: unlockType,
              ...(unlockValue ? { value: unlockValue } : {}),
              ...(unlockHint ? { hint: unlockHint } : {}),
            },
          }
        : {}),
    });
  }

  const changes: WorldUpdateChange[] = [];
  const seenIds = new Set<string>();

  for (const item of rawChanges) {
    if (!item || typeof item !== 'object') {
      throw new WorldUpdateParseException('Một thay đổi trong gói không hợp lệ.');
    }

    const recordId = String(item.recordId || item.id || item.payload?.recordId || '').trim();
    if (!recordId) {
      throw new WorldUpdateParseException('Một thay đổi Record thiếu mã recordId.');
    }
    const baseRec = recordCatalog[recordId];
    const rawOp = String(item.operation || (baseRec ? 'update' : 'add')).trim().toLowerCase();
    const opText =
      rawOp === 'modify' || rawOp === 'edit'
        ? 'update'
        : rawOp === 'remove'
        ? 'delete'
        : rawOp;

    if (opText !== 'add' && opText !== 'update' && opText !== 'delete') {
      throw new WorldUpdateParseException(
        'Operation không hợp lệ (phải là add, update hoặc delete).'
      );
    }
    if (seenIds.has(recordId)) {
      throw new WorldUpdateParseException(
        `Record "${recordId}" xuất hiện nhiều hơn một lần trong cùng package.`
      );
    }
    seenIds.add(recordId);

    // Handle delete operation without requiring full payload
    if (opText === 'delete' || item.deleted === true || item.payload?.deleted === true) {
      const delTitle = String(
        item.recordTitle || item.title || item.payload?.title || baseRec?.title || recordId
      ).trim();
      const delSummary = String(
        item.summary || item.payload?.summary || 'Đã xóa khỏi Điển tịch'
      ).trim();
      changes.push({
        operation: 'delete',
        recordId,
        recordTitle: delTitle,
        summary: delSummary,
        payload: {
          recordId,
          title: delTitle,
          subtitle: '',
          summary: delSummary,
          revision: 1,
          deleted: true,
        },
      });
      continue;
    }

    // Allow writing fields either inside `item.payload` or directly on `item`
    const rawPayload =
      item.payload && typeof item.payload === 'object' ? item.payload : item;
    const isPlaceholderTitle = (val: any) => {
      const s = String(val || '').trim().toLowerCase();
      return (
        !s ||
        s === 'điển tịch mới' ||
        s === 'dien tich moi' ||
        s === 'new record' ||
        s === 'untitled'
      );
    };
    const recordTitle = String(
      (!isPlaceholderTitle(item.recordTitle) ? item.recordTitle : '') ||
        (!isPlaceholderTitle(rawPayload.title) ? rawPayload.title : '') ||
        item.recordTitle ||
        rawPayload.title ||
        baseRec?.title ||
        recordId
    ).trim();

    const payloadId = String(rawPayload.recordId || recordId).trim();
    const payloadTitle = String(
      (!isPlaceholderTitle(item.recordTitle) ? item.recordTitle : '') ||
        (!isPlaceholderTitle(rawPayload.title) ? rawPayload.title : '') ||
        recordTitle
    ).trim();
    const payloadSubtitle = String(
      rawPayload.subtitle !== undefined ? rawPayload.subtitle : baseRec?.subtitle || ''
    ).trim();
    const lead =
      rawPayload.lead !== undefined
        ? String(rawPayload.lead).trim()
        : baseRec?.lead;
    const summary = String(
      item.summary ||
        rawPayload.summary ||
        lead ||
        payloadSubtitle ||
        baseRec?.lead ||
        payloadTitle
    ).trim();
    const payloadSummary = String(
      rawPayload.summary || lead || summary || payloadSubtitle || payloadTitle
    ).trim();
    const parsedRev = parseVersionValue(rawPayload.revision);
    const revision = !isNaN(parsedRev) && parsedRev > 0 ? parsedRev : 1;

    if (payloadId !== recordId || !payloadTitle || !payloadSummary) {
      throw new WorldUpdateParseException(`Payload của "${recordId}" không hợp lệ.`);
    }

    const rawCat = typeof rawPayload.category === 'string' ? rawPayload.category.trim() : '';
    const normalizeCat = (c: string): string => {
      switch (c.toLowerCase()) {
        case 'character':
        case 'characters':
        case 'nhân vật':
        case 'nhan vat':
          return 'characters';
        case 'place':
        case 'places':
        case 'location':
        case 'locations':
        case 'địa điểm':
        case 'dia diem':
        case 'địa danh':
        case 'dia danh':
          return 'places';
        case 'item':
        case 'items':
        case 'artifact':
        case 'artifacts':
        case 'vật phẩm':
        case 'vat pham':
          return 'items';
        case 'faction':
        case 'factions':
        case 'thế lực':
        case 'the luc':
          return 'factions';
        case 'lore':
        case 'tri thức':
        case 'tri thuc':
          return 'lore';
        case 'monster':
        case 'monsters':
        case 'ma vật':
        case 'ma vat':
          return 'monsters';
        case 'race':
        case 'races':
        case 'chủng tộc':
        case 'chung toc':
          return 'races';
        case 'spell':
        case 'spells':
        case 'magic':
        case 'ma thuật':
        case 'ma thuat':
          return 'spells';
        case 'class':
        case 'classes':
        case 'chức nghiệp':
        case 'chuc nghiep':
        case 'lưu phái':
        case 'luu phai':
          return 'classes';
        default:
          return c;
      }
    };
    const category = rawCat ? (normalizeCat(rawCat) as RecordCategoryId) : undefined;
    const categoryName =
      typeof rawPayload.categoryName === 'string' && rawPayload.categoryName.trim()
        ? rawPayload.categoryName.trim()
        : undefined;
    const categoryDescription =
      typeof rawPayload.categoryDescription === 'string' && rawPayload.categoryDescription.trim()
        ? rawPayload.categoryDescription.trim()
        : undefined;
    const validIcons = [
      'user',
      'mapPin',
      'box',
      'sparkles',
      'book',
      'skull',
      'users',
      'wand',
      'swords',
    ] as const;
    const rawIcon =
      rawPayload.categoryIcon === 'auto_awesome' ? 'sparkles' : rawPayload.categoryIcon;
    const categoryIcon = validIcons.includes(rawIcon)
      ? (rawIcon as
          | 'user'
          | 'mapPin'
          | 'box'
          | 'sparkles'
          | 'book'
          | 'skull'
          | 'users'
          | 'wand'
          | 'swords')
      : undefined;
    const getDefaultTypeLabel = (cat?: string) => {
      switch (cat) {
        case 'characters':
          return 'OFFICIAL RECORD · CHARACTER';
        case 'places':
          return 'OFFICIAL RECORD · LOCATION';
        case 'items':
          return 'OFFICIAL RECORD · ARTIFACT';
        case 'factions':
          return 'OFFICIAL RECORD · FACTION';
        case 'lore':
          return 'OFFICIAL RECORD · LORE';
        case 'monsters':
          return 'OFFICIAL RECORD · MONSTER';
        case 'races':
          return 'OFFICIAL RECORD · RACE';
        case 'spells':
          return 'OFFICIAL RECORD · SPELL';
        case 'classes':
          return 'OFFICIAL RECORD · CLASS';
        default:
          return undefined;
      }
    };
    const typeLabel = rawPayload.typeLabel
      ? String(rawPayload.typeLabel).trim()
      : getDefaultTypeLabel(category);
    const themes = normalizeRecordThemes(rawPayload.themes);
    const aliases: string[] | undefined = Array.isArray(rawPayload.aliases)
      ? rawPayload.aliases.map((a: any) => String(a || '').trim()).filter(Boolean)
      : undefined;
    const relationships: RecordRelationshipEntry[] | undefined = Array.isArray(
      rawPayload.relationships
    )
      ? (rawPayload.relationships
          .map((r: any) => normalizeRelationshipEntry(r))
          .filter(Boolean) as RecordRelationshipEntry[])
      : undefined;

    // Normalize sections & blocks (supporting section-level delete/update as well)
    const sections: RichRecordSection[] | undefined = Array.isArray(rawPayload.sections)
      ? rawPayload.sections.map((sec: any, sIdx: number) => {
          const secOpRaw = String(sec?.operation || '').trim().toLowerCase();
          const isSecDelete =
            secOpRaw === 'delete' || secOpRaw === 'remove' || sec?.deleted === true;
          const rawSecTitle = String(sec?.title || '').trim();
          const cleanSecTitle =
            !rawSecTitle ||
            isPlaceholderTitle(rawSecTitle) ||
            rawSecTitle.toLowerCase() === payloadTitle.toLowerCase()
              ? ''
              : rawSecTitle;
          return {
            id: String(sec?.id || `sec_${sIdx + 1}`),
            title: cleanSecTitle,
            ...(sec?.title_en ? { title_en: String(sec.title_en).trim() } : {}),
            ...(isSecDelete ? { operation: 'delete' as const, deleted: true } : {}),
            blocks: Array.isArray(sec?.blocks)
              ? sec.blocks.map((blk: any) => {
                  if (!blk || typeof blk !== 'object') {
                    return { kind: 'paragraph' as const, text: String(blk || '') };
                  }
                  if (blk.kind === 'paragraph') {
                    return {
                      kind: 'paragraph' as const,
                      text: String(blk.text || ''),
                      ...(blk.text_en ? { text_en: String(blk.text_en) } : {}),
                    };
                  }
                  if (blk.kind === 'callout') {
                    return {
                      kind: 'callout' as const,
                      title: String(blk.title || blk.label || 'Ghi chú'),
                      body: String(blk.body ?? blk.text ?? blk.value ?? ''),
                      ...(blk.title_en ? { title_en: String(blk.title_en) } : {}),
                      ...(blk.body_en ? { body_en: String(blk.body_en) } : {}),
                    };
                  }
                  if (blk.kind === 'infoCard') {
                    return {
                      kind: 'infoCard' as const,
                      label: String(blk.label || blk.title || 'Thông tin'),
                      value: String(blk.value ?? blk.text ?? blk.body ?? ''),
                      ...(blk.note ? { note: String(blk.note) } : {}),
                      ...(blk.note_en ? { note_en: String(blk.note_en) } : {}),
                      ...(blk.label_en ? { label_en: String(blk.label_en) } : {}),
                      ...(blk.value_en ? { value_en: String(blk.value_en) } : {}),
                    };
                  }
                  if (
                    blk.kind === 'stats' ||
                    blk.kind === 'statRow' ||
                    blk.kind === 'statGrid' ||
                    blk.kind === 'attributes'
                  ) {
                    let statItems: Array<{ label: string; value: string }> = [];
                    if (Array.isArray(blk.items)) {
                      statItems = blk.items
                        .map((it: any) => ({
                          label: String(it?.label ?? it?.name ?? it?.key ?? '').trim(),
                          value: String(it?.value ?? it?.val ?? it?.text ?? '').trim(),
                        }))
                        .filter((it: any) => it.label || it.value);
                    } else if (blk.stats && typeof blk.stats === 'object' && !Array.isArray(blk.stats)) {
                      statItems = Object.entries(blk.stats).map(([k, v]) => ({
                        label: String(k).trim(),
                        value: String(v ?? '').trim(),
                      }));
                    } else if (blk.values && typeof blk.values === 'object' && !Array.isArray(blk.values)) {
                      statItems = Object.entries(blk.values).map(([k, v]) => ({
                        label: String(k).trim(),
                        value: String(v ?? '').trim(),
                      }));
                    } else {
                      const reservedKeys = new Set(['kind', 'id', 'title', 'operation', 'deleted']);
                      statItems = Object.entries(blk)
                        .filter(([k, v]) => !reservedKeys.has(k) && (typeof v === 'string' || typeof v === 'number'))
                        .map(([k, v]) => ({
                          label: String(k).trim(),
                          value: String(v).trim(),
                        }));
                    }
                    return {
                      kind: 'stats' as const,
                      items: statItems,
                    };
                  }
                  if (blk.kind === 'relationships' && Array.isArray(blk.items)) {
                    return {
                      kind: 'relationships' as const,
                      items: blk.items
                        .map((r: any) => normalizeRelationshipEntry(r))
                        .filter(Boolean) as RecordRelationshipEntry[],
                    };
                  }
                  return blk;
                })
              : [],
          };
        })
      : undefined;

    const payload: WorldRecordPayload = {
      recordId,
      title: payloadTitle,
      subtitle: payloadSubtitle,
      summary: payloadSummary,
      revision,
      ...(rawPayload.title_en ? { title_en: String(rawPayload.title_en).trim() } : {}),
      ...(rawPayload.subtitle_en ? { subtitle_en: String(rawPayload.subtitle_en).trim() } : {}),
      ...(rawPayload.lead_en ? { lead_en: String(rawPayload.lead_en).trim() } : {}),
      ...(rawPayload.summary_en ? { summary_en: String(rawPayload.summary_en).trim() } : {}),
      ...(category ? { category } : {}),
      ...(categoryName ? { categoryName } : {}),
      ...(rawPayload.categoryName_en ? { categoryName_en: String(rawPayload.categoryName_en).trim() } : {}),
      ...(categoryDescription ? { categoryDescription } : {}),
      ...(rawPayload.categoryDescription_en ? { categoryDescription_en: String(rawPayload.categoryDescription_en).trim() } : {}),
      ...(categoryIcon ? { categoryIcon } : {}),
      ...(typeLabel ? { typeLabel } : {}),
      ...(rawPayload.typeLabel_en ? { typeLabel_en: String(rawPayload.typeLabel_en).trim() } : {}),
      ...(lead ? { lead } : {}),
      ...(aliases && aliases.length > 0 ? { aliases } : {}),
      ...(themes ? { themes } : {}),
      ...(relationships && relationships.length > 0 ? { relationships } : {}),
      ...(sections && sections.length > 0 ? { sections } : {}),
    };

    changes.push({
      operation: opText,
      recordId,
      recordTitle,
      summary,
      payload,
    });
  }

  const expectedChecksum = computePackageChecksum({
    packageId,
    fromVersion,
    toVersion,
    title,
    description,
    createdAt,
    signature,
    changes,
  });

  const isCustomOrAutoChecksum =
    !decoded.checksum ||
    checksum === 'custom' ||
    checksum === 'auto' ||
    checksum === 'skip' ||
    checksum === 'none' ||
    checksum === '' ||
    checksum === expectedChecksum ||
    checksum.startsWith('LVX-CRC-') ||
    checksum.startsWith('LVX-AUTO') ||
    signature === 'LVX-AUTO-GEN-SIG' ||
    signature.startsWith('LVX-');

  if (!isCustomOrAutoChecksum) {
    throw new WorldUpdateParseException(
      'Checksum package không khớp. Gói cập nhật có thể đã bị chỉnh sửa trái phép hoặc hỏng.'
    );
  }

  return {
    packageId,
    fromVersion,
    toVersion,
    title,
    description,
    changes,
    ...(achievements.length > 0 ? { achievements } : {}),
    createdAt,
    signature,
    checksum: (!decoded.checksum || checksum === 'custom' || checksum === 'auto') ? expectedChecksum : checksum,
  };
}

