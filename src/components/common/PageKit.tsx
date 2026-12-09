import React from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, X } from 'lucide-react';
import { AstralDivider } from '../layout/AstralDivider';

/* Bộ khung giao diện dùng chung cho các trang gọn (Tàng thư, Bản thảo, Cài đặt…) */

export const primaryBtn =
  'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg btn-milktea text-xs shadow-xs cursor-pointer';
export const secondaryBtn =
  'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-paper-sunken)] hover:border-[var(--color-hover-border)] hover:bg-[var(--color-hover-tint)] text-xs font-semibold text-[var(--color-ink)] transition-colors cursor-pointer disabled:opacity-50';
export const dangerBtn =
  'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors cursor-pointer shadow-xs';
export const iconBtn =
  'p-2 rounded-lg text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-hover-tint)] transition-colors cursor-pointer disabled:opacity-30 disabled:pointer-events-none';
export const iconBtnDanger =
  'p-2 rounded-lg text-[var(--color-ink-muted)] hover:text-rose-500 hover:bg-[var(--color-hover-tint)] transition-colors cursor-pointer';
export const textInput =
  'w-full px-3 py-2 text-xs rounded-lg bg-[var(--color-paper-sunken)] border border-[var(--color-border)] focus:outline-none focus:border-[var(--color-hover-border)] text-[var(--color-ink)] placeholder-[var(--color-ink-muted)]';
export const rowBase = 'px-3 py-3 flex items-center gap-3';
/** Khối nội dung phẳng: không khung, không nền, chỉ kẻ mảnh trên/dưới */
export const plainBlock = 'border-y border-[var(--color-border)] py-4';
/** Hộp thoại phẳng (không góc trang trí) */
export const dialogBox = 'rounded-2xl border border-[var(--color-border)] bg-[var(--color-paper)] shadow-2xl';
export const rowHover = 'hover:bg-[var(--color-hover-bg)] transition-colors cursor-pointer';

interface PageHeaderProps {
  title: React.ReactNode;
  /** Nhãn nút quay lại; bỏ trống = không có nút quay lại */
  backLabel?: string;
  onBack?: () => void;
  /** Dòng phụ ngắn dưới tiêu đề (vd. số lượng) */
  meta?: React.ReactNode;
  actions?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({ title, backLabel, onBack, meta, actions }) => (
  <header>
    {backLabel && onBack && (
      <button
        onClick={onBack}
        className="inline-flex items-center gap-2 text-xs text-[var(--color-ink-secondary)] hover:text-[var(--color-astral)] transition-colors cursor-pointer mb-4"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{backLabel}</span>
      </button>
    )}
    <div className="flex items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl sm:text-3xl font-reading font-semibold text-[var(--color-ink)] break-words">
          {title}
        </h1>
        {meta && <div className="mt-1 text-xs text-[var(--color-ink-muted)]">{meta}</div>}
      </div>
      {actions && <div className="flex items-center gap-1 shrink-0">{actions}</div>}
    </div>
    <AstralDivider verticalPadding="pt-2" />
  </header>
);

export const SectionLabel: React.FC<{ children: React.ReactNode; right?: React.ReactNode }> = ({
  children,
  right,
}) => (
  <div className="flex items-center justify-between gap-3 mb-3 min-h-[20px]">
    <div className="text-xs uppercase tracking-[0.2em] text-[var(--color-ink-muted)] font-semibold">
      {children}
    </div>
    {right && <div className="flex items-center gap-3 shrink-0">{right}</div>}
  </div>
);

/** Nút chữ nhỏ đặt cạnh nhãn mục (vd. "+ Thêm") */
export const LabelAction: React.FC<{
  onClick: () => void;
  icon?: React.ReactNode;
  children: React.ReactNode;
  title?: string;
}> = ({ onClick, icon, children, title }) => (
  <button
    type="button"
    onClick={onClick}
    title={title}
    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-astral)] hover:text-[var(--color-ink)] transition-colors cursor-pointer"
  >
    {icon}
    <span>{children}</span>
  </button>
);

/** Danh sách phẳng: chỉ có đường kẻ mảnh giữa các dòng */
export const ListFrame: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = '',
}) => (
  <div className={`border-y border-[var(--color-border)] divide-y divide-[var(--color-border)] ${className}`}>
    {children}
  </div>
);

/** Dòng thông tin: nhãn —— giá trị, nối bằng nét liền mảnh */
export const InfoRow: React.FC<{
  label: React.ReactNode;
  value?: React.ReactNode;
  dot?: React.ReactNode;
  /** Giá trị dài: xuống dòng dưới nhãn */
  block?: boolean;
}> = ({ label, value, dot, block }) =>
  block ? (
    <div className="text-xs">
      <div className="flex items-baseline gap-3">
        <span className="text-[var(--color-ink-secondary)] shrink-0 flex items-center gap-2">
          {dot}
          {label}
        </span>
        <span aria-hidden="true" className="flex-1 border-b border-[var(--color-border-strong)] -translate-y-[3px]" />
      </div>
      <div className="mt-1 font-reading text-sm text-[var(--color-ink)] whitespace-pre-line">{value}</div>
    </div>
  ) : (
    <div className="flex items-baseline gap-3 text-xs">
      <span className="text-[var(--color-ink-secondary)] shrink-0 flex items-center gap-2">
        {dot}
        {label}
      </span>
      <span aria-hidden="true" className="flex-1 min-w-4 border-b border-[var(--color-border-strong)] -translate-y-[3px]" />
      <span className="font-reading font-semibold text-[var(--color-ink)] shrink-0 text-right">{value}</span>
    </div>
  );

