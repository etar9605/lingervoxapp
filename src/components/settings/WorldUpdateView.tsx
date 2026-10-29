import React, { useState, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { CodexFrame } from '../layout/CodexFrame';
import { AstralDivider } from '../layout/AstralDivider';
import {
  ArrowLeft,
  Download,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  FileCode,
  History,
  Lock,
  Globe,
  RefreshCw,
  ShieldCheck,
  Upload,
  RotateCcw,
  Key,
  Copy,
  Check,
  Database,
  CloudDownload,
  Cloud,
} from 'lucide-react';
import { parseWorldUpdatePackage } from '../../services/worldUpdateParser';
import { WorldUpdatePackage } from '../../types';
import { optimizeOriginalImageFile, downloadDataUrlAsFile } from '../../utils/imageOptimizer';
import { getFrameUrl } from '../../data/frames';
import { DEFAULT_REMOTE_MANIFEST_URL } from '../../services/storage';

export const WorldUpdateView: React.FC = () => {
  const {
    goBack,
    navigate,
    worldUpdates,
    applyWorldUpdate,
    isCreatorAdmin,
    isCheckingOnlineUpdate,
    isDownloadingOnlineUpdate,
    checkForOnlineWorldUpdate,
    resetWorldUpdatesToBaseline,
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
          `Đã áp dụng và ghi trực tiếp gói "${parsedPreview.title}" (v${parsedPreview.toVersion}) vào dữ liệu thế giới gốc của ứng dụng (worldCanonicalState.json)!`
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
          <ShieldCheck className="w-8 h-8" />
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

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 animate-fade-in space-y-6">
      {/* Back button */}
      <button
        onClick={goBack}
        className="inline-flex items-center gap-2 text-xs text-[var(--color-ink-secondary)] hover:text-[var(--color-astral)] transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{strings.t('Quay lại Cài đặt', 'Back to Settings')}</span>
      </button>

      {/* Header */}
      <div>
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 text-[var(--color-astral)] text-xs font-semibold uppercase tracking-wider">
            {isCreatorAdmin ? (
              <>
                <ShieldCheck className="w-4 h-4" />
                <span>
                  {strings.t(
                    'Thẩm Quyền Kẻ Gác Sao · Sáng Thế Thần',
                    'Star Keeper · Genesis God Authority'
                  )}
                </span>
              </>
            ) : (
              <>
                <Globe className="w-4 h-4" />
                <span>
                  {strings.t('Đồng Bộ Điển Tịch Từ Đám Mây', 'Cloud Codex Synchronization')}
                </span>
              </>
            )}
          </div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[var(--color-astral)]/15 text-[var(--color-astral)] border border-[var(--color-astral)]/30">
              World Canon v{worldUpdates.worldVersion}
            </span>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-[var(--color-paper-sunken)] text-[var(--color-ink-secondary)] border border-[var(--color-border)]">
              {totalActiveRecordsCount} {strings.t('mục điển tịch', 'records')}
            </span>
          </div>
        </div>

        <h1 className="text-2xl sm:text-3xl font-reading font-semibold text-[var(--color-ink)] mt-1">
          {strings.t('Cập Nhật Điển Tịch Thế Giới', 'World Codex Updates & Cloud Sync')}
        </h1>
        <p className="text-xs text-[var(--color-ink-secondary)] font-reading mt-1 leading-relaxed">
          {strings.t(
            'Dữ liệu Điển tịch được đồng bộ trực tiếp từ Cloud (GitHub). Bạn có thể kiểm tra và cập nhật bất cứ lúc nào mà không cần cài đặt lại app. Bản sao lưu nội bộ luôn được tạo tự động để phòng ngừa sự cố.',
            'Codex data is synced directly from Cloud (GitHub). Check and update anytime without reinstalling the app. Internal backup is automatically created to prevent issues.'
          )}
        </p>
        <AstralDivider verticalPadding="pt-2" />
      </div>

      {/* Status banners */}
      {successMsg && (
        <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
          <span className="text-xs font-medium">{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-800 dark:text-rose-300 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-500 shrink-0" />
          <span className="text-xs font-medium">{errorMsg}</span>
        </div>
      )}

      {/* Card 1: Cloud Codex Synchronization */}
      <CodexFrame className="p-6 bg-[var(--color-paper-raised)] space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 text-xs font-mono uppercase text-[var(--color-astral)] font-semibold">
            <CloudDownload className="w-4 h-4" />
            <span>
              {strings.t('Cập Nhật Điển Tịch Từ Cloud (GitHub)', 'Cloud Codex Sync (GitHub)')}
            </span>
          </div>
          <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 font-semibold">
            {strings.t('Tự động sao lưu bản cũ', 'Auto-backups previous version')}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-[var(--color-paper-sunken)] border border-[var(--color-border)]">
          <div>
            <span className="text-[10px] uppercase font-mono text-[var(--color-ink-muted)] block">
              {strings.t('Phiên bản cục bộ', 'Local Version')}
            </span>
            <span className="text-sm font-bold font-mono text-[var(--color-ink)]">
              v{worldUpdates.worldVersion}
            </span>
          </div>
          <div>
            <span className="text-[10px] uppercase font-mono text-[var(--color-ink-muted)] block">
              {strings.t('Tổng số điển tịch', 'Active Records')}
            </span>
            <span className="text-sm font-bold font-mono text-[var(--color-ink)]">
              {totalActiveRecordsCount} {strings.t('mục', 'records')}
            </span>
          </div>
          <div>
            <span className="text-[10px] uppercase font-mono text-[var(--color-ink-muted)] block">
              {strings.t('Kiểm tra gần nhất', 'Last Checked')}
            </span>
            <span className="text-xs font-mono text-[var(--color-ink-secondary)]">
              {worldUpdates.lastCheckedAt
                ? new Date(worldUpdates.lastCheckedAt).toLocaleTimeString()
                : strings.t('Chưa kiểm tra', 'Not yet')}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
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
            disabled={isCheckingOnlineUpdate || isDownloadingOnlineUpdate || isSyncingCloud}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--color-astral)] hover:bg-[var(--color-astral-soft)] text-white text-xs font-semibold transition-all cursor-pointer shadow-xs disabled:opacity-50"
          >
            <RefreshCw
              className={`w-4 h-4 ${
                isCheckingOnlineUpdate || isDownloadingOnlineUpdate || isSyncingCloud
                  ? 'animate-spin'
                  : ''
              }`}
            />
            <span>
              {isDownloadingOnlineUpdate
                ? strings.t('Đang tải và cập nhật Điển tịch...', 'Downloading Codex...')
                : isCheckingOnlineUpdate || isSyncingCloud
                ? strings.t('Đang kết nối Cloud kiểm tra...', 'Checking Cloud...')
                : strings.t('Kiểm tra & Cập nhật từ Cloud ngay', 'Check & Update Codex Now')}
            </span>
          </button>


        </div>
      </CodexFrame>

      {/* Card 2: Local Backup & Revert */}
      <CodexFrame className="p-6 bg-[var(--color-paper-raised)] space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 text-xs font-mono uppercase text-[var(--color-astral)] font-semibold">
            <Database className="w-4 h-4" />
            <span>
              {strings.t('Bản Sao Lưu Điển Tịch Nội Bộ', 'Local Codex Backup & Safety Revert')}
            </span>
          </div>
        </div>

        {lastBackup ? (
          <div className="space-y-3">
            <div className="p-4 rounded-xl bg-[var(--color-paper-sunken)] border border-[var(--color-border)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-xs text-[var(--color-ink)] font-reading">
                    {strings.t('Bản sao lưu trước đó:', 'Previous Backup:')}
                  </span>
                  <span className="px-2 py-0.5 rounded font-mono text-[11px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                    v{lastBackup.version}
                  </span>
                  <span className="text-[11px] font-mono text-[var(--color-ink-muted)]">
                    ({lastBackup.recordsCount} {strings.t('mục', 'records')})
                  </span>
                </div>
                <p className="text-[11px] font-mono text-[var(--color-ink-muted)]">
                  {strings.t('Tạo lúc:', 'Created at:')}{' '}
                  {new Date(lastBackup.createdAt).toLocaleString()}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowRestoreModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 dark:text-amber-300 text-xs font-semibold transition-all cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>
                  {strings.t('Khôi phục bản sao lưu này', 'Restore this backup')}
                </span>
              </button>
            </div>


          </div>
        ) : (
          <div className="p-4 rounded-xl bg-[var(--color-paper-sunken)] border border-[var(--color-border)] text-center space-y-1">
            <p className="text-xs text-[var(--color-ink-secondary)] font-reading">
              {strings.t(
                'Chưa có bản sao lưu nào trước đó.',
                'No previous local backup available.'
              )}
            </p>
            <p className="text-[11px] text-[var(--color-ink-muted)] font-reading">
              {strings.t(
                'Ứng dụng sẽ tự động chụp lại một bản sao lưu Điển tịch ngay trước lần bạn nhấn Cập nhật tiếp theo.',
                'The app will automatically take a backup snapshot before your next update.'
              )}
            </p>
          </div>
        )}
      </CodexFrame>

      {/* Restore Confirmation Modal */}
      {showRestoreModal && lastBackup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in">
          <CodexFrame className="max-w-md w-full p-6 bg-[var(--color-paper)] space-y-4 shadow-xl border-amber-500/40">
            <div className="flex items-center gap-3 text-amber-600 dark:text-amber-400">
              <RotateCcw className="w-6 h-6" />
              <h3 className="font-reading font-bold text-base text-[var(--color-ink)]">
                {strings.t('Khôi Phục Bản Sao Lưu Điển Tịch?', 'Restore Codex Backup?')}
              </h3>
            </div>
            <p className="text-xs text-[var(--color-ink-secondary)] font-reading leading-relaxed">
              {strings.t(
                `Bạn có chắc chắn muốn hoàn nguyên Điển tịch về bản sao lưu v${lastBackup.version} (tạo lúc ${new Date(lastBackup.createdAt).toLocaleString()})? Tất cả ghi chép cá nhân của bạn vẫn được giữ nguyên.`,
                `Are you sure you want to revert the Codex to backup v${lastBackup.version} (created at ${new Date(lastBackup.createdAt).toLocaleString()})? Your personal notes and lives remain intact.`
              )}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowRestoreModal(false)}
                className="px-4 py-2 rounded-lg bg-[var(--color-paper-sunken)] text-xs text-[var(--color-ink)] font-semibold border border-[var(--color-border)] hover:bg-[var(--color-hover-tint)] transition-all cursor-pointer"
              >
                {strings.t('Hủy', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowRestoreModal(false);
                  restoreWorldBackup();
                }}
                className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-all cursor-pointer shadow-xs"
              >
                {strings.t('Xác Nhận Khôi Phục', 'Confirm Restore')}
              </button>
            </div>
          </CodexFrame>
        </div>
      )}

      {/* Card 3: Online OTA Update Configuration */}
      <CodexFrame className="p-6 bg-[var(--color-paper-raised)] space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 text-xs font-mono uppercase text-[var(--color-astral)] font-semibold">
            <Globe className="w-4 h-4" />
            <span>
              {strings.t(
                'Máy Chủ Cập Nhật Trực Tuyến (OTA)',
                'Official Online Update Server (OTA)'
              )}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-full text-[11px] font-mono bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-semibold flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              {strings.t('Máy Chủ Chính Thức Đã Kết Nối', 'Official Server Connected')}
            </span>
          </div>
        </div>

        {/* Server Info Display */}
        <div className="p-3.5 rounded-lg bg-[var(--color-paper-sunken)] border border-[var(--color-border)] space-y-2">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="font-semibold text-xs text-[var(--color-ink)] flex items-center gap-2">
              <Cloud className="w-4 h-4 text-[var(--color-astral)]" />
              <span>Codex Lingervox Global Cloud Repository</span>
            </div>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[var(--color-astral-muted)] text-[var(--color-astral)] border border-[var(--color-astral-border)]">
              GitHub CDN (jsDelivr)
            </span>
          </div>
          <div className="font-mono text-[11px] text-[var(--color-ink-muted)] break-all select-all bg-[var(--color-paper)] p-2 rounded border border-[var(--color-border)]">
            {DEFAULT_REMOTE_MANIFEST_URL}
          </div>

        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() =>
                checkForOnlineWorldUpdate({
                  silent: false,
                  customUrl: DEFAULT_REMOTE_MANIFEST_URL,
                  forceShowDismissed: true,
                })
              }
              disabled={isCheckingOnlineUpdate}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--color-astral)] hover:bg-[var(--color-astral-soft)] text-white text-xs font-semibold transition-all cursor-pointer shadow-xs hover:shadow-sm disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isCheckingOnlineUpdate ? 'animate-spin' : ''}`}
              />
              <span>
                {isCheckingOnlineUpdate
                  ? strings.t('Đang kiểm tra máy chủ...', 'Checking server...')
                  : strings.t(
                      'Kiểm Tra & Cập Nhật Dữ Liệu Mới',
                      'Check & Update Data Now'
                    )}
              </span>
            </button>
            {worldUpdates.worldVersion > 2 && (
              <button
                type="button"
                onClick={resetWorldUpdatesToBaseline}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-paper-sunken)] hover:border-[var(--color-hover-border)] text-xs text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] transition-colors cursor-pointer"
                title={strings.t(
                  'Đặt lại phiên bản về v2 để thử nghiệm lại thông báo tự động cập nhật lên v3',
                  'Reset version to v2 to re-test automatic v3 online update prompt'
                )}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{strings.t('Đặt lại về v2 (Thử nghiệm)', 'Reset to v2 (Test)')}</span>
              </button>
            )}
          </div>

          {worldUpdates.lastCheckedAt && (
            <span className="text-[10px] font-mono text-[var(--color-ink-muted)]">
              {strings.t('Kiểm tra lần cuối:', 'Last checked:')}{' '}
              {new Date(worldUpdates.lastCheckedAt).toLocaleTimeString()}
            </span>
          )}
        </div>
      </CodexFrame>

      {/* Creator Tools & Packaging — Gated for Sáng Thế Thần */}
      {isCreatorAdmin ? (
        <>
          {/* Card: Manual / Encrypted Package Import */}
          <CodexFrame className="p-6 bg-[var(--color-paper-raised)] space-y-4">
        <input
          type="file"
          ref={fileInputRef}
          accept=".json,.lgv"
          onChange={handleFileUpload}
          className="hidden"
        />

        <div className="flex items-center justify-between flex-wrap gap-2">
          <label className="text-xs font-mono uppercase text-[var(--color-ink-secondary)] font-semibold flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-[var(--color-astral)]" />
            <span>
              {strings.t(
                'Nạp Gói Cập Nhật Thủ Công (Hỗ trợ cả JSON Mã Hóa & JSON Thường)',
                'Manual Package Import (Supports Encrypted & Plain JSON)'
              )}
            </span>
          </label>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-paper-sunken)] hover:border-[var(--color-astral)] hover:text-[var(--color-astral)] text-xs font-mono font-semibold text-[var(--color-ink-secondary)] flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{strings.t('Tải tệp .json/.lgv', 'Upload file')}</span>
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-[var(--color-ink-secondary)]">
            {strings.t('Viết mã thủ công', 'Manual Code Input')}
          </label>
          <textarea
            value={packageJson}
            onChange={(e) => setPackageJson(e.target.value)}
            rows={6}
            placeholder="Dán nội dung gói lingervox-encrypted-world-update hoặc lingervox-world-update..."
            className="w-full p-3 font-mono text-xs rounded-lg bg-[var(--color-paper-sunken)] border border-[var(--color-border)] focus:outline-none focus:border-[var(--color-hover-border)] text-[var(--color-ink)] resize-y"
          />
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={handleParse}
            disabled={!packageJson.trim()}
            className="px-4 py-2 rounded-lg bg-[var(--color-paper-sunken)] border border-[var(--color-border)] text-xs font-semibold text-[var(--color-ink)] hover:border-[var(--color-hover-border)] hover:bg-[var(--color-hover-tint)] transition-all disabled:opacity-50 cursor-pointer"
          >
            {strings.t(
              'Giải Mã, Xác Thực Chữ Ký & Xem Trước',
              'Decrypt, Verify Signature & Preview'
            )}
          </button>
        </div>
      </CodexFrame>

      {/* Package preview details */}
      {parsedPreview && (
        <CodexFrame className="p-6 bg-[var(--color-paper-raised)] space-y-4 border-[var(--color-astral)]/40">
          <div className="flex items-center gap-2 text-xs font-mono uppercase text-[var(--color-astral)]">
            <FileCode className="w-4 h-4" />
            <span>Xem Trước Thay Đổi Gói Cập Nhật (Đã Giải Mã & Xác Thực)</span>
          </div>

          <div className="p-4 rounded-lg bg-[var(--color-paper-sunken)] space-y-2">
            <h3 className="font-reading font-bold text-base text-[var(--color-ink)]">
              {parsedPreview.title}
            </h3>
            <p className="text-xs text-[var(--color-ink-secondary)] font-reading">
              {parsedPreview.description}
            </p>
            <div className="text-[10px] font-mono text-[var(--color-ink-muted)]">
              ID: {parsedPreview.packageId} · Phiên bản: v{parsedPreview.fromVersion} → v
              {parsedPreview.toVersion} · Checksum: {parsedPreview.checksum}
            </div>
          </div>

          {/* Changes list */}
          {parsedPreview.changes.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-mono uppercase text-[var(--color-ink-muted)]">
                Danh sách Điển tịch cập nhật ({parsedPreview.changes.length})
              </h4>
              {parsedPreview.changes.map((ch, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-paper-raised)] text-xs space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[var(--color-ink)]">
                      {ch.recordTitle || ch.recordId}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase ${
                        ch.operation === 'delete'
                          ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30'
                          : 'bg-[var(--color-astral)]/10 text-[var(--color-astral)]'
                      }`}
                    >
                      {ch.operation === 'delete'
                        ? 'XÓA ĐIỂN TỊCH'
                        : ch.operation === 'add'
                        ? 'THÊM ĐIỂN TỊCH MỚI'
                        : 'CẬP NHẬT ĐIỂN TỊCH'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--color-ink-secondary)] font-reading">
                    {ch.summary}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* Achievements list in preview */}
          {parsedPreview.achievements && parsedPreview.achievements.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-mono uppercase text-[var(--color-ink-muted)]">
                Danh sách Thành tựu & Khung đại diện cập nhật ({parsedPreview.achievements.length})
              </h4>
              {parsedPreview.achievements.map((ach, idx) => (
                <div
                  key={ach.id || idx}
                  className="p-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-paper-raised)] text-xs flex items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-[var(--color-ink)]">{ach.title}</span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase border ${
                          ach.deleted || ach.operation === 'delete'
                            ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30'
                            : 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30'
                        }`}
                      >
                        {ach.deleted || ach.operation === 'delete'
                          ? 'XÓA THÀNH TỰU'
                          : ach.operation === 'update'
                          ? `SỬA · ${ach.badgeLabel || 'Thành Tựu'}`
                          : `THÊM · ${ach.badgeLabel || 'Thành Tựu'}`}
                      </span>
                      {ach.unlockCondition && (
                        <span className="text-[10px] font-mono text-[var(--color-astral)]">
                          Điều kiện: {ach.unlockCondition.type}
                          {ach.unlockCondition.value ? ` (${ach.unlockCondition.value})` : ''}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[var(--color-ink-secondary)] font-reading">
                      {ach.description}
                    </p>
                  </div>
                  {ach.frameUrl && (getFrameUrl(ach.frameUrl) || ach.frameUrl).trim() ? (
                    <img
                      src={(getFrameUrl(ach.frameUrl) || ach.frameUrl).trim()}
                      alt={ach.title}
                      className="w-12 h-12 object-contain shrink-0 rounded bg-[var(--color-paper-sunken)] p-1 border border-[var(--color-border)]"
                    />
                  ) : null}
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={handleApply}
            disabled={isApplying}
            className="w-full py-2.5 px-4 rounded-lg bg-[var(--color-ink)] text-[var(--color-paper)] text-xs font-medium hover:opacity-90 transition-opacity shadow-xs cursor-pointer"
          >
            {isApplying
              ? 'Đang hợp nhất dữ liệu...'
              : 'Áp Dụng Gói Cập Nhật Vào Codex'}
          </button>
        </CodexFrame>
      )}


      {/* Image Processing Studio */}
      <CodexFrame className="p-5 sm:p-6 bg-[var(--color-paper-raised)] border-[var(--color-astral)]/40 space-y-4">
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

        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[var(--color-astral)] font-semibold">
            <Sparkles className="w-4 h-4 text-[var(--color-astral)]" />
            <span>
              {strings.t('Xưởng xử lý hình ảnh', 'Image Processing Studio')}
            </span>
          </div>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 font-semibold">
            <ShieldCheck className="w-3 h-3" />
            <span>{strings.t('Sáng Thế Thần', 'Genesis God')}</span>
          </span>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-3.5 rounded-xl bg-[var(--color-paper-sunken)]/70 border border-[var(--color-border)]">
          {studioFrameUrl && studioFrameUrl.trim() ? (
            <div className="w-16 h-16 rounded-xl bg-[var(--color-paper-raised)] border border-[var(--color-border)] flex items-center justify-center p-1.5 shrink-0">
              <img
                src={studioFrameUrl.trim()}
                alt="Preview Optimized Frame"
                className="w-full h-full object-contain"
              />
            </div>
          ) : null}

          <div className="flex-1 space-y-2 w-full">
            <div>
              <div className="text-xs font-semibold text-[var(--color-ink)] font-reading">
                {strings.t('Giảm kích thước', 'Resize & Compress')}
              </div>
              <p className="text-[11px] text-[var(--color-ink-muted)] font-reading mt-0.5">
                {strings.t(
                  'Cỡ ảnh: 512x512 và dung lượng nhỏ',
                  'Image size: 512x512 and small file size'
                )}
              </p>
            </div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={() => frameFileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--color-astral)] hover:bg-[var(--color-astral-soft)] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{strings.t('Tải ảnh lên (.png)', 'Upload image (.png)')}</span>
              </button>

              {studioFrameUrl && (
                <button
                  type="button"
                  onClick={() => downloadDataUrlAsFile(studioFrameUrl, studioDownloadName)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>
                    {strings.t(
                      `Tải frame đã tối ưu (${studioDownloadName})`,
                      `Download optimized (${studioDownloadName})`
                    )}
                  </span>
                </button>
              )}
            </div>

            {frameOptStats && (
              <div className="text-[11px] font-mono text-[var(--color-ink-muted)]">
                {strings.t(
                  `Kích thước chuẩn: ${frameOptStats.width}×${frameOptStats.height}px · Dung lượng gốc: ${frameOptStats.originalSizeKB}KB → Đã tối ưu: ${frameOptStats.optimizedSizeKB}KB`,
                  `Dimensions: ${frameOptStats.width}×${frameOptStats.height}px · Original: ${frameOptStats.originalSizeKB}KB → Optimized: ${frameOptStats.optimizedSizeKB}KB`
                )}
              </div>
            )}
          </div>
        </div>

        {/* Standalone Tool 2: Raw Image to Base64 Data URL Converter */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-3.5 rounded-xl bg-[var(--color-paper-sunken)]/70 border border-[var(--color-border)]">
          {studioBase64Url && studioBase64Url.trim() ? (
            <div className="w-16 h-16 rounded-xl bg-[var(--color-paper-raised)] border border-[var(--color-border)] flex items-center justify-center p-1.5 shrink-0 overflow-hidden">
              <img
                src={studioBase64Url.trim()}
                alt="Preview Raw Base64"
                className="w-full h-full object-contain"
              />
            </div>
          ) : null}

          <div className="flex-1 space-y-2 w-full">
            <div className="text-xs font-semibold text-[var(--color-ink)] font-reading">
              {strings.t(
                'Chuyển đổi ảnh nguyên bản sang chuỗi Base64 (Data URL)',
                'Convert original image to Base64 Data URL string'
              )}
            </div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={() => base64FileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--color-astral)] hover:bg-[var(--color-astral-soft)] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>
                  {strings.t('Chọn ảnh chuyển sang Base64', 'Select image for Base64')}
                </span>
              </button>

              {studioBase64Url && (
                <button
                  type="button"
                  onClick={handleCopyStudioBase64}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs font-semibold transition-colors cursor-pointer"
                >
                  {copiedBgBase64 ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {copiedBgBase64
                      ? strings.t('Đã Copy chuỗi Base64!', 'Copied Base64!')
                      : strings.t('Copy chuỗi Base64 (Data URL)', 'Copy Base64 Data URL')}
                  </span>
                </button>
              )}
            </div>

            {studioBase64Info && (
              <div className="text-[11px] font-mono text-[var(--color-ink-muted)]">
                {strings.t(
                  `Tệp: ${studioBase64Info.name} (${studioBase64Info.sizeKB}KB) · Độ dài chuỗi: ${studioBase64Url.length.toLocaleString()} ký tự`,
                  `File: ${studioBase64Info.name} (${studioBase64Info.sizeKB}KB) · String length: ${studioBase64Url.length.toLocaleString()} chars`
                )}
              </div>
            )}
          </div>
        </div>
      </CodexFrame>
        </>
      ) : (
        <CodexFrame className="p-6 bg-[var(--color-paper-raised)] space-y-3 border border-[var(--color-border)]">
          <div className="flex items-center gap-2.5 text-xs font-mono uppercase text-amber-600 dark:text-amber-400 font-semibold">
            <Lock className="w-4 h-4" />
            <span>
              {strings.t(
                'Công Cụ Soạn Thảo & Đóng Gói (Dành Cho Tác Giả / Admin)',
                'Authoring & Packaging Tools (Admin Only)'
              )}
            </span>
          </div>
          <p className="text-xs text-[var(--color-ink-secondary)] font-reading leading-relaxed">
            {strings.t(
              'Tính năng đóng gói tệp vá thủ công, tối ưu hóa khung hình và xuất bản bản cập nhật được bảo vệ bằng thẩm quyền Sáng Thế Thần. Tính năng cập nhật Điển tịch từ Cloud và sao lưu an toàn của bạn vẫn hoạt động bình thường.',
              'Manual patch packaging, frame optimization, and update publishing are reserved for Genesis God authority. Cloud updates and backups remain fully accessible.'
            )}
          </p>
          <button
            type="button"
            onClick={() => navigate('home', 'identity/recognition')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--color-paper-sunken)] border border-[var(--color-border)] hover:border-[var(--color-astral)] text-xs font-semibold text-[var(--color-ink)] transition-colors cursor-pointer"
          >
            <Key className="w-3.5 h-3.5 text-[var(--color-astral)]" />
            <span>{strings.t('Xác thực danh tính Kẻ Gác Sao', 'Verify Star Keeper Identity')}</span>
          </button>
        </CodexFrame>
      )}

      {/* Applied packages history */}
      <CodexFrame className="p-6 bg-[var(--color-paper-raised)] space-y-4">
        <div className="flex items-center gap-2 text-xs font-mono uppercase text-[var(--color-astral)]">
          <History className="w-4 h-4" />
          <span>Lịch Sử Cập Nhật ({Math.min(worldUpdates.history.length, 3)} gần nhất)</span>
        </div>

        {worldUpdates.history.length === 0 ? (
          <p className="text-xs text-[var(--color-ink-muted)] italic font-reading">
            Chưa có gói cập nhật mở rộng nào được nạp vào hệ thống.
          </p>
        ) : (
          <div className="space-y-2">
            {worldUpdates.history.slice(0, 3).map((hist) => (
              <div
                key={hist.packageId}
                className="p-3 rounded-lg bg-[var(--color-paper-sunken)]/60 border border-[var(--color-border)] flex items-center justify-between text-xs gap-2"
              >
                <div>
                  <span className="font-semibold text-[var(--color-ink)] block">
                    {hist.title}
                  </span>
                  <span className="font-mono text-[10px] text-[var(--color-ink-muted)]">
                    {hist.packageId} · v{hist.fromVersion}→v{hist.toVersion} ·{' '}
                    {new Date(hist.appliedAt).toLocaleDateString()}
                  </span>
                </div>
                <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded shrink-0">
                  {hist.source === 'online' ? 'TRỰC TUYẾN (OTA)' : 'ĐÃ ÁP DỤNG'}
                </span>
              </div>
            ))}
          </div>
        )}
      </CodexFrame>
    </div>
  );
};
