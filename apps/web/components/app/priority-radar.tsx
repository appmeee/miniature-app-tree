"use client";

import { useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PendingActionsPanel } from "@/components/agent/approval";
import {
  CuteChevronLeftIcon,
  CuteActivityIcon,
  CuteMessageSquareIcon,
  CuteZapIcon,
  CuteFilterIcon,
  CuteBotIcon,
  CuteSparklesIcon,
} from "@/components/icons/cute-icons";
import { cn } from "@/lib/utils";

// ============================================
// Types
// ============================================

export type RadarMode = "priority" | "actions" | "summary" | "pending";

export interface RadarPriority {
  messageId: string;
  priority: "urgent" | "high" | "normal" | "low";
  reason: string;
  content: string;
  sender: string;
  channel: string;
}

export interface RadarAction {
  task: string;
  assignee?: string;
  deadline?: string;
  source: string;
  platform: string;
}

export interface RadarSummary {
  summary: string;
  keyPoints: string[];
  actionItems: string[];
  sentiment: string;
}

interface PriorityRadarProps {
  isOpen: boolean;
  onClose: () => void;
  isDark: boolean;

  // Radar state
  mode: RadarMode;
  onModeChange: (mode: RadarMode) => void;
  priorities: RadarPriority[];
  actions: RadarAction[];
  summary: RadarSummary | null;
  pendingActionsCount: number;

  // Callbacks
  onPriorityClick: (messageId: string) => void;
  onAICommand: (command: string) => void;
}

// ============================================
// Component
// ============================================

