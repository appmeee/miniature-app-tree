"use client";

import React, { useMemo } from "react";
import { toast } from "sonner";
import { useInboxStore } from "@/stores/inbox-store";
import { useEmailStore } from "@/stores/email-store";
import { htmlToText } from "@/lib/utils";
import type {
  RadarMode,
  RadarPriority,
  RadarAction,
  RadarSummary,
} from "@/components/app/priority-radar";
import type { DashboardConfig } from "@/hooks/use-ai";
import type { EmailThread } from "@/hooks/use-gmail-threads";
import {
  AIConnectionFailureAnswer,
  useAIConnectionNotice,
} from "@/hooks/use-ai-connection-notice";

// Placeholder patterns for filtering out empty/placeholder messages
const PLACEHOLDER_PATTERNS = [
  "no messages yet",
  "no preview available",
  "no content available",
  "no subject",
  "no message content",
  "message unavailable",
  "content unavailable",
] as const;

// Helper to check if content is valid (not empty/placeholder)
function isValidMessageContent(content: string): boolean {
  const normalized = content.toLowerCase().trim();
  // Skip empty content
  if (!normalized || normalized.length < 10) return false;
  // Skip placeholder content
  if (PLACEHOLDER_PATTERNS.some((p) => normalized.includes(p))) return false;
  // Skip messages that are just whitespace or punctuation
  if (!/[a-zA-Z0-9]/.test(normalized)) return false;
  return true;
}

// Types for AI hook callbacks
interface AICallbacks {
  prioritizeMessages: (messages: AIMessage[]) => Promise<MessagePriority[]>;
  summarizeConversation: (
    messages: AIMessage[],
  ) => Promise<ConversationSummary>;
  extractActionItems: (messages: AIMessage[]) => Promise<ActionItem[]>;
  generateSmartReplies: (
    messageIdOrContent: string,
    options?: SmartReplyOptions,
  ) => Promise<SmartReply[]>;
  generateDashboard: (
    query: string,
    messages: AIMessage[],
  ) => Promise<DashboardConfig>;
}

interface AIMessage {
  id: string;
  content: string;
  sender: string;
  senderName?: string;
  timestamp: Date;
  channel: string;
  isFromMe?: boolean;
}

interface MessagePriority {
  messageId: string;
  priority: "urgent" | "high" | "normal" | "low";
  reason: string;
  suggestedAction?: string;
}

interface ConversationSummary {
  summary: string;
  keyPoints: string[];
  actionItems: string[];
  sentiment: "positive" | "neutral" | "negative" | "mixed";
  participants: string[];
}

interface ActionItem {
  task: string;
  assignee?: string;
  deadline?: string;
  source: string;
}

interface SmartReply {
  text: string;
  tone: "professional" | "casual" | "friendly" | "formal";
  confidence: number;
}

interface SmartReplyOptions {
  tone?: "professional" | "friendly" | "casual" | "formal";
  length?: "short" | "medium" | "long";
  messageContent?: string;
  senderName?: string;
  conversationContext?: Array<{
    content: string;
    sender: string;
    isFromMe?: boolean;
  }>;
}

// Hook parameters
interface UseAICommandsParams {
  selectedChannel: string | null;
  selectedConversation: string | undefined;
  aiCallbacks: AICallbacks;
  gmailEmailThreads?: EmailThread[];
  onSetPriorityPanelOpen: (open: boolean) => void;
  onSetSnippetsPanelOpen: (open: boolean) => void;
  onSetRecentOpensOpen: (open: boolean) => void;
  onSetAgentActivityOpen: (open: boolean) => void;
}

// Agent bar insight — compact contextual result from AI
export interface AgentInsight {
  type: "summary" | "priority" | "actions" | "reply" | "info";
  message: string;
  detail?: string;
  actionLabel?: string;
  onAction?: () => void;
}

// Hook return type
interface UseAICommandsReturn {
  handleAICommand: (command: string, args: string) => Promise<string | null>;
  smartReplies: Array<{ text: string; confidence: number }>;
  smartRepliesLoading: boolean;
  setSmartReplies: React.Dispatch<
    React.SetStateAction<Array<{ text: string; confidence: number }>>
  >;
  // Agent bar state
  aiProcessing: boolean;
  aiProcessingLabel: string;
  agentInsight: AgentInsight | null;
  dismissInsight: () => void;
  // Radar state
  radarMode: RadarMode;
  setRadarMode: React.Dispatch<React.SetStateAction<RadarMode>>;
  radarPriorities: RadarPriority[];
  setRadarPriorities: React.Dispatch<React.SetStateAction<RadarPriority[]>>;
  radarActions: RadarAction[];
  setRadarActions: React.Dispatch<React.SetStateAction<RadarAction[]>>;
  radarSummary: RadarSummary | null;
  setRadarSummary: React.Dispatch<React.SetStateAction<RadarSummary | null>>;
}

