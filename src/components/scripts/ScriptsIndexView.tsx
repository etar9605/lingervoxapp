import React, { useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Plus, Feather, Trash2, ChevronRight, User, PenLine, Upload } from 'lucide-react';
import {
  SectionLabel,
  LabelAction,
  ListFrame,
  EmptyNote,
  Thumb,
  ConfirmDialog,
  primaryBtn,
  secondaryBtn,
  iconBtnDanger,
} from '../common/PageKit';

export const ScriptsIndexView: React.FC = () => {
  const { strings, navigate, livesCollection, createLife, importOc, scriptDraft, deleteScriptDraft, showToast } = useApp();

  const [showDeleteScriptModal, setShowDeleteScriptModal] = useState(false);

  const lives = livesCollection.order.map((id) => livesCollection.lives[id]).filter(Boolean);

  const hasDraft = scriptDraft.title.trim().length > 0 || scriptDraft.body.trim().length > 0;
  const draftPreview = scriptDraft.body.replace(/\s+/g, ' ').trim();
  const wordCount = draftPreview ? draftPreview.split(' ').length : 0;

  const handleCreateNewLife = () => {
    const newId = createLife();
    navigate('scripts', 'scripts/life-profile', { lifeId: newId, edit: 'true' });
  };

  const ocInputRef = useRef<HTMLInputElement>(null);
  const handleOcFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const { life, isNew } = importOc(await file.text());
      showToast(
        isNew
          ? strings.t(`Đã thêm “${life.name}”`, `Added “${life.name}”`)
          : strings.t(`“${life.name}” đã có trong máy`, `“${life.name}” is already on this device`)
      );
      navigate('scripts', 'scripts/life-profile', { lifeId: life.id });
    } catch (err: any) {
      showToast(
        err?.name === 'QuotaExceededError'
          ? strings.t('Bộ nhớ của app không đủ chỗ cho nhân vật này', 'Not enough app storage for this character')
          : err?.message || strings.t('Không đọc được tệp', 'Could not read the file')
      );
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-5 pt-6 pb-28 animate-fade-in space-y-8">
      {/* Nhân vật */}
      <section>
        <SectionLabel
          right={
            lives.length > 0 && (
              <div className="flex items-center gap-4">
                <LabelAction onClick={() => ocInputRef.current?.click()} icon={<Upload className="w-3.5 h-3.5" />}>
                  {strings.t('Nhập OC', 'Import OC')}
                </LabelAction>
                <LabelAction onClick={handleCreateNewLife} icon={<Plus className="w-3.5 h-3.5" />}>
                  {strings.t('Mới', 'New')}
                </LabelAction>
              </div>
            )
          }
        >
          {strings.yourLives}
        </SectionLabel>
        <input ref={ocInputRef} type="file" accept=".json,application/json" onChange={handleOcFile} className="hidden" />

        {lives.length === 0 ? (
          <EmptyNote
            action={
              <div className="flex items-center justify-center gap-2 flex-wrap">
                <button onClick={() => ocInputRef.current?.click()} className={secondaryBtn}>
                  <Upload className="w-3.5 h-3.5" />
                  <span>{strings.t('Nhập OC', 'Import OC')}</span>
                </button>
                <button onClick={handleCreateNewLife} className={primaryBtn}>
                  <Plus className="w-3.5 h-3.5" />
                  <span>{strings.newLife}</span>
                </button>
              </div>
            }
          >
            {strings.t('Chưa có nhân vật.', 'No lives yet.')}
          </EmptyNote>
        ) : (
          <ListFrame>
            {lives.map((life, idx) => {
              const portrait = life.featuredImage || (life.images && life.images.length > 0 ? life.images[0] : null);
              const eventsCount = (life.events || []).length;
              const meta = [
                life.gender,
                life.occupation,
                eventsCount ? strings.t(`${eventsCount} sự kiện`, `${eventsCount} events`) : '',
              ]
                .filter(Boolean)
                .join(' · ');
              return (
                <button
                  key={life.id}
                  type="button"
                  onClick={() => navigate('scripts', 'scripts/life-profile', { lifeId: life.id })}
                  className={`group w-full px-3 py-3 flex items-center gap-3 text-left hover:bg-[var(--color-hover-bg)] transition-colors cursor-pointer ${
                    idx === 0 ? 'rounded-t-2xl' : ''
                  } ${idx === lives.length - 1 ? 'rounded-b-2xl' : ''}`}
                >
                  <Thumb src={portrait} alt={life.name} contain fallback={<User className="w-4 h-4" />} />
                  <div className="min-w-0 flex-1">
                    <div className="font-reading font-semibold text-base text-[var(--color-ink)] group-hover:text-[var(--color-astral)] transition-colors truncate">
                      {life.name || strings.t('Chưa đặt tên', 'Unnamed')}
                    </div>
                    {meta && <div className="text-[11px] text-[var(--color-ink-muted)] truncate">{meta}</div>}
                  </div>
                  <ChevronRight className="w-4 h-4 text-[var(--color-ink-muted)] group-hover:text-[var(--color-astral)] shrink-0" />
                </button>
              );
            })}
          </ListFrame>
        )}
      </section>

      {/* Bản thảo */}
      <section>
        <SectionLabel>
          {strings.t('Bản thảo', 'Script')}
        </SectionLabel>

        {hasDraft ? (
          <ListFrame>
            <div className="group px-3 py-3 flex items-center gap-3 hover:bg-[var(--color-hover-bg)] transition-colors">
              <button
                type="button"
                onClick={() => navigate('scripts', 'scripts/editor')}
                className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer"
              >
                <Thumb fallback={<Feather className="w-4 h-4 text-[var(--color-astral)]" />} />
                <div className="min-w-0 flex-1">
                  <div className="font-reading font-semibold text-base text-[var(--color-ink)] group-hover:text-[var(--color-astral)] transition-colors truncate">
                    {scriptDraft.title.trim() || strings.untitledScript}
                  </div>
                  <div className="text-[11px] text-[var(--color-ink-muted)] truncate">
                    {draftPreview
                      ? `${strings.t(`${wordCount} chữ`, `${wordCount} words`)} · ${draftPreview}`
                      : strings.t('Chưa có nội dung', 'Empty')}
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setShowDeleteScriptModal(true)}
                title={strings.t('Xoá bản thảo', 'Delete script')}
                className={iconBtnDanger}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </ListFrame>
        ) : (
          <EmptyNote
            action={
              <button onClick={() => navigate('scripts', 'scripts/editor')} className={primaryBtn}>
                <PenLine className="w-3.5 h-3.5" />
                <span>{strings.t('Bắt đầu viết', 'Start writing')}</span>
              </button>
            }
          >
            {strings.t('Chưa có bản thảo.', 'No script yet.')}
          </EmptyNote>
        )}
      </section>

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
          onConfirm={() => {
            deleteScriptDraft();
            setShowDeleteScriptModal(false);
            showToast(strings.t('Đã xoá bản thảo', 'Script deleted'));
          }}
        />
      )}
    </div>
  );
};
