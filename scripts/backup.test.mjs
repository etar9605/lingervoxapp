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
const { parseVersionValue } = await vite.ssrLoadModule('/src/services/worldUpdateParser.ts');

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

test('phiên bản điển tịch tăng đúng thứ tự, số đã lưu trên máy không đổi', () => {
  assert.equal(parseVersionValue('2.1.53'), 2.153);
  const order = ['2.1.53', '2.1.99', '2.1.100', '2.1.101', '2.1.250', '2.2.0', '3.0.0'].map(parseVersionValue);
  assert.deepEqual(order, [...new Set(order)].sort((a, b) => a - b));
});
