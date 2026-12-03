import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import * as fs from 'fs';
import * as path from 'path';

function sanitizeFrameSlug(raw: string): string {
  return (
    raw
      .trim()
      .toLowerCase()
      .replace(/^record_/, '')
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/_/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || `img-${Date.now()}`
  );
}

function sanitizeRecordId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!/^record_[a-zA-Z0-9_-]{1,120}$/.test(trimmed)) return null;
  if (trimmed.includes('..') || trimmed.includes('/') || trimmed.includes('\\')) return null;
  return trimmed;
}

function saveStaticImageAsset(
  outDir: string,
  urlPrefix: string,
  keyHint: string,
  dataUrl: string
): string {
  const slug = sanitizeFrameSlug(keyHint);
  const cleanDataUrl = dataUrl.trim();
  const match = cleanDataUrl.match(/^data:image\/([a-zA-Z0-9+]+);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return slug;

  const rawExt = match[1].toLowerCase();
  const ext = rawExt === 'jpeg' ? 'jpg' : rawExt === 'svg+xml' ? 'svg' : rawExt;
  const buffer = Buffer.from(match[2], 'base64');

  fs.mkdirSync(outDir, { recursive: true });
  const fileName = `${slug}.${ext}`;
  const filePath = path.join(outDir, fileName);
  fs.writeFileSync(filePath, buffer);
  return `${urlPrefix}/${fileName}`;
}

function readAllStaticFrames(
  entries: Array<{ dir: string; urlPrefix: string }>
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const { dir, urlPrefix } of entries) {
    if (!fs.existsSync(dir)) continue;
    const files = fs.readdirSync(dir);
    for (const file of files) {
      if (/\.(webp|png|jpg|jpeg|svg)$/i.test(file)) {
        const slug = file.replace(/\.(webp|png|jpg|jpeg|svg)$/i, '');
        result[slug] = `${urlPrefix}/${file}`;
      }
    }
  }
  return result;
}

function readAllCodexRecords(codexDir: string): Record<string, any> {
  const result: Record<string, any> = {};
  if (!fs.existsSync(codexDir)) return result;
  const files = fs.readdirSync(codexDir);
  for (const file of files) {
    if (file.startsWith('record_') && file.endsWith('.json')) {
      try {
        const fullPath = path.join(codexDir, file);
        const data = JSON.parse(fs.readFileSync(fullPath, 'utf-8'));
        const validId = sanitizeRecordId(data?.recordId);
        if (data && validId && !data.deleted) {
          result[validId] = data;
        }
      } catch {
        // ignore malformed file
      }
    }
  }
  return result;
}

const isCloudContainer = Boolean(
  process.env.K_SERVICE ||
    process.env.CLOUD_RUN_JOB ||
    process.env.APP_URL ||
    process.cwd().startsWith('/app')
);

