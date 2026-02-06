"use client";

import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  CuteCheckIcon,
  CuteXIcon,
  CuteClockIcon,
  CuteEditIcon,
  CuteMessageIcon,
  CuteCalendarIcon,
  CuteTagIcon,
  CuteArchiveIcon,
  CuteBotIcon,
  CuteAlertIcon,
  CuteRefreshIcon,
  CuteLoaderIcon,
  CuteChevronDownIcon,
} from "@/components/icons/cute-icons";
import {
  useAgentActivity,
  type AgentActivityItem,
} from "@/hooks/use-agent-activity";
import type { AgentAction, ApprovalStatus } from "@prisma/client";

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

const STATUS_CONFIG: Record<
  ApprovalStatus,
  { icon: React.ReactNode; label: string; color: string }
> = {
  PENDING: {
    icon: <CuteClockIcon className="h-3 w-3" />,
    label: "Pending",
    color: "text-yellow-600 bg-yellow-50",
  },
  APPROVED: {
    icon: <CuteCheckIcon className="h-3 w-3" />,
    label: "Approved",
    color: "text-green-600 bg-green-50",
  },
  REJECTED: {
    icon: <CuteXIcon className="h-3 w-3" />,
    label: "Rejected",
    color: "text-red-600 bg-red-50",
  },
  EXPIRED: {
    icon: <CuteAlertIcon className="h-3 w-3" />,
    label: "Expired",
    color: "text-gray-600 bg-gray-50",
  },
  AUTO: {
    icon: <CuteCheckIcon className="h-3 w-3" />,
    label: "Auto",
    color: "text-blue-600 bg-blue-50",
  },
};

interface AgentActivityFeedProps {
  className?: string;
  maxHeight?: string;
  showFilters?: boolean;
}

