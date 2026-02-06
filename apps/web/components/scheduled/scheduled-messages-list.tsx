"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  format,
  differenceInSeconds,
  differenceInMinutes,
  differenceInHours,
  differenceInDays,
} from "date-fns";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/context";
import {
  useScheduledMessages,
  type ScheduledMessage,
} from "@/hooks/use-scheduled-messages";

// Icons
function ClockIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  );
}

function CheckCircleIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </svg>
  );
}

function XCircleIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="10" />
      <line x1="15" y1="9" x2="9" y2="15" />
      <line x1="9" y1="9" x2="15" y2="15" />
    </svg>
  );
}

function AlertCircleIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  );
}

function EditIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
    </svg>
  );
}

function TrashIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      <line x1="10" y1="11" x2="10" y2="17" />
      <line x1="14" y1="11" x2="14" y2="17" />
    </svg>
  );
}

function EyeIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function MailIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
      <polyline points="22,6 12,13 2,6" />
    </svg>
  );
}

// Shared clock hook - single interval for entire list
function useSharedClock(): number {
  const [now, setNow] = React.useState(() => Date.now());

  React.useEffect(() => {
    const interval = setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  return now;
}

// Context to share the clock across all message cards
const SharedClockContext = React.createContext<number>(Date.now());

function formatCountdown(targetDate: Date, nowTimestamp: number): string {
  const now = new Date(nowTimestamp);
  const diffInSeconds = differenceInSeconds(targetDate, now);

  if (diffInSeconds <= 0) {
    return "Sending now...";
  }

  const days = differenceInDays(targetDate, now);
  const hours = differenceInHours(targetDate, now) % 24;
  const minutes = differenceInMinutes(targetDate, now) % 60;
  const seconds = diffInSeconds % 60;

  if (days > 0) {
    return `${days}d ${hours}h ${minutes}m`;
  }
  if (hours > 0) {
    return `${hours}h ${minutes}m ${seconds}s`;
  }
  if (minutes > 0) {
    return `${minutes}m ${seconds}s`;
  }
  return `${seconds}s`;
}

// Status badge component
function StatusBadge({ status }: { status: ScheduledMessage["status"] }) {
  const { t } = useTranslation();

  const statusConfig = {
    PENDING: {
      variant: "secondary" as const,
      icon: <ClockIcon className="w-3 h-3" />,
      label: t("scheduled.status.pending"),
      className: "bg-brand-500/10 text-brand-500 border-brand-500/20",
    },
    SENT: {
      variant: "default" as const,
      icon: <CheckCircleIcon className="w-3 h-3" />,
      label: t("scheduled.status.sent"),
      className:
        "bg-semantic-success/10 text-semantic-success border-semantic-success/20",
    },
    CANCELLED: {
      variant: "outline" as const,
      icon: <XCircleIcon className="w-3 h-3" />,
      label: t("scheduled.status.cancelled"),
      className: "bg-muted text-muted-foreground border-border",
    },
    FAILED: {
      variant: "destructive" as const,
      icon: <AlertCircleIcon className="w-3 h-3" />,
      label: t("scheduled.status.failed"),
      className: "bg-destructive/10 text-destructive border-destructive/20",
    },
  };

  const config = statusConfig[status];

  return (
    <Badge className={cn("gap-1 font-medium", config.className)}>
      {config.icon}
      {config.label}
    </Badge>
  );
}

// Countdown component - pure computation using shared clock
function Countdown({ scheduledAt }: { scheduledAt: string }) {
  const now = React.useContext(SharedClockContext);
  const countdown = React.useMemo(
    () => formatCountdown(new Date(scheduledAt), now),
    [scheduledAt, now],
  );

  return (
    <span className="font-mono text-xs bg-brand-500/10 text-brand-500 px-2 py-0.5 rounded">
      {countdown}
    </span>
  );
}

// Single message card
interface ScheduledMessageCardProps {
  message: ScheduledMessage;
  onCancel: (id: string) => Promise<void>;
  onEdit?: (message: ScheduledMessage) => void;
  onView?: (message: ScheduledMessage) => void;
}

function ScheduledMessageCard({
  message,
  onCancel,
  onEdit,
  onView,
}: ScheduledMessageCardProps) {
  const { t } = useTranslation();
  const [cancelling, setCancelling] = React.useState(false);

  const handleCancel = async () => {
    setCancelling(true);
    try {
      await onCancel(message.id);
    } catch (error) {
      console.error("Failed to cancel:", error);
    } finally {
      setCancelling(false);
    }
  };

  const isPending = message.status === "PENDING";
  const scheduledDate = new Date(message.scheduledAt);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className={cn(
        "p-4 rounded-xl border transition-all duration-200",
        "bg-card hover:bg-card/80",
        isPending
          ? "border-brand-500/20 hover:border-brand-500/40"
          : "border-border/50 hover:border-border",
      )}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-center gap-2">
          <div
            className={cn(
              "p-2 rounded-lg",
              isPending ? "bg-brand-500/10" : "bg-muted",
            )}
          >
            <MailIcon
              className={cn(
                "w-4 h-4",
                isPending ? "text-brand-500" : "text-muted-foreground",
              )}
            />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <StatusBadge status={message.status} />
              {isPending && <Countdown scheduledAt={message.scheduledAt} />}
            </div>
            <div className="text-xs text-muted-foreground mt-1">
              {format(scheduledDate, "EEE, MMM d, yyyy")} at{" "}
              {format(scheduledDate, "h:mm a")}
            </div>
          </div>
        </div>
      </div>

      {/* Recipients */}
      <div className="mb-2">
        <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
          {t("scheduled.to")}
        </div>
        <div className="text-sm truncate">
          {message.to.slice(0, 2).join(", ")}
          {message.to.length > 2 && (
            <span className="text-muted-foreground">
              {" "}
              +{message.to.length - 2} {t("scheduled.more")}
            </span>
          )}
        </div>
      </div>

      {/* Subject */}
      {message.subject && (
        <div className="mb-2">
          <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
            {t("scheduled.subject")}
          </div>
          <div className="text-sm font-medium truncate">{message.subject}</div>
        </div>
      )}

      {/* Preview */}
      <div className="mb-3">
        <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
          {t("scheduled.preview")}
        </div>
        <div className="text-sm text-muted-foreground line-clamp-2">
          {message.body.substring(0, 150)}
          {message.body.length > 150 && "..."}
        </div>
      </div>

      {/* Error message for failed */}
      {message.status === "FAILED" && message.errorMessage && (
        <div className="mb-3 p-2 rounded-lg bg-destructive/10 border border-destructive/20">
          <div className="flex items-start gap-2">
            <AlertCircleIcon className="w-4 h-4 text-destructive shrink-0 mt-0.5" />
            <div className="text-xs text-destructive">
              {message.errorMessage}
            </div>
          </div>
        </div>
      )}

      {/* Channel info */}
      {message.channel && (
        <div className="mb-3 flex items-center gap-2 text-xs text-muted-foreground">
          <span>via</span>
          <Badge variant="outline" className="text-xs">
            {message.channel.name || message.channel.type}
          </Badge>
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center gap-2 pt-2 border-t border-border/50">
        {onView && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onView(message)}
            className="gap-1.5"
          >
            <EyeIcon className="w-3.5 h-3.5" />
            {t("scheduled.actions.view")}
          </Button>
        )}
        {isPending && onEdit && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onEdit(message)}
            className="gap-1.5"
          >
            <EditIcon className="w-3.5 h-3.5" />
            {t("scheduled.actions.edit")}
          </Button>
        )}
        {isPending && (
          <Button
            variant="ghost"
            size="sm"
            onClick={handleCancel}
            disabled={cancelling}
            className="gap-1.5 text-destructive hover:text-destructive hover:bg-destructive/10 ml-auto"
          >
            {cancelling ? (
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                className="w-3.5 h-3.5 border-2 border-destructive/30 border-t-destructive rounded-full"
              />
            ) : (
              <TrashIcon className="w-3.5 h-3.5" />
            )}
            {t("scheduled.actions.cancel")}
          </Button>
        )}
      </div>
    </motion.div>
  );
}

