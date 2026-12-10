import { memo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CuteSparklesIcon } from "@/components/icons/cute-icons";
import { cn } from "@/lib/utils";
import { useSimLive } from "./sim-live";

export const AgentStrip = memo(function AgentStrip({
  status,
  controlMode,
  compact,
}: {
  status: string;
  controlMode: string;
  compact: boolean;
}) {
  const live = useSimLive();
  return (
    <div
      className={cn(
        "flex h-12 shrink-0 items-center gap-2.5 border-b border-border",
        compact ? "px-3.5" : "px-5",
      )}
    >
      <div className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-600 text-brand-50 dark:bg-brand-500 dark:text-neutral-950">
        <CuteSparklesIcon className="h-4 w-4" />
        {live && (
          <motion.span
            data-sim-loop
            animate={{ scale: [1, 1.7], opacity: [0.45, 0] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: "easeOut" }}
            className="absolute inset-0 rounded-full bg-brand-500"
          />
        )}
      </div>
      <span className="text-[13.5px] font-semibold">Agent</span>
      <span className="rounded-full border border-brand-500/50 px-2 py-0.5 text-[11px] font-semibold text-brand-700 dark:text-brand-300">
        {controlMode}
      </span>
      <div className="relative min-w-0 flex-1 overflow-hidden">
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={status}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.25 }}
            className="block truncate text-[13px] text-muted-foreground"
          >
            {status}
          </motion.span>
        </AnimatePresence>
      </div>
    </div>
  );
});
