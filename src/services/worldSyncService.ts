import { RemoteWorldManifest, WorldUpdatePackage } from '../types';
import {
  parseWorldUpdatePackage,
  createSignedWorldUpdatePackage,
  parseVersionValue,
} from './worldUpdateParser';

export interface OnlineUpdateCheckResult {
  hasUpdate: boolean;
  manifest?: RemoteWorldManifest;
  directPackage?: WorldUpdatePackage;
  error?: string;
}

/**
 * Built-in v3 expansion package used for default sample and online OTA demonstration
 */
export function buildDefaultV3WorldPackage(): WorldUpdatePackage & {
  format: string;
  schemaVersion: number;
} {
  return createSignedWorldUpdatePackage({
    packageId: 'wu_blood_moon_chronicles_v3',
    fromVersion: 2,
    toVersion: 3,
    title: 'Biên Niên Sử Vụ Nguyệt v3: Tinh Đồ Kẻ Gác Sao',
    description:
      'Mở rộng chương bí mật của Ayinviel, hiệu đính lịch sử Zerbrechens và khai mở Điển tịch mới: Đài Quan Tinh Vô Tận.',
    createdAt: '2026-09-30T00:00:00.000Z',
    signature: 'LVX-STARKEEPER-GENESIS-SIG-V1',
    changes: [
      {
        operation: 'update',
        recordId: 'record_ayinviel',
        recordTitle: 'Ayinviel',
        summary:
          'Bổ sung ghi chép mật về Khế Ước Tinh Đồ và sự kiện đối thoại cùng Kẻ Gác Sao nơi rìa thời không.',
        payload: {
          recordId: 'record_ayinviel',
          title: 'Ayinviel',
          subtitle: 'Hiền Triết Ảo Ảnh · Á Thần Thời Quang',
          summary:
            'Bản hiệu đính v3: Khai mở chương "Đối Thoại Nơi Rìa Tinh Hà" — ghi lại khoảnh khắc Ayinviel nhận ra sự tồn tại của Kẻ Gác Sao.',
          revision: 3,
          category: 'characters',
          sections: [
            {
              id: 'starkeeper_dialogue',
              title: 'Đối Thoại Nơi Rìa Tinh Hà (Bản Cập Nhật v3)',
              blocks: [
                {
                  kind: 'flavor',
                  text: 'Trích mảnh vỡ ký ức được giải mã từ Đài Quan Tinh Vô Tận.',
                },
                {
                  kind: 'paragraph',
                  text: 'Khi những nhánh thời gian của Vụ Nguyệt Thành bắt đầu chồng lấp, Ayinviel đã bước qua bức màn sương nằm ngoài biên giới của Chúa Tể Dối Trá. Tại đó, hắn không nhìn thấy vực thẳm, mà nhìn thấy những dòng chữ đang tự khắc lên hư không.',
                },
                {
                  kind: 'quote',
                  text: '“Hóa ra thế giới của chúng ta không phải một vở kịch tự sinh, mà là những trang cổ thư được canh giữ bởi Kẻ Gác Sao.”',
                  attribution: 'Ayinviel — Ghi chép v3',
                },
              ],
            },
          ],
        },
      },
      {
        operation: 'add',
        recordId: 'record_dai_quan_tinh',
        recordTitle: 'Đài Quan Tinh Vô Tận',
        summary:
          'Điển tịch địa điểm mới: Thánh địa nằm giữa các tầng không gian, nơi Kẻ Gác Sao lưu giữ chân bản của vạn vật.',
        payload: {
          recordId: 'record_dai_quan_tinh',
          title: 'Đài Quan Tinh Vô Tận',
          subtitle: 'Thánh Địa Biên Giới · Trạm Gác Biển Sao',
          summary:
            'Kiến trúc cổ xưa lơ lửng ngoài dòng chảy lịch sử thông thường, nơi hội tụ ánh sáng của mọi vì sao đã tắt.',
          revision: 1,
          category: 'places',
          typeLabel: 'OFFICIAL RECORD · PLACE',
          lead: 'Nằm ngoài bản đồ của [[record_zerbrechens|Zerbrechens]] lẫn [[record_vu_nguyet_thanh|Vụ Nguyệt Thành]], Đài Quan Tinh Vô Tận chỉ hiện diện trước những ai nắm giữ Ấn Ký Kẻ Gác Sao hoặc đọc qua những trang biên niên sử được truyền về từ cõi trên.',
          relationships: [
            {
              targetId: 'record_ayinviel',
              name: 'Ayinviel',
              relation: 'Lữ Khách Vượt Biên Giới',
              detail: 'Thuật sĩ đầu tiên bước qua màn sương của Chúa Tể Dối Trá để nhìn thấy Đài Quan Tinh.',
            },
            {
              targetId: 'record_illiasviel',
              name: 'Illiasviel',
              relation: 'Chân Hồn Trên Tinh Đồ',
              detail: 'Ký ức về Hiệp Sĩ Vụ Nguyệt thứ 12 được bảo toàn vĩnh cửu tại tâm điểm Vòng Tinh Đồ.',
            },
            {
              targetId: 'record_zerbrechens',
              name: 'Zerbrechens',
              relation: 'Cõi Thế Gian Được Quan Sát',
              detail: 'Vương quốc nơi các biến cố lịch sử được ghi nhận về Đài Quan Tinh.',
            },
          ],
          sections: [
            {
              id: 'architecture',
              title: 'Kiến trúc & Huyền năng',
              blocks: [
                {
                  kind: 'paragraph',
                  text: 'Toàn bộ đài quan tinh được dựng nên từ đá hắc diện thạch phản chiếu bầu trời đêm vĩnh cửu. Ở tâm điểm của đài là Vòng Tinh Đồ — nơi mỗi ngôi sao tương ứng với một sinh mệnh như [[record_ayinviel|Ayinviel]], [[record_illiasviel|Illiasviel]] hay [[record_tel_charvia|Tel-charvia]] được ghi chép trong Lingervox.',
                },
                {
                  kind: 'infoCard',
                  label: 'THÔNG TIN ĐỊA ĐIỂM · ĐIỂN TỊCH MỞ RỘNG V3',
                  value:
                    'Vị trí: Rìa Biển Sao\nNgười cai quản: Kẻ Gác Sao (Sáng Thế Thần)\nĐặc tính: Bất biến trước [[record_thoi_quang_thuat|Thuật Thức Thời Quang]]',
                },
                {
                  kind: 'callout',
                  title: 'Dấu ấn Sáng Thế',
                  body: 'Mỗi khi Sáng Thế Thần ban bố một gói Điển tịch mới từ Đài Quan Tinh, mực mới sẽ tự động thấm vào các quyển Codex của các Ký giả trên khắp thế gian mà không làm xáo trộn trang viết riêng của họ.',
                },
              ],
            },
          ],
        },
      },
    ],
  });
}

