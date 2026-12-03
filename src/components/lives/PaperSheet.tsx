import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

/** Trang giấy viết nổi trên nền mờ */
export const PaperSheetDialog: React.FC<{
  onClose: () => void;
  actions?: React.ReactNode;
  children: React.ReactNode;
}> = ({ onClose, actions, children }) =>
  createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-[9990] bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 animate-fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="paper-sheet w-full max-w-2xl max-h-[90vh] overflow-y-auto cursor-default"
      >
        <div className="sticky top-0 z-20 flex justify-end gap-1 px-3 pt-3 pointer-events-none">
          <div className="flex gap-1 pointer-events-auto">
            {actions}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md opacity-60 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/10 transition cursor-pointer"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="pl-[64px] pr-6 sm:pr-10 pb-10 -mt-2">{children}</div>
      </div>
    </div>,
    document.body
  );

/** Đoạn văn rút gọn; dài thì bấm để mở trang giấy đọc đầy đủ */
export const TextPreview: React.FC<{
  title: string;
  text: string;
  lines?: 2 | 3 | 4;
  threshold?: number;
  className?: string;
  moreLabel: string;
}> = ({ title, text, lines = 3, threshold = 180, className = '', moreLabel }) => {
  const [open, setOpen] = useState(false);
  const isLong = text.length > threshold || text.split('\n').length > lines;
  const clamp = lines === 2 ? 'line-clamp-2' : lines === 4 ? 'line-clamp-4' : 'line-clamp-3';

  if (!isLong) {
    return <p className={`whitespace-pre-line ${className}`}>{text}</p>;
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="group block w-full text-left cursor-pointer">
        <p className={`whitespace-pre-line ${clamp} ${className}`}>{text}</p>
        <span className="mt-1 inline-block text-[11px] font-semibold text-[var(--color-astral)] group-hover:underline">
          {moreLabel}
        </span>
      </button>
      {open && (
        <PaperSheetDialog onClose={() => setOpen(false)}>
          <h2 className="font-reading text-2xl font-semibold leading-[56px] pr-10">{title}</h2>
          <p className="sheet-text font-reading text-[15px] whitespace-pre-line mt-2">{text}</p>
        </PaperSheetDialog>
      )}
    </>
  );
};