// https://vite.dev/config/
// Số phiên bản app lấy từ package.json (dùng trong trang "Về Bản Thảo Du Ngữ")
const APP_VERSION: string = (() => {
  try {
    return JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf-8')).version || '';
  } catch {
    return '';
  }
})();

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(APP_VERSION),
  },
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'lingervox-canonical-world-writer',
      configureServer(server) {
        server.middlewares.use('/api/world-canonical', (req, res, next) => {
          const rootDir = process.cwd();
          const srcDataPath = path.resolve(rootDir, 'src/data/worldCanonicalState.json');
          const pubDataPath = path.resolve(rootDir, 'public/world-updates/world-canonical.json');
          const codexDir = path.resolve(rootDir, 'src/data/codex');
          const categoriesPath = path.resolve(codexDir, 'categories.json');
          const publicCodexImagesDir = path.resolve(rootDir, 'public/assets/codex-images');
          const publicFramesDir = path.resolve(rootDir, 'public/assets/frames');

          if (req.method === 'GET') {
            try {
              const worldState = fs.existsSync(srcDataPath)
                ? JSON.parse(fs.readFileSync(srcDataPath, 'utf-8'))
                : { worldVersion: 2, history: [], overlays: {}, achievements: {} };
              const codexRecords = readAllCodexRecords(codexDir);
              const codexCategories = fs.existsSync(categoriesPath)
                ? JSON.parse(fs.readFileSync(categoriesPath, 'utf-8'))
                : [];
              const frameMap = readAllStaticFrames([
                { dir: publicCodexImagesDir, urlPrefix: '/assets/codex-images' },
                { dir: publicFramesDir, urlPrefix: '/assets/frames' },
              ]);
              res.setHeader('Content-Type', 'application/json');
              res.end(
                JSON.stringify({
                  ...worldState,
                  codexRecords,
                  codexCategories,
                  frameMap,
                })
              );
            } catch {
              res.statusCode = 404;
              res.end(JSON.stringify({ error: 'Canonical world state not found' }));
            }
            return;
          }

          if (req.method === 'POST') {
            // Bảo vệ endpoint ghi/xóa file: yêu cầu header nội bộ từ cùng nguồn (same-origin)
            const writeHeader = req.headers['x-lingervox-canonical-write'];
            const fetchSite = req.headers['sec-fetch-site'];
            if (
              writeHeader !== 'lingervox-local-sync' ||
              (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none')
            ) {
              res.statusCode = 403;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ ok: false, error: 'Forbidden: unauthorized write request' }));
              return;
            }

            let body = '';
            const MAX_BODY_BYTES = 15 * 1024 * 1024;
            let aborted = false;
            req.on('data', (chunk) => {
              if (aborted) return;
              body += chunk.toString();
              if (body.length > MAX_BODY_BYTES) {
                aborted = true;
                res.statusCode = 413;
                res.end(JSON.stringify({ ok: false, error: 'Payload too large' }));
              }
            });
            req.on('end', () => {
              if (aborted) return;
              try {
                const parsed = JSON.parse(body);
                fs.mkdirSync(codexDir, { recursive: true });
                fs.mkdirSync(publicCodexImagesDir, { recursive: true });
                fs.mkdirSync(publicFramesDir, { recursive: true });

                let categories: Array<{
                  id: string;
                  name: string;
                  iconName: string;
                  description: string;
                  recordIds: string[];
                }> = [];
                if (fs.existsSync(categoriesPath)) {
                  try {
                    categories = JSON.parse(fs.readFileSync(categoriesPath, 'utf-8'));
                  } catch {
                    categories = [];
                  }
                }

                const rawDeletedIds: unknown[] = Array.isArray(parsed.deletedRecordIds)
                  ? parsed.deletedRecordIds
                  : [];
                const deletedIds = new Set<string>(
                  rawDeletedIds
                    .map((id) => sanitizeRecordId(id))
                    .filter((id): id is string => Boolean(id))
                );
                const incomingOverlays = parsed.overlays || {};

                // 1. Write every updated/new/deleted Codex record directly into src/data/codex/*.json
                for (const [rawRecordId, rawOv] of Object.entries<any>(incomingOverlays)) {
                  const recordId = sanitizeRecordId(rawRecordId);
                  if (!recordId || !rawOv) continue;
                  const recordFilePath = path.join(codexDir, `${recordId}.json`);

                  if (rawOv.deleted || deletedIds.has(recordId)) {
                    if (fs.existsSync(recordFilePath)) {
                      fs.unlinkSync(recordFilePath);
                    }
                    for (const cat of categories) {
                      cat.recordIds = (cat.recordIds || []).filter((id) => id !== recordId);
                    }
                    continue;
                  }

                  let existingCodex: any = {};
                  if (fs.existsSync(recordFilePath)) {
                    try {
                      existingCodex = JSON.parse(fs.readFileSync(recordFilePath, 'utf-8'));
                    } catch {
                      existingCodex = {};
                    }
                  }

                  let mergedSections =
                    Array.isArray(rawOv.sections) && rawOv.sections.length > 0
                      ? rawOv.sections
                      : existingCodex.sections || [];
                  const isPartialPatch =
                    Array.isArray(rawOv.sections) &&
                    rawOv.sections.some((s: any) => s?.deleted || s?.operation === 'delete');

                  if (
                    isPartialPatch &&
                    Array.isArray(existingCodex.sections) &&
                    existingCodex.sections.length > 0 &&
                    Array.isArray(rawOv.sections)
                  ) {
                    const secList = [...existingCodex.sections];
                    for (const s of rawOv.sections) {
                      const idx = secList.findIndex(
                        (item: any) =>
                          (s.id && item.id === s.id) ||
                          (s.title &&
                            item.title &&
                            String(s.title).trim().toLowerCase() ===
                              String(item.title).trim().toLowerCase())
                      );
                      if (s.deleted || s.operation === 'delete') {
                        if (idx >= 0) secList.splice(idx, 1);
                      } else if (idx >= 0) {
                        secList[idx] = s;
                      } else {
                        secList.push(s);
                      }
                    }
                    mergedSections = secList;
                  } else if (
                    Array.isArray(existingCodex.sections) &&
                    Array.isArray(mergedSections)
                  ) {
                    mergedSections = mergedSections.map((sec: any, sIdx: number) => {
                      const oldSec =
                        existingCodex.sections.find((os: any) => os && os.id === sec?.id) ||
                        existingCodex.sections[sIdx];
                      if (!oldSec || !sec) return sec;
                      return {
                        ...sec,
                        ...(oldSec.title_en && !sec.title_en ? { title_en: oldSec.title_en } : {}),
                        blocks: Array.isArray(sec.blocks)
                          ? sec.blocks.map((blk: any, bIdx: number) => {
                              const oldBlk = oldSec.blocks?.[bIdx];
                              if (!oldBlk || oldBlk.kind !== blk?.kind) return blk;
                              return {
                                ...blk,
                                ...(oldBlk.text_en && !blk.text_en ? { text_en: oldBlk.text_en } : {}),
                                ...(oldBlk.title_en && !blk.title_en ? { title_en: oldBlk.title_en } : {}),
                                ...(oldBlk.body_en && !blk.body_en ? { body_en: oldBlk.body_en } : {}),
                                ...(oldBlk.label_en && !blk.label_en ? { label_en: oldBlk.label_en } : {}),
                                ...(oldBlk.value_en && !blk.value_en ? { value_en: oldBlk.value_en } : {}),
                                ...(oldBlk.note_en && !blk.note_en ? { note_en: oldBlk.note_en } : {}),
                                ...(oldBlk.caption_en && !blk.caption_en ? { caption_en: oldBlk.caption_en } : {}),
                              };
                            })
                          : sec.blocks,
                      };
                    });
                  }

                  // Lưu các ảnh Base64 mới thành file ảnh tĩnh trong public/assets/codex-images/
                  const baseSlug = recordId.replace(/^record_/, '').replace(/_/g, '-');
                  let imgCount = 0;

                  const topLevelImg =
                    (typeof rawOv.featuredImage === 'string' && rawOv.featuredImage.trim()) ||
                    (typeof rawOv.imageUrl === 'string' && rawOv.imageUrl.trim()) ||
                    (typeof rawOv.coverImage === 'string' && rawOv.coverImage.trim()) ||
                    '';
                  if (topLevelImg.startsWith('data:image/')) {
                    saveStaticImageAsset(
                      publicCodexImagesDir,
                      '/assets/codex-images',
                      baseSlug,
                      topLevelImg
                    );
                  }

                  mergedSections = mergedSections.map((sec: any) => {
                    if (!sec || !Array.isArray(sec.blocks)) return sec;
                    return {
                      ...sec,
                      blocks: sec.blocks.map((blk: any) => {
                        if (!blk || blk.kind !== 'image') return blk;
                        const rawUrl = String(blk.url || blk.imageUrl || blk.src || '').trim();
                        if (rawUrl.startsWith('data:image/')) {
                          imgCount += 1;
                          const keyHint = imgCount === 1 ? baseSlug : `${baseSlug}-${imgCount}`;
                          const staticAssetUrl = saveStaticImageAsset(
                            publicCodexImagesDir,
                            '/assets/codex-images',
                            keyHint,
                            rawUrl
                          );
                          return {
                            ...blk,
                            url: staticAssetUrl,
                          };
                        }
                        return blk;
                      }),
                    };
                  });

                  const rawCat = String(
                    rawOv.category || existingCodex.category || 'lore'
                  ).trim();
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
                        return 'classes';
                      default:
                        return c;
                    }
                  };
                  const categoryId = normalizeCat(rawCat);
                  const defaultTypeLabelByCat: Record<string, string> = {
                    characters: 'OFFICIAL RECORD · CHARACTER',
                    places: 'OFFICIAL RECORD · LOCATION',
                    items: 'OFFICIAL RECORD · ARTIFACT',
                    factions: 'OFFICIAL RECORD · FACTION',
                    lore: 'OFFICIAL RECORD · LORE',
                    monsters: 'OFFICIAL RECORD · MONSTER',
                    races: 'OFFICIAL RECORD · RACE',
                    spells: 'OFFICIAL RECORD · SPELL',
                    classes: 'OFFICIAL RECORD · CLASS',
                  };
                  const recordFinalTitle = rawOv.title || existingCodex.title || recordId;
                  mergedSections = mergedSections.map((sec: any) => {
                    if (!sec) return sec;
                    const t = String(sec.title || '').trim();
                    const isDup =
                      t.toLowerCase() === String(recordFinalTitle).trim().toLowerCase() ||
                      t.toLowerCase() === 'điển tịch mới';
                    return {
                      ...sec,
                      title: isDup ? '' : t,
                    };
                  });
                  const codexRecordObj: Record<string, any> = {
                    recordId,
                    title: recordFinalTitle,
                    ...(rawOv.title_en || existingCodex.title_en
                      ? { title_en: rawOv.title_en || existingCodex.title_en }
                      : {}),
                    subtitle: rawOv.subtitle ?? existingCodex.subtitle ?? '',
                    ...(rawOv.subtitle_en || existingCodex.subtitle_en
                      ? { subtitle_en: rawOv.subtitle_en || existingCodex.subtitle_en }
                      : {}),
                    category: categoryId,
                    ...(rawOv.categoryName || existingCodex.categoryName
                      ? { categoryName: rawOv.categoryName || existingCodex.categoryName }
                      : {}),
                    ...(rawOv.categoryName_en || existingCodex.categoryName_en
                      ? { categoryName_en: rawOv.categoryName_en || existingCodex.categoryName_en }
                      : {}),
                    ...(rawOv.categoryIcon || existingCodex.categoryIcon
                      ? { categoryIcon: rawOv.categoryIcon || existingCodex.categoryIcon }
                      : {}),
                    ...(rawOv.categoryDescription || existingCodex.categoryDescription
                      ? {
                          categoryDescription:
                            rawOv.categoryDescription || existingCodex.categoryDescription,
                        }
                      : {}),
                    ...(rawOv.categoryDescription_en || existingCodex.categoryDescription_en
                      ? {
                          categoryDescription_en:
                            rawOv.categoryDescription_en || existingCodex.categoryDescription_en,
                        }
                      : {}),
                    typeLabel:
                      rawOv.typeLabel ||
                      existingCodex.typeLabel ||
                      defaultTypeLabelByCat[categoryId] ||
                      'OFFICIAL RECORD',
                    ...(rawOv.typeLabel_en || existingCodex.typeLabel_en
                      ? { typeLabel_en: rawOv.typeLabel_en || existingCodex.typeLabel_en }
                      : {}),
                    aliases:
                      Array.isArray(rawOv.aliases) && rawOv.aliases.length > 0
                        ? rawOv.aliases
                        : existingCodex.aliases || [],
                    lead: rawOv.lead ?? existingCodex.lead ?? '',
                    ...(rawOv.lead_en || existingCodex.lead_en
                      ? { lead_en: rawOv.lead_en || existingCodex.lead_en }
                      : {}),
                    ...(rawOv.summary ? { summary: rawOv.summary } : {}),
                    ...(rawOv.summary_en || existingCodex.summary_en
                      ? { summary_en: rawOv.summary_en || existingCodex.summary_en }
                      : {}),
                    revision: Number(rawOv.revision || existingCodex.revision || 2),
                    relationships: Array.isArray(rawOv.relationships)
                      ? rawOv.relationships
                      : existingCodex.relationships || [],
                    sections: mergedSections,
                    // Giữ nhãn chủ đề (vd. tinh-tu) khi đồng bộ, kể cả khi overlay không mang theo
                    ...(rawOv.themes || existingCodex.themes
                      ? { themes: rawOv.themes || existingCodex.themes }
                      : {}),
                  };

                  fs.writeFileSync(
                    recordFilePath,
                    JSON.stringify(codexRecordObj, null, 2) + '\n',
                    'utf-8'
                  );

                  // Update categories.json
                  for (const cat of categories) {
                    if (cat.id !== categoryId) {
                      cat.recordIds = (cat.recordIds || []).filter((id) => id !== recordId);
                    }
                  }
                  let targetCat = categories.find((c) => c.id === categoryId);
                  if (!targetCat) {
                    targetCat = {
                      id: categoryId,
                      name: rawOv.categoryName || categoryId,
                      iconName: rawOv.categoryIcon || 'book',
                      description: rawOv.categoryDescription || '',
                      recordIds: [recordId],
                    };
                    categories.push(targetCat);
                  } else if (!targetCat.recordIds.includes(recordId)) {
                    targetCat.recordIds.push(recordId);
                  }
                }

                // Also handle explicit deletedRecordIds
                Array.from(deletedIds).forEach((delId) => {
                  const recordFilePath = path.join(codexDir, `${delId}.json`);
                  if (fs.existsSync(recordFilePath)) {
                    fs.unlinkSync(recordFilePath);
                  }
                  for (const cat of categories) {
                    cat.recordIds = (cat.recordIds || []).filter((id) => id !== delId);
                  }
                });

                fs.writeFileSync(
                  categoriesPath,
                  JSON.stringify(categories, null, 2) + '\n',
                  'utf-8'
                );

                // 2. Extract any Base64 achievement frames into public/assets/frames/
                const cleanedAchievements: Record<string, any> = {};
                for (const [achId, ach] of Object.entries<any>(parsed.achievements || {})) {
                  if (!achId || !ach) continue;
                  if (ach.deleted || ach.operation === 'delete') continue;
                  const nextAch = { ...ach };
                  if (
                    typeof nextAch.frameUrl === 'string' &&
                    nextAch.frameUrl.startsWith('data:image/')
                  ) {
                    nextAch.frameUrl = saveStaticImageAsset(
                      publicFramesDir,
                      '/assets/frames',
                      achId,
                      nextAch.frameUrl
                    );
                  }
                  cleanedAchievements[achId] = nextAch;
                }

                // 3. Save clean canonical world state (without duplicating codex overlays)
                const cleanState = {
                  worldVersion: parsed.worldVersion || 2,
                  history: Array.isArray(parsed.history) ? parsed.history.slice(0, 3) : [],
                  overlays: {},
                  achievements: cleanedAchievements,
                  deletedRecordIds: Array.from(deletedIds),
                  deletedAchievementIds: parsed.deletedAchievementIds || [],
                  remoteEndpointUrl: parsed.remoteEndpointUrl || '/world-updates/manifest.json',
                  autoCheckEnabled: Boolean(parsed.autoCheckEnabled),
                  lastCheckedAt: parsed.lastCheckedAt || null,
                  dismissedVersion: parsed.dismissedVersion || null,
                };

                const formatted = JSON.stringify(cleanState, null, 2) + '\n';
                fs.writeFileSync(srcDataPath, formatted, 'utf-8');
                fs.mkdirSync(path.dirname(pubDataPath), { recursive: true });
                fs.writeFileSync(pubDataPath, formatted, 'utf-8');

                const codexRecords = readAllCodexRecords(codexDir);
                const frameMap = readAllStaticFrames([
                  { dir: publicCodexImagesDir, urlPrefix: '/assets/codex-images' },
                  { dir: publicFramesDir, urlPrefix: '/assets/frames' },
                ]);

                res.setHeader('Content-Type', 'application/json');
                res.end(
                  JSON.stringify({
                    ok: true,
                    worldVersion: cleanState.worldVersion,
                    codexRecords,
                    codexCategories: categories,
                    achievements: cleanedAchievements,
                    frameMap,
                  })
                );
              } catch (err: any) {
                res.statusCode = 400;
                res.end(
                  JSON.stringify({ ok: false, error: err?.message || 'Invalid world state JSON' })
                );
              }
            });
            return;
          }

          next();
        });
      },
    },
  ],
  server: {
    // Chỉ lắng nghe 127.0.0.1 khi chạy máy cá nhân (trừ khi chạy trong Cloud container hoặc bật VITE_ALLOW_LAN)
    host: process.env.VITE_ALLOW_LAN === 'true' || isCloudContainer ? '0.0.0.0' : '127.0.0.1',
    port: 3000,
    allowedHosts: ['.run.app', '.goog', '.google.com', 'localhost', '127.0.0.1'],
    watch: {
      ignored: [
        '**/src/data/worldCanonicalState.json',
        '**/public/world-updates/world-canonical.json',
        '**/src/data/codex/**',
        '**/public/assets/codex-images/**',
        '**/public/assets/frames/**',
      ],
    },
  },
});
