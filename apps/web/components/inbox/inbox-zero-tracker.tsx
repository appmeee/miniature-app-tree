"use client";

import { useMemo, useState, useEffect } from "react";
import { motion, useMotionValue, useTransform, animate } from "framer-motion";
import { cn } from "@/lib/utils";
import { CuteSparklesIcon, CuteArchiveIcon } from "@/components/icons";

interface InboxZeroTrackerProps {
  totalMessages: number;
  unreadCount: number;
  archivedToday?: number;
  className?: string;
}

const RADIUS = 40;
const STROKE_WIDTH = 6;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const SIZE = (RADIUS + STROKE_WIDTH) * 2;

function getStatusText(progress: number) {
  if (progress >= 100) return "Inbox Zero!";
  if (progress >= 80) return "Almost there!";
  if (progress >= 50) return "Making progress";
  return "Keep going!";
}

export function InboxZeroTracker({
  totalMessages,
  unreadCount,
  archivedToday = 0,
  className,
}: InboxZeroTrackerProps) {
  const progress = useMemo(() => {
    if (totalMessages <= 0) return 0;
    return Math.min(((totalMessages - unreadCount) / totalMessages) * 100, 100);
  }, [totalMessages, unreadCount]);

  // Hide tracker when there are no messages in the current view
  if (totalMessages <= 0) return null;

  const isComplete = progress >= 100;
  const statusText = getStatusText(progress);

  const [displayPercent, setDisplayPercent] = useState(0);
  const motionProgress = useMotionValue(0);
  const dashOffset = useTransform(
    motionProgress,
    (v) => CIRCUMFERENCE - (v / 100) * CIRCUMFERENCE,
  );

  useEffect(() => {
    const unsubscribe = motionProgress.on("change", (v) => {
      setDisplayPercent(Math.round(v));
    });
    const controls = animate(motionProgress, progress, {
      duration: 1,
      ease: "easeOut",
    });
    return () => {
      controls.stop();
      unsubscribe();
    };
  }, [progress, motionProgress]);

  return (
    <div className={cn("flex flex-col items-center gap-3 p-4", className)}>
      <motion.div
        className="relative"
        animate={isComplete ? { scale: [1, 1.08, 1] } : undefined}
        transition={
          isComplete
            ? { type: "spring", stiffness: 300, damping: 15, delay: 0.8 }
            : undefined
        }
      >
        <svg width={SIZE} height={SIZE} className="-rotate-90">
          <circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            fill="none"
            strokeWidth={STROKE_WIDTH}
            className="stroke-slate-200 dark:stroke-slate-700"
          />
          <motion.circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            fill="none"
            strokeWidth={STROKE_WIDTH}
            strokeLinecap="round"
            className="stroke-brand-500"
            style={{
              strokeDasharray: CIRCUMFERENCE,
              strokeDashoffset: dashOffset,
            }}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-lg font-bold text-slate-900 dark:text-slate-100">
            {displayPercent}
            <span className="text-sm font-semibold">%</span>
          </span>
        </div>
      </motion.div>

      <motion.div
        className="flex items-center gap-1.5 text-sm font-medium text-slate-700 dark:text-slate-300"
        animate={isComplete ? { scale: [1, 1.12, 1] } : undefined}
        transition={
          isComplete
            ? { type: "spring", stiffness: 400, damping: 12, delay: 1 }
            : undefined
        }
      >
        {isComplete && (
          <CuteSparklesIcon className="h-4 w-4 text-brand-500" />
        )}
        {statusText}
        {isComplete && (
          <CuteSparklesIcon className="h-4 w-4 text-brand-500" />
        )}
      </motion.div>

      <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
        <span>{unreadCount} unread</span>
        <span aria-hidden="true">&middot;</span>
        <CuteArchiveIcon className="h-3 w-3" />
        <span>{archivedToday} archived today</span>
      </div>
    </div>
  );
}
