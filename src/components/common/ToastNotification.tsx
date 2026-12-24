import React, { useState, useEffect, useRef, useCallback } from 'react';
import { FourPointStarIcon } from './FourPointStarIcon';
import { GrimoireCornerFiligree } from '../layout/CodexFrame';

interface ToastNotificationProps {
  id: string;
  message: string;
  onDismiss: () => void;
  duration?: number; // Defaults to 5000ms (5s)
}

export const ToastNotification: React.FC<ToastNotificationProps> = ({
  id,
  message,
  onDismiss,
  duration = 5000,
}) => {
  const [hasEntered, setHasEntered] = useState(false);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [isExiting, setIsExiting] = useState(false);
  const [exitDirection, setExitDirection] = useState<'up' | 'down' | 'left' | 'right' | 'fade'>('fade');
  const [isPaused, setIsPaused] = useState(false);
  const [progress, setProgress] = useState(100);

  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const latestOffsetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const didSwipeRef = useRef(false);
  const remainingTimeRef = useRef(duration);
  const lastTickRef = useRef<number>(Date.now());
  const timerRef = useRef<any>(null);

  // Trigger smooth slide-up entry on mount without CSS animation-fill-mode locking inline transforms
  useEffect(() => {
    setHasEntered(false);
    const frame = requestAnimationFrame(() => {
      setHasEntered(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [id]);

  const triggerExit = useCallback(
    (direction: 'up' | 'down' | 'left' | 'right' | 'fade') => {
      setIsExiting((prev) => {
        if (prev) return prev;
        setExitDirection(direction);
        setTimeout(() => {
          onDismiss();
        }, 260);
        return true;
      });
    },
    [onDismiss]
  );

  // Countdown timer with pause on hover/drag
  useEffect(() => {
    remainingTimeRef.current = duration;
    lastTickRef.current = Date.now();
    setProgress(100);

    const interval = 50; // update every 50ms
    timerRef.current = setInterval(() => {
      if (isPaused || isDragging || isExiting) {
        lastTickRef.current = Date.now();
        return;
      }

      const now = Date.now();
      const elapsed = now - lastTickRef.current;
      lastTickRef.current = now;

      remainingTimeRef.current = Math.max(0, remainingTimeRef.current - elapsed);
      const pct = Math.max(0, (remainingTimeRef.current / duration) * 100);
      setProgress(pct);

      if (remainingTimeRef.current <= 0) {
        clearInterval(timerRef.current);
        triggerExit('fade');
      }
    }, interval);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [id, duration, isPaused, isDragging, isExiting, triggerExit]);

  // Pointer event handlers for swipe (up, down, left, right)
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isExiting) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    setIsDragging(true);
    didSwipeRef.current = false;
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    latestOffsetRef.current = { x: 0, y: 0 };
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // Ignored if capture unsupported
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !dragStartRef.current || isExiting) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    if (Math.hypot(dx, dy) > 6) {
      didSwipeRef.current = true;
    }
    latestOffsetRef.current = { x: dx, y: dy };
    setOffset({ x: dx, y: dy });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    setIsDragging(false);
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // Ignored
    }

    const { x, y } = latestOffsetRef.current;
    const absX = Math.abs(x);
    const absY = Math.abs(y);

    // Choose dominant swipe axis so horizontal swipes aren't hijacked by slight vertical drift
    if (absX >= absY && absX > 36) {
      triggerExit(x < 0 ? 'left' : 'right');
    } else if (absY > absX && y < -22) {
      triggerExit('up');
    } else if (absY > absX && y > 32) {
      triggerExit('down');
    } else {
      // Snap back if threshold not met
      setOffset({ x: 0, y: 0 });
      latestOffsetRef.current = { x: 0, y: 0 };
    }

    dragStartRef.current = null;
  };

  const handlePointerCancel = () => {
    if (isDragging) {
      setIsDragging(false);
      setOffset({ x: 0, y: 0 });
      latestOffsetRef.current = { x: 0, y: 0 };
      dragStartRef.current = null;
    }
  };

  // Dynamic transform and opacity positioned above the bottom bars
  let transform = '';
  let opacity = 1;

  if (!hasEntered && !isExiting) {
    transform = 'translate(-50%, 130%) scale(0.96)';
    opacity = 0;
  } else if (isExiting) {
    if (exitDirection === 'up') {
      transform = `translate(calc(-50% + ${offset.x}px), calc(${offset.y}px - 120px)) scale(0.94)`;
    } else if (exitDirection === 'down') {
      transform = `translate(calc(-50% + ${offset.x}px), calc(${offset.y}px + 120px)) scale(0.94)`;
    } else if (exitDirection === 'left') {
      transform = `translate(calc(-50% + ${offset.x}px - 85vw), ${offset.y}px) scale(0.94)`;
    } else if (exitDirection === 'right') {
      transform = `translate(calc(-50% + ${offset.x}px + 85vw), ${offset.y}px) scale(0.94)`;
    } else {
      transform = `translate(calc(-50% + ${offset.x}px), 36px) scale(0.95)`;
    }
    opacity = 0;
  } else if (isDragging) {
    transform = `translate(calc(-50% + ${offset.x}px), ${offset.y}px)`;
    const dragDistance = Math.hypot(offset.x, offset.y);
    opacity = Math.max(0.35, 1 - dragDistance / 260);
  } else {
    transform = `translate(calc(-50% + ${offset.x}px), ${offset.y}px)`;
    opacity = 1;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      style={{
        transform,
        opacity,
        touchAction: 'none',
        transition: isDragging
          ? 'none'
          : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.24s ease',
      }}
      onClick={() => {
        if (!isDragging && !didSwipeRef.current && !isExiting) {
          triggerExit('fade');
        }
        didSwipeRef.current = false;
      }}
      className="fixed left-1/2 bottom-[calc(8.5rem+env(safe-area-inset-bottom,0px))] md:bottom-24 z-[9999] pointer-events-auto select-none cursor-grab active:cursor-grabbing max-w-[88vw] sm:max-w-md w-max drop-shadow-lg"
    >
      <div className="grimoire-double-frame toast-ink bg-[var(--color-paper-raised)] px-5 pt-3.5 pb-4">
        <GrimoireCornerFiligree position="tl" />
        <GrimoireCornerFiligree position="tr" />
        <GrimoireCornerFiligree position="bl" />
        <GrimoireCornerFiligree position="br" />

        <div className="flex items-center gap-2.5">
          <FourPointStarIcon className="w-4 h-4 shrink-0 text-[var(--color-astral)]" />
          <span className="min-w-0 break-words text-pretty font-reading text-[13px] font-medium leading-snug text-[var(--color-ink)]">
            {message}
          </span>
        </div>

        {/* Nét mực đếm giờ: ngắn dần về giữa rồi ô tự đóng */}
        <div aria-hidden="true" className="absolute inset-x-8 bottom-[8px] flex justify-center">
          <div
            className="h-px bg-gradient-to-r from-transparent via-[var(--color-astral)] to-transparent transition-all duration-75 ease-linear"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </div>
  );
};
