import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

// localStorage giả có hạn mức như trên máy thật
const QUOTA = 5_000_000;
const items = new Map();
globalThis.localStorage = {
  getItem: (k) => items.get(k) ?? null,
  removeItem: (k) => void items.delete(k),
  setItem: (k, v) => {
    const used = [...items].reduce((n, [key, val]) => n + (key === k ? 0 : key.length + val.length), 0);
    if (used + k.length + v.length > QUOTA) throw new Error('QuotaExceededError');
    items.set(k, v);
  },
};

// IndexedDB giả: chỉ đủ cho một ô "last"
let snapshot;
globalThis.indexedDB = {
  open() {
    const tx = {
      objectStore: () => ({
        get: () => ({ result: snapshot }),
        put: (v) => ({ result: void (snapshot = v) }),
      }),
    };
    const db = {
      transaction: () => (queueMicrotask(() => tx.oncomplete()), tx),
      close() {},
    };
    const req = { result: db };
    queueMicrotask(() => req.onsuccess());
    return req;
  },
};

const vite = await createServer({
  configFile: false,
  logLevel: 'error',
  appType: 'custom',
  server: { middlewareMode: true, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true },
});
after(() => vite.close());
const backup = await vite.ssrLoadModule('/src/services/backupService.ts');
const storage = await vite.ssrLoadModule('/src/services/storage.ts');
const { parseVersionValue, formatVersion } = await vite.ssrLoadModule('/src/utils/worldVersion.ts');

const LIVES = 'lingervox.lives.collection';
const DRAFT = 'lingervox.scripts.draft';
const lives = (name, size) => JSON.stringify({ lives: { a: { name, img: 'A'.repeat(size) } }, order: ['a'] });

test('khôi phục được khi dữ liệu đã chiếm hơn nửa bộ nhớ, và hoàn tác được', async () => {
  items.clear();
  const old = lives('cũ', 3_000_000);
  localStorage.setItem(LIVES, old);
  const file = backup.encodeBackup(backup.buildBackup());

  const current = lives('mới', 4_000_000);
  localStorage.setItem(LIVES, current);
  localStorage.setItem(DRAFT, '{"title":"nháp"}');
  await backup.restoreAtomically(backup.validateBackup(file));
  assert.equal(localStorage.getItem(LIVES), old);
  assert.equal(localStorage.getItem(DRAFT), null);

  await backup.restoreAtomically(await backup.loadRecoverySnapshot());
  assert.equal(localStorage.getItem(LIVES), current);
  assert.equal(localStorage.getItem(DRAFT), '{"title":"nháp"}');
});

test('khôi phục hỏng giữa chừng thì dữ liệu đang có còn nguyên', async () => {
  items.clear();
  const current = lives('đang có', 3_000_000);
  localStorage.setItem(LIVES, current);
  const tooBig = { userData: { [LIVES]: lives('quá to', 6_000_000) } };
  await assert.rejects(backup.restoreAtomically(tooBig));
  assert.equal(localStorage.getItem(LIVES), current);
});

const IDENTITY = 'lingervox.identity.state';
const WORLD = 'lingervox.world_updates.state';
const SHELF = 'lingervox.bookshelf.state';
const VERSIONS = 'lingervox.scripts.versions';
const READING = 'lingervox.records.runtime';
const save = (data) => Object.entries(data).forEach(([k, v]) => localStorage.setItem(k, JSON.stringify(v)));
const read = (key) => JSON.parse(localStorage.getItem(key));
/** Tệp sao lưu của một máy khác có dữ liệu `data`. */
const fileFrom = (data) => {
  items.clear();
  save(data);
  const file = backup.validateBackup(backup.encodeBackup(backup.buildBackup()));
  items.clear();
  return file;
};