// Fire-and-forget: log an AI command to agent activity history
function logAgentActivity(
  action: string,
  reasoning: string,
  proposedContent?: string,
  conversationId?: string,
) {
  fetch("/api/agent/history", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, reasoning, proposedContent, conversationId }),
  }).catch((err) => console.warn("[Agent Activity] Failed to log:", err));
}

/**
 * Hook for handling AI commands from the command palette.
 * Extracts the handleAICommand logic from page.tsx for reusability.
 */
export function useAICommands({
  selectedChannel,
  selectedConversation,
  aiCallbacks,
  gmailEmailThreads,
  onSetPriorityPanelOpen,
  onSetSnippetsPanelOpen,
  onSetRecentOpensOpen,
  onSetAgentActivityOpen,
}: UseAICommandsParams): UseAICommandsReturn {
  const {
    prioritizeMessages,
    summarizeConversation,
    extractActionItems,
    generateSmartReplies,
    generateDashboard,
  } = aiCallbacks;

  // Smart replies state
  const [smartReplies, setSmartReplies] = React.useState<
    Array<{ text: string; confidence: number }>
  >([]);
  const [smartRepliesLoading, setSmartRepliesLoading] = React.useState(false);

  // Agent bar state — tracks what AI is doing and its last result
  const [aiProcessing, setAiProcessing] = React.useState(false);
  const [aiProcessingLabel, setAiProcessingLabel] = React.useState("");
  const [agentInsight, setAgentInsight] = React.useState<AgentInsight | null>(null);
  const aiConnectionNotice = useAIConnectionNotice();
  const dismissInsight = React.useCallback(() => setAgentInsight(null), []);

  // Radar state
  const [radarMode, setRadarMode] = React.useState<RadarMode>("priority");
  const [radarPriorities, setRadarPriorities] = React.useState<RadarPriority[]>(
    [],
  );
  const [radarActions, setRadarActions] = React.useState<RadarAction[]>([]);
  const [radarSummary, setRadarSummary] = React.useState<RadarSummary | null>(
    null,
  );

  // Get messages from both stores with subscriptions for reactivity
  const storeMessages = useInboxStore((state) => state.messages);
  const emailGmailMessages = useEmailStore((s) => s.gmail.messages);
  const emailOutlookMessages = useEmailStore((s) => s.outlook.messages);

  // Channel map for filtering - defined outside to avoid recreation
  const channelMap: Record<string, string> = React.useMemo(
    () => ({
      gmail: "gmail",
      discord: "discord",
      slack: "slack",
      imessage: "imessage",
      whatsapp: "whatsapp",
      matrix: "matrix",
    }),
    [],
  );

  // Memoized filtered messages from inbox store (Matrix-bridged chat)
  const filteredMessages = useMemo(() => {
    const platformFilter =
      selectedChannel && selectedChannel !== "all"
        ? channelMap[selectedChannel.toLowerCase()]
        : null;

    return storeMessages.filter((m) => {
      if (platformFilter && m.platform.toLowerCase() !== platformFilter) {
        return false;
      }
      return isValidMessageContent(m.content);
    });
  }, [storeMessages, selectedChannel, channelMap]);

  // Memoized filtered messages from email store (Gmail/Outlook)
  const emailFilteredMessages = useMemo(() => {
    const ch = selectedChannel?.toLowerCase();
    let msgs: typeof emailGmailMessages = [];
    if (ch === "gmail") msgs = emailGmailMessages;
    else if (ch === "outlook") msgs = emailOutlookMessages;
    else if (ch === "all" || !ch) msgs = [...emailGmailMessages, ...emailOutlookMessages];
    return msgs.filter((m) => !m.isArchived && isValidMessageContent(m.content));
  }, [emailGmailMessages, emailOutlookMessages, selectedChannel]);

  // Combined AI input messages from both stores
  const aiInputMessages = useMemo((): AIMessage[] => {
    const inbox: AIMessage[] = filteredMessages.map((msg) => ({
      id: msg.id,
      content: msg.content,
      sender: msg.from.email || msg.from.name,
      senderName: msg.from.name,
      timestamp: new Date(msg.timestamp),
      channel: msg.platform,
      isFromMe: false,
    }));
    const email: AIMessage[] = emailFilteredMessages.map((msg) => ({
      id: msg.id,
      content: htmlToText(msg.content),
      sender: msg.from.email || msg.from.name,
      senderName: msg.from.name,
      timestamp: new Date(msg.timestamp),
      channel: msg.platform,
      isFromMe: false,
    }));
    return [...inbox, ...email];
  }, [filteredMessages, emailFilteredMessages]);

  // Combined message count for empty checks
  const totalMessageCount = filteredMessages.length + emailFilteredMessages.length;

  // Memoized message lookup map for O(1) access during action item mapping
  const messageContentMap = useMemo(() => {
    const map = new Map<string, { platform: string }>();
    for (const msg of filteredMessages) {
      const contentPrefix = msg.content.substring(0, 20).toLowerCase();
      map.set(contentPrefix, msg);
    }
    for (const msg of emailFilteredMessages) {
      const contentPrefix = htmlToText(msg.content).substring(0, 20).toLowerCase();
      map.set(contentPrefix, { platform: msg.platform });
    }
    return map;
  }, [filteredMessages, emailFilteredMessages]);

  // Scope label for toast messages
  const scopeLabel = useMemo(() => {
    return selectedChannel === "all"
      ? "all messages"
      : `${selectedChannel} messages`;
  }, [selectedChannel]);

  const handleAICommand = React.useCallback(
    async (command: string, args: string): Promise<string | null> => {
      // Get store for mutations (not for reading messages - we use memoized values)
      const store = useInboxStore.getState();

      try {
        switch (command) {
          case "prioritize":
            if (totalMessageCount === 0) {
              toast.error(`No ${scopeLabel} to analyze`);
              return null;
            }

            setAiProcessing(true);
            setAiProcessingLabel(`Analyzing ${aiInputMessages.length} ${scopeLabel}...`);
            setAgentInsight(null);

            // 1. Call AI Hook (limited to 30 in gemini-service)
            const priorities = await prioritizeMessages(aiInputMessages);

            // 2. Update Store - set priority AND auto-star important messages
            let starredCount = 0;
            const radarPriorityItems: RadarPriority[] = [];

            priorities.forEach((p) => {
              // Find message by ID in combined AI input (covers both stores)
              let aiMsg = aiInputMessages.find((m) => m.id === p.messageId);

              // Fallback: treat messageId as index into the combined array
              if (!aiMsg && !isNaN(Number(p.messageId))) {
                const index = Number(p.messageId);
                if (index >= 0 && index < aiInputMessages.length) {
                  aiMsg = aiInputMessages[index];
                }
              }

              if (!aiMsg) return;

              const actualMessageId = aiMsg.id;

              // Map AI priority string to 1-5 number
              let level: 1 | 2 | 3 | 4 | 5 = 3;
              const isImportant =
                p.priority === "urgent" || p.priority === "high";

              if (p.priority === "urgent") level = 1;
              else if (p.priority === "high") level = 2;
              else if (p.priority === "low") level = 4;

              // Update the correct store based on where the message lives
              const inboxMsg = store.messages.find((m) => m.id === actualMessageId);
              if (inboxMsg) {
                store.updateMessage(actualMessageId, {
                  priority: level,
                  ...(isImportant && { isStarred: true }),
                });
              } else {
                const es = useEmailStore.getState();
                if (es.gmail.messages.some((m) => m.id === actualMessageId || m.conversationId === actualMessageId)) {
                  es.updateGmailMessage(actualMessageId, {
                    priority: level,
                    ...(isImportant && { isStarred: true }),
                  });
                } else {
                  es.updateOutlookMessage(actualMessageId, {
                    priority: level,
                    ...(isImportant && { isStarred: true }),
                  });
                }
              }

              if (isImportant) starredCount++;

              // Add to radar display (only urgent and high)
              if (isImportant) {
                radarPriorityItems.push({
                  messageId: actualMessageId,
                  priority: p.priority,
                  reason: p.reason,
                  content: aiMsg.content.substring(0, 100),
                  sender: aiMsg.senderName || aiMsg.sender,
                  channel: aiMsg.channel,
                });
              }
            });

            // 3. Update radar to show priorities
            setRadarPriorities(radarPriorityItems);
            setRadarMode("priority");
            onSetPriorityPanelOpen(true);

            // 4. Switch View
            store.enterSmartMode();

            setAiProcessing(false);
            const urgentCount = radarPriorityItems.filter(p => p.priority === "urgent").length;
            setAgentInsight({
              type: "priority",
              message: urgentCount > 0
                ? `${urgentCount} urgent message${urgentCount > 1 ? "s" : ""} need your attention`
                : `${starredCount} important message${starredCount !== 1 ? "s" : ""} starred`,
              detail: radarPriorityItems[0]
                ? `${radarPriorityItems[0].sender}: "${radarPriorityItems[0].content.slice(0, 60)}..."`
                : undefined,
              actionLabel: "View all",
              onAction: () => onSetPriorityPanelOpen(true),
            });

            toast.dismiss();
            toast.success(`Prioritized ${priorities.length} ${scopeLabel}`);

            logAgentActivity(
              "AUTO_PRIORITIZE",
              `Prioritized ${priorities.length} messages, ${starredCount} starred as important`,
            );
            break;

          case "summarize":
            if (totalMessageCount === 0) {
              toast.error(`No ${scopeLabel} to summarize`);
              return null;
            }
            setAiProcessing(true);
            setAiProcessingLabel(`Summarizing ${aiInputMessages.length} ${scopeLabel}...`);
            setAgentInsight(null);

            const summary = await summarizeConversation(
              aiInputMessages.slice(0, 20),
            );

            setRadarSummary({
              summary: summary.summary,
              keyPoints: summary.keyPoints,
              actionItems: summary.actionItems,
              sentiment: summary.sentiment,
            });
            setRadarMode("summary");

            setAiProcessing(false);
            const firstPoint = summary.keyPoints[0];
            const actionCount = summary.actionItems.length;
            setAgentInsight({
              type: "summary",
              message: firstPoint
                ? firstPoint.length > 80 ? firstPoint.slice(0, 77) + "..." : firstPoint
                : summary.summary.slice(0, 80) + "...",
              detail: actionCount > 0
                ? `${actionCount} action item${actionCount !== 1 ? "s" : ""} found`
                : undefined,
              actionLabel: "See full summary",
              onAction: () => onSetPriorityPanelOpen(true),
            });

            toast.dismiss();
            toast.success("Inbox summarized");

            logAgentActivity(
              "AUTO_SUMMARIZE",
              `Summarized ${aiInputMessages.length} messages`,
              summary.summary,
            );
            break;

          case "actions":
            if (totalMessageCount === 0) {
              toast.error(`No ${scopeLabel} to analyze`);
              return null;
            }
            setAiProcessing(true);
            setAiProcessingLabel(`Extracting tasks from ${aiInputMessages.length} ${scopeLabel}...`);
            setAgentInsight(null);
            // 1. Call AI extraction
            const extractedActions = await extractActionItems(
              aiInputMessages.slice(0, 20),
            );

            // 2. Map actions to include source platform from message using memoized lookup
            const mappedActions = extractedActions.map((action) => {
              // Use memoized content map for O(1) lookup instead of O(n) find
              const sourcePrefix = action.source.substring(0, 20).toLowerCase();
              const sourceMsg = messageContentMap.get(sourcePrefix);
              return {
                ...action,
                source: action.source,
                platform: sourceMsg?.platform || "gmail",
              };
            });

            setAiProcessing(false);
            toast.dismiss();

            if (mappedActions.length > 0) {
              setRadarActions(mappedActions);
              setRadarMode("actions");

              const firstTask = mappedActions[0];
              setAgentInsight({
                type: "actions",
                message: `Found ${mappedActions.length} action item${mappedActions.length !== 1 ? "s" : ""}`,
                detail: firstTask
                  ? firstTask.task.length > 70 ? firstTask.task.slice(0, 67) + "..." : firstTask.task
                  : undefined,
                actionLabel: "View tasks",
                onAction: () => onSetPriorityPanelOpen(true),
              });
              toast.success(`Found ${mappedActions.length} action items`);
            } else {
              setAgentInsight({
                type: "info",
                message: "No explicit action items found in your messages",
              });
              toast.info("No explicit action items found");
            }

            logAgentActivity(
              "AUTO_SUMMARIZE",
              `Extracted ${mappedActions.length} action items from ${aiInputMessages.length} messages`,
              mappedActions.map((a) => a.task).join("; "),
            );
            break;

          case "reply":
            if (!selectedConversation) {
              toast.error("Please select a conversation first");
              return null;
            }
            setSmartRepliesLoading(true);
            setAiProcessing(true);
            setAiProcessingLabel("Drafting smart replies...");
            setAgentInsight(null);

            // Build reply context from inbox store (Matrix/chat) or email store (Gmail/Outlook)
            let lastMessageContent = "";
            let lastMessageSender = "";
            let conversationContext: Array<{
              content: string;
              sender: string;
              isFromMe: boolean;
            }> = [];

            // 1. Try inbox store (Matrix-bridged chat messages)
            const roomId = selectedConversation.startsWith("matrix:")
              ? selectedConversation.replace("matrix:", "")
              : selectedConversation;

            const inboxMessages = store.messages.filter((m) => {
              const msgRoomId = m.id.startsWith("matrix:")
                ? m.id.replace("matrix:", "")
                : m.id;
              return (
                m.id === selectedConversation ||
                m.conversationId === selectedConversation ||
                m.conversationId === roomId ||
                msgRoomId === roomId
              );
            });

            if (inboxMessages.length > 0) {
              const last = inboxMessages[inboxMessages.length - 1];
              lastMessageContent = last.content;
              lastMessageSender = last.from.name;
              conversationContext = inboxMessages.slice(-5).map((m) => ({
                content: m.content,
                sender: m.from.name,
                isFromMe: false,
              }));
            } else {
              // 2. Fallback: check Gmail thread messages (full content from API)
              const thread = gmailEmailThreads?.find(
                (t) =>
                  t.conversationId === selectedConversation ||
                  t.id === selectedConversation,
              );

              if (thread && thread.messages.length > 0) {
                const threadMsgs = thread.messages;
                const last = threadMsgs[threadMsgs.length - 1];
                const lastContent = last.htmlContent || last.content || "";
                lastMessageContent = htmlToText(lastContent);
                lastMessageSender = last.from.name;
                conversationContext = threadMsgs.slice(-5).map((m) => ({
                  content: htmlToText(m.htmlContent || m.content || ""),
                  sender: m.from.name,
                  isFromMe: false,
                }));
              } else {
                // 3. Last resort: email store (preview-only data)
                const emailStore = useEmailStore.getState();
                const emailMessages = [
                  ...emailStore.gmail.messages,
                  ...emailStore.outlook.messages,
                ]
                  .filter(
                    (m) =>
                      m.conversationId === selectedConversation ||
                      m.id === selectedConversation,
                  )
                  .sort(
                    (a, b) =>
                      new Date(a.timestamp).getTime() -
                      new Date(b.timestamp).getTime(),
                  );

                if (emailMessages.length > 0) {
                  const last = emailMessages[emailMessages.length - 1];
                  lastMessageContent = htmlToText(
                    last.htmlContent || last.content,
                  );
                  lastMessageSender = last.from.name;
                  conversationContext = emailMessages.slice(-5).map((m) => ({
                    content: htmlToText(m.htmlContent || m.content),
                    sender: m.from.name,
                    isFromMe: false,
                  }));
                }
              }
            }

            const hasReplyContext = lastMessageContent.length > 0;

            if (hasReplyContext) {
              try {
                const replies = await generateSmartReplies(
                  selectedConversation,
                  {
                    messageContent: lastMessageContent,
                    senderName: lastMessageSender,
                    conversationContext,
                  },
                );

                toast.dismiss();
                setAiProcessing(false);
                if (replies.length > 0) {
                  setSmartReplies(
                    replies.map((r) => ({
                      text: r.text,
                      confidence: r.confidence,
                    })),
                  );
                  setAgentInsight({
                    type: "reply",
                    message: `${replies.length} reply suggestion${replies.length !== 1 ? "s" : ""} ready`,
                    detail: replies[0] ? `"${replies[0].text.slice(0, 60)}..."` : undefined,
                  });
                  toast.success(`${replies.length} smart replies ready`);

                  logAgentActivity(
                    "AUTO_REPLY",
                    `Generated ${replies.length} smart replies`,
                    replies.map((r) => r.text).join(" | "),
                    selectedConversation,
                  );
                  setSmartRepliesLoading(false);
                  return replies[0]?.text ?? null;
                } else {
                  setSmartReplies([]);
                  setAgentInsight({ type: "info", message: "Could not generate replies" });
                  toast.info("Could not generate replies");
                }
              } catch (replyError) {
                toast.dismiss();
                setAiProcessing(false);
                setSmartReplies([]);
                if (replyError instanceof AIConnectionFailureAnswer) {
                  aiConnectionNotice.show(replyError.reason);
                } else {
                  toast.error("Failed to generate replies");
                  console.error("Smart reply error:", replyError);
                }
              }
            } else {
              toast.dismiss();
              setAiProcessing(false);
              setSmartReplies([]);
              toast.info(
                "Please open the conversation first to generate replies",
              );
            }
            setSmartRepliesLoading(false);
            break;

          case "star":
            toast.loading("AI is finding important messages...");

            // Use the same prioritize logic but only star, don't change view
            const starPriorities = await prioritizeMessages(aiInputMessages);

            let importantCount = 0;
            starPriorities.forEach((p) => {
              const isImportant =
                p.priority === "urgent" || p.priority === "high";
              if (isImportant) {
                // Route star to the correct store
                const inboxHit = store.messages.find((m) => m.id === p.messageId);
                if (inboxHit) {
                  store.updateMessage(p.messageId, { isStarred: true });
                } else {
                  const es = useEmailStore.getState();
                  if (es.gmail.messages.some((m) => m.id === p.messageId || m.conversationId === p.messageId)) {
                    es.updateGmailMessage(p.messageId, { isStarred: true });
                  } else {
                    es.updateOutlookMessage(p.messageId, { isStarred: true });
                  }
                }
                importantCount++;
              }
            });

            toast.dismiss();
            if (importantCount > 0) {
              toast.success(`Starred ${importantCount} important messages`, {
                description: "Check your starred messages to see them",
              });
            } else {
              toast.info("No urgent or high-priority messages found");
            }
            break;

          case "dashboard":
          case "show":
            toast.loading("Generating dashboard layout...");
            try {
              // Pass the command args as "query" (e.g. "show me a kanban...")
              const query = args || "Show me a dashboard of my inbox";

              // 1. Call AI Hook
              const dashboardConfig = await generateDashboard(
                query,
                aiInputMessages,
              );

              // 2. Open Dashboard
              store.setDashboardConfig(dashboardConfig);
              store.setDashboardOpen(true);

              toast.dismiss();
              toast.success("Dashboard Generated");
            } catch (e) {
              if (e instanceof AIConnectionFailureAnswer) {
                toast.dismiss();
                aiConnectionNotice.show(e.reason);
              } else {
                console.error(e);
                toast.error("Failed to generate dashboard");
              }
            }
            break;

          case "snippets":
            onSetSnippetsPanelOpen(true);
            break;

          case "opens":
            onSetRecentOpensOpen(true);
            break;

          case "activity":
            onSetAgentActivityOpen(true);
            break;

          default:
            toast.error(`Unknown AI command: ${command}`);
        }
      } catch (error) {
        if (error instanceof AIConnectionFailureAnswer) {
          setAiProcessing(false);
          setAgentInsight({
            type: "info",
            message: aiConnectionNotice.messageFor(error.reason),
          });
          toast.dismiss();
          aiConnectionNotice.show(error.reason);
          return null;
        }
        console.error("AI Command Error:", error);
        setAiProcessing(false);
        setAgentInsight({ type: "info", message: "Something went wrong. Try again?" });
        toast.dismiss();
        toast.error("AI processing failed");
      }
      return null;
    },
    [
      aiConnectionNotice,
      prioritizeMessages,
      summarizeConversation,
      extractActionItems,
      generateSmartReplies,
      generateDashboard,
      selectedConversation,
      selectedChannel,
      gmailEmailThreads,
      filteredMessages,
      emailFilteredMessages,
      totalMessageCount,
      aiInputMessages,
      messageContentMap,
      scopeLabel,
      onSetPriorityPanelOpen,
      onSetSnippetsPanelOpen,
      onSetRecentOpensOpen,
      onSetAgentActivityOpen,
    ],
  );

  return {
    handleAICommand,
    smartReplies,
    smartRepliesLoading,
    setSmartReplies,
    aiProcessing,
    aiProcessingLabel,
    agentInsight,
    dismissInsight,
    radarMode,
    setRadarMode,
    radarPriorities,
    setRadarPriorities,
    radarActions,
    setRadarActions,
    radarSummary,
    setRadarSummary,
  };
}

export type { UseAICommandsParams, UseAICommandsReturn };
