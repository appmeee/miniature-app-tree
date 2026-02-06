/**
 * Agent Trigger Helper
 *
 * Shared utility to trigger the AI orchestrator when new messages arrive.
 * Used by all integrations (Discord, Slack, Gmail, etc.) to process messages.
 */

import { prisma } from "@/lib/db/prisma";
import { orchestrator } from "./core/orchestrator";
import type { AgentEvent } from "./core/types";
import type { ChannelType, MessageDirection } from "@prisma/client";

export interface TriggerMessageInput {
  userId: string;
  messageId: string;
  externalMessageId: string;
  content: string;
  senderName: string;
  senderId?: string;
  timestamp: Date;
  conversationId: string;
  channelId: string;
  channelType: ChannelType;
  direction: MessageDirection;
  metadata?: Record<string, unknown>;
}

/**
 * Trigger agent orchestrator for an inbound message
 * This runs asynchronously and doesn't block the caller
 *
 * @param input - Message details for the agent to process
 * @returns Promise that resolves when processing is complete
 */
export async function triggerAgentForMessage(
  input: TriggerMessageInput,
): Promise<void> {
  // Only process inbound messages
  if (input.direction !== "INBOUND") {
    return;
  }

  try {
    // Get conversation details to determine if DM or group
    const conversation = await prisma.conversation.findUnique({
      where: { id: input.conversationId },
      select: {
        metadata: true,
        _count: {
          select: { contacts: true },
        },
      },
    });

    const convMetadata = conversation?.metadata as Record<
      string,
      unknown
    > | null;

    // Determine if this is a direct message
    const isDirect =
      convMetadata?.isDirect === true ||
      convMetadata?.type === "dm" ||
      (conversation?._count?.contacts ?? 0) <= 1;

    // Build the AgentEvent
    const agentEvent: AgentEvent = {
      id: `event_${input.messageId}`,
      type: "message",
      userId: input.userId,
      source: {
        platform: input.channelType,
        channelId: input.channelId,
        conversationId: input.conversationId,
      },
      payload: {
        messageId: input.messageId,
        content: input.content,
        sender: {
          id: input.senderId || input.senderName,
          name: input.senderName,
        },
        timestamp: input.timestamp,
        metadata: {
          externalId: input.externalMessageId,
          isDM: isDirect,
          participantCount: (conversation?._count?.contacts ?? 0) + 1,
          ...input.metadata,
        },
      },
    };

    console.log("[Agent] Processing inbound message:", {
      eventId: agentEvent.id,
      platform: input.channelType,
      conversationId: input.conversationId,
      isDM: isDirect,
      contentPreview: input.content.substring(0, 50),
    });

    // Process through orchestrator
    const result = await orchestrator.process(agentEvent);

    console.log("[Agent] Orchestrator result:", {
      action: result.action,
      decision: result.decision?.action,
      confidence: result.decision?.confidence,
      error: result.error,
    });

    // Log specific outcomes
    if (result.action === "queued" && result.pendingId) {
      console.log("[Agent] Action queued for approval:", result.pendingId);
    }
    if (result.action === "executed" && result.result?.success) {
      console.log("[Agent] Action auto-executed successfully");
    }
  } catch (error) {
    console.error("[Agent] Error triggering agent for message:", error);
    // Don't throw - we don't want agent failures to break message sync
  }
}

/**
 * Fire-and-forget wrapper that doesn't block the caller
 * Use this when you don't need to await the result
 */
export function triggerAgentAsync(input: TriggerMessageInput): void {
  triggerAgentForMessage(input).catch((error) => {
    console.error("[Agent] Async trigger failed:", error);
  });
}