test('gộp: giữ mọi thứ trong máy, thêm phần mới, bản khác nội dung thì giữ cả hai', async () => {
  const draft = (title, body) => ({ title, body, confirmedLinks: [], ignoredTerms: [], savedAt: '2026-01-02T00:00:00Z' });
  const progress = (updatedAt, scrollOffset) => ({ recordId: 'r', updatedAt, scrollOffset });
  const file = fileFrom({
    [LIVES]: {
      lives: { same: { id: 'same', name: 'Giống' }, edited: { id: 'edited', name: 'Âm', age: '23' }, fresh: { id: 'fresh', name: 'Mới' } },
      order: ['fresh', 'edited', 'same'],
    },
    [DRAFT]: draft('Trong tệp', 'b'),
    [VERSIONS]: [{ id: 'v2', createdAt: '2026-01-03T00:00:00Z' }],
    [SHELF]: {
      collections: [{ id: 'c', name: 'Tên tệp', itemIds: ['x', 'y'] }, { id: 'd', name: 'D', itemIds: [] }],
      bookmarks: [{ id: 'b9', itemId: 'x' }, { id: 'b2', itemId: 'y' }],
      recentItemIds: ['y'],
    },
    [READING]: { progress: { old: progress('2026-01-01', 1), newer: progress('2026-01-05', 5) } },
    [IDENTITY]: { digitalIdentity: { bearer: 'Tên cũ', createdAt: 't1', unlockedAchievements: ['b', 'ma-than-giang-lam'] } },
    'lingervox.settings': { appearance: 'dark' },
    [WORLD]: { worldVersion: 1 },
  });

  const mine = {
    [LIVES]: {
      lives: { same: { id: 'same', name: 'Giống' }, edited: { id: 'edited', name: 'Âm', age: '24' }, own: { id: 'own', name: 'Riêng' } },
      order: ['own', 'edited', 'same'],
    },
    [DRAFT]: draft('Trong máy', 'a'),
    [VERSIONS]: [{ id: 'v1', createdAt: '2026-01-01T00:00:00Z' }],
    [SHELF]: { collections: [{ id: 'c', name: 'Tên máy', itemIds: ['x', 'z'] }], bookmarks: [{ id: 'b1', itemId: 'x' }], recentItemIds: ['x'] },
    [READING]: { progress: { old: progress('2026-01-02', 2), newer: progress('2026-01-02', 2) } },
    [IDENTITY]: { digitalIdentity: { bearer: 'Tôi', createdAt: 't1', title: 'Tân Thần', unlockedAchievements: ['a'] }, creatorCredential: { keyId: 'k' } },
    'lingervox.settings': { appearance: 'light' },
    [WORLD]: { worldVersion: 9 },
  };
  save(mine);
  await backup.mergeBackup(file, 'từ tệp');

  const { lives: all, order } = read(LIVES);
  assert.deepEqual(order.map((id) => all[id].name), ['Riêng', 'Âm', 'Giống', 'Mới', 'Âm (từ tệp)']);
  assert.deepEqual([all.edited.age, all[order[4]].age, all[order[4]].id], ['24', '23', order[4]]);
  assert.equal(read(DRAFT).title, 'Trong máy');
  assert.deepEqual(read(VERSIONS).map((v) => v.title ?? v.id), ['v2', 'Trong tệp', 'v1']);
  const shelf = read(SHELF);
  assert.deepEqual(shelf.collections.map((c) => [c.name, c.itemIds]), [['Tên máy', ['x', 'z', 'y']], ['D', []]]);
  assert.deepEqual(shelf.bookmarks.map((b) => b.id), ['b1', 'b2']);
  assert.deepEqual(shelf.recentItemIds, ['x', 'y']);
  const { old, newer } = read(READING).progress;
  assert.deepEqual([old.scrollOffset, newer.scrollOffset], [2, 5]);
  const identity = read(IDENTITY);
  assert.deepEqual(identity.digitalIdentity, { bearer: 'Tôi', createdAt: 't1', title: 'Tân Thần', unlockedAchievements: ['a', 'b'] });
  assert.deepEqual(identity.creatorCredential, { keyId: 'k' });
  assert.deepEqual([read('lingervox.settings'), read(WORLD)], [mine['lingervox.settings'], mine[WORLD]]);

  const once = new Map(items);
  await backup.mergeBackup(file, 'từ tệp');
  assert.deepEqual(items, once, 'gộp lại cùng một tệp không sinh bản trùng');
});

