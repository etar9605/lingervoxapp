import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Check } from 'lucide-react';

interface ToastNotificationProps {
  id: string;
  message: string;
  onDismiss: () => void;
  duration?: number; // Defaults to 10000ms (10s)
}

export const ToastNotification: React.FC<ToastNotificationProps> = ({
  id,
  message,
  onDismiss,
  duration = 10000,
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

  // Trigger smooth slide-down entry on mount without CSS animation-fill-mode locking inline transforms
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

  // Countdown timer for 10s with pause on hover/drag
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

  // Dynamic transform and opacity positioned at top of screen
  let transform = '';
  let opacity = 1;

  if (!hasEntered && !isExiting) {
    transform = 'translate(-50%, -130%) scale(0.96)';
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
      transform = `translate(calc(-50% + ${offset.x}px), -36px) scale(0.95)`;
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
      className="fixed left-1/2 top-[4.25rem] md:top-7 z-[9999] pointer-events-auto select-none cursor-grab active:cursor-grabbing max-w-[90vw] sm:max-w-md w-max rounded-xl bg-[#E8ECFA]/95 dark:bg-[#232842]/95 text-[#22294A] dark:text-[#E6EAFA] border border-[#B8C4EC] dark:border-[#49548A] shadow-lg shadow-[#4A589E]/15 dark:shadow-[0_12px_30px_rgba(0,0,0,0.55),0_0_16px_rgba(130,148,230,0.16)] backdrop-blur-md overflow-hidden"
    >
      <div className="flex items-center gap-2.5 px-4 py-2.5">
        {/* Status icon with soft astral blue-violet badge */}
        <div className="w-5 h-5 rounded-full bg-[#D5DDF7] dark:bg-[#31385C] text-[#4B599E] dark:text-[#A6B4F7] flex items-center justify-center shrink-0 border border-[#B0BEE8] dark:border-[#53609E]">
          <Check className="w-3 h-3" />
        </div>

        {/* Message */}
        <div className="flex-1 min-w-0">
          <span className="text-xs sm:text-[13px] font-reading font-medium text-[#22294A] dark:text-[#E6EAFA] leading-snug block">
            {message}
          </span>
        </div>
      </div>

      {/* 10-second subtle timer bar at bottom */}
      <div className="h-0.5 w-full bg-[#D0D9F5]/65 dark:bg-[#2E3557] overflow-hidden">
        <div
          className="h-full bg-[#6877C2] dark:bg-[#8294E6] dark:shadow-[0_0_8px_rgba(130,148,230,0.4)] transition-all duration-75 ease-linear"
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
};