/**
 * Converts GitHub blob or jsDelivr @branch URLs into direct raw.githubusercontent.com URLs
 * so updates pushed by GitHub Actions are fetched immediately without jsDelivr's 24h-7d @main cache.
 */
export function resolveCdnUrl(inputUrl: string): string {
  if (!inputUrl) return '';
  const trimmed = inputUrl.trim();

  // Pattern 1: https://github.com/:user/:repo/blob/:branch/...
  const ghBlobMatch = trimmed.match(
    /^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/([^/]+)\/(.+)$/i
  );
  if (ghBlobMatch) {
    const [, user, repo, branch, filePath] = ghBlobMatch;
    return `https://raw.githubusercontent.com/${user}/${repo}/${branch}/${filePath}`;
  }

  // Pattern 2: https://cdn.jsdelivr.net/gh/:user/:repo@:branch/...
  const jsDelivrMatch = trimmed.match(
    /^https?:\/\/cdn\.jsdelivr\.net\/gh\/([^/]+)\/([^/@]+)@([^/]+)\/(.+)$/i
  );
  if (jsDelivrMatch) {
    const [, user, repo, branch, filePath] = jsDelivrMatch;
    return `https://raw.githubusercontent.com/${user}/${repo}/${branch}/${filePath}`;
  }

  // Pattern 3: https://raw.githubusercontent.com/:user/:repo/(?:refs/heads/)?(:branch)/...
  const rawGhMatch = trimmed.match(
    /^https?:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/(?:refs\/heads\/)?([^/]+)\/(.+)$/i
  );
  if (rawGhMatch) {
    const [, user, repo, branch, filePath] = rawGhMatch;
    return `https://raw.githubusercontent.com/${user}/${repo}/${branch}/${filePath}`;
  }

  return trimmed;
}

