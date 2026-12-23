import React, { useState, useRef } from 'react';
import { formatVersion } from '../../utils/worldVersion';
import { useApp } from '../../context/AppContext';
import { AstralDivider } from '../layout/AstralDivider';
import {
  ArrowLeft,
  Download,
  Orbit,
  CheckCircle2,
  AlertTriangle,
  FileCode,
  RefreshCw,
  Upload,
  RotateCcw,
  Copy,
  Check,
} from 'lucide-react';
import { parseWorldUpdatePackage } from '../../services/worldUpdateParser';
import { WorldUpdatePackage } from '../../types';
import { optimizeOriginalImageFile, downloadDataUrlAsFile } from '../../utils/imageOptimizer';
import { getFrameUrl } from '../../data/frames';

export const WorldUpdateView: React.FC = () => {
  const {
    goBack,
    navigate,
    worldUpdates,
    applyWorldUpdate,
    isCreatorAdmin,
    isCheckingOnlineUpdate,
    isDownloadingOnlineUpdate,
    lastBackup,
    restoreWorldBackup,
    syncWorldCodexFromCloud,
    totalActiveRecordsCount,
    showToast,
    strings,
  } = useApp();

  // Sync & Manual Import states
  const [packageJson, setPackageJson] = useState('');
  const [parsedPreview, setParsedPreview] = useState<WorldUpdatePackage | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [isApplying, setIsApplying] = useState(false);
  const [isSyncingCloud, setIsSyncingCloud] = useState(false);
  const [showRestoreModal, setShowRestoreModal] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Image Processing Studio states
  const [studioFrameUrl, setStudioFrameUrl] = useState<string | null>(null);
  const [studioDownloadName, setStudioDownloadName] = useState('frame-mini.png');
  const [frameOptStats, setFrameOptStats] = useState<{
    width: number;
    height: number;
    originalSizeKB: number;
    optimizedSizeKB: number;
  } | null>(null);
  const [studioBase64Url, setStudioBase64Url] = useState<string>('');
  const [studioBase64Info, setStudioBase64Info] = useState<{
    name: string;
    sizeKB: number;
  } | null>(null);
  const [copiedBgBase64, setCopiedBgBase64] = useState(false);
  const frameFileRef = useRef<HTMLInputElement>(null);
  const base64FileRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const content = ev.target?.result as string;
      if (content) {
        setPackageJson(content);
        setErrorMsg('');
        setSuccessMsg('');
        try {
          const parsed = parseWorldUpdatePackage(content);
          setParsedPreview(parsed);
        } catch {
          // Keep raw content in textarea for user to preview manually
        }
      }
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleParse = () => {
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const parsed = parseWorldUpdatePackage(packageJson);
      setParsedPreview(parsed);
    } catch (err: any) {
      setErrorMsg(err.message || 'Lỗi đọc hoặc giải mã gói cập nhật');
      setParsedPreview(null);
    }
  };

  const handleApply = () => {
    if (!parsedPreview) return;
    setIsApplying(true);

    setTimeout(() => {
      const ok = applyWorldUpdate(parsedPreview, 'manual');
      setIsApplying(false);
      if (ok) {
        setSuccessMsg(
          strings.t(
            `Đã áp dụng "${parsedPreview.title}" (v${formatVersion(parsedPreview.toVersion)}).`,
            `Applied "${parsedPreview.title}" (v${formatVersion(parsedPreview.toVersion)}).`
          )
        );
        setParsedPreview(null);
        setPackageJson('');
      } else {
        setErrorMsg('Không thể áp dụng gói cập nhật.');
      }
    }, 300);
  };



  const handleFrameFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    try {
      const optimized = await optimizeOriginalImageFile(file, {
        maxDimension: 512,
        preferWebp: false,
      });
      const baseName = file.name.replace(/\.[^/.]+$/, '').trim() || 'frame';
      const miniFileName =
        baseName.endsWith('-mini') || baseName.endsWith('_mini')
          ? `${baseName}.png`
          : `${baseName}-mini.png`;

      setStudioFrameUrl(optimized.dataUrl);
      setStudioDownloadName(miniFileName);
      setFrameOptStats({
        width: optimized.width,
        height: optimized.height,
        originalSizeKB: optimized.originalSizeKB,
        optimizedSizeKB: optimized.optimizedSizeKB,
      });
      showToast(
        strings.t(
          `Đã tối ưu ảnh khung thành "${miniFileName}" (${optimized.width}×${optimized.height}px, ${optimized.optimizedSizeKB}KB)!`,
          `Optimized frame as "${miniFileName}" (${optimized.width}×${optimized.height}px, ${optimized.optimizedSizeKB}KB)!`
        )
      );
    } catch {
      showToast(strings.t('Không thể đọc tệp ảnh khung.', 'Failed to read frame image file.'));
    }
    if (frameFileRef.current) frameFileRef.current.value = '';
  };

  const handleStudioBase64FileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const sizeKB = Math.max(1, Math.round(file.size / 1024));
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = typeof ev.target?.result === 'string' ? ev.target.result : '';
      if (dataUrl) {
        setStudioBase64Url(dataUrl);
        setStudioBase64Info({ name: file.name, sizeKB });
        setCopiedBgBase64(false);
        showToast(
          strings.t(
            `Đã chuyển đổi ảnh "${file.name}" (${sizeKB}KB) thành chuỗi Base64 (Data URL)!`,
            `Converted "${file.name}" (${sizeKB}KB) to Base64 Data URL!`
          )
        );
      }
    };
    reader.readAsDataURL(file);
    if (base64FileRef.current) base64FileRef.current.value = '';
  };

  const handleCopyStudioBase64 = async () => {
    if (!studioBase64Url) return;
    try {
      await navigator.clipboard.writeText(studioBase64Url);
      setCopiedBgBase64(true);
      showToast(
        strings.t(
          'Đã copy chuỗi Base64 (Data URL) vào bộ nhớ tạm!',
          'Copied Base64 Data URL to clipboard!'
        )
      );
      setTimeout(() => setCopiedBgBase64(false), 2500);
    } catch {
      showToast(strings.t('Không thể copy tự động.', 'Failed to copy to clipboard.'));
    }
  };

  if (!isCreatorAdmin) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-6 animate-fade-in">
        <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center mx-auto text-amber-600 dark:text-amber-400">
          <Orbit className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <h1 className="text-xl font-reading font-semibold text-[var(--color-ink)]">
            {strings.t('Yêu Cầu Thẩm Quyền Sáng Thế Thần', 'Genesis God Authority Required')}
          </h1>
          <p className="text-xs text-[var(--color-ink-secondary)] max-w-md mx-auto font-reading leading-relaxed">
            {strings.t(
              'Khu vực Cập nhật Điển tịch và Sao lưu hệ thống chỉ dành riêng cho danh tính Sáng Thế Thần đã được xác thực.',
              'Codex Updates and World System Backups are restricted to verified Genesis God identities.'
            )}
          </p>
        </div>
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate('home', 'settings')}
            className="px-4 py-2 rounded-xl border border-[var(--color-border)] text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-hover-tint)] transition-all cursor-pointer"
          >
            {strings.t('Quay lại Cài đặt', 'Back to Settings')}
          </button>
          <button
            type="button"
            onClick={() => navigate('home', 'identity/recognition')}
            className="px-4 py-2 rounded-xl bg-[var(--color-astral)] text-white text-xs font-semibold hover:opacity-90 transition-all cursor-pointer shadow-xs"
          >
            {strings.t('Xác thực Danh Tính', 'Verify Identity')}
          </button>
        </div>
      </div>
    );
  }

  const isBusyCloud = isCheckingOnlineUpdate || isDownloadingOnlineUpdate || isSyncingCloud;
  const sectionLabel =
    'text-sm text-[var(--color-ink-muted)] font-semibold mb-3';
  const secondaryBtn =
    'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-paper-sunken)] hover:border-[var(--color-hover-border)] hover:bg-[var(--color-hover-tint)] text-xs font-semibold text-[var(--color-ink)] transition-colors cursor-pointer disabled:opacity-50';
  const primaryBtn =
    'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg btn-milktea text-xs shadow-xs cursor-pointer';

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 animate-fade-in">
      <input type="file" ref={fileInputRef} accept=".json,.lgv" onChange={handleFileUpload} className="hidden" />
      <input
        type="file"
        ref={frameFileRef}
        accept="image/png,image/webp,image/svg+xml,image/*"
        onChange={handleFrameFileChange}
        className="hidden"
      />
      <input
        type="file"
        ref={base64FileRef}
        accept="image/png,image/webp,image/jpeg,image/svg+xml,image/*"
        onChange={handleStudioBase64FileChange}
        className="hidden"
      />

      {/* Đầu trang */}
      <button
        onClick={goBack}
        className="tap-area inline-flex items-center gap-2 text-xs text-[var(--color-ink-secondary)] hover:text-[var(--color-astral)] transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{strings.t('Cài đặt', 'Settings')}</span>
      </button>

      <div className="mt-4 flex items-end justify-between gap-3 flex-wrap">
        <h1 className="text-2xl sm:text-3xl font-reading font-semibold text-[var(--color-ink)]">
          {strings.t('Cập Nhật Điển Tịch', 'Codex Updates')}
        </h1>
        <span className="text-xs font-mono text-[var(--color-ink-muted)]">
          v{formatVersion(worldUpdates.worldVersion)} · {totalActiveRecordsCount} {strings.t('điển tịch', 'records')}
        </span>
      </div>
      <AstralDivider verticalPadding="pt-2" />

      {/* Thông báo */}
      {(successMsg || errorMsg) && (
        <div
          className={`mt-6 p-3.5 rounded-xl border flex items-center gap-3 text-xs font-medium ${
            successMsg
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
              : 'border-rose-500/30 bg-rose-500/10 text-rose-800 dark:text-rose-300'
          }`}
        >
          {successMsg ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
          )}
          <span>{successMsg || errorMsg}</span>
        </div>
      )}

      {/* Đồng bộ */}
      <section className="mt-8">
        <div className={sectionLabel}>{strings.t('Đồng bộ', 'Sync')}</div>
        <div className="border-y border-[var(--color-border)] py-4 space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="text-xs text-[var(--color-ink-secondary)]">
              {strings.t('Kiểm tra lần cuối', 'Last checked')}:{' '}
              <span className="font-mono text-[var(--color-ink)]">
                {worldUpdates.lastCheckedAt
                  ? new Date(worldUpdates.lastCheckedAt).toLocaleString()
                  : strings.t('chưa', 'never')}
              </span>
            </div>
            <button
              type="button"
              onClick={async () => {
                setIsSyncingCloud(true);
                try {
                  await syncWorldCodexFromCloud();
                } finally {
                  setIsSyncingCloud(false);
                }
              }}
              disabled={isBusyCloud}
              className={primaryBtn}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isBusyCloud ? 'animate-spin' : ''}`} />
              <span>
                {isDownloadingOnlineUpdate
                  ? strings.t('Đang cập nhật…', 'Updating…')
                  : isBusyCloud
                    ? strings.t('Đang kiểm tra…', 'Checking…')
                    : strings.t('Kiểm tra cập nhật', 'Check for updates')}
              </span>
            </button>
          </div>

          {lastBackup && (
            <div className="pt-3 border-t border-[var(--color-border)] flex items-center justify-between gap-3 flex-wrap">
              <div className="text-xs text-[var(--color-ink-secondary)]">
                {strings.t('Bản sao lưu', 'Backup')}{' '}
                <span className="font-mono text-[var(--color-ink)]">v{formatVersion(lastBackup.version)}</span>
                <span className="text-[var(--color-ink-muted)]">
                  {' '}· {new Date(lastBackup.createdAt).toLocaleString()}
                </span>
              </div>
              <button type="button" onClick={() => setShowRestoreModal(true)} className={secondaryBtn}>
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{strings.t('Khôi phục', 'Restore')}</span>
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Nạp gói thủ công */}
      <section className="mt-8">
        <div className={sectionLabel}>{strings.t('Nạp gói cập nhật', 'Import package')}</div>
        <div className="border-y border-[var(--color-border)] py-4 space-y-3">
          <textarea
            value={packageJson}
            onChange={(e) => setPackageJson(e.target.value)}
            rows={4}
            placeholder={strings.t('Dán nội dung gói cập nhật…', 'Paste package content…')}
            className="w-full p-3 font-mono text-xs rounded-lg bg-[var(--color-paper-sunken)] border border-[var(--color-border)] focus:outline-none focus:border-[var(--color-hover-border)] text-[var(--color-ink)] resize-y"
          />
          <div className="flex items-center justify-end gap-2 flex-wrap">
            <button type="button" onClick={() => fileInputRef.current?.click()} className={secondaryBtn}>
              <Upload className="w-3.5 h-3.5" />
              <span>{strings.t('Chọn tệp', 'Choose file')}</span>
            </button>
            <button
              type="button"
              onClick={handleParse}
              disabled={!packageJson.trim()}
              className={primaryBtn}
            >
              <FileCode className="w-3.5 h-3.5" />
              <span>{strings.t('Xem trước', 'Preview')}</span>
            </button>
          </div>
        </div>

        {parsedPreview && (
          <div className="border-y border-[var(--color-border)] py-4 mt-3 space-y-4">
            <div>
              <h3 className="font-reading font-bold text-base text-[var(--color-ink)]">
                {parsedPreview.title}
              </h3>
              {parsedPreview.description && (
                <p className="text-xs text-[var(--color-ink-secondary)] font-reading mt-1">
                  {parsedPreview.description}
                </p>
              )}
              <div className="text-[11px] font-mono text-[var(--color-ink-muted)] mt-1">
                v{formatVersion(parsedPreview.fromVersion)} → v{formatVersion(parsedPreview.toVersion)} · {parsedPreview.changes.length}{' '}
                {strings.t('điển tịch', 'records')}
                {parsedPreview.achievements && parsedPreview.achievements.length > 0
                  ? ` · ${parsedPreview.achievements.length} ${strings.t('thành tựu', 'achievements')}`
                  : ''}
              </div>
            </div>

            {(parsedPreview.changes.length > 0 ||
              (parsedPreview.achievements && parsedPreview.achievements.length > 0)) && (
              <ul className="divide-y divide-[var(--color-border)] rounded-lg border border-[var(--color-border)] bg-[var(--color-paper-sunken)]/50 max-h-72 overflow-y-auto">
                {parsedPreview.changes.map((ch, idx) => (
                  <li key={`c${idx}`} className="px-3 py-2 flex items-center justify-between gap-3 text-xs">
                    <span className="text-[var(--color-ink)] truncate">{ch.recordTitle || ch.recordId}</span>
                    <span
                      className={`shrink-0 text-[11px] font-semibold ${
                        ch.operation === 'delete' ? 'text-rose-600 dark:text-rose-400' : 'text-[var(--color-astral)]'
                      }`}
                    >
                      {ch.operation === 'delete'
                        ? strings.t('Xoá', 'Delete')
                        : ch.operation === 'add'
                          ? strings.t('Thêm', 'Add')
                          : strings.t('Sửa', 'Update')}
                    </span>
                  </li>
                ))}
                {(parsedPreview.achievements || []).map((ach, idx) => (
                  <li key={`a${ach.id || idx}`} className="px-3 py-2 flex items-center justify-between gap-3 text-xs">
                    <span className="flex items-center gap-2 min-w-0">
                      {ach.frameUrl && (getFrameUrl(ach.frameUrl) || ach.frameUrl).trim() ? (
                        <img
                          src={(getFrameUrl(ach.frameUrl) || ach.frameUrl).trim()}
                          alt=""
                          className="w-6 h-6 object-contain shrink-0"
                        />
                      ) : null}
                      <span className="text-[var(--color-ink)] truncate">{ach.title}</span>
                    </span>
                    <span
                      className={`shrink-0 text-[11px] font-semibold ${
                        ach.deleted || ach.operation === 'delete'
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {ach.deleted || ach.operation === 'delete'
                        ? strings.t('Xoá thành tựu', 'Delete achievement')
                        : ach.operation === 'update'
                          ? strings.t('Sửa thành tựu', 'Update achievement')
                          : strings.t('Thêm thành tựu', 'Add achievement')}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setParsedPreview(null);
                }}
                className={secondaryBtn}
              >
                {strings.t('Huỷ', 'Cancel')}
              </button>
              <button type="button" onClick={handleApply} disabled={isApplying} className={primaryBtn}>
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{isApplying ? strings.t('Đang áp dụng…', 'Applying…') : strings.t('Áp dụng', 'Apply')}</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Công cụ ảnh */}
      <section className="mt-8">
        <div className={sectionLabel}>{strings.t('Công cụ ảnh', 'Image tools')}</div>
        <div className="border-y border-[var(--color-border)]">
          <div className="divide-y divide-[var(--color-border)]">
          <div className="px-1 py-3 flex items-center gap-3 flex-wrap">
            {studioFrameUrl && studioFrameUrl.trim() ? (
              <img
                src={studioFrameUrl.trim()}
                alt=""
                className="w-10 h-10 object-contain shrink-0 rounded-md bg-[var(--color-paper-sunken)] p-0.5"
              />
            ) : null}
            <div className="flex-1 min-w-[10rem]">
              <div className="text-sm font-reading font-semibold text-[var(--color-ink)]">
                {strings.t('Thu nhỏ khung ảnh', 'Shrink frame image')}
              </div>
              <div className="text-[11px] font-mono text-[var(--color-ink-muted)]">
                {frameOptStats
                  ? `${frameOptStats.width}×${frameOptStats.height}px · ${frameOptStats.originalSizeKB}KB → ${frameOptStats.optimizedSizeKB}KB`
                  : '512 × 512 px'}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => frameFileRef.current?.click()} className={secondaryBtn}>
                <Upload className="w-3.5 h-3.5" />
                <span>{strings.t('Chọn ảnh', 'Choose')}</span>
              </button>
              {studioFrameUrl && (
                <button
                  type="button"
                  onClick={() => downloadDataUrlAsFile(studioFrameUrl, studioDownloadName)}
                  className={primaryBtn}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{strings.t('Tải về', 'Download')}</span>
                </button>
              )}
            </div>
          </div>

          <div className="px-1 py-3 flex items-center gap-3 flex-wrap">
            {studioBase64Url && studioBase64Url.trim() ? (
              <img
                src={studioBase64Url.trim()}
                alt=""
                className="w-10 h-10 object-contain shrink-0 rounded-md bg-[var(--color-paper-sunken)] p-0.5"
              />
            ) : null}
            <div className="flex-1 min-w-[10rem]">
              <div className="text-sm font-reading font-semibold text-[var(--color-ink)]">
                {strings.t('Ảnh sang Base64', 'Image to Base64')}
              </div>
              <div className="text-[11px] font-mono text-[var(--color-ink-muted)]">
                {studioBase64Info
                  ? `${studioBase64Info.name} · ${studioBase64Info.sizeKB}KB · ${studioBase64Url.length.toLocaleString()} ${strings.t('ký tự', 'chars')}`
                  : 'Data URL'}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => base64FileRef.current?.click()} className={secondaryBtn}>
                <Upload className="w-3.5 h-3.5" />
                <span>{strings.t('Chọn ảnh', 'Choose')}</span>
              </button>
              {studioBase64Url && (
                <button type="button" onClick={handleCopyStudioBase64} className={primaryBtn}>
                  {copiedBgBase64 ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedBgBase64 ? strings.t('Đã copy', 'Copied') : strings.t('Copy', 'Copy')}</span>
                </button>
              )}
            </div>
          </div>
          </div>
        </div>
      </section>

      {/* Lịch sử */}
      <section className="mt-8">
        <div className={sectionLabel}>{strings.t('Lịch sử', 'History')}</div>
        {worldUpdates.history.length === 0 ? (
          <p className="text-xs text-[var(--color-ink-muted)] font-reading">
            {strings.t('Chưa có gói cập nhật nào.', 'No packages yet.')}
          </p>
        ) : (
          <div className="border-y border-[var(--color-border)]">
          <div className="divide-y divide-[var(--color-border)]">
            {worldUpdates.history.slice(0, 5).map((hist) => (
              <div key={hist.packageId} className="px-1 py-3 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <div className="text-[var(--color-ink)] font-semibold truncate">{hist.title}</div>
                  <div className="font-mono text-[11px] text-[var(--color-ink-muted)]">
                    v{formatVersion(hist.fromVersion)} → v{formatVersion(hist.toVersion)} · {new Date(hist.appliedAt).toLocaleDateString()}
                  </div>
                </div>
                <span className="shrink-0 text-[11px] text-[var(--color-ink-muted)]">
                  {hist.source === 'online' ? strings.t('Trực tuyến', 'Online') : strings.t('Thủ công', 'Manual')}
                </span>
              </div>
            ))}
          </div>
          </div>
        )}
      </section>

      {/* Xác nhận khôi phục */}
      {showRestoreModal && lastBackup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in">
          <div className="max-w-sm w-full p-5  space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-paper)] shadow-2xl">
            <div className="flex items-center gap-2.5">
              <RotateCcw className="w-5 h-5 text-[var(--color-astral)]" />
              <h3 className="font-reading font-bold text-base text-[var(--color-ink)]">
                {strings.t(`Khôi phục bản v${formatVersion(lastBackup.version)}?`, `Restore v${formatVersion(lastBackup.version)}?`)}
              </h3>
            </div>
            <p className="text-xs text-[var(--color-ink-secondary)] font-reading">
              {strings.t(
                'Điển tịch quay về bản sao lưu. Ghi chép cá nhân vẫn giữ nguyên.',
                'The Codex reverts to the backup. Personal notes stay intact.'
              )}
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowRestoreModal(false)} className={secondaryBtn}>
                {strings.t('Huỷ', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowRestoreModal(false);
                  restoreWorldBackup();
                }}
                className={primaryBtn}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{strings.t('Khôi phục', 'Restore')}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
