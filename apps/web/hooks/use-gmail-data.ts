"use client";

import { useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useEmailStore, type EmailMessage } from "@/stores/email-store";

/**
 * Fetches Gmail conversations from the DB and populates the email store.
 * Runs on auth and refreshes every 60s (aligned with useBackgroundSync).
 */
export function useGmailData() {
  const { status } = useSession();
  const setMessages = useEmailStore((s) => s.setGmailMessages);
  const setLoading = useEmailStore((s) => s.setGmailLoading);

  const fetchGmail = useCallback(async () => {
    try {
      setLoading(true);

      // Auto-paginate through all Gmail conversations
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const conversations: any[] = [];
      let nextCursor: string | null = null;
      let fetchUrl = "/api/conversations?channelType=GMAIL&limit=100";

      // eslint-disable-next-line no-constant-condition
      while (true) {
        const res: Response = await fetch(fetchUrl);
        if (!res.ok) break;

        const data: { conversations?: unknown[]; pagination?: { hasMore?: boolean; nextCursor?: string } } = await res.json();
        conversations.push(...(data.conversations || []));

        nextCursor = data.pagination?.hasMore ? (data.pagination.nextCursor ?? null) : null;
        if (!nextCursor) break;
        fetchUrl = `/api/conversations?channelType=GMAIL&limit=100&cursor=${encodeURIComponent(nextCursor)}`;
      }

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

      const gmailMessages: EmailMessage[] = conversations
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .filter((c: any) => !c.isArchived)
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .map((conv: any) => {
          const metadata = conv.metadata || {};
          return {
            id: conv.id,
            conversationId: conv.id,
            platform: "gmail" as const,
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

      setMessages(gmailMessages);
    } catch (e) {
      console.error("[useGmailData] Error:", e);
    }
  }, [setMessages, setLoading]);

  // Fetch on auth
  useEffect(() => {
    if (status !== "authenticated") return;
    fetchGmail();
  }, [status, fetchGmail]);

  // Periodic refresh
  useEffect(() => {
    if (status !== "authenticated") return;
    const id = setInterval(fetchGmail, 60000);
    return () => clearInterval(id);
  }, [status, fetchGmail]);

  return { refetch: fetchGmail };
}
