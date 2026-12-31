import React from 'react';
import { createPortal } from 'react-dom';
import { formatVersion } from '../../utils/worldVersion';
import { useApp } from '../../context/AppContext';
import { Sparkles, Download, ShieldCheck, X, Lock } from 'lucide-react';

export const OnlineUpdatePromptModal: React.FC = () => {
  const {
    pendingOnlineUpdate,
    worldUpdates,
    isDownloadingOnlineUpdate,
    acceptOnlineWorldUpdate,
    dismissOnlineWorldUpdate,
    strings,
  } = useApp();

  if (!pendingOnlineUpdate) return null;

  const { manifest } = pendingOnlineUpdate;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="online-update-title"
      className="fixed inset-0 z-[9995] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
    >
      <div className="w-full max-w-md p-5 sm:p-6     space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-paper)] shadow-2xl">
        {/* Top Row */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 text-[var(--color-astral)] text-[11px] font-mono font-semibold">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>
              {strings.t('Tín Hiệu Điển Tịch Mới', 'New World Codex Update')}
            </span>
          </div>
          <button
            type="button"
            onClick={dismissOnlineWorldUpdate}
            disabled={isDownloadingOnlineUpdate}
            className="text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] p-1 rounded-lg transition-colors cursor-pointer"
            title={strings.t('Để sau', 'Later')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Title & Version Badge */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-[var(--color-astral)]/15 text-[var(--color-astral)] border border-[var(--color-astral)]/30">
              v{formatVersion(worldUpdates.worldVersion)} → v{formatVersion(manifest.latestVersion)}
            </span>
            {manifest.encrypted && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                <Lock className="w-3 h-3" />
                <span>{strings.t('Gói Mã Hóa Khởi Nguyên', 'Encrypted Canon Pack')}</span>
              </span>
            )}
          </div>

          <h3
            id="online-update-title"
            className="text-base font-reading font-bold text-[var(--color-ink)] leading-snug"
          >
            {manifest.title}
          </h3>
          <p className="text-xs text-[var(--color-ink-secondary)] font-reading leading-relaxed">
            {manifest.description}
          </p>
        </div>

        {/* Zero User-Data Touch Reassurance */}
        <div className="p-2.5 rounded-lg bg-[var(--color-paper-sunken)]/80 border border-[var(--color-border)] flex items-start gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <p className="text-[11px] text-[var(--color-ink-secondary)] font-reading leading-relaxed">
            {strings.t(
              'Chỉ cập nhật Điển tịch thế giới. Hệ thống tự động tạo bản sao lưu phiên bản cũ để hoàn nguyên nếu cần. Dữ liệu Nhân vật (Lives), Bản thảo (Scripts) và Tủ sách luôn an toàn tuyệt đối.',
              'Only updates World Lore. System automatically creates a backup of current version for instant revert. Your Lives, Scripts, and Bookshelf remain completely untouched.'
            )}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={dismissOnlineWorldUpdate}
            disabled={isDownloadingOnlineUpdate}
            className="px-3.5 py-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-paper-sunken)] text-xs font-medium text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] transition-colors cursor-pointer disabled:opacity-50"
          >
            {strings.t('Để sau', 'Later')}
          </button>

          <button
            type="button"
            onClick={acceptOnlineWorldUpdate}
            disabled={isDownloadingOnlineUpdate}
            className="px-4 py-2 rounded-lg bg-[var(--color-astral)] hover:bg-[var(--color-astral-soft)] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition-all cursor-pointer disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5" />
            <span>
              {isDownloadingOnlineUpdate
                ? strings.t('Đang tải & giải mã...', 'Downloading & decrypting...')
                : strings.t('Cập nhật tự động', 'Auto-Update Now')}
            </span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