export function AgentActivityFeed({
  className,
  maxHeight = "500px",
  showFilters = true,
}: AgentActivityFeedProps) {
  const [statusFilter, setStatusFilter] = useState<
    ApprovalStatus | undefined
  >();
  const [actionFilter, setActionFilter] = useState<AgentAction | undefined>();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const { items, isLoading, error, hasMore, loadMore, refresh } =
    useAgentActivity({
      status: statusFilter,
      action: actionFilter,
      limit: 20,
    });

  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
  };

  const renderActivityItem = (item: AgentActivityItem) => {
    const statusConfig = STATUS_CONFIG[item.status];
    const isExpanded = expandedId === item.id;

    return (
      <div
        key={item.id}
        className={cn(
          "border rounded-lg p-3 transition-colors cursor-pointer hover:bg-accent/50",
          isExpanded && "bg-accent/30",
        )}
        onClick={() => setExpandedId(isExpanded ? null : item.id)}
      >
        <div className="flex items-start gap-3">
          {/* Icon */}
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary flex-shrink-0">
            {ACTION_ICONS[item.action] ?? <CuteBotIcon className="h-4 w-4" />}
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">
                  {ACTION_LABELS[item.action] ?? item.action}
                </span>
                <Badge
                  variant="outline"
                  className={cn("text-xs h-5 gap-1", statusConfig.color)}
                >
                  {statusConfig.icon}
                  {statusConfig.label}
                </Badge>
                {item.wasModified && (
                  <Badge variant="secondary" className="text-xs h-5">
                    <CuteEditIcon className="h-2.5 w-2.5 mr-1" />
                    Edited
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">
                  {formatTime(item.createdAt)}
                </span>
                <CuteChevronDownIcon
                  className={cn(
                    "h-4 w-4 text-muted-foreground transition-transform",
                    isExpanded && "rotate-180",
                  )}
                />
              </div>
            </div>

            {/* Preview */}
            {!isExpanded && item.proposedContent && (
              <p className="text-xs text-muted-foreground mt-1 truncate">
                {item.proposedContent}
              </p>
            )}

            {/* Expanded details */}
            {isExpanded && (
              <div className="mt-3 space-y-3">
                {/* Confidence */}
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-muted-foreground">Confidence:</span>
                  <Badge
                    variant={item.confidence >= 0.85 ? "default" : "secondary"}
                    className={cn(
                      "text-xs",
                      item.confidence >= 0.9 && "bg-green-500",
                      item.confidence >= 0.7 &&
                        item.confidence < 0.9 &&
                        "bg-yellow-500",
                    )}
                  >
                    {Math.round(item.confidence * 100)}%
                  </Badge>
                </div>

                {/* Reasoning */}
                <div className="space-y-1">
                  <span className="text-xs text-muted-foreground">
                    Reasoning:
                  </span>
                  <p className="text-sm bg-muted/50 rounded p-2">
                    {item.reasoning}
                  </p>
                </div>

                {/* Proposed content */}
                {item.proposedContent && (
                  <div className="space-y-1">
                    <span className="text-xs text-muted-foreground">
                      Proposed:
                    </span>
                    <p className="text-sm bg-muted/50 rounded p-2">
                      {item.proposedContent}
                    </p>
                  </div>
                )}

                {/* Executed content (if different) */}
                {item.executedContent &&
                  item.executedContent !== item.proposedContent && (
                    <div className="space-y-1">
                      <span className="text-xs text-muted-foreground">
                        Executed:
                      </span>
                      <p className="text-sm bg-green-50 border border-green-200 rounded p-2">
                        {item.executedContent}
                      </p>
                    </div>
                  )}

                {/* Platform */}
                {item.platform && (
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-muted-foreground">Platform:</span>
                    <Badge variant="outline">{item.platform}</Badge>
                  </div>
                )}

                {/* Processed time */}
                {item.processedAt && (
                  <div className="text-xs text-muted-foreground">
                    Processed: {new Date(item.processedAt).toLocaleString()}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <Card className={cn("flex flex-col", className)}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <CuteBotIcon className="h-5 w-5 text-primary" />
            <CardTitle className="text-base">Activity</CardTitle>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => refresh()}
            disabled={isLoading}
          >
            <CuteRefreshIcon
              className={cn("h-4 w-4", isLoading && "animate-spin")}
            />
          </Button>
        </div>

        {/* Filters */}
        {showFilters && (
          <div className="flex items-center gap-2 mt-3">
            <Select
              value={statusFilter ?? "all"}
              onValueChange={(v) =>
                setStatusFilter(v === "all" ? undefined : (v as ApprovalStatus))
              }
            >
              <SelectTrigger className="h-8 w-32 text-xs">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="AUTO">Auto</SelectItem>
                <SelectItem value="APPROVED">Approved</SelectItem>
                <SelectItem value="REJECTED">Rejected</SelectItem>
                <SelectItem value="EXPIRED">Expired</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={actionFilter ?? "all"}
              onValueChange={(v) =>
                setActionFilter(v === "all" ? undefined : (v as AgentAction))
              }
            >
              <SelectTrigger className="h-8 w-32 text-xs">
                <SelectValue placeholder="Action" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All actions</SelectItem>
                <SelectItem value="AUTO_REPLY">Reply</SelectItem>
                <SelectItem value="AUTO_DRAFT">Draft</SelectItem>
                <SelectItem value="AUTO_CALENDAR">Calendar</SelectItem>
                <SelectItem value="AUTO_LABEL">Label</SelectItem>
                <SelectItem value="AUTO_ARCHIVE">Archive</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
      </CardHeader>

      <CardContent className="flex-1 pt-0">
        <ScrollArea style={{ maxHeight }}>
          {error && (
            <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-600 mb-3">
              {error}
            </div>
          )}

          {isLoading && items.length === 0 ? (
            <div className="flex items-center justify-center py-8">
              <CuteLoaderIcon className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <CuteBotIcon className="h-10 w-10 text-muted-foreground/50 mb-2" />
              <p className="text-sm text-muted-foreground">No activity yet</p>
            </div>
          ) : (
            <div className="space-y-2">
              {items.map(renderActivityItem)}

              {/* Load more */}
              {hasMore && (
                <Button
                  variant="ghost"
                  className="w-full text-sm"
                  onClick={loadMore}
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <CuteLoaderIcon className="h-4 w-4 animate-spin mr-2" />
                  ) : null}
                  Load more
                </Button>
              )}
            </div>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
