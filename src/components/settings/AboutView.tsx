import React from 'react';
import { useApp } from '../../context/AppContext';
import { CodexFrame } from '../layout/CodexFrame';
import { AstralDivider } from '../layout/AstralDivider';
import {
  ArrowLeft,
  Feather,
  Shield,
  Sparkles,
} from 'lucide-react';

export const AboutView: React.FC = () => {
  const { goBack, strings } = useApp();

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 animate-fade-in space-y-6">
      {/* Back button */}
      <button
        onClick={goBack}
        className="inline-flex items-center gap-2 text-xs text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{strings.t('Quay lại Cài đặt', 'Back to Settings')}</span>
      </button>

      {/* Sealed Letter / Manuscript Introduction Panel */}
      <CodexFrame className="relative px-6 py-8 sm:px-10 sm:py-12 md:px-14 md:py-14 bg-[var(--color-paper-raised)] shadow-lg">
        {/* Subtle horizontal letter paper rules */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-2xl overflow-hidden opacity-[0.035] dark:opacity-[0.05]"
          style={{
            backgroundImage: 'repeating-linear-gradient(to bottom, transparent, transparent 35px, var(--color-ink) 36px)',
          }}
        />

        {/* Letter Header */}
        <div className="relative z-10 text-center space-y-2">
          <h1
            style={{ fontFamily: "'1FTV-VIP-Perfect-Signature-Letter', cursive, serif" }}
            className="text-3xl sm:text-4xl md:text-5xl font-normal text-[var(--color-ink)] leading-snug py-1"
          >
            {strings.t('Bản Thảo Du Ngữ', 'Lingervox Scripts')}
          </h1>
          <p
            style={{ fontFamily: "'EB Garamond', serif" }}
            className="text-sm sm:text-base italic tracking-wide text-[var(--color-astral)]"
          >
            {strings.t(
              'Phiên Bản 0.29.9.300 · Mật Mã “Money leave me’s Codex”',
              'Version 0.29.9.300 · Codename “Money leave me’s Codex”'
            )}
          </p>
        </div>

        <div className="relative z-10 my-3">
          <AstralDivider verticalPadding="py-1" />
        </div>

        {/* Epistolary Body (Handwritten Manuscript Text) */}
        <div className="relative z-10 max-w-xl mx-auto text-left space-y-6 pt-1 pb-2">
          {strings.isVietnamese ? (
            <p
              style={{ fontFamily: "'MTD-Hijrnotes', cursive, serif" }}
              className="text-lg sm:text-xl text-[var(--color-ink)] leading-relaxed indent-6"
            >
              Bản thảo Du Ngữ — bản thảo của những ngôn từ phiêu đãng. Tập giấy này là ghi chép viết tay cổ xưa — những lời nói không còn chiếc lưỡi nào
              nhớ nổi, thế nhưng chính thế giới vẫn còn tuân theo.
            </p>
          ) : (
            <p
              style={{ fontFamily: "'MTD-Hijrnotes', cursive, serif" }}
              className="text-lg sm:text-xl text-[var(--color-ink)] leading-relaxed indent-6"
            >
              Lingervox Scripts — the Chronicle of Wandering Words. This folio is a record of ancient hand-written lore — words no living tongue
              remembers, yet which the world itself still obeys.
            </p>
          )}

          {/* Letter Sign-off & Official Seal (Ấn Ký) */}
          <div className="pt-4 flex items-center justify-end gap-4 sm:gap-5">
            <div className="text-right space-y-0.5">
              <p
                style={{ fontFamily: "'EB Garamond', serif" }}
                className="text-xs sm:text-sm italic text-[var(--color-ink-muted)]"
              >
                {strings.t('Từ nơi Tinh Tú dõi theo', 'From where the Stars watch over')}
              </p>
              <p
                style={{ fontFamily: "'1FTV-VIP-Perfect-Signature-Letter', cursive, serif" }}
                className="text-lg sm:text-xl text-[var(--color-ink-secondary)]"
              >
                Etar
              </p>
            </div>

            {/* Ấn Ký (sigilstarrysea.webp) */}
            <img
              src="/assets/aistudio/sigilstarrysea.webp"
              alt={strings.t('Ấn ký Du Ngữ', 'Lingervox Seal')}
              className="w-28 h-28 sm:w-32 sm:h-32 object-contain shrink-0 select-none"
            />
          </div>
        </div>
      </CodexFrame>

      {/* 3 Info Cards Outside the Letter Panel: Phiên bản, Bản quyền, Tác giả */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-left">
        {/* Card 1: Phiên bản */}
        <div className="p-4 rounded-xl bg-[var(--color-paper-raised)] border border-[var(--color-border)] shadow-xs space-y-1.5">
          <div className="flex items-center gap-2 text-[var(--color-astral)] text-xs font-mono uppercase font-semibold">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>{strings.t('Phiên bản', 'Version')}</span>
          </div>
          <p className="text-xs sm:text-sm font-reading font-semibold text-[var(--color-ink)]">
            v0.29.9.300 · "Money leave me's Codex"
          </p>
          <p className="text-xs font-reading text-[var(--color-ink-secondary)]">
            {strings.t(
              'Ma Đạo Thư & Bản thảo ngoại tuyến.',
              'The Living Codex & Offline Folio.'
            )}
          </p>
        </div>

        {/* Card 2: Bản quyền */}
        <div className="p-4 rounded-xl bg-[var(--color-paper-raised)] border border-[var(--color-border)] shadow-xs space-y-1.5">
          <div className="flex items-center gap-2 text-[var(--color-astral)] text-xs font-mono uppercase font-semibold">
            <Shield className="w-4 h-4 shrink-0" />
            <span>{strings.t('Bản quyền', 'Copyright')}</span>
          </div>
          <p className="text-xs sm:text-sm font-reading font-semibold text-[var(--color-ink)]">
            {strings.t('© 2026 Du Ngữ', '© 2026 Lingervox')}
          </p>
          <p className="text-xs font-reading text-[var(--color-ink-secondary)]">
            {strings.t(
              'Bản quyền và ký ức được bảo lưu.',
              'Conceptual copyright. All memories reserved.'
            )}
          </p>
        </div>

        {/* Card 3: Tác giả */}
        <div className="p-4 rounded-xl bg-[var(--color-paper-raised)] border border-[var(--color-border)] shadow-xs space-y-1.5">
          <div className="flex items-center gap-2 text-[var(--color-astral)] text-xs font-mono uppercase font-semibold">
            <Feather className="w-4 h-4 shrink-0" />
            <span>{strings.t('Tác giả', 'Author')}</span>
          </div>
          <p className="text-xs sm:text-sm font-reading font-semibold text-[var(--color-ink)]">
            Etar
          </p>
          <p className="text-xs font-reading text-[var(--color-ink-secondary)]">
            {strings.t(
              'Thiết kế & Kiến trúc · Bản Thảo Du Ngữ.',
              'Design & Architecture · Lingervox Codex Fellowship.'
            )}
          </p>
        </div>
      </div>
    </div>
  );
};