// Empty state
function EmptyState({ status }: { status?: string }) {
  const { t } = useTranslation();

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center justify-center py-12 text-center"
    >
      <div className="w-16 h-16 rounded-full bg-muted/50 flex items-center justify-center mb-4">
        <ClockIcon className="w-8 h-8 text-muted-foreground/50" />
      </div>
      <h3 className="text-lg font-medium mb-2">{t("scheduled.empty.title")}</h3>
      <p className="text-sm text-muted-foreground max-w-xs">
        {status === "PENDING"
          ? t("scheduled.empty.pendingDescription")
          : t("scheduled.empty.description")}
      </p>
    </motion.div>
  );
}

// Loading skeleton
function LoadingSkeleton() {
  return (
    <div className="space-y-4">
      {[1, 2, 3].map((i) => (
        <div
          key={i}
          className="p-4 rounded-xl border border-border/50 bg-card animate-pulse"
        >
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-lg bg-muted" />
            <div className="flex-1">
              <div className="h-4 w-20 bg-muted rounded mb-2" />
              <div className="h-3 w-32 bg-muted rounded" />
            </div>
          </div>
          <div className="h-3 w-48 bg-muted rounded mb-2" />
          <div className="h-3 w-full bg-muted rounded mb-2" />
          <div className="h-3 w-2/3 bg-muted rounded" />
        </div>
      ))}
    </div>
  );
}

export interface ScheduledMessagesListProps {
  /** Filter by status */
  status?: "PENDING" | "SENT" | "CANCELLED" | "FAILED";
  /** Show grouped by status */
  grouped?: boolean;
  /** Maximum messages to show */
  limit?: number;
  /** Callback when edit is clicked */
  onEdit?: (message: ScheduledMessage) => void;
  /** Callback when view is clicked */
  onView?: (message: ScheduledMessage) => void;
  /** Additional className */
  className?: string;
}