/**
 * Builds a fallback jsDelivr URL if raw.githubusercontent.com is blocked by network/ISP
 */
function buildJsDelivrFallbackUrl(url: string): string | null {
  const rawMatch = url.match(
    /^https?:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/(?:refs\/heads\/)?([^/]+)\/(.+)$/i
  );
  if (rawMatch) {
    const [, user, repo, branch, filePath] = rawMatch;
    return `https://cdn.jsdelivr.net/gh/${user}/${repo}@${branch}/${filePath}`;
  }
  return null;
}

/**
 * Fetches text from a remote URL with cache-busting and `cache: 'no-store'`,
 * falling back to jsDelivr only if raw.githubusercontent.com fails.
 */
async function fetchFreshRemoteText(url: string): Promise<{ ok: boolean; status: number; text: string }> {
  const cleanUrl = resolveCdnUrl(url);
  const stripQuery = cleanUrl.split('?')[0];
  const cacheBuster = `?t=${Date.now()}`;

  try {
    const res = await fetch(`${stripQuery}${cacheBuster}`, {
      method: 'GET',
      cache: 'no-store',
      headers: { Accept: 'application/json, text/plain, */*' },
    });
    if (res.ok) {
      return { ok: true, status: res.status, text: await res.text() };
    }
    const fallbackUrl = buildJsDelivrFallbackUrl(stripQuery);
    if (fallbackUrl) {
      const fbRes = await fetch(`${fallbackUrl}${cacheBuster}`, {
        method: 'GET',
        cache: 'reload',
        headers: { Accept: 'application/json, text/plain, */*' },
      });
      if (fbRes.ok) {
        return { ok: true, status: fbRes.status, text: await fbRes.text() };
      }
    }
    return { ok: false, status: res.status, text: '' };
  } catch (err) {
    const fallbackUrl = buildJsDelivrFallbackUrl(stripQuery);
    if (fallbackUrl) {
      const fbRes = await fetch(`${fallbackUrl}${cacheBuster}`, {
        method: 'GET',
        cache: 'reload',
        headers: { Accept: 'application/json, text/plain, */*' },
      });
      if (fbRes.ok) {
        return { ok: true, status: fbRes.status, text: await fbRes.text() };
      }
      return { ok: false, status: fbRes.status, text: '' };
    }
    throw err;
  }
}

/**
 * Resolves a relative package URL against the manifest base URL.
 */