test('gộp vào máy trống thì nhận bản thảo và danh tính trong tệp', async () => {
  const file = fileFrom({ [DRAFT]: { title: 'Tệp', body: '' }, [IDENTITY]: { digitalIdentity: { bearer: 'Âm' } } });
  await backup.mergeBackup(file, 'từ tệp');
  assert.equal(read(DRAFT).title, 'Tệp');
  assert.equal(read(IDENTITY).digitalIdentity.bearer, 'Âm');
  assert.equal(localStorage.getItem(LIVES), null);
});

test('gộp không đủ chỗ hoặc tệp hỏng bên trong thì dữ liệu đang có còn nguyên', async () => {
  const big = fileFrom({ [LIVES]: { lives: { b: { img: 'A'.repeat(3_000_000) } }, order: ['b'] } });
  const current = lives('đang có', 3_000_000);
  localStorage.setItem(LIVES, current);
  await assert.rejects(backup.mergeBackup(big, 'từ tệp'), /QuotaExceededError/);
  await assert.rejects(backup.mergeBackup({ userData: { [LIVES]: '{hỏng' } }, 'từ tệp'));
  assert.deepEqual([...items], [[LIVES, current]]);
});

test('tệp sao lưu không kèm điển tịch, tệp cũ có kèm cũng không đổi được điển tịch', async () => {
  items.clear();
  save({ [WORLD]: { worldVersion: 9 }, [DRAFT]: { title: 'trong máy', body: '' } });
  const mine = localStorage.getItem(WORLD);
  assert.ok(!backup.encodeBackup(backup.buildBackup()).includes('world_updates'));

  // Tệp do bản app cũ tạo: có gói điển tịch và địa chỉ tải riêng, checksum hợp lệ
  const createdAt = '2026-01-01T00:00:00.000Z';
  const userData = Object.fromEntries([...backup.ALLOWED_KEYS, WORLD].sort().map((k) => [k, null]));
  userData[DRAFT] = JSON.stringify({ title: 'trong tệp', body: '' });
  userData[WORLD] = JSON.stringify({ worldVersion: 99, overlays: { record_x: {} }, remoteEndpointUrl: 'https://noi-khac.test' });
  const checksum = backup.fnv1a32(JSON.stringify({ schemaVersion: 4, createdAt, userData }));
  const old = backup.validateBackup(JSON.stringify({ format: 'lingervox-backup', schemaVersion: 4, createdAt, checksum, userData }));

  await backup.mergeBackup(old, 'từ tệp');
  assert.equal(localStorage.getItem(WORLD), mine);
  await backup.restoreAtomically(old);
  assert.deepEqual([read(DRAFT).title, localStorage.getItem(WORLD)], ['trong tệp', mine]);
  await backup.restoreAtomically(await backup.loadRecoverySnapshot());
  assert.deepEqual([read(DRAFT).title, localStorage.getItem(WORLD)], ['trong máy', mine]);
});

const HUYET_NGUYET = '/assets/frames/huyet-nguyet-phong-quang.webp';
const ANH_SAO = '/assets/frames/ke-det-anh-sao.webp';
/** Danh tính trong tệp mà máy này xuất ra. */
const exported = (identity) => {
  save({ [IDENTITY]: identity });
  return JSON.parse(backup.buildBackup().userData[IDENTITY]);
};

test('danh vị và mọi thứ nhờ tệp xác thực mà có không đi theo tệp', () => {
  items.clear();
  const { digitalIdentity: di, creatorCredential } = exported({
    digitalIdentity: {
      identityId: 'LVX-DEMON-1234', bearer: 'Etar', title: 'Kẻ Khởi Nguyên', authorityLevel: 'Kẻ Khởi Nguyên', domain: 'Sao',
      greetingVi: 'Chào mừng trở lại, Kẻ Khởi Nguyên Etar.', authorities: ['bearer', 'creator'], avatarUrl: 'data:image/png;base64,AA',
      avatarFrame: HUYET_NGUYET, bookmarkId: 'ma-than-giang-lam', achievementTitle: 'Ma Thần Giáng Lâm',
      unlockedAchievements: ['ma-than-giang-lam', 'huyet-nguyet-phong-quang', 'ke-det-anh-sao', 'hoang-kim-an-ky'],
    },
    redeemedReplayCodes: ['HOANG-KIM-TINH-AN'],
    creatorCredential: { keyId: 'k', title: 'Kẻ Khởi Nguyên' },
  });
  assert.equal(creatorCredential, null);
  assert.deepEqual(di, {
    identityId: 'LVX-BEARER-1234', bearer: 'Etar', title: 'Bearer', authorities: ['bearer'],
    greetingVi: 'Chào mừng trở lại, Etar.', greetingEn: 'Welcome back, Etar.',
    avatarUrl: 'data:image/png;base64,AA', unlockedAchievements: ['hoang-kim-an-ky'],
  });
});

