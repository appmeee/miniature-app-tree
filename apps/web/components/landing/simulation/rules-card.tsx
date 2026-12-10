import { memo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CuteBellOffIcon,
  CuteCheckIcon,
  CuteStarIcon,
  CuteZapIcon,
} from "@/components/icons/cute-icons";
import { cn } from "@/lib/utils";
import type { PriorityItem, RuleState } from "./types";

function RuleRow({ rule }: { rule: RuleState }) {
  const Icon = rule.id === "mute" ? CuteBellOffIcon : CuteStarIcon;
  return (
    <motion.div
      animate={{ scale: rule.fired ? [1, 1.025, 1] : 1 }}
      transition={{ duration: 0.45 }}
      className={cn(
        "flex items-center gap-3 rounded-xl border px-3.5 py-2.5 transition-colors duration-500",
        rule.fired
          ? "border-brand-500/60 bg-brand-50 dark:border-brand-500/40 dark:bg-brand-950/50"
          : "border-border bg-card dark:bg-neutral-900",
      )}
    >
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-neutral-200/70 dark:bg-neutral-800">
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="rounded bg-foreground px-1.5 text-[10.5px] font-bold uppercase tracking-wider text-background">
            {rule.kind}
          </span>
          <span className="truncate text-[13.5px] font-semibold">{rule.subject}</span>
        </div>
        <div className="truncate text-[12px] text-muted-foreground">{rule.effect}</div>
      </div>
      <AnimatePresence mode="wait" initial={false}>
        {rule.fired ? (
          <motion.span
            key="applied"
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: "spring", stiffness: 500, damping: 22 }}
            className="flex items-center gap-1 text-[12px] font-semibold text-brand-700 dark:text-brand-300"
          >
            <CuteCheckIcon className="h-3.5 w-3.5" />
            Applied
          </motion.span>
        ) : (
          <motion.span key="ready" className="text-[12px] text-muted-foreground">
            Ready
          </motion.span>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export const RulesCard = memo(function RulesCard({
  rules,
  priority,
}: {
  rules: readonly RuleState[];
  priority: readonly PriorityItem[];
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <div className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Your rules</div>
        {rules.map((rule) => (
          <RuleRow key={rule.id} rule={rule} />
        ))}
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          <CuteZapIcon className="h-3.5 w-3.5" />
          Priority
        </div>
        <div className="relative min-h-[60px] rounded-xl border border-dashed border-border">
          <AnimatePresence>
            {priority.map((item) => (
              <motion.div
                key={item.rowId}
                initial={{ opacity: 0, y: 40, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ type: "spring", stiffness: 300, damping: 22 }}
                className="flex items-center gap-3 rounded-xl border border-foreground/80 bg-card px-3.5 py-2.5 shadow-lg shadow-neutral-950/10 dark:bg-neutral-900"
              >
                <span className="rounded-full bg-foreground px-2 py-0.5 text-[10.5px] font-semibold text-background">
                  {item.reason}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[13.5px] font-semibold">{item.sender}</div>
                  <div className="truncate text-[12px] text-muted-foreground">{item.preview}</div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
});
