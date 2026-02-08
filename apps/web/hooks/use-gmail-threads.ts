import React from "react";
import { htmlToText } from "@/lib/utils";
import type { EmailMessage } from "@/stores/email-store";

/**
 * Cached thread message structure
 */
export interface CachedThreadMessage {
  id: string;
  from: { name: string; email: string; avatar?: string };
  to?: string[];
  cc?: string[];
  htmlContent?: string;
  content?: string;
  timestamp: Date;
  isRead: boolean;
}

/**
 * Cached label structure
 */
export interface CachedLabel {
  id: string;
  name: string;
  color: string | null;
  icon?: string | null;
}

/**
 * Email thread structure returned by this hook
 */
export interface EmailThread {
  id: string;
  conversationId?: string;
  threadId?: string;
  messageId: string;
  from: { name: string; email: string; avatar?: string };
  to?: string[];
  cc?: string[];
  subject: string;
  preview: string;
  content: string;
  htmlContent?: string;
  timestamp: Date;
  isRead: boolean;
  isStarred: boolean;
  isReminder: boolean;
  labels: CachedLabel[];
  platform: "gmail";
  category: "important" | "other";
  messages: Array<{
    id: string;
    from: { name: string; email: string; avatar?: string };
    to?: string[];
    cc?: string[];
    htmlContent?: string;
    content?: string;
    timestamp: Date;
    isRead: boolean;
  }>;
  messageCount: number;
}

interface UseGmailThreadsParams {
  messages: EmailMessage[];
  threadMessagesCache: Record<string, CachedThreadMessage[]>;
  labelsCache: Record<string, CachedLabel[]>;
}

/**
 * Pure transform hook: groups email messages into Gmail threads.
 * Sorts chronologically and enriches with cached thread messages and labels.
 */
export function useGmailThreads({
  messages,
  threadMessagesCache,
  labelsCache,
}: UseGmailThreadsParams): EmailThread[] {
  return React.useMemo(() => {
    const gmailMessages = messages.filter((m) => !m.isArchived);
    const threadMap = new Map<string, typeof gmailMessages>();

    gmailMessages.forEach((m) => {
      const threadId = (m.metadata as Record<string, unknown>)?.threadId as
        | string
        | undefined;
      const groupKey = threadId || m.conversationId || m.id;
      if (!threadMap.has(groupKey)) threadMap.set(groupKey, []);
      threadMap.get(groupKey)!.push(m);
    });

    return Array.from(threadMap.entries())
      .map(([, msgs]) => {
        const sortedMessages = [...msgs].sort(
          (a, b) =>
            new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
        );
        const latestMessage = sortedMessages[sortedMessages.length - 1];
        const firstMessage = sortedMessages[0];
        const convId = latestMessage.conversationId;
        const threadIdKey = (latestMessage.metadata as Record<string, unknown>)
          ?.threadId as string | undefined;
        const cacheKey = threadIdKey || convId || latestMessage.id;
        const cachedMessages = threadMessagesCache[cacheKey] || null;
        const cachedLabels = labelsCache[cacheKey] || null;

        return {
          id: convId || latestMessage.id,
          conversationId: convId,
          threadId: (latestMessage.metadata as Record<string, unknown>)
            ?.threadId as string | undefined,
          messageId: latestMessage.id,
          from: {
            name: latestMessage.from.name,
            email: latestMessage.from.email || "",
            avatar: latestMessage.from.avatar,
          },
          to: latestMessage.to,
          cc: latestMessage.cc,
          subject: firstMessage.subject || "No Subject",
          preview: htmlToText(latestMessage.content).substring(0, 150),
          content: latestMessage.content,
          htmlContent: latestMessage.htmlContent,
          timestamp: new Date(latestMessage.timestamp),
          isRead: !sortedMessages.some((m) => !m.isRead),
          isStarred: sortedMessages.some((m) => m.isStarred === true),
          isReminder: false,
          labels: cachedLabels || [],
          platform: "gmail" as const,
          category: (latestMessage.priority <= 2 ? "important" : "other") as
            | "important"
            | "other",
          messages:
            cachedMessages && cachedMessages.length > 0
              ? cachedMessages
              : sortedMessages.map((m) => ({
                  id: m.id,
                  from: {
                    name: m.from.name,
                    email: m.from.email || "",
                    avatar: m.from.avatar,
                  },
                  to: m.to,
                  cc: m.cc,
                  htmlContent: m.htmlContent || undefined,
                  content: m.content,
                  timestamp: new Date(m.timestamp),
                  isRead: m.isRead,
                })),
          messageCount: cachedMessages?.length || sortedMessages.length,
        };
      })
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }, [messages, threadMessagesCache, labelsCache]);
}