test('tên, thành tựu và khung của ký giả đi theo tệp; thành tựu danh vị Etar phát hành thêm thì không', async () => {
  const profile = (extra) => ({
    digitalIdentity: { identityId: 'LVX-BEARER-7', bearer: 'Âm', avatarFrame: ANH_SAO, bookmarkId: 'ke-det-anh-sao', achievementTitle: 'Kẻ Dệt Ánh Sao', unlockedAchievements: ['ke-det-anh-sao', 'moi'], ...extra },
  });
  items.clear();
  save({ [WORLD]: { achievements: { moi: { id: 'moi', title: 'Mới', frameUrl: '/khung-moi.webp', unlockCondition: { type: 'guardian_lgv' } } } } });
  const own = exported(profile()).digitalIdentity;
  assert.deepEqual([own.bearer, own.avatarFrame, own.bookmarkId, own.achievementTitle], ['Âm', 'ke-det-anh-sao', 'ke-det-anh-sao', 'Kẻ Dệt Ánh Sao']);
  assert.deepEqual(own.unlockedAchievements, ['ke-det-anh-sao']);
  assert.equal(exported(profile({ avatarFrame: '/khung-moi.webp' })).digitalIdentity.avatarFrame, undefined);
  assert.equal(exported(profile({ avatarFrame: 'none' })).digitalIdentity.avatarFrame, 'none');

  const file = fileFrom({ [IDENTITY]: profile() });
  save({ [IDENTITY]: { digitalIdentity: { bearer: 'Bearer', unlockedAchievements: ['chu-but-sinh-menh'] } } });
  await backup.mergeBackup(file, 'từ tệp');
  const fresh = read(IDENTITY).digitalIdentity;
  assert.deepEqual([fresh.bearer, fresh.avatarFrame], ['Âm', 'ke-det-anh-sao'], 'máy chưa đặt tên thì nhận hồ sơ');
  assert.deepEqual(fresh.unlockedAchievements, ['chu-but-sinh-menh', 'ke-det-anh-sao', 'moi']);
});

test('gộp tệp của ký giả khác: nhận nhân vật nhưng không góp gì vào thành tựu', async () => {
  const oc = (id) => ({ id, name: id });
  const file = fileFrom({
    [IDENTITY]: { digitalIdentity: { bearer: 'Người khác', createdAt: 't2', unlockedAchievements: ['ke-det-anh-sao'] } },
    [LIVES]: { lives: { theirs: oc('theirs'), shared: oc('shared') }, order: ['theirs', 'shared'] },
    [READING]: { progress: { r: { recordId: 'r', updatedAt: '2026-01-01', lastSectionId: 's' } } },
  });
  const me = { digitalIdentity: { bearer: 'Tôi', createdAt: 't1', unlockedAchievements: ['a'] } };
  save({ [IDENTITY]: me, [LIVES]: { lives: { shared: oc('shared') }, order: ['shared'] }, [READING]: { progress: {} } });
  assert.equal(backup.isFromOtherBearer(file), true);
  for (let i = 0; i < 2; i++) {
    await backup.mergeBackup(file, 'từ tệp');
    assert.deepEqual(read(IDENTITY), me);
    assert.deepEqual(read(READING), { progress: {} });
    assert.deepEqual(read(LIVES), { lives: { shared: oc('shared'), theirs: { ...oc('theirs'), imported: true } }, order: ['shared', 'theirs'] });
  }

  // Tệp chỉ có OC, không có hồ sơ: vẫn không phải nhân vật tự tạo
  const ocOnly = { userData: { [LIVES]: JSON.stringify({ lives: { x: oc('x') }, order: ['x'] }) } };
  assert.equal(backup.isFromOtherBearer(ocOnly), false);
  await backup.mergeBackup(ocOnly, 'từ tệp');
  assert.equal(read(LIVES).lives.x.imported, true);

  // Hai máy đều chưa đặt tên thì không coi là một người
  save({ [IDENTITY]: { digitalIdentity: { bearer: 'Bearer', createdAt: 't3' } } });
  const unnamed = { userData: { [IDENTITY]: JSON.stringify({ digitalIdentity: { bearer: 'Bearer', createdAt: 't4', unlockedAchievements: ['ke-det-anh-sao'] } }) } };
  await backup.mergeBackup(unnamed, 'từ tệp');
  assert.equal(read(IDENTITY).digitalIdentity.unlockedAchievements, undefined);
});

