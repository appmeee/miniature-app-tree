import { memo } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { PLATFORMS, PlatformIcon } from "./platform-meta";
import type { ChannelCount, PlatformId } from "./types";

export const PlatformGrid = memo(function PlatformGrid({
  channels,
  latestPlatform,
  compact,
}: {
  channels: readonly ChannelCount[];
  latestPlatform: PlatformId | null;
  compact: boolean;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
        Connected platforms
      </div>
      <div className={cn("grid gap-2", compact ? "grid-cols-6" : "grid-cols-4")}>
        {channels.map(({ platform, count }) => {
          const lit = count > 0;
          const latest = platform === latestPlatform && lit;
          return (
            <motion.div
              key={platform}
              animate={{ scale: latest ? 1.06 : 1, y: latest ? -3 : 0 }}
              transition={{ type: "spring", stiffness: 420, damping: 18 }}
              className={cn(
                "relative flex items-center rounded-xl border transition-colors duration-500",
                compact ? "h-11 justify-center" : "h-[60px] gap-2.5 px-3",
                lit
                  ? "border-brand-500/60 bg-brand-50 dark:border-brand-500/40 dark:bg-brand-950/50"
                  : "border-border bg-card dark:bg-neutral-900",
              )}
            >
              <PlatformIcon
                platform={platform}
                size={compact ? 20 : 24}
                className={cn("transition-[filter,opacity] duration-500", !lit && "opacity-40 grayscale")}
              />
              {!compact && (
                <span className={cn("truncate text-[12.5px] font-medium", lit ? "text-foreground" : "text-muted-foreground")}>
                  {PLATFORMS[platform].label}
                </span>
              )}
              {lit && (
                <motion.span
                  key={count}
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 600, damping: 20 }}
                  className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-600 px-1 text-[10.5px] font-semibold text-brand-50 dark:bg-brand-500 dark:text-neutral-950"
                >
                  {count}
                </motion.span>
              )}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
});
