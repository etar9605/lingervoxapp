import React from 'react';

interface AstralDividerProps {
  compact?: boolean;
  className?: string;
  verticalPadding?: string;
}

export const AstralDivider: React.FC<AstralDividerProps> = ({
  compact = false,
  className = '',
  verticalPadding,
}) => {
  return (
    <div
      className={`relative flex items-center justify-center w-full select-none ${
        verticalPadding !== undefined ? verticalPadding : compact ? 'py-1.5' : 'py-2.5'
      } ${className}`}
      aria-hidden="true"
    >
      {/* Left tapered rule - uses crisp 1px border-t to guarantee single-pixel rendering across all devices */}
      <div className="flex-1 flex flex-col justify-center">
        <div
          className="w-full h-0 border-t border-[var(--color-border-strong)]"
          style={{
            WebkitMaskImage:
              'linear-gradient(to right, transparent 0%, black 45%, black 100%)',
            maskImage:
              'linear-gradient(to right, transparent 0%, black 45%, black 100%)',
          }}
        />
      </div>

      {/* Central Ornament: • ◇ • (Unified refined size across the entire app) */}
      <div className="relative flex items-center justify-center shrink-0 mx-2.5 gap-1.5">
        <span className="w-[2px] h-[2px] rounded-full bg-[var(--color-astral)]/75" />
        <span className="w-[3.5px] h-[3.5px] rotate-45 border border-[var(--color-astral)]/80 bg-transparent" />
        <span className="w-[2px] h-[2px] rounded-full bg-[var(--color-astral)]/75" />
      </div>

      {/* Right tapered rule - uses crisp 1px border-t to guarantee single-pixel rendering across all devices */}
      <div className="flex-1 flex flex-col justify-center">
        <div
          className="w-full h-0 border-t border-[var(--color-border-strong)]"
          style={{
            WebkitMaskImage:
              'linear-gradient(to left, transparent 0%, black 45%, black 100%)',
            maskImage:
              'linear-gradient(to left, transparent 0%, black 45%, black 100%)',
          }}
        />
      </div>
    </div>
  );
};