test('tệp chế sẵn không đưa được danh vị vào máy', async () => {
  const forged = { creatorCredential: { keyId: 'giả', authorityLevel: 'Kẻ Khởi Nguyên' }, digitalIdentity: { bearer: 'X', unlockedAchievements: 5 } };
  const file = { userData: { [IDENTITY]: JSON.stringify(forged) } };
  for (const load of [backup.restoreAtomically, (f) => backup.mergeBackup(f, 'từ tệp')]) {
    items.clear();
    await load(file);
    assert.ok(!(localStorage.getItem(IDENTITY) ?? '').includes('giả'));
  }
});

test('tệp sao lưu bị sửa thì từ chối', () => {
  items.clear();
  localStorage.setItem(DRAFT, '{"title":"thật"}');
  const file = backup.encodeBackup(backup.buildBackup());
  assert.throws(() => backup.validateBackup(file.replace('thật', 'giả')), /Checksum/);
});

test('phiên bản điển tịch tăng đúng thứ tự', () => {
  const order = ['2.1.53', '2.1.99', '2.1.100', '2.2.0', '2.9.99', '2.10.0', '2.10.1', '2.11.0', '3.0.0'];
  const values = order.map(parseVersionValue);
  assert.deepEqual(values, [...new Set(values)].sort((a, b) => a - b));
  assert.deepEqual(values.map(formatVersion), order);
  assert.equal(parseVersionValue('2.10'), parseVersionValue('v2.10.0'));
  assert.ok(Number.isNaN(parseVersionValue('')));
});

test('số phiên bản kiểu cũ đang lưu trên máy được đọc đúng', () => {
  const old = { 2: '2.0.0', 2.1: '2.1.0', 2.111: '2.1.11', 2.153: '2.1.53', 2.199001: '2.1.100', 2.2: '2.2.0', 1.20601: '1.2.6' };
  for (const [num, text] of Object.entries(old)) {
    assert.equal(formatVersion(Number(num)), text);
    assert.equal(parseVersionValue(Number(num)), parseVersionValue(text));
  }
  assert.equal(parseVersionValue(parseVersionValue('2.10.3')), parseVersionValue('2.10.3'));
  const merged = storage.mergeWithCanonicalWorldState({ ...storage.DEFAULT_WORLD_UPDATES, worldVersion: 2.153, dismissedVersion: 2.153 });
  assert.equal(formatVersion(merged.worldVersion), '2.1.53');
  assert.equal(merged.dismissedVersion, merged.worldVersion);
});

test('dữ liệu hỏng được giữ lại, không bị lần lưu sau ghi đè', () => {
  items.clear();
  const broken = '{"lives":{"a":' + 'A'.repeat(3_000_000);
  localStorage.setItem(LIVES, broken);
  const empty = { lives: {}, order: [] };
  assert.deepEqual(storage.loadItem(LIVES, empty), empty);
  storage.saveItem(LIVES, empty);
  assert.equal(storage.takeCorruptNotice(), true);
  assert.equal(storage.takeCorruptNotice(), false);
  assert.deepEqual(storage.loadCorruptData(), { [LIVES]: broken });
  storage.deleteCorruptData();
  assert.deepEqual(storage.loadCorruptData(), {});
});
