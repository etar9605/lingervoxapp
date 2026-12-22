import React from 'react';
import { useApp } from '../../context/AppContext';
import { CodexFrame } from '../layout/CodexFrame';
import { AstralDivider } from '../layout/AstralDivider';
import { ArrowLeft } from 'lucide-react';

export const AboutView: React.FC = () => {
  const { goBack, strings } = useApp();

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 animate-fade-in space-y-6">
      {/* Back button */}
      <button
        onClick={goBack}
        className="tap-area inline-flex items-center gap-2 text-xs text-[var(--color-ink-secondary)] hover:text-[var(--color-astral)] transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{strings.t('Cài đặt', 'Settings')}</span>
      </button>

      {/* Sealed Letter / Manuscript Introduction Panel */}
      <CodexFrame className="relative px-6 py-8 sm:px-10 sm:py-12 md:px-14 md:py-14 bg-[var(--color-paper-card)] shadow-lg">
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
            “Money leave me’s Codex”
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
              className="w-28 h-28 sm:w-32 sm:h-32 object-contain shrink-0 select-none dark:invert dark:opacity-75"
            />
          </div>
        </div>
      </CodexFrame>

      {/* Thông tin */}
      <section>
        <div aria-hidden="true" className="h-4 mb-3" />
        <div className="space-y-2.5">
          {[
            { label: strings.t('Phiên bản', 'Version'), value: __APP_VERSION__ || '—' },
            { label: strings.t('Tác giả', 'Author'), value: 'Etar' },
            { label: strings.t('Bản quyền', 'Copyright'), value: strings.t('© 2026 Du Ngữ', '© 2026 Lingervox') },
          ].map((row) => (
            <div key={row.label} className="flex items-baseline gap-3 text-xs">
              <span className="text-[var(--color-ink-secondary)] shrink-0">{row.label}</span>
              <span aria-hidden="true" className="flex-1 border-b border-[var(--color-border-strong)] translate-y-[-3px]" />
              <span className="font-reading font-semibold text-[var(--color-ink)] shrink-0">{row.value}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
