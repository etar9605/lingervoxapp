import React, { useState, useEffect } from 'react';
import { X, ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';
import { LingervoxMedia } from '../../types';

interface MediaViewerModalProps {
  media: LingervoxMedia | null;
  isOpen: boolean;
  onClose: () => void;
}

export const MediaViewerModal: React.FC<MediaViewerModalProps> = ({
  media,
  isOpen,
  onClose,
}) => {
  const [scale, setScale] = useState(1);

  useEffect(() => {
    if (isOpen) {
      setScale(1);
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') onClose();
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }
  }, [isOpen, onClose]);

  if (!isOpen || !media) return null;

  const zoomIn = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setScale((s) => Math.min(3, s + 0.25));
  };

  const zoomOut = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setScale((s) => Math.max(0.5, s - 0.25));
  };

  const resetZoom = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setScale(1);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-black/85 backdrop-blur-md animate-fade-in p-4 cursor-pointer select-none"
    >
      {/* Top bar controls */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="absolute top-4 right-4 flex items-center gap-1.5 z-20 bg-black/70 backdrop-blur-md p-1.5 rounded-full border border-white/20 text-white cursor-default shadow-lg"
      >
        <button
          onClick={zoomOut}
          title="Thu nhỏ"
          className="p-2 hover:bg-white/15 rounded-full transition-colors cursor-pointer"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <span className="text-xs font-mono px-1 min-w-[3rem] text-center font-medium">
          {Math.round(scale * 100)}%
        </span>
        <button
          onClick={zoomIn}
          title="Phóng to"
          className="p-2 hover:bg-white/15 rounded-full transition-colors cursor-pointer"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          onClick={resetZoom}
          title="Mặc định"
          className="p-2 hover:bg-white/15 rounded-full transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
        <div className="w-px h-4 bg-white/25 mx-1" />
        <button
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          title="Đóng (ESC)"
          className="p-2 hover:bg-white/20 rounded-full transition-colors text-white cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Main Image View */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative max-w-5xl max-h-[85vh] flex items-center justify-center overflow-auto p-2 cursor-default"
      >
        {media.assetPath && media.assetPath.trim() ? (
          <img
            src={media.assetPath.trim()}
            alt={media.caption || 'Lingervox media preview'}
            style={{ transform: `scale(${scale})`, transition: 'transform 0.15s ease-out' }}
            className="max-h-[80vh] max-w-full w-auto object-contain rounded-xl shadow-2xl border border-white/15 select-none"
          />
        ) : null}
      </div>
    </div>
  );
};
