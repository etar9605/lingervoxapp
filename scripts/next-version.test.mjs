import test from 'node:test';
import assert from 'node:assert/strict';
import { nextVersion } from './next-version.mjs';

const rel = (tagName, name = tagName) => ({ tagName, name });

test('số phiên bản luôn tăng', () => {
  assert.equal(nextVersion('0.50.0', [rel('v0.47.0'), rel('apk-debug', 'APK debug (bản thử)')]), '0.50.0');
  assert.equal(nextVersion('0.50.0', [rel('v0.47.0'), rel('apk-debug', 'APK debug v0.50.0 (bản thử)')]), '0.50.1');
  assert.equal(nextVersion('0.50.0', [rel('v0.50.9'), rel('v0.50.10')]), '0.50.11');
  assert.equal(nextVersion('0.50.0', [rel('v0.50.99')]), '0.51.0');
  assert.equal(nextVersion('0.60.0', [rel('v0.50.3')]), '0.60.0');
  assert.equal(nextVersion('0.50.0', []), '0.50.0');
});
