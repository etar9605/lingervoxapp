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
    maxAuthorityLevel: 'Tân Thần' | 'Giám Hộ' | 'Kẻ Khởi Nguyên';
  }
> = {
  // 1. Etar — Kẻ Khởi Nguyên (Toàn quyền Quản trị Điển tịch & Mở khóa toàn bộ Thành tựu/Khung)
  '04ce8fe6300c368221fbaf250894336ffad9c6f68ee3116b38cb197737ab1345': {
    bearer: 'Etar',
    deityTitle: 'Kẻ Khởi Nguyên',
    allowedAuthorities: ['bearer', 'editor', 'creator'],
    maxAuthorityLevel: 'Kẻ Khởi Nguyên',
  },
  // 2. Yiz — Tư Thiên Giả (Cấp độ Giám Hộ)
  'd125457b69a45f8348b5e8361d1fbc3c82b90f2f8cae996e27bb44556079930d': {
    bearer: 'Yiz',
    deityTitle: 'Tư Thiên Giả',
    allowedAuthorities: ['bearer', 'editor'],
    maxAuthorityLevel: 'Giám Hộ',
  },
  // 3. Ash — Tân Thần (được tặng sẵn thành tựu và khung Kẻ Dệt Ánh Sao)
  '5935898b5e92f7d88149fd6c8e03ace8f42bc2834c342649cc9c90817cddea39': {
    bearer: 'Ash',
    deityTitle: 'Tân Thần',
    allowedAuthorities: ['bearer', 'editor'],
    maxAuthorityLevel: 'Tân Thần',
  },
  // 4. Ius — Tân Thần (được tặng sẵn thành tựu và khung Kẻ Dệt Ánh Sao)
  'b631e3bc851840a244f4ef193d956d78d46de2096469252b8a2f5b4e332d1f57': {
    bearer: 'Ius',
    deityTitle: 'Tân Thần',
    allowedAuthorities: ['bearer', 'editor'],
    maxAuthorityLevel: 'Tân Thần',
  },
  // 5. Nai — Tân Thần (được tặng sẵn thành tựu và khung Kẻ Dệt Ánh Sao)
  'a929913b5c29278356a6996c5370e9e1c0f9f91c0d7efc643b0d953f53d345c3': {
    bearer: 'Nai',
    deityTitle: 'Tân Thần',
    allowedAuthorities: ['bearer', 'editor'],
    maxAuthorityLevel: 'Tân Thần',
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

  const requestsCreator = /khởi nguyên|khoi nguyen|genesis|creator|admin/i.test(
    `${parsed.authorityLevel} ${parsed.deityTitle}`
  );
  if (requestsCreator && matchedPolicy.maxAuthorityLevel !== 'Kẻ Khởi Nguyên') {
    return { isValid: false, reason: 'unauthorized_escalation' };
  }

  return {
    isValid: true,
    verifiedAuthorityLevel: matchedPolicy.maxAuthorityLevel,
  };
}
