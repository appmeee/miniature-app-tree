"use client";

import { useState, useCallback, useEffect } from "react";
import type { AgentAction, ApprovalStatus, ChannelType } from "@prisma/client";
import { HOOK_ERROR_CODES } from "./error-codes";

export interface AgentActivityItem {
  id: string;
  action: AgentAction;
  status: ApprovalStatus;
  proposedContent: string | null;
  executedContent: string | null;
  confidence: number;
  reasoning: string;
  wasModified: boolean;
  platform: ChannelType | null;
  conversationId: string | null;
  createdAt: string;
  processedAt: string | null;
}

interface UseAgentActivityOptions {
  limit?: number;
  status?: ApprovalStatus;
  action?: AgentAction;
}

interface UseAgentActivityReturn {
  items: AgentActivityItem[];
  isLoading: boolean;
  error: string | null;
  hasMore: boolean;
  loadMore: () => Promise<void>;
  refresh: () => Promise<void>;
}

export function useAgentActivity(
  options: UseAgentActivityOptions = {},
): UseAgentActivityReturn {
  const { limit = 20, status, action } = options;

  const [items, setItems] = useState<AgentActivityItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [offset, setOffset] = useState(0);

  const fetchActivity = useCallback(
    async (reset = false) => {
      try {
        setIsLoading(true);
        setError(null);

        const currentOffset = reset ? 0 : offset;
        const params = new URLSearchParams({
          limit: limit.toString(),
          offset: currentOffset.toString(),
        });

        if (status) params.set("status", status);
        if (action) params.set("action", action);

        const response = await fetch(`/api/agent/history?${params}`);
        if (!response.ok) {
          throw new Error(HOOK_ERROR_CODES.AGENT.FETCH_ACTIVITY_FAILED);
        }

        const data = await response.json();
        const newItems = data.items ?? [];

        if (reset) {
          setItems(newItems);
          setOffset(newItems.length);
        } else {
          setItems((prev) => [...prev, ...newItems]);
          setOffset((prev) => prev + newItems.length);
        }

        setHasMore(newItems.length === limit);
      } catch (err) {
        setError(err instanceof Error ? err.message : HOOK_ERROR_CODES.UNKNOWN);
      } finally {
        setIsLoading(false);
      }
    },
    [limit, status, action, offset],
  );

  useEffect(() => {
    fetchActivity(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, action]);

  const loadMore = useCallback(async () => {
    if (!hasMore || isLoading) return;
    await fetchActivity(false);
  }, [hasMore, isLoading, fetchActivity]);

  const refresh = useCallback(async () => {
    setOffset(0);
    await fetchActivity(true);
  }, [fetchActivity]);

  return {
    items,
    isLoading,
    error,
    hasMore,
    loadMore,
    refresh,
  };
}
