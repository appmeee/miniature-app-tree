"use client";

import React, { useState, useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  CuteCheckIcon,
  CuteXIcon,
  CuteEditIcon,
  CuteClockIcon,
  CuteBotIcon,
  CuteMessageIcon,
  CuteCalendarIcon,
  CuteTagIcon,
  CuteArchiveIcon,
  CuteAlertIcon,
} from "@/components/icons/cute-icons";
import type { PendingAction } from "@/hooks/use-pending-actions";

const ACTION_ICONS: Record<string, React.ReactNode> = {
  AUTO_REPLY: <CuteMessageIcon className="h-4 w-4" />,
  AUTO_DRAFT: <CuteEditIcon className="h-4 w-4" />,
  AUTO_CALENDAR: <CuteCalendarIcon className="h-4 w-4" />,
  AUTO_LABEL: <CuteTagIcon className="h-4 w-4" />,
  AUTO_ARCHIVE: <CuteArchiveIcon className="h-4 w-4" />,
};

const ACTION_LABELS: Record<string, string> = {
  AUTO_REPLY: "Auto Reply",
  AUTO_DRAFT: "Draft",
  AUTO_CALENDAR: "Calendar",
  AUTO_LABEL: "Label",
  AUTO_ARCHIVE: "Archive",
  AUTO_PRIORITIZE: "Prioritize",
  AUTO_SUMMARIZE: "Summarize",
  AUTO_REMINDER: "Reminder",
};

interface ActionReviewCardProps {
  action: PendingAction;
  onApprove: (id: string, modifiedContent?: string) => Promise<boolean>;
  onReject: (id: string, reason?: string) => Promise<boolean>;
  selected?: boolean;
  onSelect?: (id: string, selected: boolean) => void;
  compact?: boolean;
}

