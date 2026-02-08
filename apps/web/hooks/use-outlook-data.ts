"use client";

import { useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useEmailStore, type EmailMessage } from "@/stores/email-store";

/**
 * Fetches Outlook conversations from the DB and populates the email store.
 * Same pattern as useGmailData — stub until Outlook integration is built.
 */
export function useOutlookData() {
  const { status } = useSession();
  const setMessages = useEmailStore((s) => s.setOutlookMessages);
  const setLoading = useEmailStore((s) => s.setOutlookLoading);

  const fetchOutlook = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/conversations");
      if (!res.ok) return;

      const data = await res.json();
      const conversations = data.conversations || [];

      const parseEmailList = (
        val: string | string[] | undefined,
      ): string[] | undefined => {
        if (!val) return undefined;
        if (Array.isArray(val)) return val;
        return val
          .split(",")
          .map((e: string) => e.trim())
          .filter(Boolean);
      };

      const outlookMessages: EmailMessage[] = conversations
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .filter((c: any) => c.channel === "outlook" && !c.isArchived)
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .map((conv: any) => {
          const metadata = conv.metadata || {};
          return {
            id: conv.id,
            conversationId: conv.id,
            platform: "outlook" as const,
            from: {
              name: conv.from || "Unknown",
              email: conv.email,
              avatar: undefined,
            },
            to: parseEmailList(metadata.to),
            cc: parseEmailList(metadata.cc),
            subject: conv.subject,
            content: conv.preview || conv.subject || "",
            timestamp: new Date(conv.timestamp),
            isRead: !conv.unread,
            isStarred: conv.isStarred ?? false,
            isArchived: false,
            priority: 3,
            metadata: { ...metadata, threadId: conv.externalId },
          };
        });

      setMessages(outlookMessages);
    } catch (e) {
      console.error("[useOutlookData] Error:", e);
    }
  }, [setMessages, setLoading]);

  // Fetch on auth
  useEffect(() => {
    if (status !== "authenticated") return;
    fetchOutlook();
  }, [status, fetchOutlook]);

  // Periodic refresh
  useEffect(() => {
    if (status !== "authenticated") return;
    const id = setInterval(fetchOutlook, 60000);
    return () => clearInterval(id);
  }, [status, fetchOutlook]);

  return { refetch: fetchOutlook };
}
