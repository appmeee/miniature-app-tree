import { motion } from "framer-motion";
import { CuteCheckIcon } from "@/components/icons/cute-icons";
import { cn } from "@/lib/utils";
import { PLATFORMS, PlatformIcon, initialsOf } from "./platform-meta";
import { useSimLive } from "./sim-live";
import type { ConversationState, PlatformId } from "./types";

export function ConversationHeader({ conversation }: { conversation: ConversationState }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-neutral-200 text-[12.5px] font-semibold text-neutral-700 dark:bg-neutral-800 dark:text-neutral-200">
        {initialsOf(conversation.contact)}
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[15px] font-semibold tracking-tight">{conversation.contact}</div>
        <div className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
          <PlatformIcon platform={conversation.platform} size={13} />
          {PLATFORMS[conversation.platform].label}
          {conversation.alsoOn.length > 0 && (
            <>
              <span className="mx-1 text-border">|</span>
              Also on
              {conversation.alsoOn.map((platform) => (
                <PlatformIcon key={platform} platform={platform} size={13} />
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function IncomingBubble({ text }: { text: string }) {
  return (
    <div className="max-w-[85%] self-start rounded-2xl rounded-bl-md bg-neutral-100 px-3.5 py-2 text-[13.5px] leading-snug dark:bg-neutral-800">
      {text}
    </div>
  );
}

export function SentBubble({
  text,
  promise,
  highlighted,
  via,
}: {
  text: string;
  promise: string;
  highlighted: boolean;
  via: PlatformId;
}) {
  const start = text.indexOf(promise);
  const before = start >= 0 ? text.slice(0, start) : text;
  const after = start >= 0 ? text.slice(start + promise.length) : "";

  return (
    <motion.div
      initial={{ opacity: 0, y: 46, scale: 0.94 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 320, damping: 26 }}
      className="flex max-w-[88%] flex-col items-end gap-1 self-end"
    >
      <div className="rounded-2xl rounded-br-md bg-brand-600 px-3.5 py-2 text-[13.5px] leading-snug text-brand-50 dark:bg-brand-500 dark:text-neutral-950">
        {before}
        {start >= 0 && (
          <span data-sim-anchor="promise" className="relative inline-block">
            <motion.span
              initial={false}
              animate={{ scaleX: highlighted ? 1 : 0 }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              className="absolute -inset-x-1 inset-y-0 origin-left rounded bg-brand-950/35 dark:bg-brand-50/60"
            />
            <span className={cn("relative", highlighted && "font-semibold")}>{promise}</span>
          </span>
        )}
        {after}
      </div>
      <div className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
        <CuteCheckIcon className="h-3 w-3 text-brand-600 dark:text-brand-400" />
        Sent on
        <PlatformIcon platform={via} size={12} />
        {PLATFORMS[via].label}
      </div>
    </motion.div>
  );
}

const caretClass = "ml-0.5 inline-block h-[1.05em] w-[2px] translate-y-[2px] bg-brand-500";

export function TypedText({ text, typing }: { text: string; typing: boolean }) {
  const live = useSimLive();
  return (
    <span>
      {text}
      {typing && live && (
        <motion.span
          data-sim-loop
          animate={{ opacity: [1, 0] }}
          transition={{ duration: 0.55, repeat: Infinity, repeatType: "reverse" }}
          className={caretClass}
        />
      )}
      {typing && !live && <span className={caretClass} />}
    </span>
  );
}
