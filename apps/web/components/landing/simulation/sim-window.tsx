import type { ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { cn } from "@/lib/utils";

const SEGMENTS = 6;

function ChapterProgress({ index, progress }: { index: number; progress: number }) {
  return (
    <div className="absolute inset-x-0 bottom-0 flex h-[3px] gap-1 px-1">
      {Array.from({ length: SEGMENTS }, (_, segment) => {
        const fill = segment < index ? 1 : segment === index ? progress : 0;
        return (
          <div key={segment} className="relative h-full flex-1 overflow-hidden rounded-full bg-neutral-200/70 dark:bg-neutral-800">
            <div
              className="absolute inset-y-0 left-0 rounded-full bg-brand-500"
              style={{ width: `${Math.round(fill * 1000) / 10}%` }}
            />
          </div>
        );
      })}
    </div>
  );
}

export function SimWindow({
  caption,
  chapterIndex,
  chapterProgress,
  compact,
  children,
}: {
  caption: string;
  chapterIndex: number;
  chapterProgress: number;
  compact: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "relative flex h-full w-full flex-col overflow-hidden border border-border bg-card text-foreground shadow-2xl shadow-neutral-950/15 dark:bg-neutral-900 dark:shadow-neutral-950/70",
        compact ? "rounded-[28px]" : "rounded-2xl",
      )}
    >
      <div
        className={cn(
          "relative flex shrink-0 items-center border-b border-border bg-neutral-50 dark:bg-neutral-950/50",
          compact ? "h-11 px-4" : "h-11 px-4",
        )}
      >
        <div className="flex gap-1.5">
          <span className="h-3 w-3 rounded-full bg-neutral-300 dark:bg-neutral-700" />
          <span className="h-3 w-3 rounded-full bg-neutral-300 dark:bg-neutral-700" />
          <span className="h-3 w-3 rounded-full bg-neutral-300 dark:bg-neutral-700" />
        </div>
        <div className={cn("absolute flex justify-center", compact ? "inset-x-[76px]" : "inset-x-24")}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={caption}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.3, ease: "easeOut" }}
              className={cn(
                "flex items-center gap-2 truncate font-semibold tracking-tight text-foreground",
                compact ? "text-[12px]" : "text-[14px]",
              )}
            >
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
              <span className="truncate">{caption}</span>
            </motion.div>
          </AnimatePresence>
        </div>
        <ChapterProgress index={chapterIndex} progress={chapterProgress} />
      </div>
      <div className="relative min-h-0 flex-1">{children}</div>
    </div>
  );
}
