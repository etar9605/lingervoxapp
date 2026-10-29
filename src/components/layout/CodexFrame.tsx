import React from 'react';

interface CodexFrameProps {
  children: React.ReactNode;
  className?: string;
  showCorners?: boolean;
}

export const GrimoireCornerFiligree: React.FC<{ position: 'tl' | 'tr' | 'bl' | 'br' }> = ({
  position,
}) => {
  const posClass =
    position === 'tl'
      ? 'top-[2px] left-[2px]'
      : position === 'tr'
      ? 'top-[2px] right-[2px] -scale-x-100'
      : position === 'bl'
      ? 'bottom-[2px] left-[2px] -scale-y-100'
      : 'bottom-[2px] right-[2px] -scale-x-100 -scale-y-100';

  return (
    <span
      aria-hidden="true"
      style={{
        margin: 0,
        backgroundColor: 'var(--color-astral)',
        WebkitMaskImage: "url('/assets/aistudio/grimoire-corner.webp')",
        maskImage: "url('/assets/aistudio/grimoire-corner.webp')",
        WebkitMaskSize: 'contain',
        maskSize: 'contain',
        WebkitMaskRepeat: 'no-repeat',
        maskRepeat: 'no-repeat',
        WebkitMaskPosition: 'top left',
        maskPosition: 'top left',
      }}
      className={`w-[18px] h-[18px] sm:w-[21px] sm:h-[21px] absolute pointer-events-none opacity-85 z-20 m-0! select-none ${posClass}`}
    />
  );
};

export const CodexFrame: React.FC<CodexFrameProps> = ({
  children,
  className = '',
  showCorners = true,
}) => {
  return (
    <div className={`relative grimoire-double-frame rounded-2xl ${className}`}>
      {showCorners && (
        <div aria-hidden="true" style={{ margin: 0 }} className="pointer-events-none absolute inset-0 m-0!">
          <GrimoireCornerFiligree position="tl" />
          <GrimoireCornerFiligree position="tr" />
          <GrimoireCornerFiligree position="bl" />
          <GrimoireCornerFiligree position="br" />
        </div>
      )}
      {children}
    </div>
  );
};