export function ActionReviewCard({
  action,
  onApprove,
  onReject,
  selected = false,
  onSelect,
  compact = false,
}: ActionReviewCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editedContent, setEditedContent] = useState(
    action.proposedContent ?? "",
  );
  const [isProcessing, setIsProcessing] = useState(false);

  const { confidencePercent, minutesRemaining } = useMemo(() => {
    const percent = Math.round(action.confidence * 100);
    const expiresAt = new Date(action.expiresAt);
    const timeRemaining = Math.max(0, expiresAt.getTime() - Date.now());
    const minutes = Math.floor(timeRemaining / 60000);
    return { confidencePercent: percent, minutesRemaining: minutes };
  }, [action.confidence, action.expiresAt]);

  const handleApprove = async () => {
    setIsProcessing(true);
    try {
      const content =
        isEditing && editedContent !== action.proposedContent
          ? editedContent
          : undefined;
      await onApprove(action.id, content);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReject = async () => {
    setIsProcessing(true);
    try {
      await onReject(action.id);
    } finally {
      setIsProcessing(false);
    }
  };

  if (compact) {
    return (
      <div
        className={cn(
          "group relative rounded-xl border bg-card transition-all duration-200",
          selected
            ? "border-primary/50 bg-primary/5 shadow-sm shadow-primary/10"
            : "border-border/60 hover:border-border hover:shadow-sm",
          isProcessing && "opacity-50 pointer-events-none",
        )}
      >
        {/* Selection checkbox - positioned absolutely */}
        {onSelect && (
          <div className="absolute left-3 top-3 z-10">
            <input
              type="checkbox"
              checked={selected}
              onChange={(e) => onSelect(action.id, e.target.checked)}
              className="h-4 w-4 rounded border-2 border-muted-foreground/30 bg-background
                         checked:border-primary checked:bg-primary cursor-pointer
                         focus:ring-2 focus:ring-primary/20 focus:ring-offset-0"
            />
          </div>
        )}

        {/* Main content area */}
        <div className={cn("p-4", onSelect && "pl-10")}>
          {/* Header: Action type + metadata */}
          <div className="flex items-start justify-between gap-3 mb-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary/20 to-primary/10 text-primary">
                {ACTION_ICONS[action.action] ?? (
                  <CuteBotIcon className="h-4 w-4" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-foreground">
                    {ACTION_LABELS[action.action] ?? action.action}
                  </span>
                  <span
                    className={cn(
                      "inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium tabular-nums",
                      confidencePercent >= 80
                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                        : confidencePercent >= 60
                          ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                          : "bg-red-500/15 text-red-600 dark:text-red-400",
                    )}
                  >
                    {confidencePercent}%
                  </span>
                </div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  {action.platform && (
                    <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/70">
                      {action.platform}
                    </span>
                  )}
                  {action.platform && action.conversation?.title && (
                    <span className="text-muted-foreground/40">·</span>
                  )}
                  {action.conversation?.title && (
                    <span className="text-xs text-muted-foreground truncate max-w-[180px]">
                      {action.conversation.title}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Message context */}
          {action.triggerMessage && (
            <div className="mb-3">
              <div className="rounded-lg bg-muted/40 border border-border/50 p-3">
                <div className="flex items-center gap-1.5 mb-1.5">
                  <div className="h-5 w-5 rounded-full bg-muted-foreground/20 flex items-center justify-center">
                    <span className="text-[10px] font-semibold text-muted-foreground uppercase">
                      {action.triggerMessage.from.charAt(0)}
                    </span>
                  </div>
                  <span className="text-xs font-medium text-foreground">
                    {action.triggerMessage.from}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed line-clamp-2">
                  {action.triggerMessage.content}
                </p>
              </div>
            </div>
          )}

          {/* Proposed reply */}
          {action.proposedContent && (
            <div className="mb-3">
              <div className="rounded-lg bg-emerald-500/8 border border-emerald-500/20 p-3">
                <div className="flex items-center gap-1.5 mb-1.5">
                  <div className="h-5 w-5 rounded-full bg-emerald-500/20 flex items-center justify-center">
                    <CuteBotIcon className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    Suggested Reply
                  </span>
                </div>
                <p className="text-sm text-foreground leading-relaxed line-clamp-2">
                  {action.proposedContent}
                </p>
              </div>
            </div>
          )}

          {/* Action buttons */}
          <div className="flex items-center gap-2 pt-1">
            <Button
              size="sm"
              variant="outline"
              onClick={handleReject}
              disabled={isProcessing}
              className="flex-1 h-8 text-xs font-medium border-red-200 dark:border-red-900/50
                         text-red-600 dark:text-red-400
                         hover:bg-red-50 dark:hover:bg-red-950/50
                         hover:border-red-300 dark:hover:border-red-800
                         transition-colors"
            >
              <CuteXIcon className="h-3.5 w-3.5 mr-1.5" />
              Reject
            </Button>
            <Button
              size="sm"
              onClick={handleApprove}
              disabled={isProcessing}
              className="flex-1 h-8 text-xs font-medium
                         bg-emerald-600 hover:bg-emerald-700
                         dark:bg-emerald-600 dark:hover:bg-emerald-500
                         text-white shadow-sm
                         transition-colors"
            >
              <CuteCheckIcon className="h-3.5 w-3.5 mr-1.5" />
              Approve
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <Card
      className={cn(
        "overflow-hidden transition-all",
        selected && "ring-2 ring-primary",
        isProcessing && "opacity-50",
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <div className="flex items-center gap-3">
          {onSelect && (
            <input
              type="checkbox"
              checked={selected}
              onChange={(e) => onSelect(action.id, e.target.checked)}
              className="h-4 w-4 rounded border-gray-300"
            />
          )}

          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
            {ACTION_ICONS[action.action] ?? <CuteBotIcon className="h-4 w-4" />}
          </div>

          <div>
            <div className="flex items-center gap-2">
              <span className="font-medium">
                {ACTION_LABELS[action.action] ?? action.action}
              </span>
              {action.platform && (
                <Badge variant="secondary" className="text-xs">
                  {action.platform}
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <CuteClockIcon className="h-3 w-3" />
              <span>
                {minutesRemaining > 0
                  ? `Expires in ${minutesRemaining}m`
                  : "Expired"}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Badge
            variant={
              confidencePercent >= 90
                ? "default"
                : confidencePercent >= 70
                  ? "secondary"
                  : "outline"
            }
            className={cn(
              confidencePercent >= 90 && "bg-green-500",
              confidencePercent >= 70 &&
                confidencePercent < 90 &&
                "bg-yellow-500",
              confidencePercent < 70 && "border-orange-300 text-orange-600",
            )}
          >
            {confidencePercent}% confidence
          </Badge>
        </div>
      </div>

      {/* Content */}
      <div className="p-4 space-y-3">
        {/* Reasoning */}
        <div className="flex items-start gap-2 text-sm text-muted-foreground">
          <CuteAlertIcon className="h-4 w-4 mt-0.5 flex-shrink-0" />
          <p>{action.reasoning}</p>
        </div>

        {/* Proposed Content */}
        {action.proposedContent && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Proposed {action.action === "AUTO_REPLY" ? "Reply" : "Content"}
              </span>
              <Button
                variant="ghost"
                size="sm"
                className="h-6 text-xs"
                onClick={() => setIsEditing(!isEditing)}
              >
                <CuteEditIcon className="h-3 w-3 mr-1" />
                {isEditing ? "Cancel" : "Edit"}
              </Button>
            </div>

            {isEditing ? (
              <Textarea
                value={editedContent}
                onChange={(e) => setEditedContent(e.target.value)}
                className="min-h-[100px] text-sm"
                placeholder="Edit the proposed content..."
              />
            ) : (
              <div className="rounded-lg bg-muted/50 p-3 text-sm">
                {action.proposedContent}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="flex items-center justify-end gap-2 border-t border-border px-4 py-3 bg-muted/30">
        <Button
          variant="outline"
          size="sm"
          onClick={handleReject}
          disabled={isProcessing}
          className="text-red-600 hover:text-red-700 hover:bg-red-50 hover:border-red-200"
        >
          <CuteXIcon className="h-4 w-4 mr-1" />
          Reject
        </Button>
        <Button
          size="sm"
          onClick={handleApprove}
          disabled={isProcessing}
          className="bg-green-600 hover:bg-green-700"
        >
          <CuteCheckIcon className="h-4 w-4 mr-1" />
          {isEditing ? "Approve with Edits" : "Approve"}
        </Button>
      </div>
    </Card>
  );
}
