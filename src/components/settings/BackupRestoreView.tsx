import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { CodexFrame } from '../layout/CodexFrame';
import { AstralDivider } from '../layout/AstralDivider';
import {
  ArrowLeft,
  Database,
  Download,
  Upload,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  History,
  Sparkles,
  X,
} from 'lucide-react';
import {
  buildBackup,
  encodeBackup,
  validateBackup,
  restoreAtomically,
  loadRecoverySnapshot,
} from '../../services/backupService';

export const BackupRestoreView: React.FC = () => {
  const { goBack, strings, reloadAllFromStorage } = useApp();

  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [jsonPasteInput, setJsonPasteInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  // Confirmation dialog state for destructive actions
  const [confirmModal, setConfirmModal] = useState<{
    type: 'rollback_snapshot';
    title: string;
    description: string;
  } | null>(null);

  const preRestoreSnapshot = loadRecoverySnapshot();

  const handleExport = () => {
    try {
      const backupObj = buildBackup(false);
      const jsonStr = encodeBackup(backupObj);

      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const timestamp = new Date()
        .toISOString()
        .replace(/[:.]/g, '-')
        .slice(0, 19);

      const a = document.createElement('a');
      a.href = url;
      a.download = `lingervox-backup-${timestamp}.json`;
      a.click();
      URL.revokeObjectURL(url);

      setStatusMessage({
        type: 'success',
        text: 'Đã xuất và tải về tệp sao lưu dữ liệu toàn diện thành công!',
      });
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: `Xuất tệp thất bại: ${err?.message || 'Lỗi không xác định'}`,
      });
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessing(true);
    setStatusMessage(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        const validated = validateBackup(content);
        restoreAtomically(validated);
        reloadAllFromStorage();

        setStatusMessage({
          type: 'success',
          text: 'Khôi phục dữ liệu từ tệp sao lưu thành công! Đang đồng bộ giao diện...',
        });
        setTimeout(() => {
          window.location.reload();
        }, 1200);
      } catch (err: any) {
        setStatusMessage({
          type: 'error',
          text: `Khôi phục thất bại: ${err?.message || 'Tệp sao lưu không đúng định dạng'}`,
        });
        setIsProcessing(false);
      }
    };
    reader.onerror = () => {
      setStatusMessage({
        type: 'error',
        text: 'Lỗi khi đọc tệp tin từ thiết bị.',
      });
      setIsProcessing(false);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handlePasteRestore = () => {
    if (!jsonPasteInput.trim()) {
      setStatusMessage({
        type: 'error',
        text: 'Vui lòng dán chuỗi JSON bản sao lưu hợp lệ.',
      });
      return;
    }

    setIsProcessing(true);
    setStatusMessage(null);

    try {
      const validated = validateBackup(jsonPasteInput);
      restoreAtomically(validated);
      reloadAllFromStorage();

      setStatusMessage({
        type: 'success',
        text: 'Khôi phục từ nội dung JSON thành công! Đang tải lại dữ liệu...',
      });
      setJsonPasteInput('');
      setTimeout(() => {
        window.location.reload();
      }, 1200);
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: `Khôi phục thất bại: ${err?.message || 'Dữ liệu JSON không hợp lệ'}`,
      });
      setIsProcessing(false);
    }
  };

  const executeRollback = () => {
    if (!preRestoreSnapshot) return;
    try {
      restoreAtomically(preRestoreSnapshot);
      reloadAllFromStorage();
      setConfirmModal(null);
      setStatusMessage({
        type: 'success',
        text: 'Đã hoàn tác dữ liệu về thời điểm trước lần khôi phục gần nhất.',
      });
      setTimeout(() => {
        window.location.reload();
      }, 1000);
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: `Hoàn tác thất bại: ${err?.message}`,
      });
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 animate-fade-in space-y-6">
      {/* Header Bar */}
      <div className="flex items-center justify-between pb-4 border-b border-[var(--color-border)]">
        <div className="flex items-center space-x-3">
          <button
            onClick={goBack}
            className="p-2 rounded-xl text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-paper-raised)] transition-colors cursor-pointer"
            title="Quay lại cài đặt"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="font-reading text-xl font-bold text-[var(--color-ink)] flex items-center gap-2">
              <Database className="w-5 h-5 text-[var(--color-astral)]" />
              <span>{strings.t('Sao Lưu & Khôi Phục', 'Backup & Restore')}</span>
            </h1>
          </div>
        </div>
      </div>

      {/* Status banner */}
      {statusMessage && (
        <div
          className={`p-4 rounded-xl border flex items-start gap-3 transition-all ${
            statusMessage.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-800 dark:text-rose-300'
          }`}
        >
          {statusMessage.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
          )}
          <span className="text-xs font-medium">{statusMessage.text}</span>
        </div>
      )}

      {/* Action 1: Export to local file */}
      <CodexFrame className="p-6 bg-[var(--color-paper-raised)] space-y-4">
        <div className="flex items-center gap-2 text-xs font-mono uppercase text-[var(--color-astral)] font-semibold">
          <Download className="w-4 h-4" />
          <span>{strings.t('Sao Lưu', 'Backup')}</span>
        </div>
        <p className="text-xs text-[var(--color-ink-secondary)] font-reading leading-relaxed">
          Tạo gói lưu trữ chuẩn <code className="font-mono text-[var(--color-ink)]">lingervox-backup v4</code> chứa tên Ký giả, toàn bộ bản thảo Scripts, hồ sơ Nhân vật, dấu trang Tàng thư và tiến độ đọc.
        </p>
        <button
          onClick={handleExport}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--color-ink)] text-[var(--color-paper)] text-xs font-semibold hover:opacity-90 transition-opacity shadow-xs cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>{strings.t('Tải Về Bản Sao Lưu', 'Download Backup')}</span>
        </button>
      </CodexFrame>

      {/* Action 2: Import / Restore from local file */}
      <CodexFrame className="p-6 bg-[var(--color-paper-raised)] space-y-4">
        <div className="flex items-center gap-2 text-xs font-mono uppercase text-[var(--color-astral)] font-semibold">
          <Upload className="w-4 h-4" />
          <span>{strings.t('Khôi Phục', 'Restore')}</span>
        </div>

        <div className="space-y-3 pt-2">
          {/* File input button */}
          <div>
            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-paper-sunken)] hover:bg-[var(--color-hover-tint)] text-xs font-medium text-[var(--color-ink)] transition-colors cursor-pointer">
              <Upload className="w-4 h-4 text-[var(--color-astral)]" />
              <span>{isProcessing ? 'Đang xử lý...' : strings.t('Chọn Tệp', 'Select File')}</span>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleFileSelect}
                disabled={isProcessing}
                className="hidden"
              />
            </label>
          </div>

          <AstralDivider verticalPadding="py-2" />

          {/* Paste JSON directly */}
          <div className="space-y-2">
            <label className="block text-xs font-mono uppercase text-[var(--color-ink-muted)]">
              {strings.t('Hoặc dán chuỗi trực tiếp', 'Or paste raw string directly')}:
            </label>
            <textarea
              rows={4}
              value={jsonPasteInput}
              onChange={(e) => setJsonPasteInput(e.target.value)}
              placeholder='Dán nội dung {"format": "lingervox-backup", ...} vào đây...'
              className="w-full p-3 rounded-xl bg-[var(--color-paper-sunken)] border border-[var(--color-border)] text-xs font-mono text-[var(--color-ink)] placeholder-[var(--color-ink-muted)] focus:outline-none focus:border-[var(--color-astral)] leading-relaxed resize-y"
            />
            <button
              onClick={handlePasteRestore}
              disabled={isProcessing || !jsonPasteInput.trim()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--color-astral)] text-white text-xs font-semibold hover:bg-[var(--color-astral-soft)] transition-colors disabled:opacity-50 cursor-pointer shadow-xs"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{strings.t('Khôi phục chuỗi', 'Restore string')}</span>
            </button>
          </div>
        </div>
      </CodexFrame>

      {/* Snapshot Rollback Section */}
      {preRestoreSnapshot && (
        <CodexFrame className="p-6 bg-[var(--color-paper-raised)] space-y-3 border-amber-500/30">
          <div className="flex items-center gap-2 text-xs font-mono uppercase text-amber-600 dark:text-amber-400 font-semibold">
            <History className="w-4 h-4" />
            <span>Điểm Phục Hồi Tự Động (Safety Rollback Snapshot)</span>
          </div>
          <p className="text-xs text-[var(--color-ink-secondary)] font-reading leading-relaxed">
            Hệ thống đã tự động lưu lại một bản chụp dữ liệu ngay trước lần nạp gần nhất vào lúc:{' '}
            <strong className="text-[var(--color-ink)] font-mono">
              {preRestoreSnapshot ? new Date(preRestoreSnapshot.preview.createdAt).toLocaleString('vi-VN') : ''}
            </strong>
            . Bạn có thể quay về trạng thái này nếu bản nạp vừa rồi chưa đúng ý muốn.
          </p>
          <button
            onClick={() =>
              setConfirmModal({
                type: 'rollback_snapshot',
                title: 'Hoàn Tác Về Bản Chụp An Toàn',
                description:
                  'Bạn có chắc chắn muốn hoàn tác toàn bộ dữ liệu về điểm chụp tự động trước lần nạp gần nhất không?',
              })
            }
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-semibold transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Hoàn tác về điểm lưu trước đó</span>
          </button>
        </CodexFrame>
      )}

      {/* Confirmation Modal for Destructive Operations */}
      {confirmModal && (
        <div className="fixed inset-0 z-[9999] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
          <div className="w-full max-w-md bg-[var(--color-paper-raised)] rounded-2xl border border-[var(--color-border)] shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5 text-xs font-mono uppercase font-semibold text-[var(--color-astral)]">
                <Sparkles className="w-4 h-4 text-[var(--color-astral)]" />
                <span>{confirmModal.title}</span>
              </div>
              <button
                onClick={() => setConfirmModal(null)}
                className="p-1 rounded-lg hover:bg-[var(--color-hover-tint)] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs sm:text-sm text-[var(--color-ink-secondary)] font-reading leading-relaxed">
              {confirmModal.description}
            </p>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setConfirmModal(null)}
                className="px-4 py-2 rounded-xl border border-[var(--color-border)] text-xs text-[var(--color-ink-secondary)] hover:bg-[var(--color-hover-tint)] transition-colors cursor-pointer"
              >
                Hủy bỏ
              </button>

              {confirmModal.type === 'rollback_snapshot' && (
                <button
                  onClick={executeRollback}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  Xác nhận hoàn tác
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BackupRestoreView;
