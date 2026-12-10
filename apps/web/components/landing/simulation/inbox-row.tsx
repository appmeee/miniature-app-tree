import { motion } from "framer-motion";
import {
  CuteBellOffIcon,
  CuteCheckIcon,
  CuteLinkIcon,
  CuteXIcon,
} from "@/components/icons/cute-icons";
import { cn } from "@/lib/utils";
import { PlatformIcon, initialsOf } from "./platform-meta";
import type { InboxRow as InboxRowData } from "./types";

function Avatar({ row, size }: { row: InboxRowData; size: number }) {
  const linked = row.identity === "linked";
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <motion.div
        animate={{ scale: row.identity === "matching" ? 1.08 : 1 }}
        transition={{ type: "spring", stiffness: 420, damping: 20 }}
        className={cn(
          "flex h-full w-full items-center justify-center rounded-full text-[12px] font-semibold transition-colors duration-500",
          linked
            ? "bg-brand-600 text-brand-50 dark:bg-brand-500 dark:text-neutral-950"
            : "bg-neutral-200 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-200",
          row.identity === "matching" && "ring-2 ring-brand-500 ring-offset-2 ring-offset-card dark:ring-offset-neutral-900",
        )}
      >
        {initialsOf(row.sender)}
      </motion.div>
      <div className="absolute -bottom-1 -right-1 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-card ring-2 ring-card dark:bg-neutral-900 dark:ring-neutral-900">
        <PlatformIcon platform={row.platform} size={14} />
      </div>
    </div>
  );
}

function Marker({ row }: { row: InboxRowData }) {
  if (row.flagged) {
    return (
      <motion.span
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 500, damping: 22 }}
        className="rounded-full bg-foreground px-2 py-0.5 text-[10.5px] font-semibold tracking-wide text-background"
      >
        {row.note}
      </motion.span>
    );
  }
  if (row.outcome === "sent") {
    return (
      <span className="flex items-center gap-1 text-[11px] font-semibold text-brand-600 dark:text-brand-400">
        <CuteCheckIcon className="h-3.5 w-3.5" />
        {row.note}
      </span>
    );
  }
  if (row.outcome === "stopped") {
    return (
      <span className="flex items-center gap-1 rounded-full border border-foreground/70 px-2 py-0.5 text-[10.5px] font-semibold text-foreground">
        <CuteXIcon className="h-3 w-3" />
        {row.note}
      </span>
    );
  }
  if (row.groupCount !== null) {
    return (
      <span className="rounded-full bg-neutral-200 px-1.5 text-[11px] font-semibold leading-5 text-foreground dark:bg-neutral-800">
        {row.groupCount}
      </span>
    );
  }
  return <span className="h-2 w-2 rounded-full bg-brand-500" />;
}

export function InboxRow({
  row,
  selected,
  compact,
}: {
  row: InboxRowData;
  selected: boolean;
  compact: boolean;
}) {
  if (row.muted) {
    return (
      <div
        data-sim-anchor={`row:${row.id}`}
        className="flex h-full items-center gap-3 px-4 text-[12.5px] text-muted-foreground"
      >
        <CuteBellOffIcon className="h-4 w-4 shrink-0" />
        <PlatformIcon platform={row.platform} size={14} className="opacity-60 grayscale" />
        <span className="truncate font-medium">{row.sender}</span>
        <span className="ml-auto shrink-0 text-[11px]">{row.note}</span>
      </div>
    );
  }

  return (
    <div
      data-sim-anchor={`row:${row.id}`}
      className={cn(
        "relative flex h-full items-center gap-3 transition-colors duration-500",
        compact ? "px-3.5" : "px-4",
        selected && "bg-neutral-100 dark:bg-neutral-800/70",
        row.identity === "matching" && "bg-brand-50 dark:bg-brand-950/50",
      )}
    >
      <motion.span
        animate={{ scaleY: selected || row.flagged ? 1 : 0 }}
        transition={{ type: "spring", stiffness: 500, damping: 30 }}
        className={cn(
          "absolute inset-y-2 left-0 w-[3px] origin-center rounded-r-full",
          row.flagged ? "bg-foreground" : "bg-brand-500",
        )}
      />
      <Avatar row={row} size={compact ? 34 : 36} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-[14px] font-semibold tracking-tight">{row.sender}</span>
          {row.identity === "linked" && (
            <motion.span
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 500, damping: 22 }}
            >
              <CuteLinkIcon className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" />
            </motion.span>
          )}
        </div>
        <p className="truncate text-[12.5px] text-muted-foreground">{row.preview}</p>
      </div>
      <div className="flex shrink-0 items-center">
        <Marker row={row} />
      </div>
    </div>
  );
}