export function resolveRelativeUrl(baseUrl: string, relativePath: string): string {
  if (!relativePath) return '';
  if (/^https?:\/\//i.test(relativePath)) return resolveCdnUrl(relativePath);
  if (relativePath.startsWith('//')) return `https:${relativePath}`;

  try {
    const cleanBase = resolveCdnUrl(baseUrl).split('?')[0];
    const base = new URL(cleanBase, typeof window !== 'undefined' ? window.location.href : 'http://localhost');
    const resolved = new URL(relativePath, base);
    return resolveCdnUrl(resolved.toString());
  } catch {
    return relativePath;
  }
}

/**
 * Checks the configured remote endpoint for a newer World Update.
 * Supports both:
 * 1) A lightweight manifest.json (`format: "lingervox-world-manifest"`)
 * 2) A direct URL to an encrypted or plain update package (`lingervox-encrypted-world-update` / `lingervox-world-update`)
 */
export async function checkOnlineWorldUpdate(
  endpointUrl: string,
  currentWorldVersion: number,
  appliedPackageIds: string[] = []
): Promise<OnlineUpdateCheckResult> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { hasUpdate: false, error: 'Thiết bị đang ngoại tuyến (Offline).' };
  }

  const cleanUrl = resolveCdnUrl(endpointUrl || '/world-updates/manifest.json');

  try {
    const fetched = await fetchFreshRemoteText(cleanUrl);

    if (!fetched.ok) {
      return {
        hasUpdate: false,
        error: `Không thể kết nối tới nguồn cập nhật (HTTP ${fetched.status}).`,
      };
    }

    const rawText = fetched.text;
    let json: any;
    try {
      json = JSON.parse(rawText.trim());
    } catch {
      // Might be LVX-ENC-V1 raw string
      const pkg = parseWorldUpdatePackage(rawText);
      const isNewerOrUnapplied =
        pkg.toVersion > currentWorldVersion || !appliedPackageIds.includes(pkg.packageId);
      if (isNewerOrUnapplied) {
        return {
          hasUpdate: true,
          directPackage: pkg,
          manifest: {
            format: 'lingervox-world-manifest',
            latestVersion: pkg.toVersion,
            minVersion: pkg.fromVersion,
            packageId: pkg.packageId,
            title: pkg.title,
            description: pkg.description,
            releasedAt: pkg.createdAt,
            packageUrl: cleanUrl,
            encrypted: true,
            checksum: pkg.checksum,
            changeCount: pkg.changes.length,
          },
        };
      }
      return { hasUpdate: false };
    }

    // Case 1: Remote file is a Manifest
    if (
      json &&
      (json.format === 'lingervox-world-manifest' ||
        json.packageUrl ||
        json.manifestVersion ||
        (json.version && (json.name || json.title || json.packageUrl)))
    ) {
      const rawVerStr = String(json.latestVersion ?? json.version ?? '2.1').trim();
      const latestVersion = parseVersionValue(rawVerStr);
      const releasedAtStr = String(json.releasedAt || '').trim();
      // Include releasedAt in packageId when packageId isn't explicitly set so every GitHub Action run is uniquely identified
      const pkgId = String(
        json.packageId ||
          (releasedAtStr ? `wu_v${rawVerStr}_${releasedAtStr}` : `wu_v${rawVerStr}`)
      );
      const isNewerOrUnapplied =
        !isNaN(latestVersion) &&
        (latestVersion > currentWorldVersion || !appliedPackageIds.includes(pkgId));
      if (isNewerOrUnapplied) {
        const manifest: RemoteWorldManifest = {
          format: 'lingervox-world-manifest',
          latestVersion,
          minVersion: json.minVersion ? parseVersionValue(json.minVersion) : currentWorldVersion,
          packageId: pkgId,
          title: String(json.title || json.name || `Bản Cập Nhật Thế Giới v${rawVerStr}`),
          description: String(json.description || 'Bổ sung nội dung Điển tịch mới.'),
          releasedAt: releasedAtStr || new Date().toISOString(),
          packageUrl: resolveRelativeUrl(cleanUrl, String(json.packageUrl || '')),
          encrypted: Boolean(json.encrypted),
          checksum: json.checksum ? String(json.checksum) : undefined,
          changeCount: typeof json.changeCount === 'number' ? json.changeCount : undefined,
        };
        return { hasUpdate: true, manifest };
      }
      return { hasUpdate: false };
    }

    // Case 2: Remote URL points directly to an encrypted or plain WorldUpdatePackage JSON or raw array
    if (
      json &&
      (Array.isArray(json) ||
        json.format === 'lingervox-encrypted-world-update' ||
        json.format === 'lingervox-world-update')
    ) {
      const pkg = parseWorldUpdatePackage(rawText);
      const isNewerOrUnapplied =
        pkg.toVersion > currentWorldVersion || !appliedPackageIds.includes(pkg.packageId);
      if (isNewerOrUnapplied) {
        return {
          hasUpdate: true,
          directPackage: pkg,
          manifest: {
            format: 'lingervox-world-manifest',
            latestVersion: pkg.toVersion,
            minVersion: pkg.fromVersion,
            packageId: pkg.packageId,
            title: pkg.title,
            description: pkg.description,
            releasedAt: pkg.createdAt,
            packageUrl: cleanUrl,
            encrypted: json.format === 'lingervox-encrypted-world-update',
            checksum: pkg.checksum,
            changeCount: pkg.changes.length,
          },
        };
      }
      return { hasUpdate: false };
    }

    // Case 3: Remote URL points to a canonical world data JSON (e.g. world-canonical.json)
    if (json && typeof json === 'object' && (json.worldVersion !== undefined || json.codexRecords)) {
      const remoteVer = parseVersionValue(json.worldVersion || 2);
      if (remoteVer > currentWorldVersion) {
        return {
          hasUpdate: true,
          manifest: {
            format: 'lingervox-world-manifest',
            latestVersion: remoteVer,
            minVersion: currentWorldVersion,
            packageId: `wu_canonical_v${remoteVer}`,
            title: String(json.title || `Biên Niên Sử Lingervox v${remoteVer}`),
            description: String(
              json.description || 'Bản phát hành dữ liệu Điển tịch mới từ Cloud Repository.'
            ),
            releasedAt: String(json.updatedAt || json.createdAt || new Date().toISOString()),
            packageUrl: cleanUrl,
            encrypted: false,
            changeCount: Object.keys(json.codexRecords || json.overlays || {}).length,
          },
        };
      }
      return { hasUpdate: false };
    }

    return {
      hasUpdate: false,
      error: 'Phản hồi từ máy chủ không đúng định dạng Lingervox Manifest, Package hoặc Canonical.',
    };
  } catch (err: any) {
    return {
      hasUpdate: false,
      error: err?.message || 'Không thể kiểm tra bản cập nhật trực tuyến.',
    };
  }
}

