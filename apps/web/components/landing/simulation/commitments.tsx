import { AnimatePresence, motion } from "framer-motion";
import { CuteCalendarIcon, CuteListChecksIcon } from "@/components/icons/cute-icons";
import { cn } from "@/lib/utils";
import { PlatformIcon } from "./platform-meta";
import type { Commitment, PlatformId } from "./types";

const CATEGORIES = ["Promises", "Meetings", "Action items", "Deadlines"];

export function Commitments({
  commitments,
  source,
}: {
  commitments: readonly Commitment[];
  source: PlatformId;
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-xl shadow-neutral-950/10 dark:bg-neutral-900 dark:shadow-neutral-950/50">
      <div className="flex items-center gap-2">
        <CuteListChecksIcon className="h-4 w-4 text-brand-600 dark:text-brand-400" />
        <span className="text-[13.5px] font-semibold">Commitments</span>
      </div>
      <div className="mt-2.5 flex gap-1 text-[11.5px]">
        {CATEGORIES.map((category, index) => (
          <span
            key={category}
            className={cn(
              "rounded-md px-2 py-0.5",
              index === 0 ? "bg-neutral-200/70 font-semibold text-foreground dark:bg-neutral-800" : "text-muted-foreground",
            )}
          >
            {category}
            {index === 0 && commitments.length > 0 && ` ${commitments.length}`}
          </span>
        ))}
      </div>
      <div className="relative mt-3 min-h-[52px]">
        {commitments.length === 0 && (
          <div className="flex h-[52px] items-center rounded-xl border border-dashed border-border px-3 text-[12px] text-muted-foreground">
            Reading the conversation
          </div>
        )}
        <AnimatePresence>
          {commitments.map((commitment) => (
            <motion.div
              key={commitment.text}
              initial={{ opacity: 0, y: -26, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: "spring", stiffness: 340, damping: 22 }}
              className="flex h-[52px] items-center gap-3 rounded-xl border border-brand-500/60 bg-brand-50 px-3 dark:border-brand-500/40 dark:bg-brand-950/50"
            >
              <span className="h-4 w-4 shrink-0 rounded-full border-2 border-brand-600 dark:border-brand-400" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13.5px] font-semibold">{commitment.text}</div>
                <div className="flex items-center gap-1 text-[11.5px] text-muted-foreground">
                  {commitment.who} promised on
                  <PlatformIcon platform={source} size={12} />
                </div>
              </div>
              <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-foreground px-2.5 py-1 text-[11.5px] font-semibold text-background">
                <CuteCalendarIcon className="h-3.5 w-3.5" />
                {commitment.due}
              </span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
