// Domain models for Lingervox — The Living Codex
import type { Achievement } from '../data/achievements';

export type AppAppearance = 'system' | 'light' | 'dark';
export type ReaderMode = 'continuous' | 'paginated';
export type MobileNavStyle = 'bottom_bar' | 'menu_button';

export interface AppSettings {
  appearance: AppAppearance;
  readerMode: ReaderMode;
  reduceMotion: boolean;
  blueLightReminder: boolean;
  languageCode: 'vi' | 'en';
  suggestLinks: boolean;
  pageTurnEffect?: boolean;
  mobileNavStyle?: MobileNavStyle;
  readerTitleFont?: string;
  readerDropcapFont?: string;
  readerBodyFont?: string;
  readerFontPresetVersion?: number;
}

export type IdentityAuthority = 'bearer' | 'creator' | 'editor';

export interface DigitalIdentity {
  identityId: string;
  bearer: string;
  title: string;
  authorityLevel?: string;
  domain?: string;
  createdAt: string;
  greetingVi: string;
  greetingEn: string;
  authorities: IdentityAuthority[];
  avatarUrl?: string;
  avatarFrame?: string;
  /** `id` thành tựu có dấu sách đang dùng */
  bookmarkId?: string;
  achievementTitle?: string;
  unlockedAchievements?: string[];
}

export interface LingervoxIdentityCard {
  edition: string;
  issueNumber: number;
  issueTotal: number;
  recognitionDate: string;
  signature: string;
  cardId?: string;
}

export interface CreatorCredential {
  format: string;
  version: number;
  keyId: string;
  credentialId: string;
  identityId: string;
  bearer: string;
  title: string;
  authorityLevel?: string;
  domain?: string;
  authorities: IdentityAuthority[];
  issuedAt: string;
  signature: string;
  achievementTitle?: string;
  avatarFrameCode?: string;
}

export interface IdentityStateData {
  digitalIdentity: DigitalIdentity | null;
  card: LingervoxIdentityCard | null;
  hasSeenFirstRecognition: boolean;
  replayGrants: number;
  redeemedReplayCodes: string[];
  lastRecognitionAt: string | null;
  creatorCredential: CreatorCredential | null;
}

export type RecognitionMode = 'first' | 'short' | 'replay';

// Records models
export interface RecordReference {
  id: string;
  title: string;
  typeLabel: string;
  summary: string;
}

export interface InlineTextFragment {
  type: 'text';
  text: string;
}

export interface InlineRefFragment {
  type: 'reference';
  text: string;
  reference: RecordReference;
}

export type InlineFragment = InlineTextFragment | InlineRefFragment;

export interface RecordParagraph {
  fragments: InlineFragment[];
}

export interface InformationLayerContent {
  label: string;
  paragraphs: RecordParagraph[];
}

export interface RelationshipSummaryItem {
  target: RecordReference;
  relationship: string;
  detail: string;
}

export type RecordBlock =
  | { type: 'paragraph'; paragraph: RecordParagraph }
  | { type: 'information'; content: InformationLayerContent }
  | { type: 'relationships'; items: RelationshipSummaryItem[] }
  | { type: 'quote'; text: string };

export interface RecordSection {
  id: string;
  title: string;
  blocks: RecordBlock[];
}

export interface RecordDocument {
  id: string;
  title: string;
  title_en?: string;
  typeLabel: string;
  subtitle: string;
  subtitle_en?: string;
  aliases: string[];
  lead: string;
  lead_en?: string;
  sections: RecordSection[];
}

// Rich Record Models
export interface RichRecordMeta {
  category: string;
  lastUpdatedLabel: string;
}

export interface RecordRelationshipEntry {
  targetId: string;
  name: string;
  relation: string;
  detail?: string;
  subtitle?: string;
}

export type RichBlock =
  | { kind: 'flavor'; text: string; text_en?: string }
  | { kind: 'paragraph'; text: string; text_en?: string }
  | { kind: 'quote'; text: string; text_en?: string; attribution?: string; attribution_en?: string }
  | {
      kind: 'infoCard';
      label: string;
      label_en?: string;
      value: string;
      value_en?: string;
      note?: string;
      note_en?: string;
    }
  | { kind: 'callout'; title: string; title_en?: string; body: string; body_en?: string }
  | { kind: 'image'; url: string; text?: string; text_en?: string; caption?: string; caption_en?: string }
  | {
      kind: 'stats';
      items: { label: string; value: string; label_en?: string; value_en?: string }[];
    }
  | {
      kind: 'table';
      title?: string;
      title_en?: string;
      caption?: string;
      caption_en?: string;
      headers: string[];
      headers_en?: string[];
      rows: string[][];
      rows_en?: string[][];
    }
  | { kind: 'divider' }
  | { kind: 'relationships'; items: RecordRelationshipEntry[] }
  | { kind: 'related'; items: { id: string; title: string; subtitle: string; route?: string }[] };

