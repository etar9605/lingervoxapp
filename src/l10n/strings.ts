import { LifeStage } from '../types';

export interface StringDictionary {
  isVietnamese: boolean;
  t: (vi: string, en: string) => string;
  home: string;
  records: string;
  scripts: string;
  shelf: string;
  search: string;
  settings: string;
  identity: string;
  continueReading: string;
  dailyDiscovery: string;
  explore: string;
  openAgain: string;
  recordsDescription: string;
  scriptsDescription: string;
  bookshelfDescription: string;
  updatedPageLead: string;
  updatedPageLabel: (title: string) => string;
  cancel: string;
  create: string;
  delete: string;
  rename: string;
  done: string;
  close: string;
  continueLabel: string;
  save: string;
  saved: string;
  paste: string;
  preview: string;
  apply: string;
  remove: string;
  edit: string;
  add: string;
  newLabel: string;
  ignore: string;
  review: string;
  openRecord: string;
  searchLingervox: string;
  all: string;
  lives: string;
  officialRecords: string;
  yourLives: string;
  yourScripts: string;
  recentLabel: string;
  recentLife: string;
  recentScript: string;
  recentlyReadRecord: string;
  noSearchResult: (query: string) => string;
  noSuchName: string;
  readingAppearance: string;
  appearance: string;
  system: string;
  light: string;
  dark: string;
  readingMode: string;
  continuous: string;
  paginated: string;
  reduceMotion: string;
  reduceMotionDescription: string;
  blueLightReminder: string;
  blueLightReminderDescription: string;
  language: string;
  uiLanguageNote: string;
  saving: string;
  writing: string;
  suggestLinks: string;
  suggestLinksDescription: string;
  dataBackup: string;
  exportBackup: string;
  exportBackupDescription: string;
  worldUpdates: string;
  worldUpdatesDescription: string;
  storageMedia: string;
  storageMediaDescription: string;
  aboutLingervox: string;
  aboutDescription: string;
  lifeStageLabel: (stage: LifeStage) => string;
  recordSectionTitle: (source: string) => string;
  collect: string;
  recent: string;
  richBlockLabel: (source: string) => string;
  continueFrom: (section: string) => string;
  verified: string;
  readingMinutes: (minutes: number) => string;
  officialCanon: string;
  recordCategoryLabel: (source: string) => string;
  worldDataVersionLabel: (source: string) => string;
  recordUnavailable: string;
  openAvailableRecord: string;
  searchRecords: string;
  exploreRecords: string;
  sectionIndex: string;
  relationships: string;
  graph: string;
  list: string;
  bookmarkPosition: string;
  positionBookmarkAdded: string;
  readingBookmarks: string;
  savedPositions: string;
  noReadingBookmarks: string;
  newLife: string;
  lifeNotFound: string;
  name: string;
  age: string;
  occupation: string;
  faction: string;
  gender: string;
  belief: string;
  fear: string;
  ideal: string;
  aspiration: string;
  personality: string;
  strength: string;
  weakness: string;
  likes: string;
  dislikes: string;
  identitySection: string;
  innerLifeSection: string;
  traitsSection: string;
  createVersion: string;
  versionCreated: string;
  versionHistory: string;
  clearVersionHistory: string;
  clearVersionHistoryQuestion: string;
  clearVersionHistoryExplanation: string;
  versionHistoryCleared: string;
  bookmark: string;
  removeBookmark: string;
  itemCount: (count: number) => string;
  savedItemCount: (count: number) => string;
  recentScripts: string;
  writeScript: string;
  writingMode: string;
  structureMode: string;
  noVersionsYet: string;
  savedAt: (time: string) => string;
  untitledScript: string;
  writeYourStory: string;
  linkedContent: string;
  noLinkedContent: string;
  editLife: string;
  timeline: string;
  addEvent: string;
  newEvent: string;
  editEvent: string;
  placement: string;
  absolute: string;
  relative: string;
  unplaced: string;
  life: string;
  yourLife: string;
  lifeStructure: string;
  deleteLife: string;
  deleteLifeQuestion: string;
  lifeNoLongerExists: string;
  lifeStillHasRoomToGrow: string;
  noEventsYet: string;
  eventCount: (count: number) => string;
  writtenByBearer: string;
  yes: string;
  no: string;
  deleteLifeExplanation: (props: {
    name: string;
    scriptLinks: number;
    collections: number;
    collectionNames: string;
    bookmarked: boolean;
  }) => string;
  eventTitle: string;
  eventDescription: string;
  lifeStage: string;
  dateAgeEra: string;
  relativeToEvent: string;
  chooseEvent: string;
  relativeDescription: string;
  relativeHint: string;
  deleteEvent: string;
  linkAyinviel: string;
  linkZerbrechens: string;
  officialRecord: string;
  bookshelf: string;
  recentlyGathered: string;
  collections: string;
  bookmarks: string;
  allItems: string;
  newCollection: string;
  collectionName: string;
  emptyShelfTitle: string;
  emptyShelfBody: string;
  items: string;
  collectionNotFound: string;
  emptyCollection: string;
  addItem: string;
  addToCollection: string;
  removeFromCollection: string;
  renameCollection: string;
  deleteCollection: string;
  deleteCollectionQuestion: string;
  deleteCollectionExplanation: (name: string) => string;
  description: string;
  allAvailableItemsAlreadyHere: string;
  savedItems: string;
  noBookmarksYet: string;
  bookshelfItem: string;
  bookshelfItemNotFound: string;
  collectedItem: string;
  acquiredFrom: (source: string) => string;
  stableReferenceDescription: string;
  noCollectionsAvailable: string;
  openScript: string;
  openLife: string;
  lingervoxIdentity: string;
  recognizeAgain: string;
  redeemCode: string;
  bearer: string;
  recognition: string;
  edition: string;
  issue: string;
  recognitionDate: string;
  signatureOfAyin: string;
  enterLingervox: string;
  welcomeBack: string;
  livingCodex: string;
  applicationVersion: string;
  developmentPhase: string;
  createdBy: string;
  inWorldCreator: string;
  buildChannel: string;
  prototypeChannel: string;
  worldDataLabel: string;
  worldDataMode: string;
  designMotto: string;
  aboutPrinciples: string;
  removeLink: string;
  linkRecognized: (term: string) => string;
  possibleLinks: (count: number) => string;
  restoreThisBackup: string;
  restore: string;
  recoverySnapshotMissing: string;
  undoLastRestore: string;
  undoRestore: string;
  recoverySnapshotAvailable: string;
  recoverySnapshotDescription: string;
  portableBackup: string;
  restoreSection: string;
  backupJson: string;
  validate: string;
  restoreValidatedBackup: string;
  applyWorldUpdateQuestion: string;
  worldUpdateApplyExplanation: (props: {
    fromVersion: number;
    toVersion: number;
    changeCount: number;
  }) => string;
  worldUpdateApplied: string;
  worldUpdateFailed: string;
  prototypeOptions: string;
  giftCode: string;
  redeem: string;
  giftCodeSuccess: string;
  giftCodeInvalid: string;
  sectionIndexTooltip: string;
  searchMatch: string;
  linkedAs: (text: string) => string;
  linkedFromYourScripts: string;
  worldRevisionLabel: (revision: number) => string;
  worldData: string;
  importUpdatePackage: string;
  updateJson: string;
  loadSample: string;
  updatePreview: string;
  applyUpdate: string;
  updateHistory: string;
  copyBackupJson: string;
  importBackup: string;
  validateRestore: string;
}

