import { memo } from "react";
import { AnimatePresence, motion, type Transition } from "framer-motion";
import { cn } from "@/lib/utils";
import { InboxRow } from "./inbox-row";
import { RollingNumber } from "./rolling-number";
import { COMPACT_ROW_HEIGHT, MUTED_ROW_HEIGHT, ROW_HEIGHT } from "./stage-size";
import type { InboxRow as InboxRowData, RowId } from "./types";

const rowSpring: Transition = { type: "spring", stiffness: 260, damping: 30, mass: 0.9 };

export const InboxList = memo(function InboxList({
  rows,
  selectedRowId,
  unreadCount,
  compact,
}: {
  rows: readonly InboxRowData[];
  selectedRowId: RowId | null;
  unreadCount: number;
  compact: boolean;
}) {
  const fullHeight = compact ? COMPACT_ROW_HEIGHT : ROW_HEIGHT;
  const offsets = rows.reduce<number[]>(
    (built, row, index) => [
      ...built,
      index === 0 ? 0 : built[index - 1] + (rows[index - 1].muted ? MUTED_ROW_HEIGHT : fullHeight),
    ],
    [],
  );

  return (
    <div className="flex h-full flex-col">
      <div className={cn("flex h-12 shrink-0 items-center gap-2.5 border-b border-border", compact ? "px-3.5" : "px-4")}>
        <span className="text-[15px] font-semibold tracking-tight">Inbox</span>
        <RollingNumber
          value={unreadCount}
          className="min-w-[24px] justify-center rounded-full bg-brand-600 px-1.5 text-[11.5px] font-semibold leading-5 text-brand-50 dark:bg-brand-500 dark:text-neutral-950"
        />
        <div className="ml-auto flex items-center gap-1 text-[12px]">
          <span className="rounded-md bg-neutral-200/70 px-2 py-0.5 font-medium text-foreground dark:bg-neutral-800">All</span>
          <span className="px-2 py-0.5 text-muted-foreground">Unread</span>
          {!compact && <span className="px-2 py-0.5 text-muted-foreground">Priority</span>}
        </div>
      </div>
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <AnimatePresence initial={false}>
          {rows.map((row, index) => {
            const height = row.muted ? MUTED_ROW_HEIGHT : fullHeight;
            return (
              <motion.div
                key={row.id}
                initial={{ opacity: 0, y: offsets[index] - 18, scale: 0.98 }}
                animate={{ opacity: row.muted ? 0.75 : 1, y: offsets[index], scale: 1, height }}
                exit={{ opacity: 0, transition: { duration: 0.25 } }}
                transition={rowSpring}
                className="absolute inset-x-0 top-0 overflow-hidden border-b border-border/70"
              >
                {index === 0 && (
                  <motion.div
                    key={unreadCount}
                    initial={{ opacity: 1 }}
                    animate={{ opacity: 0 }}
                    transition={{ duration: 1.6, ease: "easeOut" }}
                    className="pointer-events-none absolute inset-0 bg-brand-500/10"
                  />
                )}
                <InboxRow row={row} selected={row.id === selectedRowId} compact={compact} />
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
});
