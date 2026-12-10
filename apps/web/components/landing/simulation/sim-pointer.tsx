import { useLayoutEffect, useRef, type RefObject } from "react";
import { AnimatePresence, motion, useSpring } from "framer-motion";
import type { PointerState } from "./types";

const travel = { stiffness: 90, damping: 18, mass: 0.9 };

const anchorPoint = (root: HTMLElement, name: string) => {
  const anchor = root.querySelector(`[data-sim-anchor="${name}"]`);
  if (!(anchor instanceof HTMLElement)) return null;
  const rootRect = root.getBoundingClientRect();
  const scale = root.offsetWidth > 0 ? rootRect.width / root.offsetWidth : 1;
  if (!scale) return null;
  const rect = anchor.getBoundingClientRect();
  const across = name.startsWith("row:") ? 0.42 : 0.5;
  return {
    x: (rect.left - rootRect.left + rect.width * across) / scale,
    y: (rect.top - rootRect.top + rect.height * 0.55) / scale,
  };
};

export function SimPointer({
  pointer,
  rootRef,
  restX,
  restY,
}: {
  pointer: PointerState;
  rootRef: RefObject<HTMLDivElement | null>;
  restX: number;
  restY: number;
}) {
  const x = useSpring(restX, travel);
  const y = useSpring(restY, travel);
  const wasVisible = useRef(false);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!pointer.visible || !root) {
      wasVisible.current = false;
      return;
    }
    if (!wasVisible.current) {
      x.jump(restX);
      y.jump(restY);
      wasVisible.current = true;
    }
    const point = pointer.target === "rest" ? { x: restX, y: restY } : anchorPoint(root, pointer.target);
    if (!point) return;
    if (Math.abs(x.get() - point.x) > 0.5) x.set(point.x);
    if (Math.abs(y.get() - point.y) > 0.5) y.set(point.y);
  });

  return (
    <AnimatePresence>
      {pointer.visible && (
        <motion.div
          key="pointer"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          style={{ x, y }}
          className="pointer-events-none absolute left-0 top-0 z-30"
        >
          <AnimatePresence>
            {pointer.pressed && (
              <motion.span
                key={pointer.pressKey}
                initial={{ scale: 0.2, opacity: 0.55 }}
                animate={{ scale: 2.6, opacity: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.6, ease: "easeOut" }}
                className="absolute -left-4 -top-4 h-8 w-8 rounded-full bg-brand-500/50"
              />
            )}
          </AnimatePresence>
          <motion.svg
            width="26"
            height="26"
            viewBox="0 0 24 24"
            animate={{ scale: pointer.pressed ? 0.82 : 1 }}
            transition={{ type: "spring", stiffness: 700, damping: 24 }}
            className="relative -ml-[3px] -mt-[2px] origin-top-left drop-shadow-md"
          >
            <path
              d="M4.5 2.5 L19 12.2 L12.4 13.4 L9.3 20 Z"
              className="fill-foreground stroke-background"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </motion.svg>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
