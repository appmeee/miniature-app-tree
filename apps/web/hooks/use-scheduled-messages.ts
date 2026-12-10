"use client";

import * as React from "react";

/**
 * Scheduled message status types
 */
export type ScheduleStatus = "PENDING" | "SENT" | "CANCELLED" | "FAILED";

/**
 * Scheduled message type from API
 */
export interface ScheduledMessage {
  id: string;
  userId: string;
  channelId: string;
  to: string[];
  cc: string[];
  bcc: string[];
  subject: string | null;
  body: string;
  htmlBody: string | null;
  attachments: unknown | null;
  scheduledAt: string;
  timezone: string | null;
  status: ScheduleStatus;
  sentAt: string | null;
  sentMessageId: string | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
  channel?: {
    type: string;
    name: string | null;
  };
}

/**
 * Grouped messages by status
 */
export interface GroupedMessages {
  pending: ScheduledMessage[];
  sent: ScheduledMessage[];
  cancelled: ScheduledMessage[];
  failed: ScheduledMessage[];
}

/**
 * API response types
 */
interface ScheduledMessagesResponse {
  messages: ScheduledMessage[];
  grouped: GroupedMessages;
  total: number;
}

interface SingleMessageResponse {
  message: ScheduledMessage;
}

interface CreateMessageResponse {
  scheduledMessage: {
    id: string;
    to: string[];
    subject: string | null;
    scheduledAt: string;
    status: ScheduleStatus;
  };
}

/**
 * Payload for creating a scheduled message
 */
export interface CreateScheduledMessagePayload {
  channelId: string;
  to: string[];
  cc?: string[];
  bcc?: string[];
  subject?: string;
  body: string;
  htmlBody?: string;
  scheduledAt: Date;
  timezone?: string;
}

/**
 * Payload for updating a scheduled message
 */
export interface UpdateScheduledMessagePayload {
  to?: string[];
  cc?: string[];
  bcc?: string[];
  subject?: string;
  body?: string;
  htmlBody?: string | null;
  scheduledAt?: Date;
}

/**
 * Hook result type
 */
interface UseScheduledMessagesResult {
  /** All scheduled messages (filtered by status if provided) */
  messages: ScheduledMessage[];
  /** Messages grouped by status */
  groupedMessages: GroupedMessages | null;
  /** Total count of messages */
  total: number;
  /** Loading state */
  isLoading: boolean;
  /** Error message if any */
  error: string | null;
  /** Requires upgrade (Pro+ only) */
  requiresUpgrade: boolean;
  /** Create a new scheduled message */
  createMessage: (
    payload: CreateScheduledMessagePayload,
  ) => Promise<CreateMessageResponse>;
  /** Update an existing scheduled message */
  updateMessage: (
    id: string,
    payload: UpdateScheduledMessagePayload,
  ) => Promise<ScheduledMessage>;
  /** Cancel a scheduled message */
  cancelMessage: (id: string) => Promise<void>;
  /** Get a single scheduled message */
  getMessage: (id: string) => Promise<ScheduledMessage>;
  /** Refetch messages */
  refetch: () => Promise<void>;
}

/**
 * Hook for managing scheduled messages.
 *
 * Provides methods to create, update, cancel, and list scheduled messages.
 * Handles Pro+ subscription check and upgrade prompts.
 *
 * @param status - Optional filter by status (PENDING, SENT, CANCELLED, FAILED)
 *
 * @example
 * ```tsx
 * const {
 *   messages,
 *   isLoading,
 *   error,
 *   createMessage,
 *   cancelMessage,
 * } = useScheduledMessages('PENDING');
 *
 * // Create a scheduled message
 * await createMessage({
 *   channelId: 'ch_123',
 *   to: ['user@example.com'],
 *   subject: 'Hello',
 *   body: 'Message content',
 *   scheduledAt: new Date(Date.now() + 3600000), // 1 hour from now
 * });
 *
 * // Cancel a message
 * await cancelMessage('msg_123');
 * ```
 */
