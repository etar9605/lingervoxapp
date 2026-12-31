import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../../context/AppContext';
import { AstralDivider } from '../layout/AstralDivider';
import {
  ArrowLeft,
  Download,
  Upload,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  History,
  Share2,
  User,
} from 'lucide-react';
import {
  buildBackup,
  encodeBackup,
  validateBackup,
  restoreAtomically,
  mergeBackup,
  readBackupOwner,
  loadRecoverySnapshot,
  ValidatedBackup,
} from '../../services/backupService';
import { deleteCorruptData, loadCorruptData } from '../../services/storage';
import { saveTextFile } from '../../utils/nativePlatform';
import { useOcTransfer } from '../../hooks/useOcTransfer';
import { dangerBtn, LabelAction, ListFrame, SectionLabel, Thumb } from '../common/PageKit';

export const BackupRestoreView: React.FC = () => {
  const { goBack, strings, reloadAllFromStorage, livesCollection } = useApp();
  const { exportOcs, importOcFile } = useOcTransfer();
  const [pickedIds, setPickedIds] = useState<string[]>([]);
  const lives = livesCollection.order.map((id) => livesCollection.lives[id]).filter(Boolean);
  const picked = lives.filter((life) => pickedIds.includes(life.id));
  const allPicked = picked.length === lives.length;

  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [jsonPasteInput, setJsonPasteInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  // Confirmation dialog state for destructive actions
  const [confirmModal, setConfirmModal] = useState<{
    type: 'restore_choice' | 'rollback_snapshot' | 'delete_corrupt';
    title: string;
    description: string;
    canMerge?: boolean;
  } | null>(null);
  const [pendingBackup, setPendingBackup] = useState<ValidatedBackup | null>(null);

  const [preRestoreSnapshot, setPreRestoreSnapshot] = useState<ValidatedBackup | null>(null);
  useEffect(() => {
    void loadRecoverySnapshot().then(setPreRestoreSnapshot);
  }, []);

  const [corruptData, setCorruptData] = useState(loadCorruptData);

  const handleExport = async () => {
    try {
      const backupObj = buildBackup(false);
      const jsonStr = encodeBackup(backupObj);

      const timestamp = new Date()
        .toISOString()
        .replace(/[:.]/g, '-')
        .slice(0, 19);

      // Trình duyệt: tải file về. APK Android: mở bảng Chia sẻ để lưu/gửi tệp
      // (WebView trong APK không hỗ trợ <a download>).
      const result = await saveTextFile(
        `lingervox-backup-${timestamp}.json`,
        jsonStr,
        'application/json'
      );

      if (result === 'cancelled') {
        setStatusMessage({
          type: 'error',
          text: strings.t('Đã huỷ lưu tệp.', 'Save cancelled.'),
        });
        return;
      }

      setStatusMessage({
        type: 'success',
        text:
          result === 'saved'
            ? strings.t('Đã lưu vào thư mục Documents.', 'Saved to Documents.')
            : result === 'shared'
              ? strings.t('Đã tạo tệp sao lưu.', 'Backup file created.')
              : strings.t('Đã tải về tệp sao lưu.', 'Backup downloaded.'),
      });
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: `${strings.t('Không tạo được tệp', 'Export failed')}: ${err?.message || ''}`,
      });
    }
  };

  /** Kiểm tra tệp rồi hỏi người dùng; chưa đụng tới dữ liệu trong máy. */
  const askRestore = (content: string) => {
    setStatusMessage(null);
    try {
      const backup = validateBackup(content);
      const { isMine, name } = readBackupOwner(backup);
      setPendingBackup(backup);
      setConfirmModal(
        isMine
          ? {
              type: 'restore_choice',
              canMerge: true,
              title: strings.t('Gộp hay thay thế?', 'Merge or replace?'),
              description: strings.t(
                'Gộp: giữ mọi thứ trong máy, thêm phần mới từ tệp. Nhân vật trùng mà khác nội dung thì giữ cả hai bản.\n\nThay thế: xoá dữ liệu trong máy, chỉ dùng dữ liệu trong tệp.\n\nĐiển tịch không thay đổi.',
                'Merge: keep everything on this device and add what is new in the file. If a character differs, both versions are kept.\n\nReplace: delete the data on this device and use only the file.\n\nRecords do not change.'
              ),
            }
          : {
              type: 'restore_choice',
              title: strings.t('Thay thế dữ liệu trong máy?', 'Replace the data on this device?'),
              description: strings.t(
                `Bản sao lưu này${name ? ` của “${name}”,` : ''} không thuộc ký giả đang ở máy này nên không gộp được.\n\nThay thế: xoá dữ liệu trong máy, chỉ dùng dữ liệu trong tệp. Điển tịch không thay đổi.\n\nNếu chỉ muốn nhận nhân vật, hãy dùng tệp OC.`,
                `This backup${name ? ` of “${name}”` : ''} does not belong to the scribe on this device, so it cannot be merged.\n\nReplace: delete the data on this device and use only the file. Records do not change.\n\nTo receive just a character, use an OC file.`
              ),
            }
      );
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: `${strings.t('Khôi phục thất bại', 'Restore failed')}: ${err?.message || ''}`,
      });
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => askRestore(reader.result as string);
    reader.onerror = () => {
      setStatusMessage({
        type: 'error',
        text: strings.t('Không đọc được tệp.', 'Could not read the file.'),
      });
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const executeRestore = async (mode: 'merge' | 'replace') => {
    if (!pendingBackup || isProcessing) return;
    setIsProcessing(true);
    setConfirmModal(null);
    try {
      if (mode === 'merge') await mergeBackup(pendingBackup, strings.t('từ tệp', 'from file'));
      else await restoreAtomically(pendingBackup);
      reloadAllFromStorage();

      setStatusMessage({
        type: 'success',
        text:
          mode === 'merge'
            ? strings.t('Đã gộp. Đang tải lại…', 'Merged. Reloading…')
            : strings.t('Đã thay thế. Đang tải lại…', 'Replaced. Reloading…'),
      });
      setJsonPasteInput('');
      setTimeout(() => {
        window.location.reload();
      }, 1200);
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text:
          err?.name === 'QuotaExceededError'
            ? strings.t(
                'Bộ nhớ của app không đủ chỗ. Dữ liệu trong máy vẫn như cũ.',
                'Not enough app storage. The data on this device is unchanged.'
              )
            : `${strings.t('Khôi phục thất bại', 'Restore failed')}: ${err?.message || ''}`,
      });
      setIsProcessing(false);
    }
  };

  const executeRollback = async () => {
    if (!preRestoreSnapshot || isProcessing) return;
    setIsProcessing(true);
    try {
      await restoreAtomically(preRestoreSnapshot);
      reloadAllFromStorage();
      setConfirmModal(null);
      setStatusMessage({
        type: 'success',
        text: strings.t('Đã hoàn tác. Đang tải lại…', 'Undone. Reloading…'),
      });
      setTimeout(() => {
        window.location.reload();
      }, 1000);
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: `${strings.t('Hoàn tác thất bại', 'Undo failed')}: ${err?.message || ''}`,
      });
      setConfirmModal(null);
      setIsProcessing(false);
    }
  };

  const sectionLabel =
    'text-sm text-[var(--color-ink-muted)] font-semibold mb-3';
  const secondaryBtn =
    'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-paper-sunken)] hover:border-[var(--color-hover-border)] hover:bg-[var(--color-hover-tint)] text-xs font-semibold text-[var(--color-ink)] transition-colors cursor-pointer disabled:opacity-50';
  const primaryBtn =
    'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg btn-milktea text-xs shadow-xs cursor-pointer';

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 animate-fade-in">
      <button
        onClick={goBack}
        className="tap-area inline-flex items-center gap-2 text-xs text-[var(--color-ink-secondary)] hover:text-[var(--color-astral)] transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{strings.t('Cài đặt', 'Settings')}</span>
      </button>
      <h1 className="mt-4 text-2xl sm:text-3xl font-reading font-semibold text-[var(--color-ink)]">
        {strings.t('Sao Lưu & Khôi Phục', 'Backup & Restore')}
      </h1>
      <AstralDivider verticalPadding="pt-2" />

      {statusMessage && (
        <div
          className={`mt-6 p-3.5 rounded-xl border flex items-center gap-3 text-xs font-medium ${
            statusMessage.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-800 dark:text-rose-300'
          }`}
        >
          {statusMessage.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* Sao lưu */}
      <section className="mt-8">
        <div className={sectionLabel}>{strings.t('Sao lưu', 'Backup')}</div>
        <div className="border-y border-[var(--color-border)] py-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <div className="text-sm font-reading font-semibold text-[var(--color-ink)]">
                {strings.t('Toàn bộ dữ liệu của bạn', 'All your data')}
              </div>
              <div className="text-[11px] text-[var(--color-ink-muted)]">
                {strings.t('Bản thảo · Nhân vật · Tàng thư · Tiến độ đọc · Danh tính', 'Scripts · Lives · Bookshelf · Progress · Identity')}
              </div>
              <div className="text-[11px] text-[var(--color-ink-muted)]">
                {strings.t('Giữ riêng cho bạn. Muốn gửi nhân vật, hãy xuất tệp OC ở mục Nhân vật (OC).', 'Keep it private. To send characters, export an OC file under Characters (OC).')}
              </div>
            </div>
            <button onClick={handleExport} className={`${primaryBtn} ml-auto`}>
              <Download className="w-3.5 h-3.5" />
              <span>{strings.t('Tải về', 'Download')}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Khôi phục */}
      <section className="mt-8">
        <div className={sectionLabel}>{strings.t('Khôi phục', 'Restore')}</div>
        <div className="border-y border-[var(--color-border)] py-4 space-y-3">
          <textarea
            rows={3}
            value={jsonPasteInput}
            onChange={(e) => setJsonPasteInput(e.target.value)}
            placeholder={strings.t('Dán nội dung tệp sao lưu…', 'Paste backup content…')}
            className="w-full p-3 rounded-lg bg-[var(--color-paper-sunken)] border border-[var(--color-border)] text-xs font-mono text-[var(--color-ink)] placeholder-[var(--color-ink-muted)] focus:outline-none focus:border-[var(--color-hover-border)] resize-y"
          />
          <div className="flex items-center justify-end gap-2 flex-wrap">
            <label className={`${secondaryBtn} ${isProcessing ? 'opacity-50 pointer-events-none' : ''}`}>
              <Upload className="w-3.5 h-3.5" />
              <span>{isProcessing ? strings.t('Đang xử lý…', 'Processing…') : strings.t('Chọn tệp', 'Choose file')}</span>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleFileSelect}
                disabled={isProcessing}
                className="hidden"
              />
            </label>
            <button
              onClick={() => askRestore(jsonPasteInput)}
              disabled={isProcessing || !jsonPasteInput.trim()}
              className={primaryBtn}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{strings.t('Khôi phục', 'Restore')}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Nhân vật (OC) */}
      <section className="mt-8">
        <SectionLabel
          right={
            lives.length > 1 && (
              <LabelAction onClick={() => setPickedIds(allPicked ? [] : lives.map((life) => life.id))}>
                {allPicked ? strings.t('Bỏ chọn', 'Clear') : strings.t('Chọn tất cả', 'Select all')}
              </LabelAction>
            )
          }
        >
          {strings.t('Nhân vật (OC)', 'Characters (OC)')}
        </SectionLabel>
        {lives.length === 0 ? (
          <div className="border-t border-[var(--color-border)] py-4 text-xs text-center font-reading text-[var(--color-ink-muted)]">
            {strings.t('Chưa có nhân vật.', 'No lives yet.')}
          </div>
        ) : (
          <ListFrame className="max-h-80 overflow-y-auto">
            {lives.map((life) => {
              const eventsCount = (life.events || []).length;
              const meta = [
                life.gender,
                life.age ? strings.t(`${life.age} tuổi`, `${life.age} years old`) : '',
                life.occupation,
                eventsCount ? strings.t(`${eventsCount} sự kiện`, `${eventsCount} events`) : '',
              ]
                .filter(Boolean)
                .join(' · ');
              return (
                <label
                  key={life.id}
                  className="px-3 py-2.5 flex items-center gap-3 hover:bg-[var(--color-hover-bg)] transition-colors cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={pickedIds.includes(life.id)}
                    onChange={(e) =>
                      setPickedIds((ids) =>
                        e.target.checked ? [...ids, life.id] : ids.filter((id) => id !== life.id)
                      )
                    }
                    className="w-4 h-4 shrink-0 accent-[var(--color-astral)] cursor-pointer"
                  />
                  <Thumb size="sm" src={life.featuredImage || life.images?.[0]} contain fallback={<User className="w-4 h-4" />} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-reading font-semibold text-[var(--color-ink)] truncate">
                      {life.name || strings.t('Chưa đặt tên', 'Unnamed')}
                    </span>
                    {meta && <span className="block text-[11px] text-[var(--color-ink-muted)] truncate">{meta}</span>}
                  </span>
                </label>
              );
            })}
          </ListFrame>
        )}
        <div className="pt-3 pb-4 border-b border-[var(--color-border)] flex items-center justify-end gap-2 flex-wrap">
          <label className={`${secondaryBtn} ${isProcessing ? 'opacity-50 pointer-events-none' : ''}`}>
            <Upload className="w-3.5 h-3.5" />
            <span>{strings.t('Nhập OC', 'Import OC')}</span>
            <input
              type="file"
              accept=".json,application/json"
              onChange={(e) => void importOcFile(e)}
              disabled={isProcessing}
              className="hidden"
            />
          </label>
          <button
            onClick={() => void exportOcs(picked)}
            disabled={picked.length === 0}
            className={`${primaryBtn} disabled:opacity-50 disabled:pointer-events-none`}
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>
              {strings.t('Xuất OC', 'Export OC')}
              {picked.length > 0 && ` (${picked.length})`}
            </span>
          </button>
        </div>
      </section>

      {/* Hoàn tác lần khôi phục gần nhất */}
      {preRestoreSnapshot && (
        <section className="mt-8">
          <div className={sectionLabel}>{strings.t('Hoàn tác', 'Undo')}</div>
          <div className="border-y border-[var(--color-border)] py-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <div className="text-sm font-reading font-semibold text-[var(--color-ink)]">
                  {strings.t('Trước lần khôi phục gần nhất', 'Before the last restore')}
                </div>
                <div className="text-[11px] font-mono text-[var(--color-ink-muted)]">
                  {new Date(preRestoreSnapshot.preview.createdAt).toLocaleString()}
                </div>
              </div>
              <button
                onClick={() =>
                  setConfirmModal({
                    type: 'rollback_snapshot',
                    title: strings.t('Hoàn tác khôi phục?', 'Undo restore?'),
                    description: strings.t(
                      'Dữ liệu quay về thời điểm trước lần khôi phục gần nhất.',
                      'Your data returns to how it was before the last restore.'
                    ),
                  })
                }
                className={`${secondaryBtn} ml-auto`}
              >
                <History className="w-3.5 h-3.5" />
                <span>{strings.t('Hoàn tác', 'Undo')}</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Dữ liệu hỏng được giữ lại */}
      {Object.keys(corruptData).length > 0 && (
        <section className="mt-8">
          <div className={sectionLabel}>{strings.t('Dữ liệu hỏng', 'Damaged data')}</div>
          <div className="border-y border-[var(--color-border)] py-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="text-sm font-reading text-[var(--color-ink)]">
                {strings.t('App không đọc được phần này nên giữ lại bản gốc.', 'The app could not read this, so the original is kept.')}
              </div>
              <div className="flex items-center gap-2 ml-auto">
                <button
                  onClick={() =>
                    void saveTextFile(
                      'lingervox-du-lieu-hong.json',
                      JSON.stringify(corruptData, null, 2),
                      'application/json'
                    ).catch((err) =>
                      setStatusMessage({
                        type: 'error',
                        text: `${strings.t('Không tạo được tệp', 'Export failed')}: ${err?.message || ''}`,
                      })
                    )
                  }
                  className={secondaryBtn}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{strings.t('Lưu bản gốc', 'Save original')}</span>
                </button>
                <button
                  onClick={() =>
                    setConfirmModal({
                      type: 'delete_corrupt',
                      title: strings.t('Xoá dữ liệu hỏng?', 'Delete damaged data?'),
                      description: strings.t(
                        'Không lấy lại được. Hãy lưu bản gốc trước nếu còn muốn cứu.',
                        'This cannot be undone. Save the original first if you may want to recover it.'
                      ),
                    })
                  }
                  className={secondaryBtn}
                >
                  {strings.t('Xoá', 'Delete')}
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {confirmModal && createPortal(
        <div
          onClick={() => setConfirmModal(null)}
          className="fixed inset-0 z-[9999] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm p-5 space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-paper)] shadow-2xl"
          >
            <h3 className="font-reading font-bold text-base text-[var(--color-ink)]">{confirmModal.title}</h3>
            <p className="text-xs text-[var(--color-ink-secondary)] font-reading whitespace-pre-line leading-relaxed">{confirmModal.description}</p>
            <div className="flex items-center justify-end gap-2">
              <button onClick={() => setConfirmModal(null)} className={secondaryBtn}>
                {strings.t('Huỷ', 'Cancel')}
              </button>
              {confirmModal.type === 'restore_choice' && (
                <>
                  <button onClick={() => void executeRestore('replace')} className={dangerBtn}>
                    {strings.t('Thay thế', 'Replace')}
                  </button>
                  {confirmModal.canMerge && (
                    <button onClick={() => void executeRestore('merge')} className={primaryBtn}>
                      {strings.t('Gộp', 'Merge')}
                    </button>
                  )}
                </>
              )}
              {confirmModal.type === 'delete_corrupt' && (
                <button
                  onClick={() => {
                    deleteCorruptData();
                    setCorruptData({});
                    setConfirmModal(null);
                  }}
                  className={primaryBtn}
                >
                  {strings.t('Xoá hẳn', 'Delete')}
                </button>
              )}
              {confirmModal.type === 'rollback_snapshot' && (
                <button onClick={executeRollback} className={primaryBtn}>
                  <History className="w-3.5 h-3.5" />
                  <span>{strings.t('Hoàn tác', 'Undo')}</span>
                </button>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

export default BackupRestoreView;
