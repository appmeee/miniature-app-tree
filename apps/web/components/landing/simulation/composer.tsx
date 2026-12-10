import { AnimatePresence, motion } from "framer-motion";
import {
  CuteCheckIcon,
  CutePencilIcon,
  CuteShieldCheckIcon,
  CuteSparklesIcon,
} from "@/components/icons/cute-icons";
import { cn } from "@/lib/utils";
import { TypedText } from "./conversation";
import { useSimLive } from "./sim-live";
import type { ReplyState } from "./types";

function Confidence({ value }: { value: number }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
        <div className="h-full rounded-full bg-brand-500" style={{ width: `${value}%` }} />
      </div>
      <span className="w-[86px] text-[12px] font-semibold tabular-nums">
        {value > 0 ? `${value}% confident` : "Scoring"}
      </span>
    </div>
  );
}

export function Composer({
  reply,
  pressed,
  compact,
}: {
  reply: ReplyState;
  pressed: boolean;
  compact: boolean;
}) {
  const live = useSimLive();
  const beckoning = reply.awaitingApproval && live;
  return (
    <div className="rounded-2xl border border-brand-500/50 bg-card p-4 shadow-xl shadow-neutral-950/10 dark:bg-neutral-900 dark:shadow-neutral-950/50">
      <div className={cn("flex gap-2", compact ? "flex-col items-start" : "items-center")}>
        <div className="flex flex-1 items-center gap-2">
          <CuteSparklesIcon className="h-4 w-4 text-brand-600 dark:text-brand-400" />
          <span className="text-[12.5px] font-semibold">AI draft</span>
          <span className="text-[12px] text-muted-foreground">Needs your approval</span>
        </div>
        <Confidence value={reply.confidence} />
      </div>
      <div className="mt-2.5 min-h-[48px] text-[16px] font-medium leading-snug tracking-tight">
        <TypedText text={reply.text} typing={reply.typing} />
      </div>
      <div className={cn("mt-3 flex items-center gap-2", compact && "flex-wrap")}>
        <AnimatePresence>
          {reply.checksPassed && (
            <motion.span
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              className="flex items-center gap-1.5 text-[12px] font-medium text-brand-700 dark:text-brand-300"
            >
              <CuteShieldCheckIcon className="h-4 w-4" />
              5 of 5 checks passed
            </motion.span>
          )}
        </AnimatePresence>
        <div className="ml-auto flex items-center gap-2">
          <span className="flex h-8 items-center gap-1.5 rounded-lg border border-border px-3 text-[12.5px] font-medium">
            <CutePencilIcon className="h-3.5 w-3.5" />
            Edit
          </span>
          <motion.span
            data-sim-anchor="approve"
            data-sim-loop={beckoning ? "" : undefined}
            animate={{
              scale: pressed ? 0.93 : beckoning ? [1, 1.04, 1] : 1,
            }}
            transition={
              pressed
                ? { duration: 0.12 }
                : { duration: 1.4, repeat: beckoning ? Infinity : 0 }
            }
            className={cn(
              "flex h-8 items-center gap-1.5 rounded-lg px-3.5 text-[12.5px] font-semibold transition-colors",
              reply.awaitingApproval
                ? "bg-brand-500 text-brand-50 dark:text-neutral-950"
                : "bg-neutral-200 text-muted-foreground dark:bg-neutral-800",
            )}
          >
            <CuteCheckIcon className="h-3.5 w-3.5" />
            Approve
          </motion.span>
        </div>
      </div>
    </div>
  );
}