/** Ô trống gọn một dòng */
export const EmptyNote: React.FC<{ children: React.ReactNode; action?: React.ReactNode }> = ({
  children,
  action,
}) => (
  <div className="border-y border-[var(--color-border)] px-3 py-6 text-center">
    <div className="text-xs text-[var(--color-ink-muted)] font-reading">{children}</div>
    {action && <div className="mt-3 flex justify-center gap-2 flex-wrap">{action}</div>}
  </div>
);

/** Ảnh thu nhỏ vuông, để trống nếu không có ảnh */
export const Thumb: React.FC<{
  src?: string | null;
  alt?: string;
  fallback?: React.ReactNode;
  size?: 'sm' | 'md';
  contain?: boolean;
}> = ({ src, alt = '', fallback, size = 'md', contain = false }) => {
  const [failed, setFailed] = React.useState(false);
  const dim = size === 'sm' ? 'w-9 h-9' : 'w-11 h-11';
  const ok = Boolean(src && src.trim() && !failed);
  return (
    <div
      className={`${dim} rounded-lg overflow-hidden shrink-0 flex items-center justify-center ${
        ok && contain ? '' : 'bg-[var(--color-paper-sunken)] border border-[var(--color-border)]'
      } text-[var(--color-ink-muted)]`}
    >
      {ok ? (
        <img
          src={src!.trim()}
          alt={alt}
          onError={() => setFailed(true)}
          className={`w-full h-full ${contain ? 'object-contain alpha-image-shadow-sm' : 'object-cover'}`}
        />
      ) : (
        fallback
      )}
    </div>
  );
};

interface ConfirmDialogProps {
  title: string;
  description?: React.ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  title,
  description,
  confirmLabel,
  cancelLabel,
  danger = true,
  onConfirm,
  onCancel,
}) =>
  createPortal(
    <div
      onClick={onCancel}
      className="fixed inset-0 z-[9990] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
    >
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm">
        <div className={`p-5 space-y-4 ${dialogBox}`}>
          <h3 className="font-reading font-bold text-base text-[var(--color-ink)] break-words">{title}</h3>
          {description && (
            <div className="text-xs text-[var(--color-ink-secondary)] font-reading whitespace-pre-line leading-relaxed">
              {description}
            </div>
          )}
          <div className="flex items-center justify-end gap-2">
            <button type="button" onClick={onCancel} className={secondaryBtn}>
              {cancelLabel}
            </button>
            <button type="button" onClick={onConfirm} className={danger ? dangerBtn : primaryBtn}>
              {confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );

/** Hộp thoại khung chung (danh sách chọn, lịch sử…) */
export const SheetDialog: React.FC<{
  title: React.ReactNode;
  onClose: () => void;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
  wide?: boolean;
}> = ({ title, onClose, headerRight, children, wide }) =>
  createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-[9990] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full ${wide ? 'max-w-lg' : 'max-w-md'} max-h-[80vh] flex flex-col bg-[var(--color-paper)] rounded-2xl border border-[var(--color-border)] shadow-2xl overflow-hidden`}
      >
        <div className="px-5 py-3.5 flex items-center justify-between gap-3 border-b border-[var(--color-border)]">
          <div className="text-xs uppercase tracking-[0.2em] text-[var(--color-ink-muted)] font-semibold truncate">
            {title}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {headerRight}
            <button type="button" onClick={onClose} className={iconBtn} aria-label="Close">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="overflow-y-auto">{children}</div>
      </div>
    </div>,
    document.body
  );

/**
 * Mở rộng / thu gọn mềm mại (trượt chiều cao + mờ dần). Nội dung chỉ được mount khi mở hoặc đang thu lại.
 */
export const Collapse: React.FC<{ open: boolean; children: React.ReactNode }> = ({ open, children }) => {
  const [mounted, setMounted] = React.useState(open);
  const [shown, setShown] = React.useState(open);
  React.useEffect(() => {
    if (open) {
      setMounted(true);
      // đợi 1 khung hình để trình duyệt vẽ trạng thái đóng rồi mới chuyển sang mở
      const id = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)));
      return () => cancelAnimationFrame(id);
    }
    setShown(false);
    const timer = setTimeout(() => setMounted(false), 320);
    return () => clearTimeout(timer);
  }, [open]);
  if (!mounted) return null;
  return (
    <div
      className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
        shown ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
      }`}
    >
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  );
};
