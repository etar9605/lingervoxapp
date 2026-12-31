import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { PageHeader, SectionLabel, primaryBtn, secondaryBtn, plainBlock } from '../common/PageKit';
import {
  checkLgvContent,
  LgvCheckResult,
  ParsedLgvCredential,
  buildNfcCardPayload,
} from '../../services/lgvCredential';
import {
  eraseNfcCard,
  estimateNdefBytes,
  getNfcSupport,
  isNativeNfcDisabled,
  lockVerifiedNfcCard,
  NfcScanError,
  NfcSupport,
  openNativeNfcSettings,
  startNfcCredentialScan,
  writeNfcCredential,
} from '../../services/nfcService';
import {
  CheckCircle2,
  AlertTriangle,
  Radio,
  FileCode,
  Upload,
  PenLine,
  Lock,
  X,
  Settings,
  Eraser,
} from 'lucide-react';

type ResultState = {
  status: 'valid' | 'invalid';
  details?: string;
  bearer?: string;
} | null;

type WriteCandidate = {
  fileName: string;
  parsed: ParsedLgvCredential;
  verifiedLevel: string;
  /** Số byte ước tính trên thẻ (chứng chỉ mã hóa + số seri + link trang tải) */
  bytes: number;
};

export const RecognitionView: React.FC = () => {
  const { goBack, completeRecognition, activateGuardianIdentity, strings, identity } = useApp();

  const [activeTab, setActiveTab] = useState<'electronic' | 'nfc'>('electronic');
  const [verificationResult, setVerificationResult] = useState<ResultState>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const isCreator = Boolean(identity?.digitalIdentity?.authorities?.includes('creator'));

  // ─── Thông báo lỗi dùng chung ────────────────────────────────────────────
  const describeCheckFailure = useCallback(
    (reason: Extract<LgvCheckResult, { ok: false }>['reason'], source: 'file' | 'nfc') => {
      const vi = source === 'nfc' ? { subject: 'Thẻ NFC', in: 'thẻ NFC' } : { subject: 'Tập tin .lgv', in: 'tập tin .lgv' };
      // (thẻ ghi bằng bản cũ chứa chứng chỉ chưa mã hóa → cần ghi lại bằng mục Ghi Thẻ)
      const en = source === 'nfc' ? { subject: 'The NFC card', in: 'this NFC card' } : { subject: 'The .lgv file', in: 'this .lgv file' };
      if (reason === 'card_mismatch') {
        return strings.t(
          'Thẻ này là bản sao chép từ thẻ khác (số seri không khớp) nên không được chấp nhận.',
          'This card is a copy of another card (serial number mismatch) and is not accepted.'
        );
      }
      if (reason === 'card_unbound') {
        return strings.t(
          'Thẻ này không do Lingervox ghi (thiếu ràng buộc số seri thẻ). Hãy ghi lại thẻ bằng mục Ghi Thẻ Ký Danh.',
          'This card was not written by Lingervox (no card serial binding). Rewrite it with the Write Signatory Card section.'
        );
      }
      if (reason === 'card_only') {
        return strings.t(
          'Chứng chỉ này thuộc về một thẻ NFC, chỉ dùng được bằng cách chạm đúng thẻ đó.',
          'This credential belongs to an NFC card and only works by tapping that card.'
        );
      }
      if (reason === 'plaintext_not_allowed') {
        return strings.t(
          `${vi.subject} chưa được mã hóa nên không được chấp nhận. Hãy dùng bản đã mã hóa (tạo bằng lệnh "npm run lgv -- encrypt").`,
          `${en.subject} is not encrypted and is no longer accepted. Use the encrypted version (created with "npm run lgv -- encrypt").`
        );
      }
      if (reason === 'decrypt_failed') {
        return strings.t(
          `Không giải mã được ${vi.in}: dữ liệu đã bị chỉnh sửa, bị hỏng, hoặc không phải chứng chỉ do Lingervox mã hóa.`,
          `Could not decrypt ${en.in}: the data was modified, is corrupted, or was not encrypted by Lingervox.`
        );
      }
      if (reason === 'crypto_unavailable') {
        return strings.t(
          'Trình duyệt chặn chức năng mã hóa trên trang không bảo mật. Hãy mở app qua https, localhost, hoặc dùng bản APK.',
          'The browser blocks cryptography on insecure pages. Open the app via https, localhost, or use the APK.'
        );
      }
      if (reason === 'not_credential' || reason === 'missing_signature') {
        return strings.t(
          `${vi.subject} thiếu mã ấn ký (seal_hash) hoặc chữ ký xác thực (signature).`,
          `${en.subject} is missing seal_hash or cryptographic signature.`
        );
      }
      if (reason === 'unauthorized_escalation') {
        return strings.t(
          `Ấn ký trong ${vi.in} không đủ thẩm quyền cho cấp độ Kẻ Khởi Nguyên.`,
          `The seal in ${en.in} is not authorized for Orvareth authority.`
        );
      }
      return strings.t(
        `Chữ ký xác thực trong ${vi.in} không hợp lệ hoặc đã bị chỉnh sửa.`,
        `The signature in ${en.in} is invalid or has been tampered with.`
      );
    },
    [strings]
  );

  const applyVerifiedCredential = useCallback(
    (
      parsed: ParsedLgvCredential,
      verifiedLevel: string,
      source: string,
      sourceLabel: { vi: string; en: string }
    ) => {
      activateGuardianIdentity(parsed.bearer, parsed.deityTitle || 'Tư Thiên Giả', source, {
        authorityLevel: verifiedLevel,
        achievementTitle: parsed.achievementTitle,
        avatarFrameCode: parsed.avatarFrameCode,
        domain: parsed.domain,
        sealHash: parsed.sealHash,
      });
      const title = strings.deityTitle(parsed.deityTitle);
      const level = strings.deityTitle(verifiedLevel);
      setVerificationResult({
        status: 'valid',
        details: strings.t(
          `Đã xác thực chữ ký tác quyền thành công từ ${sourceLabel.vi}! Danh vị: ${title} — Cấp độ thẩm quyền: ${level} — Thành tựu: "${parsed.achievementTitle}".`,
          `Successfully verified cryptographic authority from ${sourceLabel.en}! Title: ${title} — Authority Level: ${level} — Achievement: "${parsed.achievementTitle}".`
        ),
        bearer: `${title} — ${parsed.bearer} (${level})`,
      });
      completeRecognition('first');
    },
    [activateGuardianIdentity, completeRecognition, strings]
  );

  // ─── Tab 1: Tải file .lgv ────────────────────────────────────────────────
  const readLgvFile = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (event) => resolve((event.target?.result as string) || '');
      reader.onerror = () => reject(new Error('read-failed'));
      reader.readAsText(file);
    });

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.lgv')) {
      setVerificationResult({
        status: 'invalid',
        details: strings.t(
          `Tập tin "${file.name}" không hợp lệ. Vui lòng tải lên tệp có đuôi là .lgv`,
          `File "${file.name}" is invalid. Please upload a file with .lgv extension.`
        ),
      });
      return;
    }

    setIsVerifying(true);
    try {
      const content = await readLgvFile(file);
      if (!content) {
        setVerificationResult({
          status: 'invalid',
          details: strings.t('Tập tin rỗng hoặc không đọc được nội dung.', 'File is empty or unreadable.'),
        });
        return;
      }
      const result = await checkLgvContent(content);
      if (!result.ok) {
        setVerificationResult({
          status: 'invalid',
          details: describeCheckFailure(result.reason, 'file'),
        });
        return;
      }
      applyVerifiedCredential(result.parsed, result.verifiedAuthorityLevel, file.name, {
        vi: `tệp [${file.name}]`,
        en: `[${file.name}]`,
      });
    } catch {
      setVerificationResult({
        status: 'invalid',
        details: strings.t('Có lỗi khi đọc tập tin từ thiết bị.', 'Error reading file from device.'),
      });
    } finally {
      setIsVerifying(false);
    }
  };

  // ─── Tab 2: Thẻ NFC ──────────────────────────────────────────────────────
  const [nfcSupport, setNfcSupport] = useState<NfcSupport | null>(null);
  const [nfcDisabled, setNfcDisabled] = useState(false);
  const [scanState, setScanState] = useState<'idle' | 'scanning' | 'verifying'>('idle');
  const [scanHint, setScanHint] = useState<string | null>(null);
  const stopScanRef = useRef<(() => void) | null>(null);

  const [writeCandidate, setWriteCandidate] = useState<WriteCandidate | null>(null);
  const [lockAfterWrite, setLockAfterWrite] = useState(false);
  const [writeState, setWriteState] = useState<'idle' | 'waiting' | 'done'>('idle');
  const [writeMessage, setWriteMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const writeAbortRef = useRef<AbortController | null>(null);
  const writeFileInputRef = useRef<HTMLInputElement>(null);

  const [eraseState, setEraseState] = useState<'idle' | 'waiting'>('idle');
  const [eraseMessage, setEraseMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const eraseAbortRef = useRef<AbortController | null>(null);

  const [lockState, setLockState] = useState<'idle' | 'waiting'>('idle');
  const [lockMessage, setLockMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const refreshNfcSupport = useCallback(async () => {
    const support = await getNfcSupport();
    setNfcSupport(support);
    setNfcDisabled(support.available && support.mode === 'native' ? await isNativeNfcDisabled() : false);
  }, []);

  useEffect(() => {
    if (activeTab === 'nfc') void refreshNfcSupport();
  }, [activeTab, refreshNfcSupport]);

  const stopScan = useCallback(() => {
    stopScanRef.current?.();
    stopScanRef.current = null;
    setScanState((s) => (s === 'scanning' ? 'idle' : s));
  }, []);

  const cancelWrite = useCallback(() => {
    writeAbortRef.current?.abort();
    writeAbortRef.current = null;
    eraseAbortRef.current?.abort();
    eraseAbortRef.current = null;
  }, []);

  // Rời tab / rời trang → dừng quét và huỷ ghi
  useEffect(() => {
    if (activeTab !== 'nfc') {
      stopScan();
      cancelWrite();
    }
  }, [activeTab, stopScan, cancelWrite]);
  useEffect(
    () => () => {
      stopScanRef.current?.();
      writeAbortRef.current?.abort();
      eraseAbortRef.current?.abort();
    },
    []
  );

  const nfcErrorText = useCallback(
    (err: NfcScanError | string): string => {
      switch (err) {
        case 'disabled':
          return strings.t('NFC đang tắt. Hãy bật NFC trong Cài đặt của điện thoại rồi thử lại.', 'NFC is turned off. Enable NFC in your phone settings and try again.');
        case 'permission':
          return strings.t('Bạn chưa cho phép trang dùng NFC. Hãy bấm Cho phép khi trình duyệt hỏi.', 'NFC permission was denied. Allow NFC when the browser asks.');
        case 'no-hardware':
          return strings.t('Thiết bị này không có NFC.', 'This device has no NFC hardware.');
        case 'not-credential':
          return strings.t('Đã đọc được thẻ, nhưng thẻ không chứa chứng chỉ Lingervox. Hãy chạm thẻ khác.', 'Card read, but it holds no Lingervox credential. Try another card.');
        case 'too-large':
          return strings.t('Thẻ quá nhỏ để chứa chứng chỉ. Hãy dùng thẻ NTAG215 hoặc NTAG216.', 'This card is too small for the credential. Use an NTAG215 or NTAG216 card.');
        case 'no-uid':
          return strings.t('Không đọc được số seri của thẻ. Hãy dùng thẻ NTAG215 chuẩn và chạm lại.', 'Could not read the card serial number. Use a standard NTAG215 card and tap again.');
        case 'write-gesture':
          return strings.t('Trình duyệt yêu cầu thao tác lại: bấm "Ghi lên thẻ" rồi chạm thẻ ngay (hoặc cứ giữ thẻ áp vào máy khi bấm).', 'The browser needs a fresh tap: press "Write to card" and tap the card right away (or keep it on the phone while pressing).');
        case 'read-only':
          return strings.t('Thẻ này đã bị khóa chỉ-đọc, không ghi được nữa.', 'This card is locked read-only and cannot be written.');
        case 'lock-unverified':
          return strings.t('Thẻ không qua kiểm tra (chứng chỉ lỗi hoặc sai số seri) nên KHÔNG khóa. Hãy xóa và ghi lại thẻ.', 'The card failed verification (bad credential or wrong serial), so it was NOT locked. Erase and rewrite it.');
        case 'lock-unsupported':
          return strings.t('Thẻ hoặc thiết bị này không hỗ trợ khóa chỉ-đọc.', 'This card or device does not support read-only locking.');
        case 'write-failed':
          return strings.t('Ghi thẻ thất bại. Hãy giữ thẻ áp sát lưng máy cho tới khi xong, và dùng thẻ NTAG215/216.', 'Writing failed. Hold the card steady against the phone until done, and use an NTAG215/216 card.');
        case 'unsupported':
          return strings.t('Thiết bị hoặc trình duyệt này không hỗ trợ NFC.', 'This device or browser does not support NFC.');
        default:
          return strings.t('Không đọc được thẻ. Hãy giữ thẻ yên ở lưng máy và thử lại.', 'Could not read the card. Hold it steady against the phone and try again.');
      }
    },
    [strings]
  );

  const unsupportedText = (reason: Extract<NfcSupport, { available: false }>['reason']) => {
    switch (reason) {
      case 'insecure':
        return strings.t(
          'Trình duyệt chỉ cho dùng NFC trên trang bảo mật (https). Địa chỉ http://192.168… khi thử trong mạng nhà không dùng được NFC. Hãy dùng bản APK hoặc bản web có https.',
          'Browsers only allow NFC on secure (https) pages. A local http://192.168… address cannot use NFC. Use the APK or an https deployment.'
        );
      case 'ios':
        return strings.t(
          'iPhone/iPad không hỗ trợ NFC trên web. Hãy dùng Chứng Chỉ Điện Tử (.lgv) thay thế.',
          'iPhone/iPad does not support NFC on the web. Use the Electronic Credential (.lgv) instead.'
        );
      case 'plugin-missing':
        return strings.t(
          'Bản APK này chưa cài plugin NFC (@capgo/capacitor-nfc). Xem PACKAGING-ANDROID.md.',
          'This APK build is missing the NFC plugin (@capgo/capacitor-nfc). See PACKAGING-ANDROID.md.'
        );
      case 'no-hardware':
        return strings.t('Thiết bị này không có NFC.', 'This device has no NFC hardware.');
      default:
        return strings.t(
          'Trình duyệt này không hỗ trợ NFC. Hãy mở bằng Chrome trên điện thoại Android, hoặc dùng bản APK.',
          'This browser does not support NFC. Open it in Chrome on an Android phone, or use the APK.'
        );
    }
  };

  const handleStartScan = async () => {
    setScanHint(null);
    setVerificationResult(null);
    try {
      const stop = await startNfcCredentialScan({
        onCredential: async ({ content, serialNumber }) => {
          stopScanRef.current?.();
          stopScanRef.current = null;
          setScanState('verifying');
          const result = await checkLgvContent(content, { source: 'nfc', cardUid: serialNumber });
          setScanState('idle');
          if (!result.ok) {
            setVerificationResult({
              status: 'invalid',
              details: describeCheckFailure(result.reason, 'nfc'),
            });
            return;
          }
          const label = serialNumber
            ? { vi: `thẻ NFC [${serialNumber}]`, en: `NFC card [${serialNumber}]` }
            : { vi: 'thẻ NFC', en: 'NFC card' };
          applyVerifiedCredential(
            result.parsed,
            result.verifiedAuthorityLevel,
            serialNumber ? `nfc-${serialNumber.replace(/:/g, '')}` : 'nfc-card',
            label
          );
        },
        onError: (err) => setScanHint(nfcErrorText(err)),
      });
      stopScanRef.current = stop;
      setScanState('scanning');
    } catch (err) {
      setScanState('idle');
      if (err === 'disabled') setNfcDisabled(true);
      setScanHint(nfcErrorText(err as NfcScanError));
    }
  };

  // ─── Ghi thẻ (chỉ Kẻ Khởi Nguyên) ─────────────────────────────────────────
  const handlePickWriteFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (writeFileInputRef.current) writeFileInputRef.current.value = '';
    if (!file) return;
    setWriteMessage(null);
    setWriteState('idle');
    setWriteCandidate(null);

    if (!file.name.toLowerCase().endsWith('.lgv')) {
      setWriteMessage({ ok: false, text: strings.t('Hãy chọn tệp có đuôi .lgv.', 'Please choose a .lgv file.') });
      return;
    }
    try {
      const content = await readLgvFile(file);
      const result = await checkLgvContent(content);
      if (!result.ok) {
        setWriteMessage({
          ok: false,
          text:
            describeCheckFailure(result.reason, 'file') +
            ' ' +
            strings.t('Không ghi chứng chỉ lỗi lên thẻ.', 'Invalid credentials are not written to cards.'),
        });
        return;
      }
      // Mã hóa dạng gọn cho thẻ; hàm tự giải mã lại và kiểm chữ ký trước khi trả về
      // Thử mã hóa với một số seri mẫu (7 byte như NTAG215) để kiểm tra trước và ước tính dung lượng
      const preview = await buildNfcCardPayload(result.parsed, '04000000000000');
      if (!preview) {
        setWriteMessage({
          ok: false,
          text: strings.t(
            'Không mã hóa được chứng chỉ cho thẻ (bước tự kiểm tra sau khi mã hóa thất bại).',
            'Could not encrypt the credential for the card (self-check after encryption failed).'
          ),
        });
        return;
      }
      setWriteCandidate({
        fileName: file.name,
        parsed: result.parsed,
        verifiedLevel: result.verifiedAuthorityLevel,
        bytes: estimateNdefBytes(preview),
      });
    } catch {
      setWriteMessage({ ok: false, text: strings.t('Không đọc được tệp.', 'Could not read the file.') });
    }
  };

  const handleWriteCard = async () => {
    if (!writeCandidate) return;
    stopScan();
    setWriteMessage(null);
    setWriteState('waiting');
    const controller = new AbortController();
    writeAbortRef.current = controller;
    try {
      const parsed = writeCandidate.parsed;
      const res = await writeNfcCredential(
        (uid) => buildNfcCardPayload(parsed, uid),
        { makeReadOnly: lockAfterWrite },
        controller.signal
      );
      setWriteState('done');
      setWriteMessage({
        ok: true,
        text:
          strings.t('Đã ghi chứng chỉ lên thẻ', 'Credential written to card') +
          (res.serialNumber ? ` [${res.serialNumber}]` : '') +
          '. ' +
          (res.lockedReadOnly
            ? strings.t('Thẻ đã được khóa chỉ-đọc.', 'The card is now locked read-only.')
            : lockAfterWrite
              ? strings.t('Chưa khóa được thẻ chỉ-đọc (thẻ không hỗ trợ hoặc chưa chạm lại).', 'Could not lock the card read-only (unsupported, or card not tapped again).')
              : '') +
          ' ' +
          strings.t('Bấm "Bắt đầu quét thẻ" ở trên để thử xác thực.', 'Press "Start scanning" above to test verification.'),
      });
    } catch (err) {
      if (err === 'cancelled') {
        setWriteState('idle');
        return;
      }
      setWriteState('idle');
      setWriteMessage({ ok: false, text: nfcErrorText(err as NfcScanError) });
    } finally {
      writeAbortRef.current = null;
    }
  };

  // ─── Xóa thẻ (chỉ Kẻ Khởi Nguyên) ─────────────────────────────────────────
  const handleEraseCard = async () => {
    stopScan();
    setEraseMessage(null);
    setWriteMessage(null);
    setEraseState('waiting');
    const controller = new AbortController();
    eraseAbortRef.current = controller;
    try {
      const uid = await eraseNfcCard(controller.signal);
      setWriteState('idle');
      setEraseMessage({
        ok: true,
        text:
          strings.t('Đã xóa sạch thẻ', 'Card erased') +
          (uid ? ` [${uid}]` : '') +
          '. ' +
          strings.t('Thẻ có thể ghi lại.', 'The card can be written again.'),
      });
    } catch (err) {
      if (err !== 'cancelled') setEraseMessage({ ok: false, text: nfcErrorText(err as NfcScanError) });
    } finally {
      setEraseState('idle');
      eraseAbortRef.current = null;
    }
  };

  // ─── Khóa thẻ (chỉ Kẻ Khởi Nguyên): đọc lại + kiểm tra rồi mới khóa ─────────
  const handleLockCard = async () => {
    stopScan();
    setLockMessage(null);
    setLockState('waiting');
    const controller = new AbortController();
    eraseAbortRef.current = controller;
    try {
      const uid = await lockVerifiedNfcCard(async ({ content, serialNumber }) => {
        const r = await checkLgvContent(content, { source: 'nfc', cardUid: serialNumber });
        return r.ok;
      }, controller.signal);
      setLockMessage({
        ok: true,
        text:
          strings.t('Thẻ hợp lệ và đã khóa chỉ-đọc', 'Card verified and locked read-only') + (uid ? ` [${uid}].` : '.'),
      });
    } catch (err) {
      if (err !== 'cancelled') setLockMessage({ ok: false, text: nfcErrorText(err as NfcScanError) });
    } finally {
      setLockState('idle');
      eraseAbortRef.current = null;
    }
  };

  const cardBusy = writeState === 'waiting' || eraseState === 'waiting' || lockState === 'waiting';
  const nfcReady = nfcSupport?.available === true;

  return (
    <div className="max-w-3xl mx-auto px-5 pt-6 pb-28 animate-fade-in space-y-8">
      <PageHeader backLabel={strings.t('Danh tính', 'Identity')} onBack={goBack} title={strings.t('Xác Thực Ký Danh', 'Verify Identity')} />

      <div className="flex p-1 gap-1 rounded-xl bg-[var(--color-paper-sunken)] border border-[var(--color-border)] max-w-sm">
        {([
          ['electronic', <FileCode key="f" className="w-3.5 h-3.5" />, strings.t('Tệp .lgv', '.lgv file')],
          ['nfc', <Radio key="r" className="w-3.5 h-3.5" />, strings.t('Thẻ NFC', 'NFC card')],
        ] as const).map(([id, icon, label]) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer border ${
              activeTab === id ? 'grimoire-toggle-active' : 'border-transparent text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
            }`}
          >
            {icon}
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Tab 1: Electronic Credential (.lgv Upload only) */}
      {activeTab === 'electronic' && (
        <div className={`${plainBlock} py-8`}>
          <input type="file" ref={fileInputRef} accept=".lgv" onChange={handleFileUpload} className="hidden" />

          <div className="text-center space-y-4">
            <Upload className="w-8 h-8 mx-auto text-[var(--color-astral)]" />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isVerifying}
              className={`${primaryBtn} px-5 py-2.5`}
            >
              <span>{isVerifying ? strings.t('Đang xác thực…', 'Verifying…') : strings.t('Chọn tệp .lgv', 'Choose .lgv file')}</span>
            </button>
          </div>
        </div>
      )}

      {/* Tab 2: NFC */}
      {activeTab === 'nfc' && (
        <div className="space-y-8">
          <section>
            <SectionLabel>{strings.t('Quét thẻ', 'Scan card')}</SectionLabel>
            <div className={`${plainBlock} py-7 px-3 text-center space-y-4`}>
              <div className="relative w-24 h-24 mx-auto flex items-center justify-center">
                {scanState === 'scanning' && (
                  <>
                    <span className="absolute inset-0 rounded-full border-2 border-[var(--color-astral)]/40 animate-ping" />
                    <span className="absolute inset-3 rounded-full border border-[var(--color-astral)]/30 animate-pulse" />
                  </>
                )}
                <div
                  className={`relative w-20 h-20 rounded-full flex items-center justify-center text-[var(--color-astral)] border border-[var(--color-border)] ${
                    scanState === 'idle' ? 'opacity-80' : ''
                  }`}
                >
                  <Radio className={`w-10 h-10 ${scanState === 'verifying' ? 'animate-pulse' : ''}`} />
                </div>
              </div>

              <div className="max-w-md mx-auto">
                <h3 className="text-base font-reading font-semibold text-[var(--color-ink)] leading-snug">
                  {scanState === 'scanning'
                    ? strings.t('Đang chờ chạm thẻ…', 'Waiting for card…')
                    : scanState === 'verifying'
                      ? strings.t('Đang xác thực ấn ký…', 'Verifying seal…')
                      : strings.t('Chạm thẻ vào lưng máy', 'Tap card on the back')}
                </h3>
              </div>

              {nfcSupport === null ? (
                <p className="text-xs text-[var(--color-ink-muted)] leading-relaxed">
                  {strings.t('Đang kiểm tra NFC…', 'Checking NFC…')}
                </p>
              ) : !nfcSupport.available ? (
                <p className="max-w-md mx-auto text-xs text-[var(--color-ink-secondary)] font-reading leading-relaxed">
                  {unsupportedText(nfcSupport.reason)}
                </p>
              ) : (
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                  {scanState === 'scanning' ? (
                    <button
                      type="button"
                      onClick={stopScan}
                      className={`${secondaryBtn} px-5 py-2.5`}
                    >
                      <X className="w-4 h-4" />
                      <span>{strings.t('Dừng quét', 'Stop scanning')}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleStartScan}
                      disabled={scanState === 'verifying' || writeState === 'waiting' || eraseState === 'waiting'}
                      className={`${primaryBtn} px-5 py-2.5`}
                    >
                      <Radio className="w-4 h-4" />
                      <span>{strings.t('Bắt đầu quét', 'Start scanning')}</span>
                    </button>
                  )}
                  {nfcDisabled && (
                    <button
                      type="button"
                      onClick={async () => {
                        await openNativeNfcSettings();
                        setTimeout(() => void refreshNfcSupport(), 1500);
                      }}
                      className={`${secondaryBtn} px-4 py-2.5`}
                    >
                      <Settings className="w-4 h-4" />
                      <span>{strings.t('Mở cài đặt NFC', 'Open NFC settings')}</span>
                    </button>
                  )}
                </div>
              )}

              {scanHint && (
                <p className="max-w-md mx-auto text-xs text-amber-700 dark:text-amber-300 font-reading leading-relaxed">
                  {scanHint}
                </p>
              )}
            </div>
          </section>

          {/* Quản lý thẻ — chỉ dành cho Kẻ Khởi Nguyên */}
          {isCreator && (
            <>
              {/* Ghi thẻ */}
              <section>
                <input type="file" ref={writeFileInputRef} accept=".lgv" onChange={handlePickWriteFile} className="hidden" />
                <SectionLabel>{strings.t('Ghi thẻ', 'Write card')}</SectionLabel>
                <div className={`${plainBlock} py-5 space-y-4`}>
                  {!nfcReady ? (
                    <p className="text-xs text-[var(--color-ink-muted)] font-reading leading-relaxed">
                      {strings.t('Thiết bị này không ghi được thẻ.', 'This device cannot write cards.')}
                    </p>
                  ) : (
                    <div className="space-y-4">
                      <p className="text-xs text-[var(--color-ink-secondary)] font-reading leading-relaxed">
                        {strings.t(
                          'Chọn tệp chứng chỉ .lgv hợp lệ rồi chạm thẻ NFC trắng vào lưng máy để ghi kèm số seri thẻ.',
                          'Choose a valid .lgv credential file, then tap a blank NFC card on the back of the phone to write it bound to the card serial.'
                        )}
                      </p>

                      <div>
                        <button
                          type="button"
                          onClick={() => writeFileInputRef.current?.click()}
                          disabled={writeState === 'waiting'}
                          className={secondaryBtn}
                        >
                          <Upload className="w-4 h-4" />
                          <span>{writeCandidate ? strings.t('Chọn tệp khác', 'Choose another file') : strings.t('Chọn tệp .lgv', 'Choose .lgv file')}</span>
                        </button>
                      </div>

                      {writeCandidate && (
                        <div className="p-3.5 rounded-xl bg-[var(--color-paper-sunken)]/70 border border-[var(--color-border)] text-xs font-reading space-y-1.5">
                          <div className="font-semibold text-[var(--color-ink)] leading-snug">
                            {strings.deityTitle(writeCandidate.parsed.deityTitle)} — {writeCandidate.parsed.bearer} ({strings.deityTitle(writeCandidate.verifiedLevel)})
                          </div>
                          <div className="text-[var(--color-ink-secondary)] leading-relaxed">
                            {strings.t('Tệp', 'File')}: {writeCandidate.fileName} · {strings.t('Cần khoảng', 'Needs about')} {writeCandidate.bytes} byte
                            {writeCandidate.bytes > 492
                              ? strings.t(' (cần thẻ NTAG216)', ' (needs an NTAG216 card)')
                              : writeCandidate.bytes > 132
                                ? strings.t(' (thẻ NTAG215 trở lên)', ' (NTAG215 or larger)')
                                : ''}
                          </div>
                        </div>
                      )}

                      {writeCandidate && (
                        <label className="flex items-start gap-2.5 text-xs text-[var(--color-ink-secondary)] font-reading leading-relaxed cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={lockAfterWrite}
                            onChange={(e) => setLockAfterWrite(e.target.checked)}
                            disabled={writeState === 'waiting'}
                            className="mt-0.5 shrink-0"
                          />
                          <span className="inline-flex items-start gap-1.5">
                            <Lock className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[var(--color-ink-muted)]" />
                            <span>
                              {strings.t('Khoá chỉ-đọc sau khi ghi (không thể hoàn tác)', 'Lock read-only after writing (irreversible)')}
                            </span>
                          </span>
                        </label>
                      )}

                      {writeCandidate && (
                        <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                          {writeState === 'waiting' ? (
                            <>
                              <span className="inline-flex items-center gap-2 text-xs text-[var(--color-astral)] font-semibold leading-snug">
                                <Radio className="w-4 h-4 animate-pulse shrink-0" />
                                <span>{strings.t('Chạm thẻ trắng vào lưng máy để ghi…', 'Tap a blank card on the back of the phone…')}</span>
                              </span>
                              <button
                                type="button"
                                onClick={cancelWrite}
                                className={secondaryBtn}
                              >
                                <X className="w-3.5 h-3.5" />
                                <span>{strings.t('Huỷ', 'Cancel')}</span>
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={handleWriteCard}
                              disabled={scanState === 'verifying' || eraseState === 'waiting'}
                              className={primaryBtn}
                            >
                              <PenLine className="w-4 h-4" />
                              <span>{writeState === 'done' ? strings.t('Ghi thêm thẻ khác', 'Write another card') : strings.t('Ghi lên thẻ', 'Write to card')}</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {writeMessage && (
                    <p
                      className={`text-xs font-reading leading-relaxed ${
                        writeMessage.ok ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {writeMessage.text}
                    </p>
                  )}
                </div>
              </section>

              {/* Xóa thẻ */}
              <section>
                <SectionLabel>{strings.t('Xóa thẻ', 'Erase card')}</SectionLabel>
                <div className={`${plainBlock} py-5 space-y-4`}>
                  <p className="text-xs text-[var(--color-ink-secondary)] font-reading leading-relaxed">
                    {strings.t(
                      'Ghi sai thì xóa sạch thẻ để ghi lại. Thẻ đã khóa chỉ-đọc thì không xóa được.',
                      'Wrote the wrong data? Erase the card to write it again. Read-only locked cards cannot be erased.'
                    )}
                  </p>
                  {nfcReady && (
                    <div className="flex flex-wrap items-center gap-2.5">
                      {eraseState === 'waiting' ? (
                        <>
                          <span className="inline-flex items-center gap-2 text-xs text-[var(--color-astral)] font-semibold leading-snug">
                            <Radio className="w-4 h-4 animate-pulse shrink-0" />
                            <span>{strings.t('Chạm thẻ cần xóa vào lưng máy…', 'Tap the card to erase on the back of the phone…')}</span>
                          </span>
                          <button type="button" onClick={cancelWrite} className={secondaryBtn}>
                            <X className="w-3.5 h-3.5" />
                            <span>{strings.t('Huỷ', 'Cancel')}</span>
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={handleEraseCard}
                          disabled={cardBusy || scanState === 'verifying'}
                          className={secondaryBtn}
                        >
                          <Eraser className="w-4 h-4" />
                          <span>{strings.t('Xóa thẻ', 'Erase card')}</span>
                        </button>
                      )}
                    </div>
                  )}
                  {eraseMessage && (
                    <p
                      className={`text-xs font-reading leading-relaxed ${
                        eraseMessage.ok ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {eraseMessage.text}
                    </p>
                  )}
                </div>
              </section>

              {/* Khóa thẻ */}
              <section>
                <SectionLabel>{strings.t('Khóa thẻ', 'Lock card')}</SectionLabel>
                <div className={`${plainBlock} py-5 space-y-4`}>
                  <p className="text-xs text-[var(--color-ink-secondary)] font-reading leading-relaxed">
                    {strings.t(
                      'Khóa chỉ-đọc là vĩnh viễn: không xóa, không ghi lại được nữa. App đọc lại thẻ và chỉ khóa khi chứng chỉ hợp lệ, đúng số seri thẻ.',
                      'Read-only locking is permanent: the card can never be erased or rewritten. The app re-reads the card and only locks it if the credential is valid for that card.'
                    )}
                  </p>
                  {nfcReady && (
                    <div className="flex flex-wrap items-center gap-2.5">
                      {lockState === 'waiting' ? (
                        <>
                          <span className="inline-flex items-center gap-2 text-xs text-[var(--color-astral)] font-semibold leading-snug">
                            <Radio className="w-4 h-4 animate-pulse shrink-0" />
                            <span>{strings.t('Chạm thẻ cần khóa vào lưng máy…', 'Tap the card to lock on the back of the phone…')}</span>
                          </span>
                          <button type="button" onClick={cancelWrite} className={secondaryBtn}>
                            <X className="w-3.5 h-3.5" />
                            <span>{strings.t('Huỷ', 'Cancel')}</span>
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={handleLockCard}
                          disabled={cardBusy || scanState === 'verifying'}
                          className={secondaryBtn}
                        >
                          <Lock className="w-4 h-4" />
                          <span>{strings.t('Kiểm tra rồi khóa thẻ', 'Verify and lock card')}</span>
                        </button>
                      )}
                    </div>
                  )}
                  {lockMessage && (
                    <p
                      className={`text-xs font-reading leading-relaxed ${
                        lockMessage.ok ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {lockMessage.text}
                    </p>
                  )}
                </div>
              </section>
            </>
          )}
        </div>
      )}

      {/* Verification Result Display */}
      {verificationResult && (
        <div
          className={`p-4 rounded-xl border flex items-start gap-3 animate-fade-in ${
            verificationResult.status === 'valid'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-800 dark:text-rose-300'
          }`}
        >
          {verificationResult.status === 'valid' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
          )}
          <div className="space-y-1.5 min-w-0">
            <div className="font-bold text-sm leading-snug">
              {verificationResult.status === 'valid'
                ? strings.t('Chứng thực Thành Công', 'Authentication Succeeded')
                : strings.t('Chứng thực Thất Bại', 'Authentication Failed')}
            </div>
            <p className="text-xs font-reading leading-relaxed">{verificationResult.details}</p>
            {verificationResult.bearer && (
              <p className="text-xs font-mono font-bold pt-0.5 leading-snug text-[var(--color-astral)]">
                {strings.t('Danh vị', 'Identity')}: {verificationResult.bearer}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
