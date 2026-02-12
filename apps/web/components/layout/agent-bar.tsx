"use client";

import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  CuteSparklesIcon,
  CuteCheckIcon,
  CuteXIcon,
  CuteArrowRightIcon,
} from "@/components/icons/cute-icons";
import type { AgentInsight } from "@/hooks/use-ai-commands";

export interface PendingAction {
  id: string;
  type: "reply" | "archive" | "label" | "forward" | "schedule";
  title: string;
  description?: string;
  conversationId?: string;
}

interface AgentBarProps {
  className?: string;
  pendingActions?: PendingAction[];
  isProcessing?: boolean;
  processingLabel?: string;
  insight?: AgentInsight | null;
  sidebarCollapsed?: boolean;
  onReview?: () => void;
  onApproveAll?: () => void;
  onDismiss?: () => void;
  onDismissInsight?: () => void;
}

export function AgentBar({
  className,
  pendingActions = [],
  isProcessing = false,
  processingLabel,
  insight,
  sidebarCollapsed,
  onReview,
  onApproveAll,
  onDismiss,
  onDismissInsight,
}: AgentBarProps) {
  const count = pendingActions.length;
  const hasInsight = !!insight;
  const isVisible = count > 0 || isProcessing || hasInsight;

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ y: 80, opacity: 0, scale: 0.95 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ y: 80, opacity: 0, scale: 0.95 }}
          transition={{ type: "spring", damping: 28, stiffness: 350 }}
          className={cn(
            "fixed bottom-16 lg:bottom-4 z-40",
            "left-1/2 -translate-x-1/2",
            "w-[calc(100%-2rem)] max-w-lg",
            className,
          )}
        >
          {/* Processing state — compact pill */}
          {isProcessing && !hasInsight && (
            <ProcessingBar label={processingLabel} />
          )}

          {/* Insight state — contextual result bubble */}
          {hasInsight && !isProcessing && count === 0 && (
            <InsightBar
              insight={insight}
              onDismiss={onDismissInsight}
            />
          )}

          {/* Pending actions state — approval bar */}
          {count > 0 && !isProcessing && (
            <PendingBar
              pendingActions={pendingActions}
              onReview={onReview}
              onApproveAll={onApproveAll}
              onDismiss={onDismiss}
            />
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function ProcessingBar({ label }: { label?: string }) {
  return (
    <div className="relative overflow-hidden rounded-full bg-foreground/[0.06] dark:bg-white/[0.08] backdrop-blur-md border border-foreground/[0.06] dark:border-white/[0.08] shadow-lg">
      <div className="flex items-center gap-3 px-4 py-3">
        {/* Animated sparkle icon */}
        <div className="relative flex-shrink-0">
          <motion.div
            className="w-7 h-7 rounded-full flex items-center justify-center bg-brand-500/15"
            animate={{ scale: [1, 1.1, 1] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
          >
            <CuteSparklesIcon className="h-3.5 w-3.5 text-brand-500" />
          </motion.div>
          {/* Spinning ring */}
          <motion.div
            className="absolute inset-[-1px] rounded-full border-[1.5px] border-brand-400/40 border-t-brand-500"
            animate={{ rotate: 360 }}
            transition={{ duration: 1.2, repeat: Infinity, ease: "linear" }}
          />
        </div>

        <p className="text-sm font-medium text-foreground/80 dark:text-white/80 truncate">
          {label || "Thinking..."}
        </p>
      </div>

      {/* Subtle progress shimmer */}
      <motion.div
        className="absolute bottom-0 left-0 h-[2px] bg-gradient-to-r from-transparent via-brand-500/60 to-transparent"
        animate={{ x: ["-100%", "200%"] }}
        transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
        style={{ width: "40%" }}
      />
    </div>
  );
}

function InsightBar({
  insight,
  onDismiss,
}: {
  insight: AgentInsight;
  onDismiss?: () => void;
}) {
  return (
    <div className="rounded-2xl bg-foreground/[0.04] dark:bg-white/[0.06] backdrop-blur-md border border-foreground/[0.06] dark:border-white/[0.08] shadow-lg overflow-hidden">
      <div className="flex items-start gap-3 p-4">
        {/* AI avatar */}
        <div className="w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center bg-gradient-to-br from-brand-400 to-brand-600 shadow-sm">
          <CuteSparklesIcon className="h-4 w-4 text-white" />
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0 pt-0.5">
          <p className="text-sm font-medium text-foreground dark:text-white leading-snug">
            {insight.message}
          </p>
          {insight.detail && (
            <p className="text-xs text-muted-foreground mt-1 truncate">
              {insight.detail}
            </p>
          )}
          {insight.actionLabel && insight.onAction && (
            <button
              onClick={insight.onAction}
              className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 dark:text-brand-400 hover:text-brand-700 dark:hover:text-brand-300 mt-2 transition-colors"
            >
              {insight.actionLabel}
              <CuteArrowRightIcon className="h-3 w-3" />
            </button>
          )}
        </div>

        {/* Dismiss */}
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 -mt-0.5 -mr-1 text-muted-foreground hover:text-foreground flex-shrink-0"
          onClick={onDismiss}
          aria-label="Dismiss"
        >
          <CuteXIcon className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

function PendingBar({
  pendingActions,
  onReview,
  onApproveAll,
  onDismiss,
}: {
  pendingActions: PendingAction[];
  onReview?: () => void;
  onApproveAll?: () => void;
  onDismiss?: () => void;
}) {
  const count = pendingActions.length;

  return (
    <div className="rounded-2xl bg-foreground/[0.04] dark:bg-white/[0.06] backdrop-blur-md border border-foreground/[0.06] dark:border-white/[0.08] shadow-lg overflow-hidden">
      <div className="flex items-center justify-between p-3 pl-4">
        {/* Left: Status */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center bg-gradient-to-br from-brand-400 to-brand-600 shadow-sm">
            <CuteSparklesIcon className="h-4 w-4 text-white" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground dark:text-white">
              {count} action{count !== 1 ? "s" : ""} ready
            </p>
            {pendingActions[0] && (
              <p className="text-xs text-muted-foreground truncate">
                {pendingActions[0].title}
                {count > 1 && ` +${count - 1} more`}
              </p>
            )}
          </div>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-muted-foreground hover:text-destructive"
            onClick={onDismiss}
            aria-label="Dismiss all"
          >
            <CuteXIcon className="h-4 w-4" />
          </Button>

          <Button
            variant="ghost"
            size="sm"
            className="text-muted-foreground hover:text-foreground h-8 text-xs"
            onClick={onReview}
          >
            Review
          </Button>

          <Button
            size="sm"
            className="bg-brand-500 hover:bg-brand-600 text-white h-8 text-xs shadow-sm"
            onClick={onApproveAll}
          >
            <CuteCheckIcon className="h-3.5 w-3.5 mr-1" />
            Approve
          </Button>
        </div>
      </div>
    </div>
  );
}