export function PriorityRadar({
  isOpen,
  onClose,
  mode,
  onModeChange,
  priorities,
  actions,
  summary,
  pendingActionsCount,
  onPriorityClick,
  onAICommand,
}: PriorityRadarProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  // Focus trap - keep focus within the panel when open
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        return;
      }

      if (e.key !== "Tab") return;

      const panel = panelRef.current;
      if (!panel) return;

      const focusableElements = panel.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      const focusableArray = Array.from(focusableElements);
      const firstElement = focusableArray[0];
      const lastElement = focusableArray[focusableArray.length - 1];

      if (e.shiftKey) {
        // Shift+Tab: if on first element, go to last
        if (document.activeElement === firstElement) {
          e.preventDefault();
          lastElement?.focus();
        }
      } else {
        // Tab: if on last element, go to first
        if (document.activeElement === lastElement) {
          e.preventDefault();
          firstElement?.focus();
        }
      }
    },
    [onClose],
  );

  // Auto-focus first focusable element when panel opens
  useEffect(() => {
    if (isOpen && panelRef.current) {
      const firstFocusable = panelRef.current.querySelector<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      firstFocusable?.focus();
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const closeOnEscapeOutsidePanel = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (window.matchMedia("(min-width: 1280px)").matches) return;
      const isInsidePanel =
        event.target instanceof Node &&
        Boolean(panelRef.current?.contains(event.target));
      if (isInsidePanel) return;
      onClose();
    };

    document.addEventListener("keydown", closeOnEscapeOutsidePanel);
    return () =>
      document.removeEventListener("keydown", closeOnEscapeOutsidePanel);
  }, [isOpen, onClose]);

  return (
    <AnimatePresence initial={false}>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-40 bg-black/30 backdrop-blur-sm lg:hidden"
            onClick={onClose}
          />
          <motion.div
            data-testid="priority-radar-content-backdrop"
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-0 hidden bg-foreground/20 dark:bg-background/60 lg:block lg:z-10 xl:hidden"
            onClick={onClose}
          />
          <motion.div
            ref={panelRef}
            onKeyDown={handleKeyDown}
            initial={{ x: -360, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -360, opacity: 0 }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            className={cn(
              "fixed inset-y-0 left-0 z-50 flex w-full flex-col overflow-hidden sm:w-[360px]",
              "border-r border-border bg-background",
              "lg:absolute lg:inset-y-0 lg:left-0 lg:right-auto lg:z-10 lg:w-[360px]",
              "lg:border-r lg:border-l-0 lg:shadow-xl lg:shadow-black/20",
              "xl:static xl:z-auto xl:h-full xl:shrink-0 xl:shadow-none",
            )}
            role="dialog"
            aria-modal="true"
            aria-label="Priority Radar"
          >
            <div className="flex-shrink-0 border-b border-border">
              <div className="flex items-center justify-between gap-3 px-5 py-4">
                <h2 className="truncate text-lg font-semibold tracking-tight text-foreground">
                  {mode === "priority" && "Priority Radar"}
                  {mode === "actions" && "Action Items"}
                  {mode === "summary" && "Inbox Summary"}
                  {mode === "pending" && "Pending Actions"}
                </h2>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={onClose}
                  className="h-8 w-8 shrink-0 text-muted-foreground hover:text-foreground"
                >
                  <CuteChevronLeftIcon className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              <p className="mb-5 text-sm text-muted-foreground">
                {mode === "priority" && "Critical messages requiring attention"}
                {mode === "actions" && "Tasks extracted from your messages"}
                {mode === "summary" && "AI-generated overview of your inbox"}
                {mode === "pending" && "Agent actions awaiting your approval"}
              </p>

              {/* Priority Mode */}
              {mode === "priority" && (
                <PriorityList
                  items={priorities}
                  onItemClick={onPriorityClick}
                />
              )}

              {/* Actions Mode */}
              {mode === "actions" && <ActionsList items={actions} />}

              {/* Summary Mode */}
              {mode === "summary" && <SummaryView summary={summary} />}

              {/* Pending Mode */}
              {mode === "pending" && (
                <PendingActionsPanel
                  compact
                  embedded
                  className="border-0 shadow-none bg-transparent"
                />
              )}

              {/* AI Actions */}
              <AIActionsPanel
                mode={mode}
                pendingActionsCount={pendingActionsCount}
                onModeChange={onModeChange}
                onAICommand={onAICommand}
              />
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

// ============================================
// Sub-components
// ============================================

function PriorityList({
  items,
  onItemClick,
}: {
  items: RadarPriority[];
  onItemClick: (messageId: string) => void;
}) {
  if (items.length === 0) {
    return (
      <EmptyState
        icon={CuteZapIcon}
        title="No priorities yet"
        description="Run /prioritize to analyze your inbox"
      />
    );
  }

  return (
    <div className="space-y-4">
      {items.map((item, index) => (
        <motion.div
          key={item.messageId}
          initial={{ x: -50, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ delay: index * 0.1 }}
          className={cn(
            "p-4 rounded-xl border cursor-pointer transition-all hover:scale-[1.02]",
            item.priority === "urgent"
              ? "bg-red-500/10 border-red-500/30 hover:border-red-500/50"
              : "bg-amber-500/10 border-amber-500/30 hover:border-amber-500/50",
          )}
          onClick={() => onItemClick(item.messageId)}
        >
          <div className="flex items-center gap-2 mb-2">
            <span
              className={cn(
                "px-2 py-0.5 rounded text-xs font-medium uppercase",
                item.priority === "urgent"
                  ? "bg-red-500/20 text-red-400"
                  : "bg-amber-500/20 text-amber-400",
              )}
            >
              {item.priority}
            </span>
            <span className="text-xs text-muted-foreground">{item.channel}</span>
          </div>
          <p className="font-medium text-sm mb-1">{item.sender}</p>
          <p className="text-sm text-muted-foreground line-clamp-2">{item.content}</p>
          <p className="text-xs text-muted-foreground mt-2 italic">{item.reason}</p>
        </motion.div>
      ))}
    </div>
  );
}

function ActionsList({ items }: { items: RadarAction[] }) {
  if (items.length === 0) {
    return (
      <EmptyState
        icon={CuteActivityIcon}
        title="No action items yet"
        description="Run /actions to extract tasks"
      />
    );
  }

  return (
    <div className="space-y-3">
      {items.map((action, index) => (
        <motion.div
          key={index}
          initial={{ x: -50, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ delay: index * 0.1 }}
          className="p-4 rounded-xl bg-brand-500/10 border border-brand-500/30"
        >
          <div className="flex items-start gap-3">
            <div className="w-5 h-5 rounded-full border-2 border-brand-500 flex-shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="font-medium text-sm">{action.task}</p>
              {action.assignee && (
                <p className="text-xs text-muted-foreground mt-1">
                  Assignee: {action.assignee}
                </p>
              )}
              {action.deadline && (
                <p className="text-xs text-amber-400 mt-1">
                  Due: {action.deadline}
                </p>
              )}
              <p className="text-xs text-muted-foreground mt-2 truncate">
                From: {action.source}
              </p>
            </div>
          </div>
        </motion.div>
      ))}
    </div>
  );
}

function SummaryView({ summary }: { summary: RadarSummary | null }) {
  if (!summary) {
    return (
      <EmptyState
        icon={CuteMessageSquareIcon}
        title="No summary yet"
        description="Run /summarize to get an overview"
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-xl bg-cyan-500/10 border border-cyan-500/30">
        <p className="text-sm leading-relaxed">{summary.summary}</p>
      </div>

      {summary.keyPoints.length > 0 && (
        <div>
          <h3 className="text-xs font-semibold uppercase text-muted-foreground mb-2">
            Key Points
          </h3>
          <ul className="space-y-2">
            {summary.keyPoints.map((point, i) => (
              <li key={i} className="flex items-start gap-2 text-sm">
                <span className="text-brand-500 mt-1">•</span>
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {summary.actionItems.length > 0 && (
        <div>
          <h3 className="text-xs font-semibold uppercase text-muted-foreground mb-2">
            Action Items
          </h3>
          <ul className="space-y-2">
            {summary.actionItems.map((item, i) => (
              <li key={i} className="flex items-start gap-2 text-sm">
                <span className="text-amber-500 mt-1">→</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex items-center gap-2 pt-2">
        <span className="text-xs text-muted-foreground">Sentiment:</span>
        <span
          className={cn(
            "px-2 py-0.5 rounded text-xs font-medium",
            summary.sentiment === "positive" &&
              "bg-emerald-500/20 text-emerald-400",
            summary.sentiment === "negative" && "bg-red-500/20 text-red-400",
            summary.sentiment === "neutral" && "bg-muted text-muted-foreground",
            summary.sentiment === "mixed" && "bg-amber-500/20 text-amber-400",
          )}
        >
          {summary.sentiment}
        </span>
      </div>
    </div>
  );
}

function AIActionsPanel({
  mode,
  pendingActionsCount,
  onModeChange,
  onAICommand,
}: {
  mode: RadarMode;
  pendingActionsCount: number;
  onModeChange: (mode: RadarMode) => void;
  onAICommand: (command: string) => void;
}) {
  return (
    <Card className="mt-8 p-4">
      <div className="flex items-center gap-2 mb-3">
        <CuteSparklesIcon className="h-5 w-5 text-brand-400" />
        <span className="font-semibold text-sm">AI Assistant</span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button
          size="sm"
          variant="ghost"
          onClick={() => onAICommand("prioritize")}
          className="justify-start text-xs"
        >
          <CuteZapIcon className="h-3 w-3 mr-2" />
          Prioritize
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => onAICommand("summarize")}
          className="justify-start text-xs"
        >
          <CuteMessageSquareIcon className="h-3 w-3 mr-2" />
          Summarize
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => onAICommand("actions")}
          className="justify-start text-xs"
        >
          <CuteActivityIcon className="h-3 w-3 mr-2" />
          Extract Actions
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => onAICommand("reply")}
          className="justify-start text-xs"
        >
          <CuteFilterIcon className="h-3 w-3 mr-2" />
          Smart Reply
        </Button>
      </div>

      {/* Pending Actions Button */}
      {pendingActionsCount > 0 && (
        <Button
          size="sm"
          variant={mode === "pending" ? "secondary" : "outline"}
          onClick={() => onModeChange("pending")}
          className="w-full mt-3 justify-center text-xs"
        >
          <CuteBotIcon className="h-3 w-3 mr-2" />
          View Pending ({pendingActionsCount})
        </Button>
      )}
    </Card>
  );
}
