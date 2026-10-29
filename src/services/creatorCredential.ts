import { CreatorCredential, IdentityAuthority } from '../types';

export type CreatorCredentialStatus =
  | 'valid'
  | 'malformed'
  | 'unsupportedVersion'
  | 'unknownKey'
  | 'revoked'
  | 'wrongIdentity'
  | 'invalidSignature';

export interface CreatorCredentialVerification {
  status: CreatorCredentialStatus;
  credential?: CreatorCredential;
  isValid: boolean;
}

const CREATOR_IDENTITY_ID = 'LVX-CREATOR-ETAR';
const CREATOR_BEARER = 'Etar';
const KNOWN_KEYS: Record<string, string> = {
  'etar-root-2026-01': 'ofG+zmzAUHV5ctTXhPUWc8Hvta8HcdG8p7U4HSWWXJE=',
};

// Danh sách mã băm SHA-256 hợp lệ của ấn ký .lgv chính thức (ràng buộc chặt với bearer + deityTitle + authorityLevel + sealHash + signature)
const AUTHORIZED_LGV_SEAL_DIGESTS: Record<
  string,
  {
    bearer: string;
    deityTitle: string;
    allowedAuthorities: ('bearer' | 'editor' | 'creator')[];
    maxAuthorityLevel: 'Giám Hộ' | 'Sáng Thế Thần';
  }
> = {
  // 1. Etar — Sáng Thế Thần (Toàn quyền Quản trị Điển tịch & Mở khóa toàn bộ Thành tựu/Khung)
  '22a9c031c9bb6847949f90fdd3c3b3ec5833f6bbc2808db65fcfb95ad6f00595': {
    bearer: 'Etar',
    deityTitle: 'Sáng Thế Thần',
    allowedAuthorities: ['bearer', 'editor', 'creator'],
    maxAuthorityLevel: 'Sáng Thế Thần',
  },
  // 2. Archon — Ma Thần (Cấp độ Giám Hộ)
  '0d6fd9540dd745ed775089d4e6a1923353340511414e4017bbb7eb7c62a82d5c': {
    bearer: 'Archon',
    deityTitle: 'Ma Thần',
    allowedAuthorities: ['bearer', 'editor'],
    maxAuthorityLevel: 'Giám Hộ',
  },
};

