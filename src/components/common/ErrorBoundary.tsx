import React from 'react';

interface ErrorBoundaryProps {
  /** Đổi giá trị này (vd. chuyển trang) thì thử hiển thị lại. */
  resetKey: unknown;
  fallback: React.ReactNode;
  children: React.ReactNode;
}

/** Trang bị lỗi thì hiện `fallback`, thanh điều hướng vẫn dùng được. React chỉ hỗ trợ việc này bằng class. */
export class ErrorBoundary extends React.Component<ErrorBoundaryProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidUpdate(prev: ErrorBoundaryProps) {
    if (this.state.failed && prev.resetKey !== this.props.resetKey) this.setState({ failed: false });
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
