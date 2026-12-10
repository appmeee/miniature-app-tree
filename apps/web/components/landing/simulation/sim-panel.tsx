import { AnimatePresence, motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { Commitments } from "./commitments";
import { Composer } from "./composer";
import { ConversationHeader, IncomingBubble, SentBubble } from "./conversation";
import { IdentityCard } from "./identity-card";
import { PlatformGrid } from "./platform-grid";
import { RulesCard } from "./rules-card";
import { GuardDraft, SafetyChecks } from "./safety-checks";
import type { SimulationState } from "./types";

function ReplyView({ state, compact }: { state: SimulationState; compact: boolean }) {
  const { conversation, reply } = state;
  if (!conversation) return null;
  const approvePressed = state.pointer.pressed && state.pointer.target === "approve";
  return (
    <div className="flex flex-col gap-3">
      <ConversationHeader conversation={conversation} />
      <IncomingBubble text={conversation.incoming} />
      <AnimatePresence mode="popLayout" initial={false}>
        {reply.sent && reply.sentVia ? (
          <SentBubble
            key="sent"
            text={reply.fullText}
            promise={reply.promise}
            highlighted={reply.promiseHighlighted}
            via={reply.sentVia}
          />
        ) : (
          <motion.div
            key="composer"
            exit={{ opacity: 0, y: -30, scale: 0.96, transition: { duration: 0.25 } }}
          >
            <Composer reply={reply} pressed={approvePressed} compact={compact} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ChecksView({ state, compact }: { state: SimulationState; compact: boolean }) {
  const { conversation, guard } = state;
  if (!conversation) return null;
  return (
    <div className="flex flex-col gap-3">
      <ConversationHeader conversation={conversation} />
      <IncomingBubble text={conversation.incoming} />
      <div className={cn("grid gap-4", compact ? "grid-cols-1" : "grid-cols-[1fr_1.08fr]")}>
        <GuardDraft guard={guard} />
        <SafetyChecks guard={guard} />
      </div>
    </div>
  );
}

function PromisesView({ state }: { state: SimulationState }) {
  const { conversation, reply } = state;
  if (!conversation) return null;
  return (
    <div className="flex flex-col gap-3">
      <ConversationHeader conversation={conversation} />
      {reply.sentVia && (
        <SentBubble
          text={reply.fullText}
          promise={reply.promise}
          highlighted={reply.promiseHighlighted}
          via={reply.sentVia}
        />
      )}
      <Commitments commitments={state.commitments} source={conversation.platform} />
    </div>
  );
}

function PanelView({ state, compact }: { state: SimulationState; compact: boolean }) {
  switch (state.panel) {
    case "platforms":
      return <PlatformGrid channels={state.channels} latestPlatform={state.latestPlatform} compact={compact} />;
    case "identity":
      return <IdentityCard identity={state.identity} compact={compact} />;
    case "rules":
      return <RulesCard rules={state.rules} priority={state.priority} />;
    case "reply":
      return <ReplyView state={state} compact={compact} />;
    case "checks":
      return <ChecksView state={state} compact={compact} />;
    case "promises":
      return <PromisesView state={state} />;
  }
}

export function SimPanel({ state, compact }: { state: SimulationState; compact: boolean }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={`${state.panel}-${state.selectedRowId ?? "none"}`}
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.28, ease: "easeOut" }}
      >
        <PanelView state={state} compact={compact} />
      </motion.div>
    </AnimatePresence>
  );
}
