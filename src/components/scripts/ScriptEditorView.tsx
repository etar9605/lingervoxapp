import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../../context/AppContext';
import {
  ArrowLeft,
  History,
  GitBranch,
  Edit,
  Network,
  Sparkles,
  Trash2,
  X,
  BookOpen,
  User,
} from 'lucide-react';
import { AstralDivider } from '../layout/AstralDivider';
import {
  ListFrame,
  EmptyNote,
  SheetDialog,
  ConfirmDialog,
  primaryBtn,
  secondaryBtn,
  dangerBtn,
  iconBtn,
  iconBtnDanger,
} from '../common/PageKit';

interface ScriptEditorViewProps {
  initialSearchQuery?: string;
}

export const ScriptEditorView: React.FC<ScriptEditorViewProps> = ({ initialSearchQuery }) => {
  const {
    strings,
    goBack,
    navigate,
    scriptDraft,
    scriptVersions,
    updateScriptTitle,
    updateScriptBody,
    deleteScriptDraft,
    confirmScriptLink,
    removeScriptLink,
    ignoreScriptTerm,
    createScriptVersion,
    restoreScriptVersion,
    clearScriptVersions,
    detectedTerms,
    candidatesForTerm,
    showToast,
  } = useApp();

  const [mode, setMode] = useState<'writing' | 'structure'>('writing');
  const [showVersionHistoryModal, setShowVersionHistoryModal] = useState(false);
  const [confirmingClearHistory, setConfirmingClearHistory] = useState(false);
  const [showDeleteScriptModal, setShowDeleteScriptModal] = useState(false);
  const [activeCandidateReviewTerm, setActiveCandidateReviewTerm] = useState<string | null>(null);

  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const bodyTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Auto-fit textarea height to its content so there is no excessive blank space
  const adjustTextareaHeight = useCallback(() => {
    const el = bodyTextareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextHeight = Math.max(el.scrollHeight, 140);
    el.style.height = `${nextHeight}px`;
  }, []);

  useEffect(() => {
    if (mode === 'writing') {
      adjustTextareaHeight();
    }
  }, [scriptDraft.body, mode, adjustTextareaHeight]);

  useEffect(() => {
    window.addEventListener('resize', adjustTextareaHeight);
    return () => window.removeEventListener('resize', adjustTextareaHeight);
  }, [adjustTextareaHeight]);

  // Jump to initial query if provided
  useEffect(() => {
    if (initialSearchQuery && bodyTextareaRef.current) {
      const idx = scriptDraft.body.toLowerCase().indexOf(initialSearchQuery.toLowerCase());
      if (idx >= 0) {
        bodyTextareaRef.current.focus();
        bodyTextareaRef.current.setSelectionRange(idx, idx + initialSearchQuery.length);
      }
    }
  }, [initialSearchQuery]);

  const handleCreateVersion = () => {
    createScriptVersion();
    showToast(strings.versionCreated);
  };

  const handleConfirmClearHistory = () => {
    clearScriptVersions();
    setConfirmingClearHistory(false);
    showToast(strings.versionHistoryCleared);
  };

  const handleConfirmDeleteScript = () => {
    deleteScriptDraft();
    setShowDeleteScriptModal(false);
    showToast(strings.t('Đã xóa bản thảo', 'Script deleted'));
    goBack();
  };

  const formatSavedTime = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  const openLinkTarget = (type: string, id: string) => {
    if (type === 'officialRecord') navigate('records', 'records/reader', { recordId: id });
    else navigate('scripts', 'scripts/life-profile', { lifeId: id });
  };

  const linkTypeLabel = (type: string) =>
    type === 'officialRecord' ? strings.t('Điển tịch', 'Record') : strings.t('Nhân vật', 'Life');

  const segBtn = (active: boolean) =>
    `flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer border ${
      active
        ? 'grimoire-toggle-active'
        : 'border-transparent text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
    }`;

  return (
    <div className="max-w-3xl mx-auto px-5 pt-6 pb-16 md:pb-10 animate-fade-in">
      {/* Thanh trên */}
      <div className="flex items-center justify-between gap-2">
        <button
          onClick={goBack}
          className="tap-area inline-flex items-center gap-2 text-xs text-[var(--color-ink-secondary)] hover:text-[var(--color-astral)] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{strings.scripts}</span>
        </button>
        <div className="flex items-center gap-0.5">
          <button onClick={handleCreateVersion} title={strings.createVersion} className={iconBtn}>
            <GitBranch className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              setConfirmingClearHistory(false);
              setShowVersionHistoryModal(true);
            }}
            title={strings.versionHistory}
            className={iconBtn}
          >
            <History className="w-4 h-4" />
          </button>
          <button
            onClick={() => setShowDeleteScriptModal(true)}
            title={strings.t('Xoá bản thảo', 'Delete script')}
            className={iconBtnDanger}
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Chế độ */}
      <div className="mt-4 flex p-1 gap-1 rounded-xl bg-[var(--color-paper-sunken)] border border-[var(--color-border)] max-w-xs">
        <button onClick={() => setMode('writing')} className={segBtn(mode === 'writing')}>
          <Edit className="w-3.5 h-3.5" />
          <span>{strings.t('Viết', 'Write')}</span>
        </button>
        <button onClick={() => setMode('structure')} className={segBtn(mode === 'structure')}>
          <Network className="w-3.5 h-3.5" />
          <span>
            {strings.t('Liên kết', 'Links')}
            {scriptDraft.confirmedLinks.length > 0 ? ` · ${scriptDraft.confirmedLinks.length}` : ''}
          </span>
        </button>
      </div>
      <AstralDivider verticalPadding="pt-3" />

      {mode === 'writing' ? (
        <div className="mt-4 space-y-2">
          <input
            ref={titleInputRef}
            type="text"
            value={scriptDraft.title}
            onChange={(e) => updateScriptTitle(e.target.value)}
            placeholder={strings.untitledScript}
            className="w-full font-reading text-3xl sm:text-4xl font-semibold bg-transparent text-[var(--color-ink)] placeholder-[var(--color-ink-muted)] border-none outline-none"
          />
          <div className="text-[11px] text-[var(--color-ink-muted)]">
            {strings.savedAt(formatSavedTime(scriptDraft.savedAt))}
          </div>
          <textarea
            ref={bodyTextareaRef}
            value={scriptDraft.body}
            onChange={(e) => {
              updateScriptBody(e.target.value);
              adjustTextareaHeight();
            }}
            placeholder={strings.writeYourStory}
            rows={4}
            className="w-full pt-2 font-reading text-lg sm:text-xl leading-[1.85] bg-transparent text-[var(--color-ink)] placeholder-[var(--color-ink-muted)] border-none outline-none resize-none overflow-hidden block"
          />
        </div>
      ) : (
        <div className="mt-6">
          {scriptDraft.confirmedLinks.length === 0 ? (
            <EmptyNote>{strings.t('Chưa có liên kết.', 'No links yet.')}</EmptyNote>
          ) : (
            <ListFrame>
              {scriptDraft.confirmedLinks.map((link, idx) => (
                <div
                  key={idx}
                  className="group px-3 py-3 flex items-center gap-3 hover:bg-[var(--color-hover-bg)] transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => openLinkTarget(link.target.type, link.target.id)}
                    className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer"
                  >
                    {link.target.type === 'officialRecord' ? (
                      <BookOpen className="w-4 h-4 text-[var(--color-astral)] shrink-0" />
                    ) : (
                      <User className="w-4 h-4 text-[var(--color-astral)] shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="font-reading font-semibold text-sm text-[var(--color-ink)] group-hover:text-[var(--color-astral)] truncate">
                        {link.target.label}
                      </div>
                      <div className="text-[11px] text-[var(--color-ink-muted)] truncate">
                        {linkTypeLabel(link.target.type)} · “{link.surfaceText}”
                      </div>
                    </div>
                  </button>
                  <button
                    onClick={() => removeScriptLink(link.surfaceText)}
                    title={strings.removeLink}
                    className={iconBtnDanger}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </ListFrame>
          )}
        </div>
      )}

      {/* Gợi ý liên kết khi đang viết */}
      {mode === 'writing' &&
        detectedTerms.length > 0 &&
        createPortal(
          <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-[9980] max-w-md w-[92%] pl-4 pr-2 py-2 rounded-2xl border border-[var(--color-border-strong)] bg-[var(--color-paper-raised)]/95 backdrop-blur-md shadow-xl flex items-center gap-2 animate-fade-in">
            <Sparkles className="w-4 h-4 text-[var(--color-astral)] shrink-0" />
            <div className="flex-1 min-w-0 text-xs text-[var(--color-ink)] truncate">
              “{detectedTerms[0]}”
              <span className="text-[var(--color-ink-muted)]">
                {' '}· {strings.possibleLinks(candidatesForTerm(detectedTerms[0]).length)}
              </span>
            </div>
            <button
              onClick={() => ignoreScriptTerm(detectedTerms[0])}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] cursor-pointer"
            >
              {strings.ignore}
            </button>
            <button onClick={() => setActiveCandidateReviewTerm(detectedTerms[0])} className={primaryBtn}>
              {strings.t('Liên kết', 'Link')}
            </button>
          </div>,
          document.body
        )}

      {/* Chọn đích liên kết */}
      {activeCandidateReviewTerm && (
        <SheetDialog title={`“${activeCandidateReviewTerm}”`} onClose={() => setActiveCandidateReviewTerm(null)}>
          <div className="divide-y divide-[var(--color-border)]">
            {candidatesForTerm(activeCandidateReviewTerm).map((candidate) => (
              <button
                key={`${candidate.type}_${candidate.id}`}
                type="button"
                onClick={() => {
                  confirmScriptLink(activeCandidateReviewTerm, candidate);
                  setActiveCandidateReviewTerm(null);
                  showToast(strings.t('Đã liên kết', 'Linked'));
                }}
                className="group w-full px-5 py-3 flex items-center gap-3 text-left hover:bg-[var(--color-hover-bg)] transition-colors cursor-pointer"
              >
                {candidate.type === 'officialRecord' ? (
                  <BookOpen className="w-4 h-4 text-[var(--color-astral)] shrink-0" />
                ) : (
                  <User className="w-4 h-4 text-[var(--color-astral)] shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="font-reading font-semibold text-sm text-[var(--color-ink)] group-hover:text-[var(--color-astral)] truncate">
                    {candidate.label}
                  </div>
                  <div className="text-[11px] text-[var(--color-ink-muted)] truncate">
                    {[linkTypeLabel(candidate.type), candidate.subtitle].filter(Boolean).join(' · ')}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </SheetDialog>
      )}

      {/* Lịch sử phiên bản */}
      {showVersionHistoryModal && (
        <SheetDialog
          wide
          title={strings.versionHistory}
          onClose={() => setShowVersionHistoryModal(false)}
          headerRight={
            scriptVersions.length > 0 &&
            !confirmingClearHistory && (
              <button
                onClick={() => setConfirmingClearHistory(true)}
                className="text-xs text-rose-500 hover:underline cursor-pointer"
              >
                {strings.t('Xoá hết', 'Clear')}
              </button>
            )
          }
        >
          {confirmingClearHistory && (
            <div className="px-5 py-3 bg-rose-500/10 border-b border-rose-500/25 flex items-center justify-between gap-3">
              <span className="text-xs text-[var(--color-ink)]">
                {strings.t('Xoá toàn bộ phiên bản?', 'Clear all versions?')}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button type="button" onClick={() => setConfirmingClearHistory(false)} className={secondaryBtn}>
                  {strings.cancel}
                </button>
                <button type="button" onClick={handleConfirmClearHistory} className={dangerBtn}>
                  {strings.delete}
                </button>
              </div>
            </div>
          )}
          {scriptVersions.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--color-ink-muted)]">
              {strings.t('Chưa có phiên bản nào.', 'No versions yet.')}
            </div>
          ) : (
            <div className="divide-y divide-[var(--color-border)]">
              {scriptVersions.map((v) => (
                <div key={v.id} className="px-5 py-3 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="font-reading font-semibold text-sm text-[var(--color-ink)] truncate">
                      {v.title || strings.untitledScript}
                    </div>
                    <div className="text-[11px] text-[var(--color-ink-muted)] truncate">
                      {new Date(v.createdAt).toLocaleString()}
                      {v.confirmedLinks.length > 0
                        ? ` · ${strings.t(`${v.confirmedLinks.length} liên kết`, `${v.confirmedLinks.length} links`)}`
                        : ''}
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      restoreScriptVersion(v);
                      setShowVersionHistoryModal(false);
                      showToast(strings.t('Đã khôi phục phiên bản', 'Version restored'));
                    }}
                    className={secondaryBtn}
                  >
                    {strings.restore}
                  </button>
                </div>
              ))}
            </div>
          )}
        </SheetDialog>
      )}

      {showDeleteScriptModal && (
        <ConfirmDialog
          title={strings.t(
            `Xoá “${scriptDraft.title.trim() || strings.untitledScript}”?`,
            `Delete “${scriptDraft.title.trim() || strings.untitledScript}”?`
          )}
          description={strings.t('Xoá cả lịch sử phiên bản. Nhân vật và Điển tịch không bị ảnh hưởng.', 'Version history is removed too. Lives and Records are kept.')}
          confirmLabel={strings.delete}
          cancelLabel={strings.cancel}
          onCancel={() => setShowDeleteScriptModal(false)}
          onConfirm={handleConfirmDeleteScript}
        />
      )}
    </div>
  );
};
