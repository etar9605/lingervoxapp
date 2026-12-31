import { LIFE_STAGE_ORDER } from '../components/lives/timelineUtils';
import { fnv1a32 } from '../utils/fnv1a32';
import { BACKUP_FORMAT, OC_FORMAT } from './backupService';
import type { LifeProfile, LivesCollection } from '../types';

const OC_SCHEMA_VERSION = 1;

const text = (v: unknown): string => (typeof v === 'string' ? v : '');
const list = (v: unknown): any[] =>
  Array.isArray(v) ? v.filter((item) => item && typeof item === 'object') : [];
const oneOf = <T extends string>(v: unknown, allowed: readonly T[]): T =>
  allowed.find((item) => item === v) ?? allowed[0];
/** Chỉ ảnh nằm sẵn trong tệp hoặc trong app; địa chỉ ngoài sẽ lộ người mở tệp. */
const isImage = (v: unknown): v is string =>
  typeof v === 'string' && /^(data:image\/|\/(?![/\\]))/.test(v);
/** Bản thảo và nhân vật khác không đi cùng tệp, nên bỏ liên kết tới chúng. */
const isRecordLink = (link: any): boolean =>
  text(link.targetId) !== '' &&
  !['life', 'script'].includes(link.targetType) &&
  !link.targetId.startsWith('life_');

/**
 * Phần của một nhân vật được phép nằm trong tệp OC. Dùng cho cả lúc xuất và lúc nhập,
 * vì tệp nhập vào có thể đã bị sửa.
 */
function toOc(raw: any): LifeProfile {
  const images = Array.isArray(raw.images) ? raw.images.filter(isImage) : [];
  return {
    id: /^[a-z][\w-]*$/i.test(text(raw.id)) ? raw.id : `life_${fnv1a32(JSON.stringify(raw))}`,
    name: text(raw.name),
    age: text(raw.age),
    occupation: text(raw.occupation),
    faction: text(raw.faction),
    faith: text(raw.faith),
    gender: text(raw.gender),
    appearance: text(raw.appearance),
    belief: text(raw.belief),
    fear: text(raw.fear),
    ideal: text(raw.ideal),
    aspiration: text(raw.aspiration),
    personality: text(raw.personality),
    strength: text(raw.strength),
    weakness: text(raw.weakness),
    likes: text(raw.likes),
    dislikes: text(raw.dislikes),
    relationships: list(raw.relationships).map((r, i) => ({
      id: text(r.id) || `rel_${i}`,
      name: text(r.name),
      relation: text(r.relation),
    })),
    linkedItems: list(raw.linkedItems)
      .filter(isRecordLink)
      .map((item) => ({
        targetId: item.targetId,
        label: text(item.label),
        subtitle: text(item.subtitle),
        targetType: 'record' as const,
        matchedTerm: text(item.matchedTerm),
      })),
    ignoredLinkIds: [],
    events: list(raw.events).map((e, i) => ({
      id: text(e.id) || `ev_${i}`,
      title: text(e.title),
      description: text(e.description),
      stage: oneOf(e.stage, LIFE_STAGE_ORDER),
      placementType: oneOf(e.placementType, ['absolute', 'relative', 'unplaced'] as const),
      absoluteDateLabel: text(e.absoluteDateLabel),
      relativeToEventId: text(e.relativeToEventId) || null,
      relativeDirection: oneOf(e.relativeDirection, ['after', 'before', 'concurrent'] as const),
      relativeNote: text(e.relativeNote),
      characterAge: text(e.characterAge),
      location: text(e.location),
      significance: oneOf(e.significance, [
        'milestone',
        'turning_point',
        'crisis',
        'memory',
      ] as const),
      orderIndex: typeof e.orderIndex === 'number' ? e.orderIndex : undefined,
      links: list(e.links)
        .filter(isRecordLink)
        .map((link) => ({
          targetId: link.targetId,
          label: text(link.label),
          typeLabel: text(link.typeLabel),
          targetType: 'record' as const,
        })),
    })),
    images,
    featuredImage: images.find((img: string) => img === raw.featuredImage) ?? '',
  };
}

/** Tệp OC chỉ có nhân vật được chọn: không tên ký giả, thành tựu, bản thảo hay điển tịch. */
export function buildOcFile(lives: LifeProfile[]): { filename: string; content: string } {
  const name = lives.length === 1 ? lives[0].name : `${lives.length} nhân vật`;
  const slug = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return {
    filename: `lingervox-oc-${slug || 'nhan-vat'}.json`,
    content: JSON.stringify(
      { format: OC_FORMAT, schemaVersion: OC_SCHEMA_VERSION, lives: lives.map(toOc) },
      null,
      2
    ),
  };
}

export function readOcFile(source: string): LifeProfile[] {
  let file: any;
  try {
    file = JSON.parse(source);
  } catch {
    throw new Error('Tệp hỏng hoặc không phải tệp OC.');
  }
  if (file?.format === BACKUP_FORMAT) {
    throw new Error('Đây là bản sao lưu cá nhân. Hãy mở ở Cài đặt, mục Sao Lưu & Khôi Phục.');
  }
  const lives = list(file?.lives ?? [file?.life]); // tệp đầu tiên chỉ có một `life`
  if (file?.format !== OC_FORMAT || lives.length === 0) {
    throw new Error('Đây không phải tệp OC của Lingervox.');
  }
  if (!(file.schemaVersion <= OC_SCHEMA_VERSION)) {
    throw new Error('Tệp OC này cần bản app mới hơn.');
  }
  return lives.map(toOc);
}

/** Thêm nhân vật vào máy. Đã có đúng nhân vật này thì thôi; trùng mã mà khác nội dung thì giữ cả hai. */
export function addOc(
  mine: LivesCollection,
  oc: LifeProfile,
  copyLabel: string
): { lives: LivesCollection; id: string; isNew: boolean } {
  const content = JSON.stringify(oc);
  const copyId = `${oc.id}_${fnv1a32(content)}`;
  const current = mine.lives[oc.id];

  if (current && JSON.stringify(toOc(current)) === content) {
    return { lives: mine, id: oc.id, isNew: false };
  }
  if (mine.lives[copyId]) return { lives: mine, id: copyId, isNew: false };

  const added = current
    ? { ...oc, id: copyId, name: `${oc.name} (${copyLabel})`, imported: true }
    : { ...oc, imported: true };
  return {
    lives: { lives: { ...mine.lives, [added.id]: added }, order: [...mine.order, added.id] },
    id: added.id,
    isNew: true,
  };
}