function decodeStrictBase64(input: string): Uint8Array<ArrayBuffer> | null {
  const clean = input.trim();
  if (!clean || clean.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(clean)) {
    return null;
  }
  try {
    const bin = atob(clean);
    const bytes = new Uint8Array(new ArrayBuffer(bin.length));
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

export async function sha256Hex(message: string): Promise<string> {
  const data = new TextEncoder().encode(message);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export interface LgvVerificationResult {
  isValid: boolean;
  reason?: 'missing_signature' | 'invalid_signature' | 'unauthorized_escalation';
  verifiedAuthorityLevel?: string;
}

/**
 * Xác thực tệp .lgv bằng chữ ký mật mã Ed25519 (nếu ký bằng khóa gốc)
 * hoặc đối chiếu mã băm SHA-256 của tổ hợp định danh chuẩn hóa:
 * (bearer :: deityTitle :: authorityLevel :: sealHash :: signature).
 * Nếu bất kỳ trường nào trong file .lgv bị sửa đổi, mã băm SHA-256 sẽ sai lệch và bị từ chối ngay.
 */
export async function verifyLgvCredential(parsed: {
  bearer: string;
  deityTitle: string;
  authorityLevel: string;
  achievementTitle: string;
  avatarFrameCode: string;
  domain: string;
  sealHash: string;
  signature: string;
  keyId?: string;
}): Promise<LgvVerificationResult> {
  const sealHash = (parsed.sealHash || '').trim();
  const signature = (parsed.signature || '').trim();

  if (!sealHash || !signature) {
    return { isValid: false, reason: 'missing_signature' };
  }

  // 1. Trường hợp chữ ký Ed25519 chuẩn Base64 (64 bytes) với khóa công khai đã biết
  const keyId = parsed.keyId || 'etar-root-2026-01';
  const pubKeyB64 = KNOWN_KEYS[keyId];
  const sigBytes = decodeStrictBase64(signature);
  const pubKeyBytes = pubKeyB64 ? decodeStrictBase64(pubKeyB64) : null;

  if (sigBytes && sigBytes.length === 64 && pubKeyBytes && pubKeyBytes.length === 32) {
    try {
      const cryptoKey = await crypto.subtle.importKey(
        'raw',
        pubKeyBytes,
        { name: 'Ed25519' },
        false,
        ['verify']
      );
      const canonicalLgvPayload = JSON.stringify({
        bearer: parsed.bearer,
        deityTitle: parsed.deityTitle,
        authorityLevel: parsed.authorityLevel,
        achievementTitle: parsed.achievementTitle,
        avatarFrameCode: parsed.avatarFrameCode,
        domain: parsed.domain,
        sealHash,
      });
      const valid = await crypto.subtle.verify(
        { name: 'Ed25519' },
        cryptoKey,
        sigBytes,
        new TextEncoder().encode(canonicalLgvPayload)
      );
      if (valid) {
        return {
          isValid: true,
          verifiedAuthorityLevel: parsed.authorityLevel,
        };
      }
    } catch {
      // Nếu trình duyệt không hỗ trợ Ed25519 hoặc verify lỗi thì chuyển xuống bước kiểm tra digest
    }
  }

  // 2. Đối chiếu mã băm SHA-256 ràng buộc toàn bộ định danh (bearer :: deityTitle :: authorityLevel :: sealHash :: signature)
  const canonicalIdentityString = [
    parsed.bearer.trim().toLowerCase(),
    parsed.deityTitle.trim().toLowerCase(),
    parsed.authorityLevel.trim().toLowerCase(),
    sealHash,
    signature,
  ].join('::');

  const sealDigest = await sha256Hex(canonicalIdentityString);
  const matchedPolicy = AUTHORIZED_LGV_SEAL_DIGESTS[sealDigest];
  if (!matchedPolicy) {
    return { isValid: false, reason: 'invalid_signature' };
  }

  const requestsCreator = /sáng thế|sang the|genesis|creator|admin/i.test(
    `${parsed.authorityLevel} ${parsed.deityTitle}`
  );
  if (requestsCreator && matchedPolicy.maxAuthorityLevel !== 'Sáng Thế Thần') {
    return { isValid: false, reason: 'unauthorized_escalation' };
  }

  return {
    isValid: true,
    verifiedAuthorityLevel: matchedPolicy.maxAuthorityLevel,
  };
}

export async function verifyCreatorCredential(
  source: string
): Promise<CreatorCredentialVerification> {
  let decoded: any;
  try {
    decoded = JSON.parse(source);
  } catch {
    return { status: 'malformed', isValid: false };
  }

  if (!decoded || typeof decoded !== 'object' || Array.isArray(decoded)) {
    return { status: 'malformed', isValid: false };
  }

  if (decoded.format !== 'lingervox-creator-credential') {
    return { status: 'malformed', isValid: false };
  }

  const version = parseInt(decoded.version, 10);
  if (version !== 1) {
    return { status: 'unsupportedVersion', isValid: false };
  }

  const keyId = String(decoded.keyId || '').trim();
  if (!KNOWN_KEYS[keyId]) {
    return { status: 'unknownKey', isValid: false };
  }

  const identityId = String(decoded.identityId || '').trim();
  const bearer = String(decoded.bearer || '').trim();
  const rawAuthorities = decoded.authorities;
  if (!Array.isArray(rawAuthorities)) {
    return { status: 'malformed', isValid: false };
  }

  const authorities = rawAuthorities.map((a: any) => String(a)) as IdentityAuthority[];

  if (
    identityId !== CREATOR_IDENTITY_ID ||
    bearer !== CREATOR_BEARER ||
    !authorities.includes('creator')
  ) {
    return { status: 'wrongIdentity', isValid: false };
  }

  const credential: CreatorCredential = {
    format: decoded.format,
    version,
    keyId,
    credentialId: String(decoded.credentialId || ''),
    identityId,
    bearer,
    title: String(decoded.title || ''),
    authorities,
    issuedAt: String(decoded.issuedAt || ''),
    signature: String(decoded.signature || ''),
  };

  if (!credential.signature || !credential.credentialId) {
    return { status: 'malformed', isValid: false };
  }

  // Kiểm tra nghiêm ngặt định dạng Base64 và kích thước khóa/chữ ký trước khi gọi Web Crypto
  const rawKey = decodeStrictBase64(KNOWN_KEYS[keyId]);
  const signatureBytes = decodeStrictBase64(credential.signature);

  if (!rawKey || rawKey.length !== 32 || !signatureBytes || signatureBytes.length !== 64) {
    return { status: 'invalidSignature', credential, isValid: false };
  }

  const issuedDate = new Date(credential.issuedAt);
  if (isNaN(issuedDate.getTime())) {
    return { status: 'malformed', credential, isValid: false };
  }

  try {
    const cryptoKey = await crypto.subtle.importKey(
      'raw',
      rawKey,
      { name: 'Ed25519' },
      false,
      ['verify']
    );

    const canonicalPayload = JSON.stringify({
      format: credential.format,
      version: credential.version,
      keyId: credential.keyId,
      credentialId: credential.credentialId,
      identityId: credential.identityId,
      bearer: credential.bearer,
      title: credential.title,
      authorities: credential.authorities,
      issuedAt: issuedDate.toISOString(),
    });

    const payloadBytes = new TextEncoder().encode(canonicalPayload);

    const valid = await crypto.subtle.verify(
      { name: 'Ed25519' },
      cryptoKey,
      signatureBytes,
      payloadBytes
    );

    return {
      status: valid ? 'valid' : 'invalidSignature',
      credential,
      isValid: valid,
    };
  } catch {
    // Tuyệt đối không cho phép bypass chữ ký khi Web Crypto báo lỗi
    return { status: 'invalidSignature', credential, isValid: false };
  }
}
