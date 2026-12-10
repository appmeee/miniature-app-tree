"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
} from "react";
import { usePrefersReducedMotion } from "./use-media-query";

export interface SimulationClockOptions {
  durationMs: number;
  autoplay?: boolean;
  active?: boolean;
  targetRef?: RefObject<Element | null>;
}

export interface SimulationClock {
  elapsedMs: number;
  playing: boolean;
  reducedMotion: boolean;
  play: () => void;
  pause: () => void;
  toggle: () => void;
  seek: (elapsedMs: number) => void;
}

const PUBLISH_EVERY_MS = 32;
const LONGEST_FRAME_MS = 100;

const subscribeToVisibility = (onChange: () => void) => {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
};

const isPageVisible = () => document.visibilityState !== "hidden";

function useInView(targetRef: RefObject<Element | null> | undefined): boolean {
  const [inView, setInView] = useState(true);

  useEffect(() => {
    const element = targetRef?.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      const last = entries[entries.length - 1];
      if (last) setInView(last.isIntersecting);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [targetRef]);

  return inView;
}

export function useSimulationClock({
  durationMs,
  autoplay = true,
  active = true,
  targetRef,
}: SimulationClockOptions): SimulationClock {
  const reducedMotion = usePrefersReducedMotion();
  const pageVisible = useSyncExternalStore(subscribeToVisibility, isPageVisible, () => true);
  const inView = useInView(targetRef);
  const [chosen, setChosen] = useState<boolean | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const elapsedRef = useRef(0);

  const playing = chosen ?? (autoplay && !reducedMotion);
  const running = playing && pageVisible && inView && active;

  useEffect(() => {
    if (!running) return;
    let frame = 0;
    let last: number | null = null;
    let published = elapsedRef.current;

    const step = (now: number) => {
      if (last !== null) {
        const delta = Math.min(Math.max(now - last, 0), LONGEST_FRAME_MS);
        const next = (elapsedRef.current + delta) % durationMs;
        const wrapped = next < elapsedRef.current;
        elapsedRef.current = next;
        if (wrapped || Math.abs(next - published) >= PUBLISH_EVERY_MS) {
          published = next;
          setElapsedMs(next);
        }
      }
      last = now;
      frame = requestAnimationFrame(step);
    };

    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      setElapsedMs(elapsedRef.current);
    };
  }, [running, durationMs]);

  const play = useCallback(() => setChosen(true), []);
  const pause = useCallback(() => setChosen(false), []);
  const toggle = useCallback(
    () => setChosen((current) => !(current ?? (autoplay && !reducedMotion))),
    [autoplay, reducedMotion],
  );
  const seek = useCallback(
    (target: number) => {
      const safe = Number.isFinite(target) ? target : 0;
      const next = Math.min(Math.max(safe, 0), durationMs - 1);
      elapsedRef.current = next;
      setElapsedMs(next);
    },
    [durationMs],
  );

  return { elapsedMs, playing, reducedMotion, play, pause, toggle, seek };
}
