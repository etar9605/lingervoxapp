import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const codexDir = path.join(rootDir, 'src', 'data', 'codex');
const publicUpdatesDir = path.join(rootDir, 'public', 'world-updates');
const canonicalStatePath = path.join(rootDir, 'src', 'data', 'worldCanonicalState.json');
const publicManifestPath = path.join(publicUpdatesDir, 'manifest.json');
const publicPackagePath = path.join(publicUpdatesDir, 'world-package-latest.json');
const publicCanonicalPath = path.join(publicUpdatesDir, 'world-canonical.json');

// Ensure target directories exist
if (!fs.existsSync(publicUpdatesDir)) {
  fs.mkdirSync(publicUpdatesDir, { recursive: true });
}

// Read current canonical state
let currentCanonical = {
  worldVersion: 1.20601,
  history: [],
  overlays: {},
  achievements: {},
  deletedRecordIds: [],
  deletedAchievementIds: [],
  remoteEndpointUrl: '/world-updates/manifest.json',
  autoCheckEnabled: false,
  lastCheckedAt: new Date().toISOString(),
  dismissedVersion: null,
};

if (fs.existsSync(canonicalStatePath)) {
  try {
    currentCanonical = JSON.parse(fs.readFileSync(canonicalStatePath, 'utf8'));
  } catch (e) {
    console.warn('Could not read canonical state, using defaults:', e.message);
  }
}

// Compute new version
let currentVersion = Number(currentCanonical.worldVersion || 1.20601);
let specifiedVersion = process.env.WORLD_VERSION || process.argv[2];
let nextVersion = specifiedVersion
  ? parseFloat(specifiedVersion)
  : currentVersion >= 1e4
    ? currentVersion + 1 // số kiểu mới (src/utils/worldVersion.ts), do bản dev của app ghi lại
    : Math.round((currentVersion + 0.001) * 100000) / 100000;

console.log(`📦 Bundling Lingervox World Codex from ${currentVersion} -> ${nextVersion}...`);

// Read all codex records
const codexFiles = fs
  .readdirSync(codexDir)
  .filter((f) => f.startsWith('record_') && f.endsWith('.json'))
  .sort();

const changes = [];
const overlays = {};

for (const file of codexFiles) {
  const filePath = path.join(codexDir, file);
  const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  const recordId = data.recordId || file.replace('.json', '');

  const payload = {
    recordId,
    title: data.title || '',
    title_en: data.title_en || '',
    subtitle: data.subtitle || '',
    subtitle_en: data.subtitle_en || '',
    category: data.category || 'lore',
    categoryName: data.categoryName || '',
    categoryName_en: data.categoryName_en || '',
    typeLabel: data.typeLabel || 'OFFICIAL RECORD',
    typeLabel_en: data.typeLabel_en || '',
    aliases: data.aliases || [],
    lead: data.lead || '',
    lead_en: data.lead_en || '',
    summary: data.summary || '',
    summary_en: data.summary_en || '',
    revision: data.revision || 2,
    sections: data.sections || [],
    relationships: data.relationships || [],
    ...(data.themes ? { themes: data.themes } : {}),
    deleted: false,
  };

  overlays[recordId] = payload;
  changes.push({
    recordId,
    operation: 'update',
    payload,
  });
}

const packageId = `wu_snapshot_v${String(nextVersion).replace('.', '_')}`;
const nowIso = new Date().toISOString();

// 1. Build Full Snapshot World Update Package
const updatePackage = {
  format: 'lingervox-world-update',
  packageId,
  title: `Bản Tổng Hợp Điển Tịch v${nextVersion}`,
  description: `Đồng bộ toàn bộ kho dữ liệu thế giới Lingervox (${changes.length} điển tịch).`,
  fromVersion: 1,
  toVersion: nextVersion,
  createdAt: nowIso,
  changes,
};

// 2. Build Remote Manifest
const manifest = {
  format: 'lingervox-world-manifest',
  latestVersion: nextVersion,
  minVersion: 1,
  packageId,
  title: updatePackage.title,
  description: updatePackage.description,
  releasedAt: nowIso,
  packageUrl: '/world-updates/world-package-latest.json',
  encrypted: false,
  changeCount: changes.length,
};

// 3. Update Canonical State
const updatedHistory = [
  {
    packageId,
    title: updatePackage.title,
    fromVersion: 1,
    toVersion: nextVersion,
    appliedAt: nowIso,
    changedRecordIds: changes.map((c) => c.recordId),
    source: 'snapshot',
  },
  ...(currentCanonical.history || []).filter((h) => h.packageId !== packageId),
].slice(0, 10);

// Danh sách ảnh tĩnh trong public/assets (giống frameMap mà API dev trả về), để bản build/APK
// nhận ra cả ảnh mới lưu vào public/assets/codex-images hoặc frames mà không phải đoán URL online.
function readStaticFrameMap() {
  const result = {};
  const entries = [
    { dir: path.join(rootDir, 'public', 'assets', 'codex-images'), urlPrefix: '/assets/codex-images' },
    { dir: path.join(rootDir, 'public', 'assets', 'frames'), urlPrefix: '/assets/frames' },
  ];
  for (const { dir, urlPrefix } of entries) {
    if (!fs.existsSync(dir)) continue;
    for (const file of fs.readdirSync(dir)) {
      if (/\.(webp|png|jpg|jpeg|svg)$/i.test(file)) {
        result[file.replace(/\.(webp|png|jpg|jpeg|svg)$/i, '')] = `${urlPrefix}/${file}`;
      }
    }
  }
  return result;
}

const updatedPublicCanonical = {
  ...currentCanonical,
  worldVersion: nextVersion,
  history: updatedHistory,
  overlays: overlays,
  frameMap: readStaticFrameMap(),
  lastCheckedAt: nowIso,
};

// Keep overlays empty in src/data/worldCanonicalState.json so the JS bundle does not duplicate src/data/codex/*.json
const updatedSrcCanonical = {
  ...currentCanonical,
  worldVersion: nextVersion,
  history: updatedHistory.slice(0, 3),
  overlays: {},
  lastCheckedAt: nowIso,
};

// Write files
fs.writeFileSync(publicPackagePath, JSON.stringify(updatePackage, null, 2), 'utf8');
fs.writeFileSync(publicManifestPath, JSON.stringify(manifest, null, 2), 'utf8');
fs.writeFileSync(publicCanonicalPath, JSON.stringify(updatedPublicCanonical, null, 2), 'utf8');
fs.writeFileSync(canonicalStatePath, JSON.stringify(updatedSrcCanonical, null, 2), 'utf8');

console.log(`✅ Successfully bundled ${changes.length} codex records!`);
console.log(`📄 Generated:`);
console.log(`   - ${publicPackagePath}`);
console.log(`   - ${publicManifestPath}`);
console.log(`   - ${publicCanonicalPath}`);
console.log(`   - ${canonicalStatePath}`);