export interface RichRecordSection {
  id: string;
  title: string;
  title_en?: string;
  blocks: RichBlock[];
  operation?: WorldChangeOperation;
  deleted?: boolean;
}

export interface RichRecordDocument {
  recordId: string;
  meta: RichRecordMeta;
  sections: RichRecordSection[];
}

export interface RecordProgress {
  recordId: string;
  lastSectionId: string;
  lastSectionLabel: string;
  scrollOffset: number;
  updatedAt: string;
  isUpdated: boolean;
  hasViewedCurrentRevision: boolean;
}

export interface PositionBookmark {
  id: string;
  recordId: string;
  recordTitle: string;
  sectionId: string;
  sectionLabel: string;
  createdAt: string;
}

export interface RecordsRuntimeData {
  progress: Record<string, RecordProgress>;
  positionBookmarks: PositionBookmark[];
  viewedDiscoveryIds: string[];
  revealedDiscoveryIds: string[];
}

// Lives models
export type LifeStage = 'prologue' | 'early' | 'turningPoints' | 'journeys' | 'bonds' | 'finale';
export type EventPlacementType = 'absolute' | 'relative' | 'unplaced';
export type EventSignificance = 'milestone' | 'turning_point' | 'crisis' | 'memory';
export type RelativeDirection = 'after' | 'before' | 'concurrent';

export interface LifeEventLink {
  targetId: string;
  label: string;
  typeLabel: string;
  targetType?: 'record' | 'life' | 'script';
}

export interface LifeEvent {
  id: string;
  title: string;
  description: string;
  stage: LifeStage;
  placementType: EventPlacementType;
  absoluteDateLabel: string;
  relativeToEventId?: string | null;
  relativeDirection?: RelativeDirection;
  relativeNote: string;
  characterAge?: string;
  location?: string;
  significance?: EventSignificance;
  orderIndex?: number;
  links: LifeEventLink[];
}

export interface LifeRelationship {
  id: string;
  name: string;
  relation: string;
}

export interface LifeLinkedItem {
  targetId: string;
  label: string;
  subtitle?: string;
  targetType: 'record' | 'script';
  matchedTerm?: string;
}

export interface LifeProfile {
  id: string;
  name: string;
  age: string;
  occupation: string;
  faction: string;
  faith?: string;
  gender: string;
  appearance?: string;
  belief: string;
  fear: string;
  ideal: string;
  aspiration: string;
  personality: string;
  strength: string;
  weakness: string;
  likes: string;
  dislikes: string;
  relationships?: LifeRelationship[];
  linkedItems?: LifeLinkedItem[];
  ignoredLinkIds?: string[];
  events: LifeEvent[];
  images?: string[];
  featuredImage?: string;
  /** Gộp từ tệp của người khác: không tính vào thành tựu của ký giả trong máy. */
  imported?: boolean;
}

export interface LivesCollection {
  lives: Record<string, LifeProfile>;
  order: string[];
}

// Scripts models
export type LinkTargetType = 'officialRecord' | 'life';

export interface LinkCandidate {
  id: string;
  label: string;
  type: LinkTargetType;
  subtitle: string;
}

export interface ConfirmedScriptLink {
  surfaceText: string;
  target: LinkCandidate;
}

export interface ScriptDraft {
  title: string;
  body: string;
  confirmedLinks: ConfirmedScriptLink[];
  ignoredTerms: string[];
  savedAt: string;
}

export interface ScriptVersion {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  confirmedLinks: ConfirmedScriptLink[];
  ignoredTerms: string[];
}

// Bookshelf models
export type BookshelfItemType = 'record' | 'script' | 'life';

export interface BookshelfItem {
  id: string;
  title: string;
  subtitle: string;
  type: BookshelfItemType;
  route: string;
}

export interface BookshelfCollection {
  id: string;
  name: string;
  description: string;
  itemIds: string[];
  createdAt: string;
}

export interface BookshelfBookmark {
  id: string;
  itemId: string;
  note: string;
  createdAt: string;
}

