"use client";

import { useCallback, useMemo } from "react";
import { toast } from "sonner";
import { useInboxStore, type UnifiedMessage } from "@/stores/inbox-store";

/**
 * Parameters for sending an email reply
 */
export interface SendReplyParams {
  emailId: string;
  threadId?: string;
  messageId?: string;
  platform?: "gmail" | "outlook" | "icloud";
  body: string;
  htmlBody?: string;
  mode: "reply" | "reply-all" | "forward";
  forwardTo?: string;
}

/**
 * Parameters for sending a new email
 */
export interface SendNewEmailParams {
  to: string;
  cc?: string;
  bcc?: string;
  subject: string;
  body: string;
  htmlBody?: string;
  platform?: "gmail" | "outlook" | "icloud";
}

/**
 * Result type for send operations
 */
export interface SendResult {
  success: boolean;
  error?: string;
}

/**
 * Return type for useEmailActions hook
 */
export interface UseEmailActionsReturn {
  /** Toggle star status on an email */
  handleStarEmail: (id: string) => void;
  /** Archive an email */
  handleArchiveEmail: (id: string) => void;
  /** Delete/trash an email */
  handleDeleteEmail: (id: string) => void;
  /** Mark an email as unread (syncs with Gmail) */
  handleMarkUnread: (id: string) => Promise<void>;
  /** Send a reply to an email thread */
  handleSendReply: (params: SendReplyParams) => Promise<SendResult>;
  /** Send a new email */
  handleSendNewEmail: (params: SendNewEmailParams) => Promise<SendResult>;
}

/**
 * Hook that provides email action handlers for starring, archiving,
 * deleting, marking unread, and sending emails.
 *
 * Uses useInboxStore internally for state management and handles
 * toast notifications for user feedback.
 */
export function useEmailActions(): UseEmailActionsReturn {
  const messages = useInboxStore((state) => state.messages);

  // Build O(1) lookup maps for messages - prevents O(n) searches per action
  // Map by both id and conversationId for flexible lookups
  const messageMap = useMemo(() => {
    const byId = new Map<string, UnifiedMessage>();
    const byConversationId = new Map<string, UnifiedMessage>();
    for (const msg of messages) {
      byId.set(msg.id, msg);
      if (msg.conversationId) {
        byConversationId.set(msg.conversationId, msg);
      }
    }
    return { byId, byConversationId };
  }, [messages]);

  /**
   * Find a message by conversation ID or message ID - O(1) lookup
   */
  const findMessage = useCallback(
    (id: string): UnifiedMessage | undefined => {
      return messageMap.byId.get(id) || messageMap.byConversationId.get(id);
    },
    [messageMap],
  );

  /**
   * Toggle star status on an email
   */
  const handleStarEmail = useCallback(
    (id: string) => {
      const store = useInboxStore.getState();
      const msg = findMessage(id);
      if (msg) {
        store.updateMessage(msg.id, { isStarred: !msg.isStarred });
      }
    },
    [findMessage],
  );

  /**
   * Archive an email
   */
  const handleArchiveEmail = useCallback(
    (id: string) => {
      const store = useInboxStore.getState();
      const msg = findMessage(id);
      if (msg) {
        store.updateMessage(msg.id, { isArchived: true });
        toast.success("Email archived");
      }
    },
    [findMessage],
  );

  /**
   * Delete/trash an email
   */
  const handleDeleteEmail = useCallback(
    (id: string) => {
      const store = useInboxStore.getState();
      const msg = findMessage(id);
      if (msg) {
        // Mark as deleted (archived + hidden) - actual deletion would require Gmail API call
        store.updateMessage(msg.id, { isArchived: true, isRead: true });
        toast.success("Email moved to trash");
      }
    },
    [findMessage],
  );

  /**
   * Mark an email as unread (syncs with Gmail)
   */
  const handleMarkUnread = useCallback(
    async (id: string) => {
      const store = useInboxStore.getState();
      const msg = findMessage(id);
      if (!msg) return;

      // Optimistic UI update
      store.updateMessage(msg.id, { isRead: false });

      try {
        // Call API to update database and sync with Gmail
        const response = await fetch(
          `/api/messages/${encodeURIComponent(msg.id)}/read`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ isRead: false }),
          },
        );

        if (!response.ok) {
          // Revert on error
          store.updateMessage(msg.id, { isRead: true });
          const data = await response.json();
          toast.error(data.error || "Failed to mark as unread");
          return;
        }

        const data = await response.json();
        if (data.gmailSynced) {
          toast.success("Marked as unread");
        } else {
          toast.success("Marked as unread locally");
        }
      } catch (error) {
        // Revert on error
        store.updateMessage(msg.id, { isRead: true });
        toast.error("Failed to mark as unread");
        console.error("Mark unread error:", error);
      }
    },
    [findMessage],
  );

  /**
   * Send a reply to an email thread
   */
  const handleSendReply = useCallback(
    async (params: SendReplyParams): Promise<SendResult> => {
      const { threadId, body, htmlBody, platform } = params;
      // Note: 'mode' (reply/reply-all/forward) is available but not yet used
      // Will be needed when implementing reply-all and forward functionality

      // Validate we have the necessary data
      if (!body.trim()) {
        return { success: false, error: "Message body is required" };
      }

      try {
        // Route to the appropriate platform API
        if (platform === "gmail") {
          if (!threadId) {
            return {
              success: false,
              error: "Thread ID is required for Gmail replies",
            };
          }

          const response = await fetch("/api/integrations/gmail/send", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              threadId,
              body,
              htmlBody,
              // Note: reply-all and forward would need additional handling
              // For now, we just support basic reply
            }),
          });

          const data = await response.json();

          if (!response.ok) {
            return {
              success: false,
              error: data.error || "Failed to send reply",
            };
          }

          toast.success("Reply sent!");
          return { success: true };
        } else if (platform === "outlook") {
          // TODO: Implement Outlook reply
          return {
            success: false,
            error: "Outlook replies not yet implemented",
          };
        } else {
          return {
            success: false,
            error: `Platform ${platform || "unknown"} not supported`,
          };
        }
      } catch (error) {
        console.error("Send reply error:", error);
        return {
          success: false,
          error:
            error instanceof Error ? error.message : "Failed to send reply",
        };
      }
    },
    [],
  );

  /**
   * Send a new email
   */
  const handleSendNewEmail = useCallback(
    async (params: SendNewEmailParams): Promise<SendResult> => {
      const { to, cc, bcc, subject, body, htmlBody, platform } = params;

      if (!to.trim() || !subject.trim() || !body.trim()) {
        return { success: false, error: "To, subject, and body are required" };
      }

      try {
        if (platform === "gmail" || !platform) {
          // Use the existing Gmail send endpoint which supports both new emails and replies
          const response = await fetch("/api/integrations/gmail/send", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ to, cc, bcc, subject, body, htmlBody }),
          });

          const data = await response.json();

          if (!response.ok) {
            return {
              success: false,
              error: data.error || "Failed to send email",
            };
          }

          toast.success("Email sent!");
          return { success: true };
        } else {
          return {
            success: false,
            error: `Platform ${platform} not yet supported for compose`,
          };
        }
      } catch (error) {
        console.error("Send new email error:", error);
        return {
          success: false,
          error:
            error instanceof Error ? error.message : "Failed to send email",
        };
      }
    },
    [],
  );

  return {
    handleStarEmail,
    handleArchiveEmail,
    handleDeleteEmail,
    handleMarkUnread,
    handleSendReply,
    handleSendNewEmail,
  };
}
