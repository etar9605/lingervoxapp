import { verifyLgvCredential, LgvVerificationResult } from './creatorCredential';
import {
  decryptLgvBytes,
  decryptLgvText,
  encryptLgvToBytes,
  isEncryptedLgvBytes,
  isEncryptedLgvText,
} from './lgvCipher';

/**
 * Chỉ nhận chứng chỉ ĐÃ MÃ HÓA (tệp `LVX-ENC1:...` hoặc thẻ NFC mã hóa).
 * Tệp .lgv dạng chữ thường (ai mở cũng đọc được) bị từ chối, để bản sao chưa mã hóa bị lộ không dùng được.
 * Đặt true chỉ khi cần tạm thời nhận lại tệp cũ.
 */
export const ACCEPT_PLAINTEXT_LGV = false;

/**
 * Chứng chỉ tác quyền .lgv: đọc nội dung, xác thực chữ ký, và chuyển sang dạng gọn để ghi lên thẻ NFC.
 * Dùng chung cho "Chứng Chỉ Điện Tử" (tải file) và "Thẻ NFC" (chạm thẻ).
 */

export interface ParsedLgvCredential {
  bearer: string;
  deityTitle: string;
  authorityLevel: string;
  achievementTitle: string;
  avatarFrameCode: string;
  domain: string;
  sealHash: string;
  signature: string;
  keyId?: string;
}

export function parseLgvScript(text: string): ParsedLgvCredential {
  let bearer = '';
  let deityTitle = '';
  let authorityLevel = '';
  let domain = 'Biển Sao & Cổ Thư Bản Thảo Du Ngữ';
  let achievementTitle = '';
  let avatarFrameCode = 'huyet-nguyet-phong-quang';
  let sealHash = '';
  let signature = '';
  let keyId = '';

  const lines = text.split('\n');
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#') || line.startsWith('//')) continue;

    const kv = line.match(/^([a-zA-Z0-9_]+)\s*[:=]\s*["']?([^"']+)["']?$/);
    if (kv) {
      const k = kv[1].toLowerCase();
      const v = kv[2].trim();
      if (k === 'bearer_name' || k === 'bearer' || k === 'name' || k === 'ky_gia') {
        bearer = v;
      } else if (
        k === 'deity_title' ||
        k === 'title' ||
        k === 'danh_vi' ||
        k === 'huy_hieu' ||
        k === 'ma_than'
      ) {
        deityTitle = v;
      } else if (
        k === 'authority_level' ||
        k === 'authority_type' ||
        k === 'tham_quyen' ||
        k === 'cap_do'
      ) {
        authorityLevel = v;
      } else if (
        k === 'achievement_title' ||
        k === 'achievement' ||
        k === 'danh_hieu' ||
        k === 'thanh_tuu'
      ) {
        achievementTitle = v;
      } else if (
        k === 'avatar_frame_code' ||
        k === 'avatar_frame' ||
        k === 'frame' ||
        k === 'khung_avatar' ||
        k === 'ma_khung'
      ) {
        avatarFrameCode = v;
      } else if (k === 'domain' || k === 'linh_vuc') {
        domain = v;
      } else if (k === 'seal_hash' || k === 'ma_an') {
        sealHash = v;
      } else if (k === 'signature' || k === 'chu_ky') {
        signature = v;
      } else if (k === 'key_id') {
        keyId = v;
      }
    }
  }

  // Fallback quote check
  if (!bearer) {
    const match = text.match(/bearer\w*\s*=\s*["']([^"']+)["']/i);
    if (match) bearer = match[1];
  }
  if (!deityTitle) {
    const match = text.match(/(?:deity_title|title|danh_vi)\w*\s*=\s*["']([^"']+)["']/i);
    if (match) deityTitle = match[1];
  }
  if (!authorityLevel) {
    const match = text.match(
      /(?:authority_level|authority_type|tham_quyen|cap_do)\w*\s*=\s*["']([^"']+)["']/i
    );
    if (match) authorityLevel = match[1];
  }
  if (!achievementTitle) {
    const match = text.match(/(?:achievement|danh_hieu|thanh_tuu)\w*\s*=\s*["']([^"']+)["']/i);
    if (match) achievementTitle = match[1];
  }

  const finalDeityTitle = deityTitle || 'Tư Thiên Giả';
  const finalAuthorityLevel = authorityLevel || 'Giám Hộ';

  const normalizedAchTitle =
    achievementTitle === 'Phong Quang Huyết Nguyệt' || achievementTitle === 'Huyết Nguyệt Thống Ngự'
      ? 'Huyết Nguyệt Phong Quang'
      : achievementTitle || 'Tư Thiên Giả Giáng Lâm';

  const normalizedFrameCode =
    !avatarFrameCode ||
    avatarFrameCode === 'frame-huyet-nguyet-ma-than' ||
    avatarFrameCode === 'huyet-nguyet-ma-than' ||
    avatarFrameCode === 'ach_h55zbc4' ||
    avatarFrameCode === 'ach-h55zbc4'
      ? 'huyet-nguyet-phong-quang'
      : avatarFrameCode;

  return {
    bearer: bearer || 'Etar',
    deityTitle: finalDeityTitle,
    authorityLevel: finalAuthorityLevel,
    achievementTitle: normalizedAchTitle,
    avatarFrameCode: normalizedFrameCode,
    domain,
    sealHash,
    signature,
    keyId: keyId || undefined,
  };
}

/** Nội dung có vẻ là chứng chỉ Lingervox (có ấn ký và chữ ký) hay không. */
export function looksLikeLgvCredential(text: string): boolean {
  return /(?:^|\n)\s*(?:seal_hash|ma_an)\s*[:=]/i.test(text) && /(?:^|\n)\s*(?:signature|chu_ky)\s*[:=]/i.test(text);
}