export function getStrings(lang: 'vi' | 'en'): StringDictionary {
  const isVi = lang === 'vi';
  const t = (vi: string, en: string) => (isVi ? vi : en);

  return {
    isVietnamese: isVi,
    t,
    home: t('Trang đầu', 'Living Page'),
    records: t('Điển tịch', 'Records'),
    scripts: t('Bản thảo', 'Scripts'),
    shelf: t('Tàng thư', 'Bookshelf'),
    search: t('Tìm kiếm', 'Search'),
    settings: t('Cài đặt', 'Settings'),
    identity: t('Danh tính', 'Identity'),
    continueReading: t('Đọc tiếp', 'Continue Reading'),
    dailyDiscovery: t('Khám phá hôm nay', 'Daily Discovery'),
    explore: t('Khám phá', 'Explore'),
    openAgain: t('Mở lại', 'Open again'),
    recordsDescription: t(
      'Khám phá những gì Bản Thảo Du Ngữ đã ghi lại.',
      'Explore what Lingervox has recorded.'
    ),
    scriptsDescription: t(
      'Những nhân vật và câu chuyện do Ký giả viết nên.',
      'Lives and stories written by the Bearer.'
    ),
    bookshelfDescription: t(
      'Những gì bạn đã thu thập và gìn giữ.',
      'What you have gathered and preserved.'
    ),
    updatedPageLead: t(
      'Một trang bạn từng đọc… dường như đã có thêm những dòng chữ mới.',
      'A page you once read… seems to carry new lines of ink.'
    ),
    updatedPageLabel: (title: string) => t(`${title} · Nét mực mới`, `${title} · New Ink`),
    cancel: t('Hủy', 'Cancel'),
    create: t('Tạo', 'Create'),
    delete: t('Xóa', 'Delete'),
    rename: t('Đổi tên', 'Rename'),
    done: t('Xong', 'Done'),
    close: t('Đóng', 'Close'),
    continueLabel: t('Tiếp tục', 'Continue'),
    save: t('Lưu', 'Save'),
    saved: t('Đã lưu', 'Saved'),
    paste: t('Dán', 'Paste'),
    preview: t('Xem trước', 'Preview'),
    apply: t('Áp dụng', 'Apply'),
    remove: t('Gỡ bỏ', 'Remove'),
    edit: t('Chỉnh sửa', 'Edit'),
    add: t('Thêm', 'Add'),
    newLabel: t('Mới', 'New'),
    ignore: t('Bỏ qua', 'Ignore'),
    review: t('Xem lại', 'Review'),
    openRecord: t('Mở Điển tịch', 'Open Record'),
    searchLingervox: t('Tìm trong Bản Thảo Du Ngữ', 'Search Lingervox'),
    all: t('Tất cả', 'All'),
    lives: t('Nhân vật', 'Lives'),
    officialRecords: t('Điển tịch chính thức', 'Official Records'),
    yourLives: t('Nhân vật của bạn', 'Your Lives'),
    yourScripts: t('Bản thảo của bạn', 'Your Scripts'),
    recentLabel: t('GẦN ĐÂY', 'RECENT'),
    recentLife: t('Nhân vật gần đây', 'Recent Life'),
    recentScript: t('Bản thảo gần đây', 'Recent Script'),
    recentlyReadRecord: t('Vừa đọc', 'Recently read'),
    noSearchResult: (query: string) =>
      t(`Không tìm thấy kết quả cho “${query}”.`, `No results found for “${query}”.`),
    noSuchName: t(
      'Bản Thảo Du Ngữ không tìm thấy cái tên ấy giữa những trang sách.',
      'Lingervox finds no such name among these pages.'
    ),
    readingAppearance: t('Đọc & hiển thị', 'Reading & Appearance'),
    appearance: t('Giao diện', 'Appearance'),
    system: t('Theo hệ thống', 'System'),
    light: t('Sáng', 'Light'),
    dark: t('Tối', 'Dark'),
    readingMode: t('Chế độ đọc', 'Reading Mode'),
    continuous: t('Liên tục', 'Continuous'),
    paginated: t('Phân trang', 'Paginated'),
    reduceMotion: t('Giảm chuyển động ma thuật', 'Reduce Magical Motion'),
    reduceMotionDescription: t(
      'Dùng phiên bản tĩnh hoặc giảm chuyển động.',
      'Use static or reduced-motion equivalents.'
    ),
    blueLightReminder: t('Nhắc giảm ánh sáng xanh', 'Blue-light Reminder'),
    blueLightReminderDescription: t(
      'Lời nhắc nhẹ của Etar khi đọc lâu vào ban đêm.',
      'Etar’s Note may gently remind you during long night reading.'
    ),
    language: t('Ngôn ngữ', 'Language'),
    uiLanguageNote: t(
      'Ngôn ngữ giao diện không tự dịch nội dung của người dùng.',
      'UI Language does not translate User Content.'
    ),
    saving: t('Đang lưu…', 'Saving…'),
    writing: t('Viết', 'Writing'),
    suggestLinks: t('Gợi ý liên kết khi viết', 'Suggest Links while Writing'),
    suggestLinksDescription: t(
      'Liên kết thủ công và các liên kết đã tạo vẫn được giữ.',
      'Manual Linking and existing links remain available.'
    ),
    dataBackup: t('Dữ liệu & sao lưu', 'Data & Backup'),
    exportBackup: t('Xuất bản sao lưu', 'Export Backup'),
    exportBackupDescription: t(
      'Sao chép dữ liệu người dùng dưới dạng JSON',
      'Copy User Data as JSON'
    ),
    worldUpdates: t('Cập nhật thế giới', 'World Updates'),
    worldUpdatesDescription: t(
      'Nhập gói World Data gia tăng',
      'Import incremental World Data packages'
    ),
    storageMedia: t('Dung lượng & media', 'Storage & Media'),
    storageMediaDescription: t('Chỉ quản lý media của người dùng', 'Manage User Media only'),
    aboutLingervox: t('Về Bản Thảo Du Ngữ', 'About Lingervox'),
    aboutDescription: t(
      'Phiên bản, người tạo và các nguyên tắc',
      'Version, creator, and principles'
    ),
    lifeStageLabel: (stage: LifeStage) => {
      switch (stage) {
        case 'prologue':
          return t('Khai bút', 'Prologue');
        case 'early':
          return t('Thuở đầu', 'Early');
        case 'turningPoints':
          return t('Bước ngoặt', 'Turning Points');
        case 'journeys':
          return t('Hành trình', 'Journeys');
        case 'bonds':
          return t('Nhân duyên', 'Bonds');
        case 'finale':
          return t('Hồi kết', 'Finale');
      }
    },
    recordSectionTitle: (source: string) => {
      switch (source) {
        case 'Prologue':
        case 'Khai bút':
          return t('Khai bút', 'Prologue');
        case 'Appearance':
        case 'Ngoại hình':
          return t('Ngoại hình', 'Appearance');
        case 'Personality':
        case 'Tính cách':
          return t('Tính cách', 'Personality');
        case 'Interpretation':
        case 'Diễn giải':
          return t('Diễn giải', 'Interpretation');
        case 'History':
        case 'Lịch sử':
          return t('Lịch sử', 'History');
        case 'Related Records':
        case 'Điển tịch liên quan':
          return t('Điển tịch liên quan', 'Related Records');
        case 'Worship':
        case 'Tín ngưỡng':
          return t('Tín ngưỡng', 'Worship');
        case 'Ritual':
        case 'Nghi lễ':
          return t('Nghi lễ', 'Ritual');
        case 'Figures':
        case 'Nhân vật':
          return t('Nhân vật', 'Figures');
        case 'description':
        case 'Mô tả':
          return t('Mô tả', 'Description');
        case 'information':
        case 'Thông tin':
          return t('Thông tin', 'Information');
        case 'combat':
        case 'Phong cách chiến đấu':
          return t('Phong cách chiến đấu', 'Combat Style');
        case 'folklore':
        case 'Truyền thuyết dân gian':
          return t('Truyền thuyết dân gian', 'Folklore');
        default:
          return source;
      }
    },
    collect: t('THU THẬP', 'COLLECT'),
    recent: t('Gần đây', 'Recent'),
    richBlockLabel: (source: string) => {
      switch (source) {
        case 'Known appearance':
          return t('Ngoại hình được ghi nhận', 'Known appearance');
        case 'Interpretation':
          return t('Diễn giải', 'Interpretation');
        case 'Ritual':
          return t('Nghi lễ', 'Ritual');
        case 'Noted reign':
          return t('Triều đại ghi nhận', 'Noted reign');
        default:
          return source;
      }
    },
    continueFrom: (section: string) => {
      const localSec =
        section === 'Prologue' || section === 'Khai bút' ? t('Khai bút', 'Prologue') : section;
      return t(`Tiếp tục từ “${localSec}”`, `Continue from “${localSec}”`);
    },
    verified: t('Đã xác thực', 'Verified'),
    readingMinutes: (minutes: number) => t(`${minutes} phút đọc`, `${minutes} min read`),
    officialCanon: t('Chính sử', 'Official Canon'),
    recordCategoryLabel: (source: string) => {
      if (!source) return '';
      const trimmed = source.trim();
      const upper = trimmed.toUpperCase();

      // Handle composite format like "Official Record · Character" or "OFFICIAL RECORD · NATION"
      if (upper.includes('OFFICIAL RECORD ·') || upper.includes('OFFICIAL RECORD · ')) {
        const sub = trimmed.replace(/^OFFICIAL RECORD\s*·\s*/i, '').trim();
        const subUpper = sub.toUpperCase();
        let translatedSub = sub;
        if (subUpper === 'CHARACTER' || subUpper === 'CHARACTERS')
          translatedSub = t('Nhân vật', 'Character');
        else if (subUpper === 'DEITY') translatedSub = t('Thần linh', 'Deity');
        else if (subUpper === 'NATION') translatedSub = t('Quốc gia', 'Nation');
        else if (subUpper === 'LOCATION' || subUpper === 'PLACE' || subUpper === 'PLACES')
          translatedSub = t('Địa điểm', 'Location');
        else if (subUpper === 'ARTIFACT') translatedSub = t('Bảo vật', 'Artifact');
        else if (subUpper === 'ITEM' || subUpper === 'ITEMS' || subUpper === 'MAGIC ITEM')
          translatedSub = t('Vật phẩm', 'Item');
        else if (subUpper === 'LORE') translatedSub = t('Tri thức', 'Lore');
        else if (subUpper === 'FACTION' || subUpper === 'FACTIONS')
          translatedSub = t('Phe phái', 'Faction');
        else if (subUpper === 'MONSTER' || subUpper === 'MONSTERS')
          translatedSub = t('Ma vật', 'Monster');
        else if (subUpper === 'RACE' || subUpper === 'RACES')
          translatedSub = t('Chủng tộc', 'Race');
        else if (subUpper === 'SPELL' || subUpper === 'SPELLS')
          translatedSub = t('Ma thuật', 'Spell');
        else if (subUpper === 'CLASS' || subUpper === 'CLASSES')
          translatedSub = t('Lưu phái', 'Class');
        else if (subUpper === 'ARCHMAGE') translatedSub = t('Đại pháp sư', 'Archmage');
        else if (subUpper === 'EXPANSION') translatedSub = t('Bản mở rộng', 'Expansion');
        return `${t('Điển tịch chính thức', 'Official Record')} · ${translatedSub}`;
      }

      switch (upper) {
        case 'DEITY':
        case 'THẦN LINH':
          return t('Thần linh', 'Deity');
        case 'CHARACTER':
        case 'CHARACTERS':
        case 'NHÂN VẬT':
          return t('Nhân vật', 'Character');
        case 'ARCHMAGE':
        case 'ĐẠI PHÁP SƯ':
          return t('Đại pháp sư', 'Archmage');
        case 'NATION':
        case 'QUỐC GIA':
          return t('Quốc gia', 'Nation');
        case 'LOCATION':
        case 'PLACE':
        case 'PLACES':
        case 'ĐỊA ĐIỂM':
        case 'ĐỊA DANH':
          return t('Địa điểm', 'Location');
        case 'ARTIFACT':
        case 'BẢO VẬT':
          return t('Bảo vật', 'Artifact');
        case 'ITEM':
        case 'ITEMS':
        case 'VẬT PHẨM':
          return t('Vật phẩm', 'Item');
        case 'LORE':
        case 'TRI THỨC':
          return t('Tri thức', 'Lore');
        case 'FACTION':
        case 'FACTIONS':
        case 'PHE PHÁI':
        case 'THẾ LỰC':
          return t('Phe phái', 'Faction');
        case 'MONSTER':
        case 'MONSTERS':
        case 'MA VẬT':
          return t('Ma vật', 'Monster');
        case 'RACE':
        case 'RACES':
        case 'CHỦNG TỘC':
          return t('Chủng tộc', 'Race');
        case 'SPELL':
        case 'SPELLS':
        case 'MA THUẬT':
          return t('Ma thuật', 'Spell');
        case 'CLASS':
        case 'CLASSES':
        case 'CHỨC NGHIỆP':
        case 'LƯU PHÁI':
          return t('Lưu phái', 'Class');
        case 'EXPANSION':
        case 'BẢN MỞ RỘNG':
          return t('Bản mở rộng', 'Expansion');
        case 'BEARER':
        case 'KÝ GIẢ':
          return t('Ký giả', 'Bearer');
        case 'YOUR SCRIPT':
        case 'BẢN THẢO CỦA BẠN':
          return t('Bản thảo của bạn', 'Your Script');
        case 'OFFICIAL RECORD':
        case 'ĐIỂN TỊCH CHÍNH THỨC':
          return t('Điển tịch chính thức', 'Official Record');
        default:
          return source;
      }
    },
    worldDataVersionLabel: (source: string) => {
      const match = /^World Data v(\d+)$/.exec(source.trim());
      if (!match) return source;
      return t(`Nét mực v${match[1]}`, `Ink Revision v${match[1]}`);
    },
    recordUnavailable: t(
      'Điển tịch này chưa có trong bản hiện tại.',
      'This Record is not available in the current build.'
    ),
    openAvailableRecord: t('Mở Điển tịch', 'Open Record'),
    searchRecords: t('Tìm trong Điển tịch', 'Search the Records'),
    exploreRecords: t('Khám phá', 'Explore'),
    sectionIndex: t('Mục lục', 'Section Index'),
    relationships: t('Các mối quan hệ', 'Relationships'),
    graph: t('Sơ đồ', 'Graph'),
    list: t('Danh sách', 'List'),
    bookmarkPosition: t('Đánh dấu vị trí hiện tại', 'Bookmark current position'),
    positionBookmarkAdded: t('Đã đánh dấu vị trí đọc', 'Position bookmark added'),
    readingBookmarks: t('Dấu trang đang đọc', 'Reading Bookmarks'),
    savedPositions: t('Vị trí đã lưu', 'Saved Positions'),
    noReadingBookmarks: t(
      'Chưa có vị trí đọc nào được đánh dấu.',
      'No reading positions have been bookmarked.'
    ),
    newLife: t('Nhân vật mới', 'New Life'),
    lifeNotFound: t('Không tìm thấy nhân vật này.', 'Life not found.'),
    name: t('Tên', 'Name'),
    age: t('Tuổi', 'Age'),
    occupation: t('Nghề nghiệp', 'Occupation'),
    faction: t('Phe phái', 'Faction'),
    gender: t('Giới tính', 'Gender'),
    belief: t('Niềm tin', 'Belief'),
    fear: t('Nỗi sợ', 'Fear'),
    ideal: t('Lý tưởng', 'Ideal'),
    aspiration: t('Khát vọng', 'Aspiration'),
    personality: t('Tính cách', 'Personality'),
    strength: t('Sở trường', 'Strength'),
    weakness: t('Sở đoản', 'Weakness'),
    likes: t('Yêu thích', 'Likes'),
    dislikes: t('Không thích', 'Dislikes'),
    identitySection: t('DANH TÍNH', 'IDENTITY'),
    innerLifeSection: t('NỘI TÂM', 'INNER LIFE'),
    traitsSection: t('ĐẶC ĐIỂM', 'TRAITS'),
    createVersion: t('Ghi phiên bản hiện tại', 'Save current version'),
    versionCreated: t('Đã ghi phiên bản hiện tại', 'Current version saved'),
    versionHistory: t('Lịch sử phiên bản', 'Version history'),
    clearVersionHistory: t('Xóa lịch sử chỉnh sửa', 'Clear edit history'),
    clearVersionHistoryQuestion: t('Xóa toàn bộ lịch sử chỉnh sửa?', 'Clear all edit history?'),
    clearVersionHistoryExplanation: t(
      'Thao tác này chỉ xóa các phiên bản đã lưu trước đây. Bản thảo hiện tại vẫn được giữ nguyên.',
      'This only deletes previously saved versions. The current Script remains unchanged.'
    ),
    versionHistoryCleared: t('Đã xóa lịch sử chỉnh sửa.', 'Edit history cleared.'),
    bookmark: t('Đánh dấu', 'Bookmark'),
    removeBookmark: t('Gỡ dấu trang', 'Remove bookmark'),
    itemCount: (count: number) => t(`${count} mục`, `${count} item${count === 1 ? '' : 's'}`),
    savedItemCount: (count: number) => t(`${count} mục đã lưu`, `${count} saved items`),
    recentScripts: t('Bản thảo gần đây', 'Recent Scripts'),
    writeScript: t('Viết bản thảo', 'Write a Script'),
    writingMode: t('Viết', 'Writing'),
    structureMode: t('Cấu trúc', 'Structure'),
    noVersionsYet: t('Chưa có phiên bản nào được tạo.', 'No versions have been created yet.'),
    savedAt: (time: string) => t(`Đã lưu ${time}`, `Saved ${time}`),
    untitledScript: t('Bản thảo chưa đặt tên', 'Untitled Script'),
    writeYourStory: t('Hãy viết câu chuyện của bạn…', 'Write your story…'),
    linkedContent: t('Nội dung đã liên kết', 'Linked Content'),
    noLinkedContent: t('Chưa có nội dung được liên kết.', 'No linked content yet.'),
    editLife: t('Chỉnh sửa nhân vật', 'Edit Life'),
    timeline: t('Dòng thời gian', 'Timeline'),
    addEvent: t('Thêm sự kiện', 'Add Event'),
    newEvent: t('Sự kiện mới', 'New Event'),
    editEvent: t('Chỉnh sửa sự kiện', 'Edit Event'),
    placement: t('Vị trí', 'Placement'),
    absolute: t('Tuyệt đối', 'Absolute'),
    relative: t('Tương đối', 'Relative'),
    unplaced: t('Chưa đặt', 'Unplaced'),
    life: t('Nhân vật', 'Life'),
    yourLife: t('Nhân vật của bạn', 'Your Life'),
    lifeStructure: t('Cấu trúc nhân vật', 'Life Structure'),
    deleteLife: t('Xóa nhân vật', 'Delete Life'),
    deleteLifeQuestion: t('Xóa nhân vật?', 'Delete Life?'),
    lifeNoLongerExists: t('Nhân vật này không còn tồn tại.', 'This Life no longer exists.'),
    lifeStillHasRoomToGrow: t(
      'Nhân vật này vẫn còn nhiều điều để viết tiếp.',
      'This Life still has room to grow.'
    ),
    noEventsYet: t('Chưa có sự kiện nào.', 'No events yet.'),
    eventCount: (count: number) =>
      t(`${count} sự kiện`, `${count} event${count === 1 ? '' : 's'}`),
    writtenByBearer: t('Được Ký giả chấp bút', 'Written by the Bearer'),
    yes: t('Có', 'Yes'),
    no: t('Không', 'No'),
    deleteLifeExplanation: ({
      name,
      scriptLinks,
      collections,
      collectionNames,
      bookmarked,
    }) =>
      t(
        `${name} hiện đang được tham chiếu bởi:\n` +
          `• ${scriptLinks} liên kết trong Bản thảo\n` +
          `• ${collections} Bộ sưu tập${collectionNames ? `: ${collectionNames}` : ''}\n` +
          `• Dấu trang: ${bookmarked ? 'Có' : 'Không'}\n\n` +
          `Khi xóa nhân vật này, các tham chiếu trên cũng sẽ được gỡ. Những từ đã viết trong Bản thảo vẫn được giữ như văn bản thông thường.`,
        `${name} is currently referenced by:\n` +
          `• ${scriptLinks} Script link(s)\n` +
          `• ${collections} Collection(s)${collectionNames ? `: ${collectionNames}` : ''}\n` +
          `• Bookmark: ${bookmarked ? 'Yes' : 'No'}\n\n` +
          `Deleting this Life removes those references too. Script words remain as ordinary text — no dead links.`
      ),
    eventTitle: t('Tên sự kiện', 'Event title'),
    eventDescription: t('Mô tả', 'Description'),
    lifeStage: t('Giai đoạn nhân vật', 'Life stage'),
    dateAgeEra: t('Ngày / tuổi / niên đại', 'Date / age / era'),
    relativeToEvent: t('Tương đối với sự kiện', 'Relative to event'),
    chooseEvent: t('Chọn một sự kiện', 'Choose an event'),
    relativeDescription: t('Mô tả quan hệ thời gian', 'Relative description'),
    relativeHint: t('Ba năm sau…', 'Three years after...'),
    deleteEvent: t('Xóa sự kiện', 'Delete Event'),
    linkAyinviel: t('Liên kết Ayinviel', 'Link Ayinviel'),
    linkZerbrechens: t('Liên kết Zerbrechens', 'Link Zerbrechens'),
    officialRecord: t('Điển tịch chính thức', 'Official Record'),
    bookshelf: t('Kệ sách', 'Bookshelf'),
    recentlyGathered: t('Vừa được thu thập', 'Recently Gathered'),
    collections: t('Bộ sưu tập', 'Collections'),
    bookmarks: t('Dấu trang', 'Bookmarks'),
    allItems: t('Tất cả vật phẩm', 'All Items'),
    newCollection: t('Bộ sưu tập mới', 'New Collection'),
    collectionName: t('Tên bộ sưu tập', 'Collection name'),
    emptyShelfTitle: t('Kệ sách vẫn còn trống.', 'The shelf is still empty.'),
    emptyShelfBody: t(
      'Một chiếc giá trống không phải là một trạng thái thất bại.',
      'An empty shelf is not a failure state.'
    ),
    items: t('Mục đã lưu', 'Items'),
    collectionNotFound: t('Không tìm thấy bộ sưu tập.', 'Collection not found.'),
    emptyCollection: t('Bộ sưu tập này hiện đang trống.', 'This collection is empty.'),
    addItem: t('Thêm mục', 'Add item'),
    addToCollection: t('Thêm vào bộ sưu tập', 'Add to Collection'),
    removeFromCollection: t('Gỡ khỏi bộ sưu tập', 'Remove from collection'),
    renameCollection: t('Đổi tên bộ sưu tập', 'Rename Collection'),
    deleteCollection: t('Xóa bộ sưu tập', 'Delete Collection'),
    deleteCollectionQuestion: t('Xóa bộ sưu tập?', 'Delete Collection?'),
    deleteCollectionExplanation: (name: string) =>
      t(
        `Thao tác này chỉ xóa bộ sưu tập “${name}”. Các Điển tịch, Bản thảo, Nhân vật và dấu trang bên trong sẽ không bị xóa.`,
        `This removes “${name}” only. The Records, Scripts, Lives, and bookmarks inside it are not deleted.`
      ),
    description: t('Mô tả', 'Description'),
    allAvailableItemsAlreadyHere: t(
      'Tất cả mục hiện có đều đã nằm trong bộ sưu tập này.',
      'All available items are already here.'
    ),
    savedItems: t('Mục đã lưu', 'Saved Items'),
    noBookmarksYet: t('Chưa có dấu trang nào.', 'No bookmarks yet.'),
    bookshelfItem: t('Mục trong Kệ sách', 'Bookshelf Item'),
    bookshelfItemNotFound: t('Không tìm thấy mục này trong Kệ sách.', 'Bookshelf item not found.'),
    collectedItem: t('Mục đã thu thập', 'Collected Item'),
    acquiredFrom: (source: string) => t(`Thu thập từ ${source}.`, `Acquired from ${source}.`),
    stableReferenceDescription: t(
      'Mục trong Kệ sách lưu một tham chiếu ổn định tới nội dung nguồn; nó không sao chép lore hoặc dữ liệu người dùng.',
      'This Shelf entry stores a stable reference to the source item. It does not duplicate its lore or User Content.'
    ),
    noCollectionsAvailable: t('Chưa có bộ sưu tập nào.', 'No Collections available.'),
    openScript: t('Mở Bản thảo', 'Open Script'),
    openLife: t('Mở nhân vật', 'Open Life'),
    lingervoxIdentity: t('Danh tính Bản Thảo Du Ngữ', 'Lingervox Identity'),
    recognizeAgain: t('Nhận diện lại', 'Recognize Again'),
    redeemCode: t('Nhập mã quà tặng', 'Redeem Code'),
    bearer: t('Ký giả', 'Bearer'),
    recognition: t('Danh xưng', 'Recognition'),
    edition: t('Phiên bản', 'Edition'),
    issue: t('Số phát hành', 'Issue'),
    recognitionDate: t('Ngày nhận diện', 'Date of Recognition'),
    signatureOfAyin: t('Chữ ký của Ayin', 'Signature of Ayin'),
    enterLingervox: t('Bước vào Bản Thảo Du Ngữ', 'Enter Lingervox'),
    welcomeBack: t('Chào mừng trở lại', 'Welcome back'),
    livingCodex: t('Ma Đạo Thư', 'The Living Codex'),
    applicationVersion: t('Phiên bản ứng dụng', 'Application Version'),
    developmentPhase: t('Giai đoạn phát triển', 'Development Phase'),
    createdBy: t('Người tạo', 'Created by'),
    inWorldCreator: t('Người sáng tạo trong thế giới', 'In-world creator'),
    buildChannel: t('Kênh bản dựng', 'Build channel'),
    prototypeChannel: t('Nguyên mẫu', 'Prototype'),
    worldDataLabel: t('Dữ liệu thế giới', 'World Data'),
    worldDataMode: t(
      'Gói ngoại tuyến + dữ liệu bổ sung cục bộ',
      'Offline package + local overlay'
    ),
    designMotto: t('Cấu trúc hiện đại × Hồn xưa', 'Modern Structure × Ancient Soul'),
    aboutPrinciples: t(
      'Thứ bậc thông tin đứng trước trang trí.\n\n' +
        'Hồn xưa nằm trong từng chi tiết, không nằm trong sự bất tiện.\n\n' +
        'Hệ quả càng lớn, Bản Thảo Du Ngữ càng phải minh bạch.\n\n' +
        'Ma thuật không bao giờ được tạo ra độ trễ.',
      'Hierarchy before decoration.\n\n' +
        'Ancient Soul lives in details, not in inconvenience.\n\n' +
        'The greater the consequence, the less cryptic Lingervox becomes.\n\n' +
        'Magic must never manufacture latency.'
    ),
    removeLink: t('Gỡ liên kết', 'Remove link'),
    linkRecognized: (term: string) =>
      t(`Bản Thảo Du Ngữ nhận ra “${term}”.`, `Lingervox recognizes “${term}”.`),
    possibleLinks: (count: number) =>
      t(
        count === 1 ? 'Một liên kết khả dĩ' : `${count} liên kết khả dĩ`,
        count === 1 ? 'One possible link' : `${count} possible links`
      ),
    restoreThisBackup: t('Khôi phục bản sao lưu này?', 'Restore this backup?'),
    restore: t('Khôi phục', 'Restore'),
    recoverySnapshotMissing: t(
      'Không tìm thấy bản phục hồi hoặc bản phục hồi không hợp lệ.',
      'Recovery snapshot is missing or invalid.'
    ),
    undoLastRestore: t('Hoàn tác lần khôi phục gần nhất?', 'Undo the last restore?'),
    undoRestore: t('Hoàn tác khôi phục', 'Undo restore'),
    recoverySnapshotAvailable: t('Có bản phục hồi', 'Recovery snapshot available'),
    recoverySnapshotDescription: t(
      'Hoàn tác lần khôi phục gần nhất và trở lại trạng thái cục bộ ngay trước đó.',
      'Undo the most recent backup restore and return to the local state from immediately before it.'
    ),
    portableBackup: t('Bản sao lưu di động', 'Portable Backup'),
    restoreSection: t('Khôi phục', 'Restore'),
    backupJson: t('JSON sao lưu', 'Backup JSON'),
    validate: t('Kiểm tra', 'Validate'),
    restoreValidatedBackup: t('Khôi phục bản sao lưu đã kiểm tra', 'Restore Validated Backup'),
    applyWorldUpdateQuestion: t('Áp dụng cập nhật thế giới?', 'Apply World Update?'),
    worldUpdateApplyExplanation: ({ fromVersion, toVersion, changeCount }) =>
      t(
        `Dữ liệu thế giới sẽ chuyển từ phiên bản ${fromVersion} sang ${toVersion}.\n\n` +
          `${changeCount} thay đổi Điển tịch sẽ được áp dụng trong miền Dữ liệu thế giới.\n\n` +
          `Bản thảo, Nhân vật, Bộ sưu tập, dấu trang, cài đặt và media người dùng sẽ không bị ghi đè.`,
        `World Data will move from version ${fromVersion} to ${toVersion}.\n\n` +
          `${changeCount} Record change(s) will be applied inside the World Data domain.\n\n` +
          `User Scripts, Lives, Collections, bookmarks, settings, and User Media will not be overwritten.`
      ),
    worldUpdateApplied: t(
      'Đã áp dụng cập nhật thế giới. Những Điển tịch thay đổi nay mang Nét mực mới.',
      'World Update applied. Changed Records now carry New Ink.'
    ),
    worldUpdateFailed: t(
      'Không thể áp dụng cập nhật thế giới.',
      'World Update could not be applied.'
    ),
    prototypeOptions: t('Tùy chọn nguyên mẫu', 'Prototype options'),
    giftCode: t('Mã quà tặng', 'Gift code'),
    redeem: t('Đổi mã', 'Redeem'),
    giftCodeSuccess: t(
      'Một ký ức đã được khôi phục. Bạn nhận được một lượt tái hiện Nhận diện Đặc biệt.',
      'A memory has been restored. One Special Recognition replay was granted.'
    ),
    giftCodeInvalid: t(
      'Mã quà tặng không hợp lệ hoặc đã được sử dụng.',
      'Gift code is invalid or has already been used.'
    ),
    sectionIndexTooltip: t('Mục lục', 'Section index'),
    searchMatch: t('Kết quả tìm kiếm', 'Search match'),
    linkedAs: (text: string) => t(`Được liên kết dưới dạng “${text}”`, `Linked as “${text}”`),
    linkedFromYourScripts: t('ĐƯỢC LIÊN KẾT TỪ BẢN THẢO CỦA BẠN', 'LINKED FROM YOUR SCRIPTS'),
    worldRevisionLabel: (_revision: number) =>
      t('Nét mực mới', 'New Ink'),
    worldData: t('Dữ liệu thế giới', 'World Data'),
    importUpdatePackage: t('Nhập gói cập nhật', 'Import Update Package'),
    updateJson: t('JSON cập nhật', 'Update JSON'),
    loadSample: t('Tải gói mẫu', 'Load Sample'),
    updatePreview: t('Xem trước cập nhật', 'Update Preview'),
    applyUpdate: t('Áp dụng cập nhật', 'Apply Update'),
    updateHistory: t('Lịch sử cập nhật', 'Update History'),
    copyBackupJson: t('Sao chép JSON sao lưu', 'Copy Backup JSON'),
    importBackup: t('Nhập bản sao lưu', 'Import Backup'),
    validateRestore: t('Kiểm tra & khôi phục', 'Validate & Restore'),
  };
}
