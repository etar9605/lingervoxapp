import React from 'react';

/**
 * Ngôi sao 4 cánh, cùng phong cách với bộ icon lucide đang dùng
 * (khung 24×24, nét 2px, bo tròn đầu nét, không tô, màu theo chữ xung quanh).
 * Bản lucide-react đang cài không có icon "Sparkle" đơn, nên vẽ riêng (dựa trên lucide "sparkle", giấy phép ISC).
 */
export const FourPointStarIcon: React.FC<{ className?: string; strokeWidth?: number }> = ({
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
    <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" />
  </svg>
);
