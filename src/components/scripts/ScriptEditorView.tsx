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
  ExternalLink,
} from 'lucide-react';
import { AstralDivider } from '../layout/AstralDivider';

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

  return (
    <div className="max-w-3xl mx-auto px-5 pt-4 pb-16 md:pb-10">
      {/* Top action bar */}
      <div className="mb-4">
        <div className="flex items-center justify-between py-2">
          <div className="flex items-center space-x-2">
            <button
              onClick={goBack}
              aria-label={strings.scripts}
              className="p-1.5 rounded-lg text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-paper-raised)] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <span className="text-xs uppercase tracking-[0.2em] text-[var(--color-ink-muted)] font-semibold">
              {mode === 'writing' ? strings.writingMode : strings.structureMode}
            </span>
          </div>

          <div className="flex items-center space-x-1">
            <button
              onClick={handleCreateVersion}
              title={strings.createVersion}
              className="p-2 rounded-lg text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-paper-raised)] transition-colors cursor-pointer"
            >
              <GitBranch className="w-5 h-5" />
            </button>
            <button
              onClick={() => {
                setConfirmingClearHistory(false);
                setShowVersionHistoryModal(true);
              }}
              title={strings.versionHistory}
              className="p-2 rounded-lg text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-paper-raised)] transition-colors cursor-pointer"
            >
              <History className="w-5 h-5" />
            </button>
            <button
              onClick={() => setShowDeleteScriptModal(true)}
              title={strings.t('Xóa bản thảo', 'Delete script')}
              className="p-2 rounded-lg text-[var(--color-ink-secondary)] hover:text-red-500 hover:bg-[var(--color-paper-raised)] transition-colors cursor-pointer"
            >
              <Trash2 className="w-5 h-5" />
            </button>
          </div>
        </div>
        <AstralDivider verticalPadding="pt-1" />
      </div>

      {/* Segmented Mode Toggle */}
      <div className="flex p-1 rounded-xl bg-[var(--color-paper-sunken)] border border-[var(--color-border)] mb-5 max-w-xs mx-auto">
        <button
          onClick={() => setMode('writing')}
          className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold uppercase tracking-wider transition-colors flex items-center justify-center space-x-1.5 cursor-pointer ${
            mode === 'writing'
              ? 'bg-[var(--color-paper-raised)] text-[var(--color-ink)] shadow-xs'
              : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
          }`}
        >
          <Edit className="w-4 h-4" />
          <span>{strings.writingMode}</span>
        </button>
        <button
          onClick={() => setMode('structure')}
          className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold uppercase tracking-wider transition-colors flex items-center justify-center space-x-1.5 cursor-pointer ${
            mode === 'structure'
              ? 'bg-[var(--color-paper-raised)] text-[var(--color-ink)] shadow-xs'
              : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
          }`}
        >
          <Network className="w-4 h-4" />
          <span>{strings.structureMode}</span>
        </button>
      </div>

      {mode === 'writing' ? (
        <div className="space-y-3">
          {/* Title Input */}
          <input
            ref={titleInputRef}
            type="text"
            value={scriptDraft.title}
            onChange={(e) => updateScriptTitle(e.target.value)}
            placeholder={strings.untitledScript}
            className="w-full font-reading text-3xl sm:text-4xl font-semibold bg-transparent text-[var(--color-ink)] placeholder-[var(--color-ink-muted)] border-none outline-none"
          />

          {/* Saved Status */}
          <div className="text-xs text-[var(--color-ink-muted)]">
            {strings.savedAt(formatSavedTime(scriptDraft.savedAt))}
          </div>

          {/* Body Textarea — Auto-fitting height to content */}
          <textarea
            ref={bodyTextareaRef}
            value={scriptDraft.body}
            onChange={(e) => {
              updateScriptBody(e.target.value);
              adjustTextareaHeight();
            }}
            placeholder={strings.writeYourStory}
            rows={4}
            className="w-full font-reading text-lg sm:text-xl leading-[1.85] bg-transparent text-[var(--color-ink)] placeholder-[var(--color-ink-muted)] border-none outline-none resize-none overflow-hidden block"
          />
        </div>
      ) : (
        <div className="space-y-6">
          <div className="text-xs uppercase tracking-[0.2em] text-[var(--color-ink-muted)] font-semibold">
            {strings.linkedContent}
          </div>

          {scriptDraft.confirmedLinks.length === 0 ? (
            <div className="p-8 rounded-2xl border border-[var(--color-border)] bg-[var(--color-paper-raised)] text-center text-sm text-[var(--color-ink-muted)]">
              {strings.noLinkedContent}
            </div>
          ) : (
            <div className="space-y-3">
              {scriptDraft.confirmedLinks.map((link, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-paper-raised)] flex items-center justify-between"
                >
                  <div
                    onClick={() => {
                      if (link.target.type === 'officialRecord') {
                        navigate('records', 'records/reader', { recordId: link.target.id });
                      } else {
                        navigate('scripts', 'scripts/life-profile', { lifeId: link.target.id });
                      }
                    }}
                    className="flex-1 cursor-pointer pr-3"
                  >
                    <div className="text-xs font-semibold uppercase tracking-wider text-[var(--color-astral-soft)]">
                      {link.target.type === 'officialRecord' ? 'Official Record' : 'Your Life'} · “
                      {link.surfaceText}”
                    </div>
                    <div className="font-reading text-xl font-semibold text-[var(--color-ink)] mt-0.5">
                      {link.target.label}
                    </div>
                    <div className="text-xs text-[var(--color-ink-muted)] mt-0.5">
                      {link.target.subtitle}
                    </div>
                  </div>

                  <div className="flex items-center space-x-1">
                    <button
                      onClick={() => removeScriptLink(link.surfaceText)}
                      title={strings.removeLink}
                      className="p-2 rounded-lg text-[var(--color-ink-muted)] hover:text-red-500 hover:bg-[var(--color-paper-sunken)] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => {
                        if (link.target.type === 'officialRecord') {
                          navigate('records', 'records/reader', { recordId: link.target.id });
                        } else {
                          navigate('scripts', 'scripts/life-profile', { lifeId: link.target.id });
                        }
                      }}
                      title={strings.openRecord}
                      className="p-2 rounded-lg text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-paper-sunken)] transition-colors cursor-pointer"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Detected Term suggestion notification — Rendered via Portal so it stays visible on screen regardless of scroll */}
      {mode === 'writing' &&
        detectedTerms.length > 0 &&
        createPortal(
          <div className="fixed bottom-16 md:bottom-6 left-1/2 -translate-x-1/2 z-[9980] max-w-md w-[92%] p-3.5 rounded-2xl border border-[var(--color-astral)]/50 bg-[var(--color-paper-raised)]/95 backdrop-blur-md shadow-xl flex items-center justify-between animate-fade-in">
            <div className="flex items-center space-x-2.5 truncate mr-2">
              <Sparkles className="w-4 h-4 text-[var(--color-astral)] shrink-0" />
              <div className="truncate">
                <span className="text-xs text-[var(--color-ink)] font-semibold truncate block">
                  {strings.linkRecognized(detectedTerms[0])}
                </span>
                <span className="text-[11px] text-[var(--color-ink-muted)]">
                  {strings.possibleLinks(candidatesForTerm(detectedTerms[0]).length)}
                </span>
              </div>
            </div>
            <div className="flex items-center space-x-1.5 shrink-0">
              <button
                onClick={() => ignoreScriptTerm(detectedTerms[0])}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] cursor-pointer"
              >
                {strings.ignore}
              </button>
              <button
                onClick={() => setActiveCandidateReviewTerm(detectedTerms[0])}
                className="px-3 py-1 rounded-lg text-xs font-semibold bg-[var(--color-astral)] text-white hover:bg-[var(--color-astral-soft)] transition-colors cursor-pointer"
              >
                {strings.review}
              </button>
            </div>
          </div>,
          document.body
        )}

      {/* Candidate Selection Modal — Centered on viewport via Portal */}
      {activeCandidateReviewTerm &&
        createPortal(
          <div
            onClick={() => setActiveCandidateReviewTerm(null)}
            className="fixed inset-0 z-[9990] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md max-h-[80vh] bg-[var(--color-paper-raised)] rounded-2xl border border-[var(--color-border)] shadow-2xl overflow-hidden flex flex-col"
            >
              <div className="px-5 py-4 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-ink-muted)]">
                  {strings.t('Chọn liên kết khả dĩ', 'Select link target')} · “
                  {activeCandidateReviewTerm}”
                </span>
                <button
                  onClick={() => setActiveCandidateReviewTerm(null)}
                  className="p-1 rounded-lg text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <AstralDivider verticalPadding="py-0" className="px-5" />
              <div className="overflow-y-auto p-3 space-y-2">
                {candidatesForTerm(activeCandidateReviewTerm).map((candidate) => (
                  <div
                    key={`${candidate.type}_${candidate.id}`}
                    onClick={() => {
                      confirmScriptLink(activeCandidateReviewTerm, candidate);
                      setActiveCandidateReviewTerm(null);
                      showToast(strings.t('Đã tạo liên kết', 'Link created'));
                    }}
                    className="p-3.5 rounded-xl border border-[var(--color-border)] hover:border-[var(--color-astral)] bg-[var(--color-paper)] transition-colors cursor-pointer"
                  >
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-astral-soft)]">
                      {candidate.type === 'officialRecord' ? 'Official Record' : 'Your Life'}
                    </div>
                    <div className="font-reading text-lg font-semibold text-[var(--color-ink)] mt-0.5">
                      {candidate.label}
                    </div>
                    <div className="text-xs text-[var(--color-ink-muted)] mt-0.5">
                      {candidate.subtitle}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Version History Modal — Centered on viewport via Portal regardless of scroll */}
      {showVersionHistoryModal &&
        createPortal(
          <div
            onClick={() => setShowVersionHistoryModal(false)}
            className="fixed inset-0 z-[9990] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg max-h-[80vh] bg-[var(--color-paper-raised)] rounded-2xl border border-[var(--color-border)] shadow-2xl overflow-hidden flex flex-col"
            >
              <div className="px-5 py-4 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-ink-muted)]">
                  {strings.versionHistory}
                </span>
                <div className="flex items-center space-x-2">
                  {scriptVersions.length > 0 && !confirmingClearHistory && (
                    <button
                      onClick={() => setConfirmingClearHistory(true)}
                      className="text-xs text-red-500 hover:underline cursor-pointer"
                    >
                      {strings.clearVersionHistory}
                    </button>
                  )}
                  <button
                    onClick={() => setShowVersionHistoryModal(false)}
                    className="p-1 rounded-lg text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>
              <AstralDivider verticalPadding="py-0" className="px-5" />

              {confirmingClearHistory && (
                <div className="mx-4 mt-3 p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center justify-between gap-3">
                  <span className="text-xs text-[var(--color-ink)] font-reading">
                    {strings.clearVersionHistoryExplanation}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setConfirmingClearHistory(false)}
                      className="px-2.5 py-1 rounded-lg text-xs font-semibold border border-[var(--color-border)] bg-[var(--color-paper)] text-[var(--color-ink-secondary)] cursor-pointer"
                    >
                      {strings.cancel}
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmClearHistory}
                      className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-red-600 text-white hover:bg-red-700 cursor-pointer"
                    >
                      {strings.delete}
                    </button>
                  </div>
                </div>
              )}

              <div className="overflow-y-auto p-4 space-y-3">
                {scriptVersions.length === 0 ? (
                  <div className="py-8 text-center text-sm text-[var(--color-ink-muted)]">
                    {strings.noVersionsYet}
                  </div>
                ) : (
                  scriptVersions.map((v) => (
                    <div
                      key={v.id}
                      className="p-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-paper)] flex items-start justify-between"
                    >
                      <div className="flex-1 pr-3">
                        <div className="font-reading text-lg font-semibold text-[var(--color-ink)]">
                          {v.title || strings.untitledScript}
                        </div>
                        <div className="text-xs text-[var(--color-ink-muted)] mt-1 line-clamp-2">
                          {v.body}
                        </div>
                        <div className="text-[11px] text-[var(--color-astral)] mt-2">
                          {new Date(v.createdAt).toLocaleString()} · {v.confirmedLinks.length} links
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          restoreScriptVersion(v);
                          setShowVersionHistoryModal(false);
                          showToast(strings.t('Đã khôi phục phiên bản', 'Version restored'));
                        }}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-[var(--color-border-strong)] hover:border-[var(--color-astral)] text-[var(--color-ink)] cursor-pointer shrink-0"
                      >
                        {strings.restore}
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Delete Script Confirmation Modal */}
      {showDeleteScriptModal &&
        createPortal(
          <div
            onClick={() => setShowDeleteScriptModal(false)}
            className="fixed inset-0 z-[9990] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 cursor-pointer"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-[var(--color-paper-raised)] rounded-2xl border border-[var(--color-border)] shadow-2xl p-6 space-y-4 cursor-default animate-fade-in"
            >
              <div className="flex items-start space-x-3.5">
                <div className="p-2.5 rounded-xl bg-red-500/10 text-red-600 dark:text-red-400 shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <h3 className="text-base font-bold text-[var(--color-ink)]">
                    {strings.t(
                      `Xóa bản thảo “${scriptDraft.title.trim() || strings.untitledScript}”?`,
                      `Delete script “${scriptDraft.title.trim() || strings.untitledScript}”?`
                    )}
                  </h3>
                  <p className="text-xs text-[var(--color-ink-secondary)] mt-2 leading-relaxed">
                    {strings.t(
                      'Thao tác này sẽ xóa toàn bộ nội dung bản thảo hiện tại và lịch sử phiên bản của nó. Các Nhân vật và Điển tịch được liên kết sẽ không bị ảnh hưởng.',
                      'This will delete the current script draft and its version history. Linked Lives and Records will not be affected.'
                    )}
                  </p>
                </div>
              </div>

              <div>
                <AstralDivider verticalPadding="pb-2" />
                <div className="flex items-center justify-end space-x-2">
                  <button
                    type="button"
                    onClick={() => setShowDeleteScriptModal(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-[var(--color-ink-secondary)] hover:bg-[var(--color-paper-sunken)] transition-colors cursor-pointer"
                  >
                    {strings.cancel}
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmDeleteScript}
                    className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors cursor-pointer shadow-xs"
                  >
                    {strings.delete}
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
