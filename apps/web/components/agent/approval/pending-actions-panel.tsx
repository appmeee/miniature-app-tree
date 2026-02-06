"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import {
  CuteRefreshIcon,
  CuteCheckCheckIcon,
  CuteXCircleIcon,
  CuteBotIcon,
  CuteChevronDownIcon,
  CuteChevronUpIcon,
  CuteLoaderIcon,
} from "@/components/icons/cute-icons";
import {
  usePendingActions,
  type PendingAction,
} from "@/hooks/use-pending-actions";
import { ActionReviewCard } from "./action-review-card";

type FilterType = "all" | "high-confidence" | "low-confidence";

interface PendingActionsPanelProps {
  className?: string;
  compact?: boolean;
  maxHeight?: string;
  /** When true, disables internal scroll and lets parent handle scrolling */
  embedded?: boolean;
  onActionProcessed?: (
    action: PendingAction,
    status: "approved" | "rejected",
  ) => void;
}

export function PendingActionsPanel({
  className,
  compact = false,
  maxHeight = "600px",
  embedded = false,
  onActionProcessed,
}: PendingActionsPanelProps) {
  const {
    actions,
    isLoading,
    error,
    approve,
    reject,
    batchApprove,
    batchReject,
    refresh,
  } = usePendingActions();

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState<FilterType>("all");
  const [isExpanded, setIsExpanded] = useState(true);
  const [isBatchProcessing, setIsBatchProcessing] = useState(false);

  // Filter actions based on confidence
  const filteredActions = actions.filter((action) => {
    if (filter === "high-confidence") return action.confidence >= 0.85;
    if (filter === "low-confidence") return action.confidence < 0.85;
    return true;
  });

  // Selection handlers
  const handleSelect = (id: string, selected: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (selected) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  };

  const handleSelectAll = () => {
    if (selectedIds.size === filteredActions.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredActions.map((a) => a.id)));
    }
  };

  // Action handlers
  const handleApprove = async (id: string, modifiedContent?: string) => {
    const success = await approve(id, modifiedContent);
    if (success) {
      const action = actions.find((a) => a.id === id);
      if (action) onActionProcessed?.(action, "approved");
      selectedIds.delete(id);
      setSelectedIds(new Set(selectedIds));
    }
    return success;
  };

  const handleReject = async (id: string, reason?: string) => {
    const success = await reject(id, reason);
    if (success) {
      const action = actions.find((a) => a.id === id);
      if (action) onActionProcessed?.(action, "rejected");
      selectedIds.delete(id);
      setSelectedIds(new Set(selectedIds));
    }
    return success;
  };

  const handleBatchApprove = async () => {
    if (selectedIds.size === 0) return;
    setIsBatchProcessing(true);
    try {
      const result = await batchApprove(Array.from(selectedIds));
      result.approved.forEach((id) => {
        const action = actions.find((a) => a.id === id);
        if (action) onActionProcessed?.(action, "approved");
      });
      setSelectedIds(new Set());
    } finally {
      setIsBatchProcessing(false);
    }
  };

  const handleBatchReject = async () => {
    if (selectedIds.size === 0) return;
    setIsBatchProcessing(true);
    try {
      const result = await batchReject(Array.from(selectedIds));
      result.rejected.forEach((id) => {
        const action = actions.find((a) => a.id === id);
        if (action) onActionProcessed?.(action, "rejected");
      });
      setSelectedIds(new Set());
    } finally {
      setIsBatchProcessing(false);
    }
  };

  // Count by confidence
  const highConfidenceCount = actions.filter(
    (a) => a.confidence >= 0.85,
  ).length;
  const lowConfidenceCount = actions.filter((a) => a.confidence < 0.85).length;

  if (!isExpanded) {
    return (
      <Card
        className={cn("cursor-pointer", className)}
        onClick={() => setIsExpanded(true)}
      >
        <div className="flex items-center justify-between p-4">
          <div className="flex items-center gap-3">
            <CuteBotIcon className="h-5 w-5 text-primary" />
            <span className="font-medium">Pending Actions</span>
            {actions.length > 0 && (
              <Badge variant="default">{actions.length}</Badge>
            )}
          </div>
          <CuteChevronDownIcon className="h-4 w-4 text-muted-foreground" />
        </div>
      </Card>
    );
  }

  return (
    <Card className={cn("flex flex-col", className)}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <CuteBotIcon className="h-5 w-5 text-primary" />
            <CardTitle className="text-base">Pending Actions</CardTitle>
            {actions.length > 0 && (
              <Badge variant="secondary">{actions.length}</Badge>
            )}
          </div>
          <div className="flex items-center gap-1">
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
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => setIsExpanded(false)}
            >
              <CuteChevronUpIcon className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Filter tabs */}
        <Tabs
          value={filter}
          onValueChange={(v) => setFilter(v as FilterType)}
          className="mt-3"
        >
          <TabsList className="h-8">
            <TabsTrigger value="all" className="text-xs h-7 px-2">
              All ({actions.length})
            </TabsTrigger>
            <TabsTrigger value="high-confidence" className="text-xs h-7 px-2">
              High ({highConfidenceCount})
            </TabsTrigger>
            <TabsTrigger value="low-confidence" className="text-xs h-7 px-2">
              Review ({lowConfidenceCount})
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </CardHeader>

      <CardContent className="flex-1 pt-0">
        {/* Batch actions toolbar */}
        {selectedIds.size > 0 && (
          <div className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2 mb-3">
            <span className="text-sm text-muted-foreground">
              {selectedIds.size} selected
            </span>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={handleBatchReject}
                disabled={isBatchProcessing}
                className="h-7 text-xs text-red-600 hover:text-red-700"
              >
                {isBatchProcessing ? (
                  <CuteLoaderIcon className="h-3 w-3 animate-spin mr-1" />
                ) : (
                  <CuteXCircleIcon className="h-3 w-3 mr-1" />
                )}
                {selectedIds.size === 1 ? "Reject" : "Reject All"}
              </Button>
              <Button
                size="sm"
                onClick={handleBatchApprove}
                disabled={isBatchProcessing}
                className="h-7 text-xs bg-green-600 hover:bg-green-700"
              >
                {isBatchProcessing ? (
                  <CuteLoaderIcon className="h-3 w-3 animate-spin mr-1" />
                ) : (
                  <CuteCheckCheckIcon className="h-3 w-3 mr-1" />
                )}
                {selectedIds.size === 1 ? "Approve" : "Approve All"}
              </Button>
            </div>
          </div>
        )}

        {/* Select all checkbox */}
        {filteredActions.length > 0 && (
          <div className="flex items-center gap-2 mb-3">
            <input
              type="checkbox"
              checked={
                selectedIds.size === filteredActions.length &&
                filteredActions.length > 0
              }
              onChange={handleSelectAll}
              className="h-4 w-4 rounded border-gray-300"
            />
            <span className="text-xs text-muted-foreground">Select all</span>
          </div>
        )}

        {/* Actions list */}
        {embedded ? (
          // When embedded, let parent handle scrolling
          <div className="pr-2">
            {error && (
              <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-600 mb-3">
                {error}
              </div>
            )}

            {isLoading && actions.length === 0 ? (
              <div className="flex items-center justify-center py-8">
                <CuteLoaderIcon className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : filteredActions.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <CuteBotIcon className="h-10 w-10 text-muted-foreground/50 mb-2" />
                <p className="text-sm text-muted-foreground">
                  {filter === "all"
                    ? "No pending actions"
                    : `No ${filter === "high-confidence" ? "high confidence" : "low confidence"} actions`}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredActions.map((action) => (
                  <ActionReviewCard
                    key={action.id}
                    action={action}
                    onApprove={handleApprove}
                    onReject={handleReject}
                    selected={selectedIds.has(action.id)}
                    onSelect={handleSelect}
                    compact={compact}
                  />
                ))}
              </div>
            )}
          </div>
        ) : (
          // Standalone mode with internal ScrollArea
          <ScrollArea style={{ maxHeight }} className="pr-2">
            {error && (
              <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-600 mb-3">
                {error}
              </div>
            )}

            {isLoading && actions.length === 0 ? (
              <div className="flex items-center justify-center py-8">
                <CuteLoaderIcon className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : filteredActions.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <CuteBotIcon className="h-10 w-10 text-muted-foreground/50 mb-2" />
                <p className="text-sm text-muted-foreground">
                  {filter === "all"
                    ? "No pending actions"
                    : `No ${filter === "high-confidence" ? "high confidence" : "low confidence"} actions`}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredActions.map((action) => (
                  <ActionReviewCard
                    key={action.id}
                    action={action}
                    onApprove={handleApprove}
                    onReject={handleReject}
                    selected={selectedIds.has(action.id)}
                    onSelect={handleSelect}
                    compact={compact}
                  />
                ))}
              </div>
            )}
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
}
