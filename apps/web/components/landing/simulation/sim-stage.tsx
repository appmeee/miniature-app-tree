import { useRef } from "react";
import { AnimatePresence, motion, type Transition } from "framer-motion";
import { AgentStrip } from "./agent-strip";
import { ChannelList } from "./channel-list";
import { InboxList } from "./inbox-list";
import { PlatformGrid } from "./platform-grid";
import { SimPanel } from "./sim-panel";
import { SimLiveContext } from "./sim-live";
import { SimPointer } from "./sim-pointer";
import { SimWindow } from "./sim-window";
import { STAGE_SIZE, type StageVariant } from "./stage-size";
import type { Focus, PanelView, SimulationState } from "./types";

const dim = (focus: Focus, column: "sidebar" | "list" | "panel") => {
  if (focus === "all") return 1;
  if (column === "sidebar") return 0.45;
  return focus === column ? 1 : 0.4;
};

const fade: Transition = { duration: 0.5, ease: "easeInOut" };

const CONVERSATION_PANELS: readonly PanelView[] = ["reply", "checks", "promises"];

function WideStage({ state }: { state: SimulationState }) {
  return (
    <div className="flex h-full">
      <motion.div
        animate={{ opacity: dim(state.focus, "sidebar") }}
        transition={fade}
        data-sim-column="sidebar"
        className="w-[200px] shrink-0 border-r border-border bg-neutral-50/80 dark:bg-neutral-950/30"
      >
        <ChannelList
          channels={state.channels}
          latestPlatform={state.latestPlatform}
          unreadCount={state.unreadCount}
          priorityCount={state.priority.length}
          commitmentCount={state.commitments.length}
        />
      </motion.div>
      <motion.div
        animate={{ opacity: dim(state.focus, "list") }}
        transition={fade}
        data-sim-column="list"
        className="w-[392px] shrink-0 border-r border-border"
      >
        <InboxList
          rows={state.rows}
          selectedRowId={state.selectedRowId}
          unreadCount={state.unreadCount}
          compact={false}
        />
      </motion.div>
      <motion.div
        animate={{ opacity: dim(state.focus, "panel") }}
        transition={fade}
        data-sim-column="panel"
        className="flex min-w-0 flex-1 flex-col bg-neutral-50/60 dark:bg-neutral-950/25"
      >
        <AgentStrip status={state.agentStatus} controlMode={state.controlMode} compact={false} />
        <div className="px-5 pt-3.5">
          <SimPanel state={state} compact={false} />
        </div>
      </motion.div>
    </div>
  );
}

function CompactStage({ state }: { state: SimulationState }) {
  const inConversation = CONVERSATION_PANELS.includes(state.panel);
  const sheet = state.panel === "identity" || state.panel === "rules";
  return (
    <div className="flex h-full flex-col">
      <AgentStrip status={state.agentStatus} controlMode={state.controlMode} compact />
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <div className="flex h-full flex-col">
          <motion.div
            initial={false}
            animate={{ height: state.panel === "platforms" ? 152 : 0, opacity: state.panel === "platforms" ? 1 : 0 }}
            transition={{ type: "spring", stiffness: 220, damping: 30 }}
            className="shrink-0 overflow-hidden"
          >
            <div className="px-3.5 pt-3.5">
              <PlatformGrid channels={state.channels} latestPlatform={state.latestPlatform} compact />
            </div>
          </motion.div>
          <div className="min-h-0 flex-1">
            <InboxList rows={state.rows} selectedRowId={state.selectedRowId} unreadCount={state.unreadCount} compact />
          </div>
        </div>
        <AnimatePresence>
          {sheet && (
            <motion.div
              key="sheet"
              initial={{ y: "100%" }}
              animate={{ y: "0%" }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", stiffness: 240, damping: 30 }}
              className="absolute inset-x-0 bottom-0 rounded-t-3xl border-t border-border bg-card px-4 pb-5 pt-3 shadow-2xl shadow-neutral-950/25 dark:bg-neutral-900"
            >
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-neutral-300 dark:bg-neutral-700" />
              <SimPanel state={state} compact />
            </motion.div>
          )}
        </AnimatePresence>
        <AnimatePresence>
          {inConversation && (
            <motion.div
              key="conversation"
              initial={{ x: "100%" }}
              animate={{ x: "0%" }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 240, damping: 32 }}
              className="absolute inset-0 bg-card px-4 pt-4 dark:bg-neutral-900"
            >
              <SimPanel state={state} compact />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

export function SimStage({
  state,
  variant,
  showPointer,
  live,
}: {
  state: SimulationState;
  variant: StageVariant;
  showPointer: boolean;
  live: boolean;
}) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const { width, height } = STAGE_SIZE[variant];
  const compact = variant === "compact";
  return (
    <div
      ref={rootRef}
      className="relative select-none text-left text-foreground antialiased"
      style={{ width, height }}
    >
      <SimLiveContext.Provider value={live}>
        <SimWindow
          caption={state.chapterTitle}
          chapterIndex={state.chapterIndex}
          chapterProgress={state.chapterProgress}
          compact={compact}
        >
          {compact ? <CompactStage state={state} /> : <WideStage state={state} />}
        </SimWindow>
      </SimLiveContext.Provider>
      {showPointer && (
        <SimPointer
          pointer={state.pointer}
          rootRef={rootRef}
          restX={compact ? width * 0.7 : width * 0.82}
          restY={compact ? height * 0.62 : 360}
        />
      )}
    </div>
  );
}
