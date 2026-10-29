import React from 'react';

interface CodexQuadrantIconProps extends React.SVGProps<SVGSVGElement> {
  className?: string;
  size?: number | string;
}

/**
 * Biểu tượng góc 1/4 dưới-trái (Quadrant 3) của logo Lingervox
 * Được tinh giản theo phong cách nét vector mượt mà, tối giản (minimalist icon line-art):
 * - Cung trăng khuyết cổ điển uốn lượn ở góc dưới-trái
 * - Vòng cung quỹ đạo thiên thể & điểm sao vi tế
 * - Mũi kim la bàn ma pháp hình thoi đặc trưng
 */
export const CodexQuadrantIcon: React.FC<CodexQuadrantIconProps> = ({
  className = 'w-14 h-14',
  size,
  ...props
}) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 48 48"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      {/* 1. Cung trăng khuyết uốn lượn góc dưới-trái của logo Lingervox */}
      <path
        d="M 10 5 C 9.5 22 20 39 43 43 C 31 42 18 33 15 15 C 14 11 12.5 8 10 5 Z"
        fill="currentColor"
        fillOpacity="0.14"
        strokeWidth="2.4"
      />

      {/* 2. Đường viền thiên văn mảnh mở rộng */}
      <path
        d="M 8 9 C 7 24 18 40 40 44"
        strokeWidth="1.4"
        strokeOpacity="0.4"
      />

      {/* 3. Vòng cung quỹ đạo thiên thể */}
      <path
        d="M 20 5 C 20 15 28 27 44 30"
        strokeWidth="1.8"
      />

      {/* 4. Hạt sao thiên thể trên đường quỹ đạo */}
      <circle cx="28.5" cy="17" r="2.2" fill="currentColor" stroke="none" />
      <circle cx="39" cy="27" r="1.5" fill="currentColor" stroke="none" />

      {/* 5. Mũi kim la bàn ma pháp hình thoi */}
      <path
        d="M 33 13 L 40 20 L 33 27 L 26 20 Z"
        strokeWidth="1.8"
        fill="currentColor"
        fillOpacity="0.22"
      />
    </svg>
  );
};

export default CodexQuadrantIcon;