/**
 * ScheduledMessagesList - Displays a list of scheduled messages with status, countdown, and actions.
 *
 * Features:
 * - Live countdown for pending messages
 * - Status badges (PENDING, SENT, CANCELLED, FAILED)
 * - Cancel/Edit/View actions
 * - Group by status option
 * - Loading and empty states
 *
 * @example
 * ```tsx
 * <ScheduledMessagesList
 *   status="PENDING"
 *   onEdit={(message) => openEditDialog(message)}
 * />
 * ```
 */
export function ScheduledMessagesList({
  status,
  grouped = false,
  limit,
  onEdit,
  onView,
  className,
}: ScheduledMessagesListProps) {
  const { t } = useTranslation();
  const {
    messages,
    groupedMessages,
    isLoading,
    error,
    cancelMessage,
    refetch,
  } = useScheduledMessages(status);

  // Single shared clock for all countdown components - 1 interval instead of N
  const now = useSharedClock();

  const handleCancel = async (id: string) => {
    await cancelMessage(id);
  };

  if (isLoading) {
    return (
      <div className={className}>
        <LoadingSkeleton />
      </div>
    );
  }

  if (error) {
    return (
      <div
        className={cn(
          "p-4 rounded-lg bg-destructive/10 text-destructive",
          className,
        )}
      >
        <div className="flex items-center gap-2">
          <AlertCircleIcon className="w-4 h-4" />
          <span>{error}</span>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => refetch()}
          className="mt-2"
        >
          {t("scheduled.retry")}
        </Button>
      </div>
    );
  }

  const displayMessages = limit ? messages.slice(0, limit) : messages;

  if (displayMessages.length === 0) {
    return (
      <div className={className}>
        <EmptyState status={status} />
      </div>
    );
  }

  if (grouped && groupedMessages) {
    return (
      <SharedClockContext.Provider value={now}>
        <div className={cn("space-y-6", className)}>
          {/* Pending */}
          {groupedMessages.pending.length > 0 && (
            <div>
              <h3 className="text-sm font-medium text-muted-foreground mb-3 flex items-center gap-2">
                <ClockIcon className="w-4 h-4" />
                {t("scheduled.groups.pending")} (
                {groupedMessages.pending.length})
              </h3>
              <div className="space-y-3">
                <AnimatePresence mode="popLayout">
                  {groupedMessages.pending.map((message) => (
                    <ScheduledMessageCard
                      key={message.id}
                      message={message}
                      onCancel={handleCancel}
                      onEdit={onEdit}
                      onView={onView}
                    />
                  ))}
                </AnimatePresence>
              </div>
            </div>
          )}

          {/* Sent */}
          {groupedMessages.sent.length > 0 && (
            <div>
              <h3 className="text-sm font-medium text-muted-foreground mb-3 flex items-center gap-2">
                <CheckCircleIcon className="w-4 h-4" />
                {t("scheduled.groups.sent")} ({groupedMessages.sent.length})
              </h3>
              <div className="space-y-3">
                <AnimatePresence mode="popLayout">
                  {groupedMessages.sent.map((message) => (
                    <ScheduledMessageCard
                      key={message.id}
                      message={message}
                      onCancel={handleCancel}
                      onView={onView}
                    />
                  ))}
                </AnimatePresence>
              </div>
            </div>
          )}

          {/* Failed */}
          {groupedMessages.failed.length > 0 && (
            <div>
              <h3 className="text-sm font-medium text-muted-foreground mb-3 flex items-center gap-2">
                <AlertCircleIcon className="w-4 h-4" />
                {t("scheduled.groups.failed")} ({groupedMessages.failed.length})
              </h3>
              <div className="space-y-3">
                <AnimatePresence mode="popLayout">
                  {groupedMessages.failed.map((message) => (
                    <ScheduledMessageCard
                      key={message.id}
                      message={message}
                      onCancel={handleCancel}
                      onView={onView}
                    />
                  ))}
                </AnimatePresence>
              </div>
            </div>
          )}

          {/* Cancelled */}
          {groupedMessages.cancelled.length > 0 && (
            <div>
              <h3 className="text-sm font-medium text-muted-foreground mb-3 flex items-center gap-2">
                <XCircleIcon className="w-4 h-4" />
                {t("scheduled.groups.cancelled")} (
                {groupedMessages.cancelled.length})
              </h3>
              <div className="space-y-3">
                <AnimatePresence mode="popLayout">
                  {groupedMessages.cancelled.map((message) => (
                    <ScheduledMessageCard
                      key={message.id}
                      message={message}
                      onCancel={handleCancel}
                      onView={onView}
                    />
                  ))}
                </AnimatePresence>
              </div>
            </div>
          )}
        </div>
      </SharedClockContext.Provider>
    );
  }

  return (
    <SharedClockContext.Provider value={now}>
      <div className={cn("space-y-3", className)}>
        <AnimatePresence mode="popLayout">
          {displayMessages.map((message) => (
            <ScheduledMessageCard
              key={message.id}
              message={message}
              onCancel={handleCancel}
              onEdit={onEdit}
              onView={onView}
            />
          ))}
        </AnimatePresence>
      </div>
    </SharedClockContext.Provider>
  );
}

export default ScheduledMessagesList;
