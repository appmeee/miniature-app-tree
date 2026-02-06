"use client";

import { useState, useCallback, useEffect } from "react";
import type { AgentAction, ChannelType } from "@prisma/client";
import { HOOK_ERROR_CODES } from "./error-codes";

export interface PendingAction {
  id: string;
  action: AgentAction;
  proposedContent: string | null;
  confidence: number;
  reasoning: string;
  platform: ChannelType | null;
  conversationId: string | null;
  messageId: string | null;
  createdAt: string;
  expiresAt: string;
  // Enriched context
  triggerMessage?: {
    id: string;
    content: string;
    from: string;
    sentAt: string;
  } | null;
  conversation?: {
    id: string;
    title: string | null;
  } | null;
}

interface UsePendingActionsReturn {
  actions: PendingAction[];
  isLoading: boolean;
  error: string | null;

  // Actions
  approve: (id: string, modifiedContent?: string) => Promise<boolean>;
  reject: (id: string, reason?: string) => Promise<boolean>;
  batchApprove: (
    ids: string[],
  ) => Promise<{ approved: string[]; failed: string[] }>;
  batchReject: (
    ids: string[],
    reason?: string,
  ) => Promise<{ rejected: string[]; failed: string[] }>;
  refresh: () => Promise<void>;
}

export function usePendingActions(): UsePendingActionsReturn {
  const [actions, setActions] = useState<PendingAction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchActions = useCallback(async (signal?: AbortSignal) => {
    try {
      setIsLoading(true);
      setError(null);

      const response = await fetch("/api/agent/pending", { signal });
      if (!response.ok) {
        throw new Error(HOOK_ERROR_CODES.AGENT.FETCH_PENDING_FAILED);
      }

      const data = await response.json();
      setActions(data.actions ?? []);
    } catch (err) {
      // Ignore abort errors (component unmounted)
      if (err instanceof Error && err.name === "AbortError") return;
      setError(err instanceof Error ? err.message : HOOK_ERROR_CODES.UNKNOWN);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchActions(controller.signal);

    // Poll for updates every 30 seconds
    const interval = setInterval(() => fetchActions(), 30000);
    return () => {
      controller.abort();
      clearInterval(interval);
    };
  }, [fetchActions]);

  const approve = useCallback(
    async (id: string, modifiedContent?: string): Promise<boolean> => {
      try {
        const response = await fetch(`/api/agent/pending/${id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: "APPROVED",
            editedContent: modifiedContent, // API expects 'editedContent'
          }),
        });

        if (!response.ok) {
          throw new Error(HOOK_ERROR_CODES.AGENT.APPROVE_FAILED);
        }

        // Remove from local state
        setActions((prev) => prev.filter((a) => a.id !== id));
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : HOOK_ERROR_CODES.UNKNOWN);
        return false;
      }
    },
    [],
  );

  const reject = useCallback(
    async (id: string, reason?: string): Promise<boolean> => {
      try {
        const response = await fetch(`/api/agent/pending/${id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: "REJECTED",
            reason,
          }),
        });

        if (!response.ok) {
          throw new Error(HOOK_ERROR_CODES.AGENT.REJECT_FAILED);
        }

        // Remove from local state
        setActions((prev) => prev.filter((a) => a.id !== id));
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : HOOK_ERROR_CODES.UNKNOWN);
        return false;
      }
    },
    [],
  );

  const batchApprove = useCallback(
    async (
      ids: string[],
    ): Promise<{ approved: string[]; failed: string[] }> => {
      try {
        const response = await fetch("/api/agent/pending", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ids,
            status: "APPROVED",
          }),
        });

        if (!response.ok) {
          throw new Error(HOOK_ERROR_CODES.AGENT.BATCH_APPROVE_FAILED);
        }

        const result = await response.json();

        // Remove approved from local state
        setActions((prev) =>
          prev.filter((a) => !result.approved.includes(a.id)),
        );

        return result;
      } catch (err) {
        setError(err instanceof Error ? err.message : HOOK_ERROR_CODES.UNKNOWN);
        return { approved: [], failed: ids };
      }
    },
    [],
  );

  const batchReject = useCallback(
    async (
      ids: string[],
      reason?: string,
    ): Promise<{ rejected: string[]; failed: string[] }> => {
      try {
        const response = await fetch("/api/agent/pending", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ids,
            status: "REJECTED",
            reason,
          }),
        });

        if (!response.ok) {
          throw new Error(HOOK_ERROR_CODES.AGENT.BATCH_REJECT_FAILED);
        }

        const result = await response.json();

        // Remove rejected from local state
        setActions((prev) =>
          prev.filter((a) => !result.rejected.includes(a.id)),
        );

        return result;
      } catch (err) {
        setError(err instanceof Error ? err.message : HOOK_ERROR_CODES.UNKNOWN);
        return { rejected: [], failed: ids };
      }
    },
    [],
  );

  return {
    actions,
    isLoading,
    error,
    approve,
    reject,
    batchApprove,
    batchReject,
    refresh: fetchActions,
  };
}
