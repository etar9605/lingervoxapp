import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../../context/AppContext';
import { UserPlus, Edit3, ArrowRight, Trash2 } from 'lucide-react';
import { AstralDivider } from '../layout/AstralDivider';

export const ScriptsIndexView: React.FC = () => {
  const {
    strings,
    navigate,
    livesCollection,
    createLife,
    scriptDraft,
    deleteScriptDraft,
    showToast,
  } = useApp();

  const [showDeleteScriptModal, setShowDeleteScriptModal] = useState(false);

  const lives = livesCollection.order
    .map((id) => livesCollection.lives[id])
    .filter(Boolean);

  const hasDraft = scriptDraft.title.trim().length > 0 || scriptDraft.body.trim().length > 0;
  const draftPreview = scriptDraft.body.replace(/\s+/g, ' ').trim();
  const compactDraft =
    draftPreview.length > 84
      ? `${draftPreview.substring(0, 84).trimEnd()}…`
      : draftPreview || strings.yourScripts;

  const handleCreateNewLife = () => {
    const newId = createLife();
    navigate('scripts', 'scripts/life-profile', { lifeId: newId, edit: 'true' });
  };

  const handleConfirmDeleteScript = () => {
    deleteScriptDraft();
    setShowDeleteScriptModal(false);
    showToast(strings.t('Đã xóa bản thảo', 'Script deleted'));
  };

  return (
    <div className="max-w-3xl mx-auto px-5 pt-6 pb-28">
      {/* Your Lives Section */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <div className="text-xs uppercase tracking-[0.2em] text-[var(--color-ink-muted)] font-semibold">
            {strings.yourLives}
          </div>
          <button
            onClick={handleCreateNewLife}
            className="inline-flex items-center space-x-1.5 text-xs font-bold uppercase tracking-wider text-[var(--color-astral)] hover:underline cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>{strings.newLife}</span>
          </button>
        </div>

        {lives.length === 0 ? (
          <div className="p-6 rounded-xl border border-[var(--color-border)] bg-[var(--color-paper-raised)] text-sm text-[var(--color-ink-muted)]">
            {strings.t('Chưa có nhân vật', 'No Lives yet')}
          </div>
        ) : (
          <div className="space-y-3">
            {lives.map((life) => {
              const portrait =
                life.featuredImage ||
                (life.images && life.images.length > 0 ? life.images[0] : null);

              return (
                <div
                  key={life.id}
                  onClick={() => navigate('scripts', 'scripts/life-profile', { lifeId: life.id })}
                  className="group p-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-paper-raised)] hover:bg-[var(--color-hover-bg)] hover:border-[var(--color-hover-border)] transition-all cursor-pointer flex items-center justify-between shadow-xs hover:shadow-sm"
                >
                  <div className="flex items-center space-x-3.5">
                    {/* Character image: shows portrait if uploaded, otherwise left empty */}
                    {portrait && portrait.trim() ? (
                      <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
                        <img
                          src={portrait.trim()}
                          alt={life.name}
                          className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-200 alpha-image-shadow-sm"
                        />
                      </div>
                    ) : null}

                    <div>
                      <div className="font-reading text-xl font-semibold text-[var(--color-ink)] group-hover:text-[var(--color-astral)] transition-colors">
                        {life.name}
                      </div>
                      <div className="text-xs text-[var(--color-ink-secondary)] mt-0.5">
                        {[life.gender, life.occupation]
                          .filter(Boolean)
                          .join(' · ') || strings.yourLife}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center ml-4 shrink-0">
                    <ArrowRight className="w-4 h-4 text-[var(--color-ink-muted)] group-hover:text-[var(--color-astral)] group-hover:translate-x-1 transition-all" />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Recent Scripts Section */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <div className="text-xs uppercase tracking-[0.2em] text-[var(--color-ink-muted)] font-semibold">
            {strings.recentScripts}
          </div>
          <button
            onClick={() => navigate('scripts', 'scripts/editor')}
            className="inline-flex items-center space-x-1.5 text-xs font-bold uppercase tracking-wider text-[var(--color-astral)] hover:underline cursor-pointer"
          >
            <Edit3 className="w-4 h-4" />
            <span>{strings.writeScript}</span>
          </button>
        </div>

        {hasDraft ? (
          <div
            onClick={() => navigate('scripts', 'scripts/editor')}
            className="group p-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-paper-raised)] hover:bg-[var(--color-hover-bg)] hover:border-[var(--color-hover-border)] transition-all cursor-pointer flex items-center justify-between shadow-xs hover:shadow-sm"
          >
            <div className="flex items-start space-x-3.5 min-w-0 flex-1 pr-3">
              <div className="p-2.5 rounded-lg bg-[var(--color-paper-sunken)] border border-transparent group-hover:bg-[var(--color-hover-tint)] group-hover:border-[var(--color-hover-border)] text-[var(--color-ink-secondary)] group-hover:text-[var(--color-astral)] transition-all mt-0.5 shrink-0">
                <Edit3 className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-reading text-xl font-semibold text-[var(--color-ink)] group-hover:text-[var(--color-astral)] transition-colors truncate">
                  {scriptDraft.title.trim() || strings.untitledScript}
                </div>
                <div className="text-xs text-[var(--color-ink-secondary)] mt-0.5 line-clamp-2 max-w-lg">
                  {compactDraft}
                </div>
              </div>
            </div>
            <div className="flex items-center space-x-2 shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowDeleteScriptModal(true);
                }}
                title={strings.t('Xóa bản thảo', 'Delete script')}
                aria-label={strings.t('Xóa bản thảo', 'Delete script')}
                className="p-2 rounded-lg text-[var(--color-ink-muted)] hover:text-red-500 hover:bg-[var(--color-paper-sunken)] transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <ArrowRight className="w-4 h-4 text-[var(--color-ink-muted)] group-hover:text-[var(--color-astral)] group-hover:translate-x-1 transition-all" />
            </div>
          </div>
        ) : (
          <div className="p-6 rounded-xl border border-[var(--color-border)] bg-[var(--color-paper-raised)] text-sm text-[var(--color-ink-muted)]">
            {strings.t('Chưa có bản thảo', 'No scripts yet')}
          </div>
        )}
      </div>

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
