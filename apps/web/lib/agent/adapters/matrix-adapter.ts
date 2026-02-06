/**
 * Matrix Platform Adapter
 *
 * Handles sending messages via Matrix.
 *
 * For bridge rooms (WhatsApp, Discord, etc.) that don't use Matrix E2E encryption,
 * we can send directly server-side using the stored access token.
 *
 * For E2E encrypted rooms, we queue messages for client-side sending.
 */

import { prisma } from "@/lib/db/prisma";
import {
  MATRIX_CONFIG,
  getCfAccessHeaders,
  getMatrixAccessTokenFromCredentials,
} from "@/lib/matrix/client";
import type { AgentAction, ChannelType } from "@prisma/client";
import type { PlatformAdapter } from "../core/types";

export class MatrixAdapter implements PlatformAdapter {
  readonly platform: ChannelType = "MATRIX";

  /**
   * Send a message via Matrix
   *
   * Attempts server-side sending first (works for unencrypted bridge rooms).
   * Falls back to client-side queueing if encryption is required.
   */
  async sendMessage(
    channelId: string,
    conversationId: string,
    content: string,
    metadata?: Record<string, unknown>,
  ): Promise<{ messageId: string }> {
    console.log("[MatrixAdapter] Sending message:", {
      channelId,
      conversationId,
      contentLength: content.length,
    });

    // Get the conversation to find the Matrix room ID
    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
      include: {
        channel: true,
      },
    });

    if (!conversation) {
      throw new Error(`Conversation not found: ${conversationId}`);
    }

    // Get Matrix room ID from conversation metadata or room mapping
    let matrixRoomId: string | undefined;

    // First check conversation metadata
    const convMetadata = conversation.metadata as Record<
      string,
      unknown
    > | null;
    if (convMetadata?.matrixRoomId) {
      matrixRoomId = convMetadata.matrixRoomId as string;
    }

    // Fall back to room mapping
    if (!matrixRoomId) {
      const roomMapping = await prisma.matrixRoomMapping.findFirst({
        where: { conversationId },
      });
      if (roomMapping) {
        matrixRoomId = roomMapping.matrixRoomId;
      }
    }

    if (!matrixRoomId) {
      throw new Error(
        `No Matrix room ID found for conversation: ${conversationId}`,
      );
    }

    // Get the Matrix access token from user's MATRIX channel (encrypted credentials)
    const matrixChannel = await prisma.channel.findFirst({
      where: {
        userId: conversation.userId,
        type: "MATRIX",
      },
      select: {
        credentials: true,
        matrixHomeserver: true,
      },
    });

    // Extract token from encrypted credentials
    const accessToken = await getMatrixAccessTokenFromCredentials(
      matrixChannel?.credentials as string | null,
    );

    if (!accessToken) {
      throw new Error("Matrix access token not found");
    }

    const homeserver =
      matrixChannel?.matrixHomeserver || MATRIX_CONFIG.homeserverUrl;

    // Check if this is a bridge room that requires encryption
    // Discord bridges typically require E2E, WhatsApp bridges often don't
    const roomMapping = await prisma.matrixRoomMapping.findFirst({
      where: { conversationId },
      select: { bridgeType: true },
    });

    const bridgeType =
      roomMapping?.bridgeType ||
      (convMetadata?.bridgeType as string | undefined);

    // These bridges require client-side E2E encryption
    const ENCRYPTED_BRIDGES = ["DISCORD", "SIGNAL", "IMESSAGE"];
    if (bridgeType && ENCRYPTED_BRIDGES.includes(bridgeType)) {
      console.log(
        `[MatrixAdapter] ${bridgeType} bridge requires E2E, queueing for client`,
      );
      return this.queueMessageForClient(
        conversation,
        conversationId,
        matrixRoomId,
        content,
        metadata,
      );
    }

    // Try to send directly via Matrix REST API (works for unencrypted bridges)
    const sendResult = await this.sendViaMatrixApi(
      homeserver,
      accessToken,
      matrixRoomId,
      content,
    );

    if (sendResult.success && sendResult.eventId) {
      // Successfully sent server-side
      console.log(
        "[MatrixAdapter] Message sent via Matrix API:",
        sendResult.eventId,
      );

      // Create the message record with the real event ID
      // Note: from='Me' so it displays as user's own message in the UI
      const message = await prisma.message.create({
        data: {
          userId: conversation.userId,
          channelId: conversation.channelId,
          conversationId,
          externalId: sendResult.eventId,
          from: "Me (Agent)", // Clearly shows agent sent on user's behalf
          content,
          direction: "OUTBOUND",
          isRead: true,
          sentAt: new Date(),
          metadata: {
            ...metadata,
            agentGenerated: true, // Flag to show "sent by agent" indicator
            matrixRoomId,
            sentServerSide: true,
          },
        },
      });

      // Update conversation last message time
      await prisma.conversation.update({
        where: { id: conversationId },
        data: { lastMessageAt: new Date() },
      });

      return { messageId: message.id };
    }

    // If server-side send failed (e.g., room is encrypted), fall back to queueing
    console.log(
      "[MatrixAdapter] Server-side send failed, queueing for client:",
      sendResult.error,
    );
    return this.queueMessageForClient(
      conversation,
      conversationId,
      matrixRoomId,
      content,
      metadata,
    );
  }

  /**
   * Send message directly via Matrix REST API
   */
  private async sendViaMatrixApi(
    homeserver: string,
    accessToken: string,
    roomId: string,
    content: string,
  ): Promise<{ success: boolean; eventId?: string; error?: string }> {
    try {
      const txnId = `agent_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
      const url = `${homeserver}/_matrix/client/v3/rooms/${encodeURIComponent(roomId)}/send/m.room.message/${txnId}`;

      const response = await fetch(url, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
          ...getCfAccessHeaders(),
        },
        body: JSON.stringify({
          msgtype: "m.text",
          body: content,
        }),
      });

      if (!response.ok) {
        const error = await response
          .json()
          .catch(() => ({ error: "Unknown error" }));
        const errCode = error.errcode || "";
        const errMsg = error.error || "";

        // M_FORBIDDEN with encryption error means room requires E2E
        if (errCode === "M_FORBIDDEN" || errMsg.includes("encrypt")) {
          return {
            success: false,
            error: `Room requires encryption: ${errMsg}`,
          };
        }

        return {
          success: false,
          error: `Matrix API error: ${errCode} - ${errMsg}`,
        };
      }

      const result = await response.json();
      return { success: true, eventId: result.event_id };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  }

  /**
   * Queue message for client-side sending (fallback for encrypted rooms)
   */
  private async queueMessageForClient(
    conversation: { userId: string; channelId: string },
    conversationId: string,
    matrixRoomId: string,
    content: string,
    metadata?: Record<string, unknown>,
  ): Promise<{ messageId: string }> {
    const tempExternalId = `pending_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;

    const message = await prisma.message.create({
      data: {
        userId: conversation.userId,
        channelId: conversation.channelId,
        conversationId,
        externalId: tempExternalId,
        from: "Me", // Display as user's own message
        content,
        direction: "OUTBOUND",
        isRead: true,
        sentAt: new Date(),
        metadata: {
          ...metadata,
          agentGenerated: true, // Flag to show "sent by agent" indicator
          matrixRoomId,
          pendingSend: true,
          tempExternalId,
        },
      },
    });

    console.log("[MatrixAdapter] Message queued for client:", message.id);

    await prisma.conversation.update({
      where: { id: conversationId },
      data: { lastMessageAt: new Date() },
    });

    return { messageId: message.id };
  }

  /**
   * Check if an action can be undone
   */
  canUndo(action: AgentAction): boolean {
    // Matrix messages cannot be unsent (only redacted)
    // For now, we don't support undo
    return false;
  }

  /**
   * Undo an action (not implemented for Matrix)
   */
  async undoAction(
    _actionId: string,
    _undoData: Record<string, unknown>,
  ): Promise<boolean> {
    // Matrix doesn't support unsending messages
    // We could implement redaction in the future
    console.warn("[MatrixAdapter] Undo not supported for Matrix messages");
    return false;
  }
}

// Export singleton instance
export const matrixAdapter = new MatrixAdapter();
