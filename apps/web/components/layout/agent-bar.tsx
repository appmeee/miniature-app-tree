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
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className={cn(
            "w-full flex-shrink-0 overflow-hidden border-b border-border bg-card text-card-foreground",
            className,
          )}
        >
          {isProcessing && !hasInsight && (
            <ProcessingBar label={processingLabel} />
          )}

          {hasInsight && !isProcessing && count === 0 && (
            <InsightBar
              insight={insight}
              onDismiss={onDismissInsight}
            />
          )}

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

function BannerIcon() {
  return (
    <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-brand-500/15">
      <CuteSparklesIcon className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" />
    </span>
  );
}

function ProcessingBar({ label }: { label?: string }) {
  return (
    <div>
      <div className="flex items-center gap-3 px-4 py-2">
        <span className="animate-pulse">
          <BannerIcon />
        </span>
        <p className="min-w-0 truncate text-sm font-medium text-foreground/80">
          {label || "Thinking..."}
        </p>
      </div>
      <div className="h-[2px] w-full overflow-hidden">
        <motion.div
          className="h-full w-2/5 bg-gradient-to-r from-transparent via-brand-500/60 to-transparent"
          animate={{ x: ["-100%", "250%"] }}
          transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
        />
      </div>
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
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2 sm:flex-nowrap">
      <div className="flex min-w-0 flex-1 basis-full items-center gap-3 sm:basis-auto">
        <BannerIcon />
        <p className="min-w-0 truncate text-sm font-medium text-foreground">
          {insight.message}
        </p>
        {insight.detail && (
          <p className="min-w-0 truncate text-sm text-muted-foreground">
            {insight.detail}
          </p>
        )}
      </div>
      <div className="flex w-full items-center justify-end gap-1.5 sm:w-auto sm:flex-shrink-0">
        {insight.actionLabel && insight.onAction && (
          <Button
            variant="ghost"
            size="sm"
            className="gap-1 text-brand-600 dark:text-brand-400"
            onClick={insight.onAction}
          >
            {insight.actionLabel}
            <CuteArrowRightIcon className="h-3 w-3" />
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon"
          className="text-muted-foreground hover:text-foreground"
          onClick={onDismiss}
          aria-label="Dismiss"
        >
          <CuteXIcon className="h-4 w-4" />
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
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2 sm:flex-nowrap">
      <div className="flex min-w-0 flex-1 basis-full items-center gap-3 sm:basis-auto">
        <BannerIcon />
        <p className="whitespace-nowrap text-sm font-medium text-foreground">
          {count} action{count !== 1 ? "s" : ""} ready
        </p>
        {pendingActions[0] && (
          <p className="min-w-0 truncate text-sm text-muted-foreground">
            {pendingActions[0].title}
            {count > 1 && ` +${count - 1} more`}
          </p>
        )}
      </div>
      <div className="flex w-full items-center justify-end gap-1.5 sm:w-auto sm:flex-shrink-0">
        <Button
          variant="ghost"
          size="sm"
          className="text-muted-foreground hover:text-foreground"
          onClick={onReview}
        >
          Review
        </Button>
        <Button variant="brand" size="sm" onClick={onApproveAll}>
          <CuteCheckIcon className="h-3.5 w-3.5 mr-1" />
          Approve
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="text-muted-foreground hover:text-destructive"
          onClick={onDismiss}
          aria-label="Dismiss all"
        >
          <CuteXIcon className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