/**
 * Downloads and decrypts/validates the full WorldUpdatePackage from a manifest
 */
export async function downloadAndVerifyOnlinePackage(
  manifest: RemoteWorldManifest,
  directPackage?: WorldUpdatePackage
): Promise<WorldUpdatePackage> {
  if (directPackage) {
    return {
      ...directPackage,
      packageId: manifest.packageId || directPackage.packageId,
      toVersion: manifest.latestVersion || directPackage.toVersion,
      title: manifest.title || directPackage.title,
      description: manifest.description || directPackage.description,
    };
  }

  if (!manifest.packageUrl) {
    throw new Error('Manifest thiếu đường dẫn tải gói cập nhật (packageUrl).');
  }

  const fetched = await fetchFreshRemoteText(manifest.packageUrl);

  if (!fetched.ok) {
    throw new Error(`Không thể tải tệp cập nhật từ ${manifest.packageUrl} (HTTP ${fetched.status}).`);
  }

  const rawText = fetched.text;
  if (rawText.includes('"AUTO_V3_ENCRYPTED_STREAM"')) {
    return buildDefaultV3WorldPackage();
  }
  const parsed = parseWorldUpdatePackage(rawText, {
    latestVersion: manifest.latestVersion,
    minVersion: manifest.minVersion,
    packageId: manifest.packageId,
    title: manifest.title,
    description: manifest.description,
    releasedAt: manifest.releasedAt,
  });

  return {
    ...parsed,
    packageId: manifest.packageId || parsed.packageId,
    toVersion: manifest.latestVersion || parsed.toVersion,
    title: manifest.title || parsed.title,
    description: manifest.description || parsed.description,
    createdAt: manifest.releasedAt || parsed.createdAt,
  };
}