export function useScheduledMessages(
  status?: ScheduleStatus,
): UseScheduledMessagesResult {
  const [messages, setMessages] = React.useState<ScheduledMessage[]>([]);
  const [groupedMessages, setGroupedMessages] =
    React.useState<GroupedMessages | null>(null);
  const [total, setTotal] = React.useState(0);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [requiresUpgrade, setRequiresUpgrade] = React.useState(false);

  // Fetch messages
  const fetchMessages = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);
    setRequiresUpgrade(false);

    try {
      const params = new URLSearchParams();
      if (status) {
        params.set("status", status);
      }

      const response = await fetch(`/api/messages/scheduled?${params}`);
      const data = await response.json();

      if (!response.ok) {
        if (response.status === 403 && data.code === "UPGRADE_REQUIRED") {
          setRequiresUpgrade(true);
          setMessages([]);
          setGroupedMessages(null);
          setTotal(0);
          return;
        }
        throw new Error(data.error || "Failed to fetch scheduled messages");
      }

      const result = data as ScheduledMessagesResponse;
      setMessages(result.messages);
      setGroupedMessages(result.grouped);
      setTotal(result.total);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Failed to fetch scheduled messages";
      setError(message);
      console.error("[useScheduledMessages] Fetch error:", err);
    } finally {
      setIsLoading(false);
    }
  }, [status]);

  // Initial fetch
  React.useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  // Create message
  const createMessage = React.useCallback(
    async (
      payload: CreateScheduledMessagePayload,
    ): Promise<CreateMessageResponse> => {
      const response = await fetch("/api/messages/scheduled", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...payload,
          scheduledAt: payload.scheduledAt.toISOString(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        if (response.status === 403 && data.code === "UPGRADE_REQUIRED") {
          setRequiresUpgrade(true);
        }
        throw new Error(data.error || "Failed to schedule message");
      }

      // Refresh the list
      await fetchMessages();

      return data as CreateMessageResponse;
    },
    [fetchMessages],
  );

  // Update message
  const updateMessage = React.useCallback(
    async (
      id: string,
      payload: UpdateScheduledMessagePayload,
    ): Promise<ScheduledMessage> => {
      const response = await fetch(`/api/messages/scheduled/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...payload,
          scheduledAt: payload.scheduledAt?.toISOString(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        if (response.status === 403 && data.code === "UPGRADE_REQUIRED") {
          setRequiresUpgrade(true);
        }
        throw new Error(data.error || "Failed to update scheduled message");
      }

      // Update local state
      setMessages((prev) =>
        prev.map((msg) => (msg.id === id ? data.message : msg)),
      );

      return data.message as ScheduledMessage;
    },
    [],
  );

  // Cancel message
  const cancelMessage = React.useCallback(
    async (id: string): Promise<void> => {
      const response = await fetch(`/api/messages/scheduled/${id}`, {
        method: "DELETE",
      });

      const data = await response.json();

      if (!response.ok) {
        if (response.status === 403 && data.code === "UPGRADE_REQUIRED") {
          setRequiresUpgrade(true);
        }
        throw new Error(data.error || "Failed to cancel scheduled message");
      }

      // Update local state - change status to CANCELLED
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === id
            ? { ...msg, status: "CANCELLED" as ScheduleStatus }
            : msg,
        ),
      );

      // Update grouped messages
      if (groupedMessages) {
        const message = messages.find((m) => m.id === id);
        if (message) {
          setGroupedMessages({
            ...groupedMessages,
            pending: groupedMessages.pending.filter((m) => m.id !== id),
            cancelled: [
              ...groupedMessages.cancelled,
              { ...message, status: "CANCELLED" },
            ],
          });
        }
      }
    },
    [messages, groupedMessages],
  );

  // Get single message
  const getMessage = React.useCallback(
    async (id: string): Promise<ScheduledMessage> => {
      const response = await fetch(`/api/messages/scheduled/${id}`);
      const data = await response.json();

      if (!response.ok) {
        if (response.status === 403 && data.code === "UPGRADE_REQUIRED") {
          setRequiresUpgrade(true);
        }
        throw new Error(data.error || "Failed to fetch scheduled message");
      }

      return (data as SingleMessageResponse).message;
    },
    [],
  );

  return {
    messages,
    groupedMessages,
    total,
    isLoading,
    error,
    requiresUpgrade,
    createMessage,
    updateMessage,
    cancelMessage,
    getMessage,
    refetch: fetchMessages,
  };
}

export default useScheduledMessages;
