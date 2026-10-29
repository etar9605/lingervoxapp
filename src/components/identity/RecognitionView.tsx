import React, { useState, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { CodexFrame } from '../layout/CodexFrame';
import { AstralDivider } from '../layout/AstralDivider';
import { verifyLgvCredential } from '../../services/creatorCredential';
import {
  ArrowLeft,
  Key,
  CheckCircle2,
  AlertTriangle,
  QrCode,
  Radio,
  FileCode,
  Upload,
} from 'lucide-react';

function parseLgvScript(text: string) {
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
    const match = text.match(/(?:authority_level|authority_type|tham_quyen|cap_do)\w*\s*=\s*["']([^"']+)["']/i);
    if (match) authorityLevel = match[1];
  }
  if (!achievementTitle) {
    const match = text.match(/(?:achievement|danh_hieu|thanh_tuu)\w*\s*=\s*["']([^"']+)["']/i);
    if (match) achievementTitle = match[1];
  }

  const finalDeityTitle = deityTitle || 'Ma Thần';
  const finalAuthorityLevel = authorityLevel || 'Giám Hộ';

  const normalizedAchTitle =
    achievementTitle === 'Phong Quang Huyết Nguyệt' || achievementTitle === 'Huyết Nguyệt Thống Ngự'
      ? 'Huyết Nguyệt Phong Quang'
      : achievementTitle || 'Ma Thần Giáng Lâm';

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

export const RecognitionView: React.FC = () => {
  const { goBack, completeRecognition, activateGuardianIdentity, strings } = useApp();

  const [activeTab, setActiveTab] = useState<'electronic' | 'qr' | 'nfc'>('electronic');
  const [verificationResult, setVerificationResult] = useState<{
    status: string;
    details?: string;
    bearer?: string;
  } | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.lgv')) {
      setVerificationResult({
        status: 'invalid',
        details: strings.t(
          `Tập tin "${file.name}" không hợp lệ. Vui lòng tải lên tệp có đuôi là .lgv`,
          `File "${file.name}" is invalid. Please upload a file with .lgv extension.`
        ),
      });
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setIsVerifying(true);
    const reader = new FileReader();
    reader.onload = async (event) => {
      const content = event.target?.result as string;
      if (!content) {
        setIsVerifying(false);
        setVerificationResult({
          status: 'invalid',
          details: strings.t('Tập tin rỗng hoặc không đọc được nội dung.', 'File is empty or unreadable.'),
        });
        return;
      }

      const parsed = parseLgvScript(content);
      const check = await verifyLgvCredential(parsed);
      setIsVerifying(false);

      if (!check.isValid) {
        const errorMsg =
          check.reason === 'missing_signature'
            ? strings.t(
                'Tập tin .lgv thiếu mã ấn ký (seal_hash) hoặc chữ ký xác thực (signature).',
                'The .lgv file is missing seal_hash or cryptographic signature.'
              )
            : check.reason === 'unauthorized_escalation'
            ? strings.t(
                'Ấn ký trong tập tin .lgv không đủ thẩm quyền cho cấp độ Sáng Thế Thần.',
                'The seal in this .lgv file is not authorized for Genesis Creator authority.'
              )
            : strings.t(
                'Chữ ký xác thực trong tập tin .lgv không hợp lệ hoặc đã bị chỉnh sửa.',
                'The signature in this .lgv file is invalid or has been tampered with.'
              );

        setVerificationResult({
          status: 'invalid',
          details: errorMsg,
        });
        return;
      }

      const verifiedLevel = check.verifiedAuthorityLevel || parsed.authorityLevel;

      activateGuardianIdentity(parsed.bearer, parsed.deityTitle || 'Ma Thần', file.name, {
        authorityLevel: verifiedLevel,
        achievementTitle: parsed.achievementTitle,
        avatarFrameCode: parsed.avatarFrameCode,
        domain: parsed.domain,
        sealHash: parsed.sealHash,
      });
      setVerificationResult({
        status: 'valid',
        details: strings.t(
          `Đã xác thực chữ ký tác quyền thành công từ tệp [${file.name}]! Danh vị: ${parsed.deityTitle} — Cấp độ thẩm quyền: ${verifiedLevel} — Thành tựu: "${parsed.achievementTitle}".`,
          `Successfully verified cryptographic authority from [${file.name}]! Title: ${parsed.deityTitle} — Authority Level: ${verifiedLevel} — Achievement: "${parsed.achievementTitle}".`
        ),
        bearer: `${parsed.deityTitle} — ${parsed.bearer} (${verifiedLevel})`,
      });
      completeRecognition('first');
    };

    reader.onerror = () => {
      setIsVerifying(false);
      setVerificationResult({
        status: 'invalid',
        details: strings.t('Có lỗi khi đọc tập tin từ thiết bị.', 'Error reading file from device.'),
      });
    };

    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 animate-fade-in space-y-6">
      {/* Back button */}
      <button
        onClick={goBack}
        className="inline-flex items-center gap-2 text-xs text-[var(--color-ink-secondary)] hover:text-[var(--color-astral)] transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{strings.t('Quay lại', 'Back')}</span>
      </button>

      {/* Header */}
      <div>
        <div className="flex items-center gap-2 text-[var(--color-astral)] text-xs font-mono uppercase tracking-wider">
          <Key className="w-4 h-4" />
          <span>{strings.t('Xác Thực Ký Danh', 'Verify Signatory Identity')}</span>
        </div>
        <AstralDivider verticalPadding="pt-2" />
      </div>

      {/* Tabs */}
      <div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('electronic')}
            className={`flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer border ${
              activeTab === 'electronic'
                ? 'grimoire-toggle-active'
                : 'border-transparent text-[var(--color-ink-secondary)] hover:bg-[var(--color-hover-tint)]'
            }`}
          >
            <FileCode className="w-4 h-4" />
            <span>{strings.t('Chứng Chỉ Điện Tử', 'Electronic Credential')}</span>
          </button>

          <button
            onClick={() => setActiveTab('qr')}
            className={`flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer border ${
              activeTab === 'qr'
                ? 'grimoire-toggle-active'
                : 'border-transparent text-[var(--color-ink-secondary)] hover:bg-[var(--color-hover-tint)]'
            }`}
          >
            <QrCode className="w-4 h-4" />
            <span>{strings.t('Quét Mã QR', 'QR Code Scan')}</span>
          </button>

          <button
            onClick={() => setActiveTab('nfc')}
            className={`flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer border ${
              activeTab === 'nfc'
                ? 'grimoire-toggle-active'
                : 'border-transparent text-[var(--color-ink-secondary)] hover:bg-[var(--color-hover-tint)]'
            }`}
          >
            <Radio className="w-4 h-4" />
            <span>{strings.t('Tiếp Xúc Thẻ NFC', 'NFC Touch')}</span>
          </button>
        </div>
        <AstralDivider verticalPadding="pt-2" />
      </div>

      {/* Tab 1: Electronic Credential (.lgv Upload only) */}
      {activeTab === 'electronic' && (
        <CodexFrame className="p-6 md:p-8 bg-[var(--color-paper-raised)] space-y-6">
          {/* Hidden File Input for .lgv files */}
          <input
            type="file"
            ref={fileInputRef}
            accept=".lgv"
            onChange={handleFileUpload}
            className="hidden"
          />

          <div className="text-center max-w-md mx-auto space-y-4 py-4">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-[var(--color-paper-sunken)] border border-[var(--color-border)] flex items-center justify-center text-[var(--color-astral)] shadow-xs">
              <Upload className="w-8 h-8" />
            </div>

            <div className="space-y-1.5">
              <h3 className="text-base font-reading font-bold text-[var(--color-ink)]">
                {strings.t('Tải Lên Tác Quyền', 'Upload Authority Credential')}
              </h3>
              <p className="text-xs text-[var(--color-ink-secondary)] font-reading leading-relaxed">
                {strings.t(
                  'Chọn tập tin tác quyền có phần mở rộng .lgv chứa ấn ký và chữ ký hợp lệ.',
                  'Select an authority file with .lgv extension containing a valid seal and signature.'
                )}
              </p>
            </div>

            {/* Main Upload Button */}
            <div className="pt-2 flex items-center justify-center">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isVerifying}
                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-[var(--color-astral)] hover:bg-[var(--color-astral-soft)] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
              >
                <Upload className="w-4 h-4" />
                <span>{strings.t('Tải lên tác quyền (.lgv)', 'Upload Authority (.lgv)')}</span>
              </button>
            </div>
          </div>
        </CodexFrame>
      )}

      {/* Tab 2: QR Code */}
      {activeTab === 'qr' && (
        <CodexFrame className="p-8 text-center bg-[var(--color-paper-raised)] space-y-6">
          <div className="w-40 h-40 mx-auto rounded-xl bg-[var(--color-paper-sunken)] p-4 shadow-xs border border-[var(--color-border)] flex items-center justify-center opacity-85">
            <QrCode className="w-32 h-32 text-[var(--color-ink)]" />
          </div>
          <p className="text-xs text-[var(--color-ink-secondary)] font-reading max-w-md mx-auto">
            {strings.t(
              'Hướng ống kính máy ảnh vào mã QR trên Thẻ Vật Lý Bản Thảo Du Ngữ để xác thực quyền Giám Hộ.',
              'Point camera at QR code on Lingervox Physical Card to authenticate Guardian authority.'
            )}
          </p>
          <div className="inline-flex items-center justify-center px-5 py-2 rounded-lg bg-[var(--color-paper-sunken)] border border-[var(--color-border)] text-xs font-mono uppercase tracking-wider text-[var(--color-ink-muted)]">
            {strings.t('Đang phát triển', 'Under Development')}
          </div>
        </CodexFrame>
      )}

      {/* Tab 3: NFC */}
      {activeTab === 'nfc' && (
        <CodexFrame className="p-8 text-center bg-[var(--color-paper-raised)] space-y-6">
          <div className="w-20 h-20 mx-auto rounded-full bg-[var(--color-paper-sunken)] flex items-center justify-center text-[var(--color-astral)] border border-[var(--color-border)] opacity-75">
            <Radio className="w-10 h-10" />
          </div>
          <p className="text-xs text-[var(--color-ink-secondary)] font-reading max-w-md mx-auto">
            {strings.t(
              'Chạm thẻ kim loại / NFC Bản Thảo Du Ngữ vào lưng thiết bị để nhận diện và trao quyền Giám Hộ.',
              'Tap metal / NFC Lingervox card on device back to authenticate and grant Guardian authority.'
            )}
          </p>
          <div className="inline-flex items-center justify-center px-5 py-2 rounded-lg bg-[var(--color-paper-sunken)] border border-[var(--color-border)] text-xs font-mono uppercase tracking-wider text-[var(--color-ink-muted)]">
            {strings.t('Đang phát triển', 'Under Development')}
          </div>
        </CodexFrame>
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
          <div className="space-y-1">
            <div className="font-bold text-sm">
              {verificationResult.status === 'valid'
                ? strings.t('Chứng thực Thành Công', 'Authentication Succeeded')
                : strings.t('Chứng thực Thất Bại', 'Authentication Failed')}
            </div>
            <p className="text-xs font-reading">{verificationResult.details}</p>
            {verificationResult.bearer && (
              <p className="text-xs font-mono font-bold pt-1 text-[var(--color-astral)]">
                {strings.t('Danh vị', 'Identity')}: {verificationResult.bearer}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
