"use client";

import { useCallback, useRef } from "react";

interface SwipeConfig {
  threshold?: number;
  velocityThreshold?: number;
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
}

interface SwipeHandlers {
  onTouchStart: (e: React.TouchEvent) => void;
  onTouchMove: (e: React.TouchEvent) => void;
  onTouchEnd: (e: React.TouchEvent) => void;
}

export function useSwipeNavigation(config: SwipeConfig = {}): {
  handlers: SwipeHandlers;
  isSwiping: boolean;
} {
  const { threshold = 100, velocityThreshold = 200, onSwipeLeft, onSwipeRight } = config;
  const startX = useRef(0);
  const startY = useRef(0);
  const startTime = useRef(0);
  const isSwiping = useRef(false);

  const onTouchStart = useCallback((e: React.TouchEvent) => {
    const touch = e.touches[0];
    if (!touch) return;
    startX.current = touch.clientX;
    startY.current = touch.clientY;
    startTime.current = Date.now();
    isSwiping.current = false;
  }, []);

  const onTouchMove = useCallback((e: React.TouchEvent) => {
    const touch = e.touches[0];
    if (!touch) return;
    const deltaX = Math.abs(touch.clientX - startX.current);
    const deltaY = Math.abs(touch.clientY - startY.current);
    // Only track horizontal swipes (not scrolling)
    if (deltaX > deltaY && deltaX > 10) {
      isSwiping.current = true;
    }
  }, []);

  const onTouchEnd = useCallback((e: React.TouchEvent) => {
    if (!isSwiping.current) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const deltaX = touch.clientX - startX.current;
    const elapsed = Date.now() - startTime.current;
    const velocity = Math.abs(deltaX) / elapsed * 1000;

    if (Math.abs(deltaX) >= threshold || velocity >= velocityThreshold) {
      if (deltaX > 0) {
        onSwipeRight?.();
      } else {
        onSwipeLeft?.();
      }
    }
    isSwiping.current = false;
  }, [threshold, velocityThreshold, onSwipeLeft, onSwipeRight]);

  return {
    handlers: { onTouchStart, onTouchMove, onTouchEnd },
    isSwiping: isSwiping.current,
  };
}
