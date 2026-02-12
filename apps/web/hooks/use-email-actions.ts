"use client";

import { useCallback, useMemo } from "react";
import { toast } from "sonner";
import { useEmailStore, type EmailMessage } from "@/stores/email-store";

import type { EmailAttachment } from "@/components/email/email-reader/types";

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
  attachments?: EmailAttachment[];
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
  attachments?: EmailAttachment[];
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
  handleStarEmail: (id: string) => void;
  handleArchiveEmail: (id: string) => void;
  handleDeleteEmail: (id: string) => void;
  handleMarkUnread: (id: string) => Promise<void>;
  handleSendReply: (params: SendReplyParams) => Promise<SendResult>;
  handleSendNewEmail: (params: SendNewEmailParams) => Promise<SendResult>;
}

/**
 * Hook that provides email action handlers for starring, archiving,
 * deleting, marking unread, and sending emails.
 *
 * Uses the email store (not inbox store) for state management.
 */
export function useEmailActions(): UseEmailActionsReturn {
  const gmailMessages = useEmailStore((state) => state.gmail.messages);

  // O(1) lookup maps
  const messageMap = useMemo(() => {
    const byId = new Map<string, EmailMessage>();
    const byConversationId = new Map<string, EmailMessage>();
    for (const msg of gmailMessages) {
      byId.set(msg.id, msg);
      if (msg.conversationId) {
        byConversationId.set(msg.conversationId, msg);
      }
    }
    return { byId, byConversationId };
  }, [gmailMessages]);

  const findMessage = useCallback(
    (id: string): EmailMessage | undefined => {
      return messageMap.byId.get(id) || messageMap.byConversationId.get(id);
    },
    [messageMap],
  );

  const handleStarEmail = useCallback(
    (id: string) => {
      const msg = findMessage(id);
      if (msg) {
        useEmailStore
          .getState()
          .updateGmailMessage(msg.id, { isStarred: !msg.isStarred });
      }
    },
    [findMessage],
  );

  const handleArchiveEmail = useCallback(
    (id: string) => {
      const msg = findMessage(id);
      if (msg) {
        useEmailStore
          .getState()
          .updateGmailMessage(msg.id, { isArchived: true });
        toast.success("Email archived");
      }
    },
    [findMessage],
  );

  const handleDeleteEmail = useCallback(
    (id: string) => {
      const msg = findMessage(id);
      if (msg) {
        useEmailStore
          .getState()
          .updateGmailMessage(msg.id, { isArchived: true, isRead: true });
        toast.success("Email moved to trash");
      }
    },
    [findMessage],
  );

  const handleMarkUnread = useCallback(
    async (id: string) => {
      const msg = findMessage(id);
      if (!msg) return;

      // Optimistic update
      useEmailStore
        .getState()
        .updateGmailMessage(msg.id, { isRead: false });

      try {
        const response = await fetch(
          `/api/messages/${encodeURIComponent(msg.id)}/read`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ isRead: false }),
          },
        );

        if (!response.ok) {
          useEmailStore
            .getState()
            .updateGmailMessage(msg.id, { isRead: true });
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
        useEmailStore
          .getState()
          .updateGmailMessage(msg.id, { isRead: true });
        toast.error("Failed to mark as unread");
        console.error("Mark unread error:", error);
      }
    },
    [findMessage],
  );

  const handleSendReply = useCallback(
    async (params: SendReplyParams): Promise<SendResult> => {
      const {
        emailId,
        threadId,
        body,
        htmlBody,
        platform,
        mode,
        forwardTo,
        attachments,
      } = params;

      if (!body.trim()) {
        return { success: false, error: "Message body is required" };
      }

      try {
        if (platform === "gmail") {
          // Forward: send as a new email to the forward recipient
          if (mode === "forward") {
            if (!forwardTo?.trim()) {
              return {
                success: false,
                error: "Recipient email is required for forwarding",
              };
            }

            // Look up original email for subject and content
            const original = findMessage(emailId);
            const fwdSubject = original?.subject
              ? `Fwd: ${original.subject}`
              : "Fwd:";

            // Build forwarded body with original content
            const originalContent = original?.content || "";
            const fwdBody = `${body}\n\n---------- Forwarded message ----------\nFrom: ${original?.from.name || "Unknown"} <${original?.from.email || ""}>\nSubject: ${original?.subject || ""}\n\n${originalContent}`;

            const response = await fetch("/api/integrations/gmail/send", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                to: forwardTo.trim(),
                subject: fwdSubject,
                body: fwdBody,
                htmlBody,
                attachments,
              }),
            });

            const data = await response.json();

            if (!response.ok) {
              return {
                success: false,
                error: data.error || "Failed to forward email",
              };
            }

            toast.success("Email forwarded!");
            return { success: true };
          }

          // Reply / Reply-all: send as thread reply
          if (!threadId) {
            return {
              success: false,
              error: "Thread ID is required for Gmail replies",
            };
          }

          const response = await fetch("/api/integrations/gmail/send", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ threadId, body, htmlBody, attachments }),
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
    [findMessage],
  );

  const handleSendNewEmail = useCallback(
    async (params: SendNewEmailParams): Promise<SendResult> => {
      const { to, cc, bcc, subject, body, htmlBody, platform, attachments } =
        params;

      if (!to.trim() || !subject.trim() || !body.trim()) {
        return { success: false, error: "To, subject, and body are required" };
      }

      try {
        if (platform === "gmail" || !platform) {
          const response = await fetch("/api/integrations/gmail/send", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              to,
              cc,
              bcc,
              subject,
              body,
              htmlBody,
              attachments,
            }),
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