export interface BookshelfStateData {
  collections: BookshelfCollection[];
  bookmarks: BookshelfBookmark[];
  recentItemIds: string[];
}

// Media models
export type LingervoxMediaKind = 'hero' | 'gallery' | 'inline';
export type LingervoxMediaOwnership = 'world' | 'user';

export interface LingervoxMedia {
  id: string;
  assetPath: string;
  caption: string;
  provenance: string;
  kind: LingervoxMediaKind;
  ownership: LingervoxMediaOwnership;
  recordId: string;
  creator: string;
}

// World Updates models
export type WorldChangeOperation = 'add' | 'update' | 'delete';
export type RecordCategoryId =
  | 'characters'
  | 'places'
  | 'items'
  | 'factions'
  | 'lore'
  | 'monsters'
  | 'races'
  | 'spells'
  | 'classes'
  | string;

/** Chủ đề điển tịch do tác giả gắn tay (xem src/utils/recordThemes.ts). */
export interface RecordThemes {
  /** Chủ đề chính (tính 1 điểm cho thành tựu theo chủ đề) */
  primary?: string[];
  /** Chủ đề phụ (tính 0,5 điểm) */
  secondary?: string[];
}

export interface WorldRecordPayload {
  recordId: string;
  title: string;
  title_en?: string;
  subtitle: string;
  subtitle_en?: string;
  summary: string;
  summary_en?: string;
  revision: number;
  deleted?: boolean;
  category?: RecordCategoryId;
  categoryName?: string;
  categoryName_en?: string;
  categoryDescription?: string;
  categoryDescription_en?: string;
  categoryIcon?: 'user' | 'mapPin' | 'box' | 'sparkles' | 'book' | 'skull' | 'users' | 'wand' | 'swords';
  typeLabel?: string;
  typeLabel_en?: string;
  lead?: string;
  lead_en?: string;
  aliases?: string[];
  relationships?: RecordRelationshipEntry[];
  sections?: RichRecordSection[];
  themes?: RecordThemes;
}

export interface WorldUpdateChange {
  operation: WorldChangeOperation;
  recordId: string;
  recordTitle: string;
  summary: string;
  payload: WorldRecordPayload;
}

export interface WorldUpdatePackage {
  packageId: string;
  fromVersion: number;
  toVersion: number;
  title: string;
  description: string;
  changes: WorldUpdateChange[];
  achievements?: Achievement[];
  createdAt: string;
  signature: string;
  checksum: string;
}

export interface RemoteWorldManifest {
  format: 'lingervox-world-manifest';
  latestVersion: number;
  minVersion?: number;
  packageId: string;
  title: string;
  description: string;
  releasedAt: string;
  packageUrl: string;
  encrypted?: boolean;
  checksum?: string;
  changeCount?: number;
}

export interface WorldUpdateHistoryItem {
  packageId: string;
  title: string;
  fromVersion: number;
  toVersion: number;
  appliedAt: string;
  changedRecordIds: string[];
  updatedAchievementIds?: string[];
  source?: 'online' | 'manual';
}

export interface WorldCodexBackup {
  version: number;
  createdAt: string;
  recordsCount: number;
  data: {
    worldVersion: number;
    history: WorldUpdateHistoryItem[];
    overlays?: Record<string, WorldRecordPayload>;
    achievements?: Record<string, Achievement>;
    deletedRecordIds?: string[];
    deletedAchievementIds?: string[];
    remoteEndpointUrl?: string;
    activeRecordIds?: string[];
  };
}

export interface WorldUpdateStateData {
  worldVersion: number;
  history: WorldUpdateHistoryItem[];
  overlays?: Record<string, WorldRecordPayload>;
  achievements?: Record<string, Achievement>;
  deletedRecordIds?: string[];
  deletedAchievementIds?: string[];
  remoteEndpointUrl?: string;
  autoCheckEnabled?: boolean;
  lastCheckedAt?: string | null;
  dismissedVersion?: number | null;
}

// Search
export type SearchResultType = 'officialRecord' | 'life' | 'script';

export interface SearchResultItem {
  id: string;
  title: string;
  subtitle: string;
  type: SearchResultType;
  route: string;
  searchableText: string;
  locationLabel?: string;
  snippet?: string;
  anchorId?: string;
  searchQuery?: string;
  sectionId?: string;
  sectionTitle?: string;
  sectionsWithText?: { sectionId: string; sectionTitle: string; text: string }[];
}