/**
 * Dạng gọn của chứng chỉ để ghi lên thẻ NFC (bỏ chú thích, dòng trống, khóa thừa).
 * Đọc lại bằng parseLgvScript cho ra đúng các giá trị đã ký, nên chữ ký vẫn hợp lệ.
 */
export function serializeLgvCompact(c: ParsedLgvCredential): string {
  const lines = [
    `bearer=${c.bearer}`,
    `deity_title=${c.deityTitle}`,
    `authority_level=${c.authorityLevel}`,
    `achievement_title=${c.achievementTitle}`,
    `avatar_frame_code=${c.avatarFrameCode}`,
    `domain=${c.domain}`,
    `seal_hash=${c.sealHash}`,
    `signature=${c.signature}`,
  ];
  if (c.keyId) lines.push(`key_id=${c.keyId}`);
  return lines.join('\n');
}

export type LgvCheckFailure =
  | NonNullable<LgvVerificationResult['reason']>
  | 'not_credential'
  | 'plaintext_not_allowed'
  | 'decrypt_failed'
  | 'crypto_unavailable'
  /** Thẻ không có số seri gắn kèm → không phải thẻ do Lingervox ghi (vd. chép tệp sang thẻ bằng app khác). */
  | 'card_unbound'
  /** Số seri ghi trong chứng chỉ khác số seri thẻ → thẻ sao chép. */
  | 'card_mismatch'
  /** Chứng chỉ của thẻ bị trích ra thành tệp → chỉ dùng được bằng cách chạm đúng thẻ. */
  | 'card_only';

export interface LgvCheckOptions {
  /** Nguồn chứng chỉ. Mặc định 'file'. */
  source?: 'file' | 'nfc';
  /** Số seri thẻ vừa chạm (bắt buộc khi source = 'nfc'). */
  cardUid?: string;
}

function normalizeUid(uid: string | null | undefined): string {
  return String(uid || '')
    .replace(/[^0-9a-fA-F]/g, '')
    .toUpperCase();
}

function extractBoundCardUid(text: string): string {
  const m = text.match(/(?:^|\n)\s*card_uid\s*[:=]\s*["']?([0-9A-Fa-f:\s-]+?)["']?\s*(?:\n|$)/);
  return m ? normalizeUid(m[1]) : '';
}

export type LgvCheckResult =
  | { ok: true; parsed: ParsedLgvCredential; verifiedAuthorityLevel: string }
  | { ok: false; reason: LgvCheckFailure };

/**
 * Đọc + giải mã + xác thực chữ ký một chứng chỉ .lgv.
 * `input`: nội dung tệp (chữ) hoặc dữ liệu nhị phân đọc từ thẻ NFC.
 */
export async function checkLgvContent(
  input: string | Uint8Array,
  options: LgvCheckOptions = {}
): Promise<LgvCheckResult> {
  const source = options.source || 'file';
  let text: string;
  try {
    if (input instanceof Uint8Array) {
      if (!isEncryptedLgvBytes(input)) return { ok: false, reason: 'not_credential' };
      text = await decryptLgvBytes(input);
    } else if (isEncryptedLgvText(input)) {
      text = await decryptLgvText(input);
    } else {
      if (!input || !looksLikeLgvCredential(input)) return { ok: false, reason: 'not_credential' };
      if (!ACCEPT_PLAINTEXT_LGV) return { ok: false, reason: 'plaintext_not_allowed' };
      text = input;
    }
  } catch (err) {
    return { ok: false, reason: err === 'crypto_unavailable' ? 'crypto_unavailable' : 'decrypt_failed' };
  }

  if (!text || !looksLikeLgvCredential(text)) {
    return { ok: false, reason: 'not_credential' };
  }

  // Ràng buộc thẻ: chứng chỉ trên thẻ chứa số seri của chính thẻ đó (nằm trong phần đã mã hóa, không sửa được)
  const boundUid = extractBoundCardUid(text);
  if (source === 'nfc') {
    if (!boundUid) return { ok: false, reason: 'card_unbound' };
    if (boundUid !== normalizeUid(options.cardUid)) return { ok: false, reason: 'card_mismatch' };
  } else if (boundUid) {
    return { ok: false, reason: 'card_only' };
  }

  const parsed = parseLgvScript(text);
  let check: LgvVerificationResult;
  try {
    check = await verifyLgvCredential(parsed);
  } catch {
    return { ok: false, reason: 'crypto_unavailable' };
  }
  if (!check.isValid) {
    return { ok: false, reason: check.reason || 'invalid_signature' };
  }
  return {
    ok: true,
    parsed,
    verifiedAuthorityLevel: check.verifiedAuthorityLevel || parsed.authorityLevel,
  };
}

/**
 * Chuẩn bị dữ liệu ghi thẻ NFC: chứng chỉ dạng gọn + số seri của thẻ, mã hóa nhị phân,
 * và đã tự kiểm tra (giải mã lại + xác thực chữ ký + khớp số seri) trước khi trả về.
 */
export async function buildNfcCardPayload(
  parsed: ParsedLgvCredential,
  cardUid: string
): Promise<Uint8Array | null> {
  const uid = normalizeUid(cardUid);
  if (!uid) return null;
  const bytes = await encryptLgvToBytes(`${serializeLgvCompact(parsed)}\ncard_uid=${uid}`);
  const recheck = await checkLgvContent(bytes, { source: 'nfc', cardUid: uid });
  return recheck.ok ? bytes : null;
}
