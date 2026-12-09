import React from 'react';

/**
 * Biểu tượng trăng khuyết thanh mảnh dùng cho mục "Trang đầu".
 * Đồng bộ hoàn toàn với bộ icon lucide đang dùng (khung 24×24, nét 2px, bo tròn đầu nét).
 */
export const CrescentMoonIcon: React.FC<{ className?: string; strokeWidth?: number }> = ({
  className,
  strokeWidth = 2,
}) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M16.28 3.44A9 9 0 1 0 18.27 19.63A8.4 8.4 0 0 1 16.28 3.44Z" />
  </svg>
);
