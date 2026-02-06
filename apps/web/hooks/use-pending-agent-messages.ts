"use client";

import { useEffect, useRef, useCallback } from "react";
import { useMatrixCore } from "@/components/providers/matrix/core-provider";
import { createDebugLogger } from "@/lib/debug";

const log = createDebugLogger("AgentMessages");

interface PendingMessage {
  id: string;
  content: string;
  conversationId: string;
  metadata: {
    matrixRoomId?: string;
    pendingSend?: boolean;
    agentGenerated?: boolean;
    tempExternalId?: string;
  };
}

/**
 * Hook that polls for pending agent messages and sends them via Matrix
 *
 * This is necessary because:
 * 1. Agent decisions are made server-side
 * 2. Matrix encryption keys are stored client-side (browser IndexedDB)
 * 3. Server creates pending messages, client sends them
 */
export function usePendingAgentMessages(enabled: boolean = true) {
  const { sendMessage, isConnected, client } = useMatrixCore();
  const processingRef = useRef<Set<string>>(new Set());
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const processPendingMessages = useCallback(async () => {
    if (!isConnected || !client || !enabled) {
      return;
    }

    try {
      // Fetch pending messages from API
      const response = await fetch("/api/agent/pending-messages");
      if (!response.ok) {
        return;
      }

      const { messages } = (await response.json()) as {
        messages: PendingMessage[];
      };

      for (const message of messages) {
        // Skip if already processing
        if (processingRef.current.has(message.id)) {
          continue;
        }

        const roomId = message.metadata?.matrixRoomId;
        if (!roomId) {
          console.warn(
            "[AgentMessages] No Matrix room ID for message:",
            message.id,
          );
          continue;
        }

        processingRef.current.add(message.id);

        try {
          log.sensitive("Sending pending message", {
            messageId: message.id,
            roomId,
            contentLength: message.content.length,
          });

          // Send via Matrix
          await sendMessage(roomId, message.content);

          // Mark as sent in database
          await fetch(`/api/agent/pending-messages/${message.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ sent: true }),
          });

          log.log("Message sent successfully", message.id);
        } catch (error) {
          log.error("Failed to send message", { messageId: message.id, error });

          // Mark as failed after multiple attempts
          await fetch(`/api/agent/pending-messages/${message.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ error: String(error) }),
          });
        } finally {
          processingRef.current.delete(message.id);
        }
      }
    } catch (error) {
      console.error("[AgentMessages] Error polling pending messages:", error);
    }
  }, [isConnected, client, enabled, sendMessage]);

  // Poll every 30 seconds (increased from 2s to reduce API load and egress)
  // Agent messages are not time-critical - 30s delay is acceptable
  useEffect(() => {
    if (!enabled || !isConnected) {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
      return;
    }

    // Initial check
    processPendingMessages();

    // Set up polling (30s interval to reduce bandwidth)
    pollIntervalRef.current = setInterval(processPendingMessages, 30000);

    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
    };
  }, [enabled, isConnected, processPendingMessages]);

  return { processPendingMessages };
}
