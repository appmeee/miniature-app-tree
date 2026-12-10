import { AnimatePresence, motion } from "framer-motion";
import {
  CuteCheckIcon,
  CuteShieldIcon,
  CuteSparklesIcon,
  CuteXIcon,
} from "@/components/icons/cute-icons";
import { cn } from "@/lib/utils";
import { TypedText } from "./conversation";
import { useSimLive } from "./sim-live";
import type { CheckRow, GuardState } from "./types";

function CheckMark({ check, running }: { check: CheckRow; running: boolean }) {
  const live = useSimLive();
  if (check.status === "passed") {
    return (
      <motion.span
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 600, damping: 18 }}
        className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-500 text-brand-50 dark:text-neutral-950"
      >
        <CuteCheckIcon className="h-3.5 w-3.5" />
      </motion.span>
    );
  }
  if (check.status === "stopped") {
    return (
      <motion.span
        initial={{ scale: 0, rotate: -45 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 600, damping: 16 }}
        className="flex h-6 w-6 items-center justify-center rounded-full bg-foreground text-background"
      >
        <CuteXIcon className="h-3.5 w-3.5" />
      </motion.span>
    );
  }
  return (
    <span className="relative flex h-6 w-6 items-center justify-center rounded-full border-2 border-neutral-300 dark:border-neutral-700">
      {running && live && (
        <motion.span
          data-sim-loop
          animate={{ rotate: 360 }}
          transition={{ duration: 0.8, repeat: Infinity, ease: "linear" }}
          className="absolute -inset-[2px] rounded-full border-2 border-transparent border-t-brand-500"
        />
      )}
    </span>
  );
}

export function SafetyChecks({ guard }: { guard: GuardState }) {
  const typed = guard.text.length === guard.fullText.length;
  const runningIndex =
    typed && !guard.stoppedBy ? guard.checks.findIndex((check) => check.status === "waiting") : -1;

  return (
    <div className="flex flex-col gap-1">
      <div className="mb-1 flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
        <CuteShieldIcon className="h-3.5 w-3.5" />
        Safety checks, in order
      </div>
      {guard.checks.map((check, index) => (
        <motion.div
          key={check.id}
          animate={check.status === "stopped" ? { x: [0, -5, 5, -3, 3, 0] } : { x: 0 }}
          transition={{ duration: 0.45 }}
          className={cn(
            "flex h-[30px] items-center gap-2.5 rounded-lg px-2",
            check.status === "stopped" && "bg-neutral-100 dark:bg-neutral-800",
            index === runningIndex && "bg-brand-50/70 dark:bg-brand-950/40",
          )}
        >
          <CheckMark check={check} running={index === runningIndex} />
          <span className={cn("whitespace-nowrap text-[13px] font-semibold", check.status === "waiting" && "text-muted-foreground")}>
            {check.label}
          </span>
          <span className="ml-auto min-w-0 truncate pl-1 text-[11.5px] text-muted-foreground">{check.detail}</span>
        </motion.div>
      ))}
    </div>
  );
}

export function GuardDraft({ guard }: { guard: GuardState }) {
  const stopped = guard.stoppedBy !== null;
  return (
    <div className="flex flex-col gap-2">
      <div
        className={cn(
          "rounded-2xl border p-3.5 transition-colors duration-500",
          stopped ? "border-foreground/60 border-dashed" : "border-brand-500/50 bg-card dark:bg-neutral-900",
        )}
      >
        <div className="flex items-center gap-2 text-[12.5px] font-semibold">
          <CuteSparklesIcon className="h-4 w-4 text-brand-600 dark:text-brand-400" />
          AI draft
        </div>
        <div
          className={cn(
            "mt-1.5 min-h-[40px] text-[14.5px] font-medium leading-snug transition-opacity duration-500",
            stopped && "text-muted-foreground line-through decoration-foreground/40",
          )}
        >
          <TypedText text={guard.text} typing={guard.typing} />
        </div>
      </div>
      <AnimatePresence>
        {stopped && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: "spring", stiffness: 360, damping: 26 }}
            className="flex gap-3 rounded-2xl bg-foreground p-3.5 text-background"
          >
            <CuteShieldIcon className="mt-0.5 h-5 w-5 shrink-0" />
            <div className="min-w-0">
              <div className="text-[13.5px] font-semibold">Stopped. Nothing was sent.</div>
              <div className="text-[12px] opacity-75">{guard.stopReason}</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
