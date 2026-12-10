import { memo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CuteSparklesIcon } from "@/components/icons/cute-icons";
import { cn } from "@/lib/utils";
import { PLATFORMS, PlatformIcon, initialsOf } from "./platform-meta";
import type { IdentityState } from "./types";

const listNames = (labels: readonly string[]) =>
  labels.length < 2
    ? labels.join("")
    : `${labels.slice(0, -1).join(", ")} and ${labels[labels.length - 1]}`;

export const IdentityCard = memo(function IdentityCard({
  identity,
  compact,
}: {
  identity: IdentityState;
  compact: boolean;
}) {
  const platforms = identity.revealed.map((item) => item.platform);
  return (
    <div className="flex flex-col gap-4">
      <div className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
        {identity.merged ? "One contact" : "Matching by email, phone and name"}
      </div>
      <div className={cn("flex gap-2", compact ? "flex-col" : "flex-row")}>
        <AnimatePresence>
          {identity.revealed.map((item, index) => (
            <motion.div
              key={item.handle}
              initial={{ opacity: 0, y: 14, scale: 0.92 }}
              animate={
                identity.merged
                  ? { opacity: 0.55, y: 0, scale: 0.94 }
                  : { opacity: 1, y: 0, scale: 1 }
              }
              transition={{ type: "spring", stiffness: 380, damping: 26, delay: identity.merged ? index * 0.06 : 0 }}
              className="flex min-w-0 flex-1 items-center gap-2 rounded-full border border-brand-500/50 bg-card px-3 py-1.5 dark:bg-neutral-900"
            >
              <PlatformIcon platform={item.platform} size={16} />
              <span className="truncate text-[12.5px] font-medium">{item.handle}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <AnimatePresence>
        {identity.merged && (
          <motion.div
            initial={{ opacity: 0, y: -18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: "spring", stiffness: 300, damping: 24 }}
            className="flex items-center gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm dark:bg-neutral-900"
          >
            <div className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-brand-600 text-[18px] font-semibold text-brand-50 dark:bg-brand-500 dark:text-neutral-950">
              {initialsOf(identity.name)}
              <motion.span
                initial={{ scale: 1, opacity: 0.6 }}
                animate={{ scale: 1.6, opacity: 0 }}
                transition={{ duration: 1.1, ease: "easeOut" }}
                className="absolute inset-0 rounded-full border-2 border-brand-500"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[18px] font-semibold tracking-tight">{identity.name}</div>
              <div className="truncate text-[12.5px] text-muted-foreground">
                One contact on {listNames(platforms.map((platform) => PLATFORMS[platform].label))}
              </div>
            </div>
            <div className="flex -space-x-1.5">
              {platforms.map((platform) => (
                <span
                  key={platform}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-card ring-2 ring-card dark:bg-neutral-900 dark:ring-neutral-900"
                >
                  <PlatformIcon platform={platform} size={18} />
                </span>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {identity.contextShown && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="flex items-center gap-2 rounded-xl bg-brand-50 px-3 py-2.5 text-[12.5px] font-medium text-brand-800 dark:bg-brand-950/60 dark:text-brand-200"
          >
            <CuteSparklesIcon className="h-4 w-4 shrink-0" />
            The agent reads all three conversations before it drafts.
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
});
