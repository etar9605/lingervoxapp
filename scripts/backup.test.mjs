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
