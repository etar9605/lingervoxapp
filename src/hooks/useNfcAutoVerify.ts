import { useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { checkLgvContent } from '../services/lgvCredential';
import { startBackgroundCredentialListener } from '../services/nfcService';

/** Lần xác thực bằng thẻ NFC gần nhất trong phiên này (màn mở sách đọc để hiện trang chào theo danh vị). */
export const lastNfcVerification: {
  current: { bearer: string; deityTitle: string; at: number } | null;
} = { current: null };

/**
 * Chạm thẻ ký danh là tự xác thực, ở bất kỳ màn hình nào (chỉ trong APK Android).
 * - App đang mở: chạm thẻ → xác thực ngay, hiện thông báo, giữ nguyên màn hình đang xem.
 * - App chưa mở: Android mở app (link trên thẻ + intent-filter trong AndroidManifest),
 *   phiên nghe này bắt được thẻ vẫn đang áp vào máy và xác thực luôn.
 * Màn hình Xác Thực Ký Danh khi đang quét/ghi sẽ tạm giành quyền xử lý thẻ.
 */
export function useNfcAutoVerify() {
  const { activateGuardianIdentity, completeRecognition, showToast, strings } = useApp();
  const latest = useRef({ activateGuardianIdentity, completeRecognition, showToast, strings });
  latest.current = { activateGuardianIdentity, completeRecognition, showToast, strings };

  useEffect(() => {
    let lastUid = '';
    let lastAt = 0;
    let busy = false;

    return startBackgroundCredentialListener({
      onCredential: async ({ content, serialNumber }) => {
        const now = Date.now();
        // Bỏ qua lần đọc lặp lại khi thẻ vẫn nằm yên trên máy
        if (busy || (serialNumber === lastUid && now - lastAt < 4000)) return;
        busy = true;
        lastUid = serialNumber;
        lastAt = now;
        const { activateGuardianIdentity, completeRecognition, showToast, strings } = latest.current;
        try {
          const result = await checkLgvContent(content, { source: 'nfc', cardUid: serialNumber });
          if (result.ok) {
            const p = result.parsed;
            lastNfcVerification.current = {
              bearer: p.bearer,
              deityTitle: p.deityTitle || 'Tư Thiên Giả',
              at: Date.now(),
            };
            window.dispatchEvent(new CustomEvent('lingervox:nfc-verified'));
            // activateGuardianIdentity tự hiện thông báo xác thực thành công
            activateGuardianIdentity(p.bearer, p.deityTitle || 'Tư Thiên Giả', `nfc-${serialNumber || 'card'}`, {
              authorityLevel: result.verifiedAuthorityLevel,
              achievementTitle: p.achievementTitle,
              avatarFrameCode: p.avatarFrameCode,
              domain: p.domain,
              sealHash: p.sealHash,
            });
            completeRecognition('short');
          } else if (result.reason === 'card_mismatch') {
            showToast(strings.t('Thẻ sao chép, không được chấp nhận.', 'Copied card, not accepted.'));
          } else if (result.reason === 'crypto_unavailable') {
            showToast(strings.t('Thiết bị không hỗ trợ giải mã thẻ ký danh.', 'This device cannot decrypt signatory cards.'));
          } else {
            showToast(strings.t('Thẻ ký danh không hợp lệ.', 'Invalid signatory card.'));
          }
        } finally {
          busy = false;
        }
      },
      // Chạm nhầm thẻ khác (thẻ ngân hàng, thẻ xe…) thì im lặng bỏ qua
      onError: () => {},
    });
  }, []);
}
