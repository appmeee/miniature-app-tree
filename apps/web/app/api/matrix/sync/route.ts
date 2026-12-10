import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { z } from "zod";
import { orchestrator } from "@/lib/agent/core/orchestrator";
import type { AgentEvent } from "@/lib/agent/core/types";
import type { ChannelType } from "@prisma/client";

// Schema for syncing a Matrix message
const syncMessageSchema = z.object({
  matrixEventId: z.string(),
  matrixRoomId: z.string(),
  sender: z.string(),
  senderDisplayName: z.string().optional(),
  content: z.string(),
  htmlContent: z.string().optional(),
  timestamp: z.number(), // Unix timestamp in ms
  isEncrypted: z.boolean().default(false),
  eventType: z.string().default("m.room.message"),
  direction: z.enum(["INBOUND", "OUTBOUND"]),
});

// Schema for syncing a Matrix room
const syncRoomSchema = z.object({
  matrixRoomId: z.string(),
  name: z.string().optional(),
  isDirect: z.boolean().default(false),
  bridgeType: z
    .enum([
      "IMESSAGE",
      "WHATSAPP",
      "DISCORD",
      "SLACK",
      "TELEGRAM",
      "SIGNAL",
      "GMAIL",
      "TWITTER",
      "GOOGLEMESSAGES",
      "GOOGLEVOICE",
      "LINKEDIN",
    ])
    .optional(),
  members: z
    .array(
      z.object({
        userId: z.string(),
        displayName: z.string().optional(),
      }),
    )
    .optional(),
});

// POST - Sync a Matrix message to Prisma
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { action } = body;

    if (action === "syncMessage") {
      return await syncMessage(session.user.id, body.data);
    } else if (action === "syncRoom") {
      return await syncRoom(session.user.id, body.data);
    } else if (action === "syncBatch") {
      return await syncBatch(session.user.id, body.messages, body.room);
    } else if (action === "syncDiscordRooms") {
      return await syncDiscordRooms(session.user.id);
    } else {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }
  } catch (error) {
    console.error("[Matrix Sync] Error:", error);
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request data", details: error.issues },
        { status: 400 },
      );
    }
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

// Sync a single message
async function syncMessage(userId: string, data: unknown) {
  const message = syncMessageSchema.parse(data);

  console.log("[Matrix Sync] Syncing message:", {
    eventId: message.matrixEventId.substring(0, 20) + "...",
    direction: message.direction,
    contentPreview: message.content.substring(0, 30),
    sender: message.sender.substring(0, 30),
  });

  // Check if already synced
  const existing = await prisma.matrixEventSync.findUnique({
    where: { matrixEventId: message.matrixEventId },
  });

  if (existing) {
    // If the existing message has "Message unavailable" or encrypted placeholder content,
    // and the new content is real decrypted text, update it
    const existingMessage = await prisma.message.findUnique({
      where: { id: existing.messageId },
      select: {
        content: true,
        userId: true,
        conversation: { select: { userId: true } },
      },
    });

    if (
      existingMessage?.userId !== userId ||
      existingMessage.conversation.userId !== userId
    ) {
      return NextResponse.json({ synced: false, reason: "already_synced" });
    }

    const isDecryptedUpdate =
      existingMessage &&
      (existingMessage.content === "Message unavailable" ||
        existingMessage.content.includes("m.megolm.v1")) &&
      message.content &&
      message.content !== "Message unavailable" &&
      !message.content.includes("m.megolm.v1");

    if (isDecryptedUpdate) {
      console.log("[Matrix Sync] Updating previously encrypted message with decrypted content");
      await prisma.message.update({
        where: { id: existing.messageId },
        data: {
          content: message.content,
          htmlContent: message.htmlContent || null,
        },
      });
      return NextResponse.json({
        synced: true,
        reason: "updated_decrypted",
        messageId: existing.messageId,
      });
    }

    console.log("[Matrix Sync] Message already synced, skipping agent trigger");
    return NextResponse.json({
      synced: false,
      reason: "already_synced",
      messageId: existing.messageId,
    });
  }

  // Find or create the conversation for this room
  const roomMapping = await prisma.matrixRoomMapping.findUnique({
    where: { matrixRoomId: message.matrixRoomId },
    include: { conversation: { include: { channel: true } } },
  });

  if (!roomMapping) {
    return NextResponse.json(
      { error: "Room not mapped. Sync room first." },
      { status: 400 },
    );
  }

  if (roomMapping.conversation.userId !== userId) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  // Upsert the message (avoid unique constraint errors)
  const newMessage = await prisma.message.upsert({
    where: {
      channelId_externalId: {
        channelId: roomMapping.conversation.channelId,
        externalId: message.matrixEventId,
      },
    },
    update: {
      // Update if exists (shouldn't normally happen)
      content: message.content,
      htmlContent: message.htmlContent || null,
    },
    create: {
      userId,
      channelId: roomMapping.conversation.channelId,
      conversationId: roomMapping.conversationId,
      externalId: message.matrixEventId,
      from: message.senderDisplayName || message.sender,
      content: message.content,
      htmlContent: message.htmlContent,
      direction: message.direction,
      isRead: message.direction === "OUTBOUND", // AppMeee read status - INBOUND starts unread
      platformIsRead: true, // Matrix/bridged messages don't have platform read status
      sentAt: new Date(message.timestamp),
      isEncrypted: message.isEncrypted,
      metadata: {
        matrixSender: message.sender,
        matrixRoomId: message.matrixRoomId,
      },
    },
  });

  // Upsert the event sync record (avoid duplicate constraint errors)
  await prisma.matrixEventSync.upsert({
    where: { matrixEventId: message.matrixEventId },
    update: { messageId: newMessage.id },
    create: {
      matrixEventId: message.matrixEventId,
      messageId: newMessage.id,
      roomId: message.matrixRoomId,
      eventType: message.eventType,
    },
  });

  // Update conversation last message time
  // Only mark conversation as unread for genuinely new inbound messages (< 5 min old).
  // Historical messages from initial sync should not flip read state.
  const messageAgeMs = Date.now() - message.timestamp;
  const isRecentMessage = messageAgeMs < 5 * 60 * 1000;

  await prisma.conversation.update({
    where: { id: roomMapping.conversationId },
    data: {
      lastMessageAt: new Date(message.timestamp),
      ...(isRecentMessage && message.direction === "INBOUND"
        ? { isRead: false }
        : {}),
    },
  });

  // Trigger agent orchestrator for INBOUND messages
  console.log(
    "[Matrix Sync] New message synced, direction:",
    message.direction,
  );
  if (message.direction === "INBOUND") {
    // COST OPTIMIZATION: Skip AI processing if message was already processed
    if (newMessage.aiProcessedAt) {
      console.log(
        "[Matrix Sync] Message already AI-processed, skipping agent trigger",
      );
      return NextResponse.json({
        synced: true,
        messageId: newMessage.id,
        aiSkipped: "already_processed",
      });
    }

    // COST OPTIMIZATION: Skip AI processing for old messages (use plan-based limit)
    const messageAge = Date.now() - new Date(message.timestamp).getTime();
    const maxAgeHours = 24; // Default to 24h, can be made plan-based later
    const maxAgeMs = maxAgeHours * 60 * 60 * 1000;

    if (messageAge > maxAgeMs) {
      console.log(
        `[Matrix Sync] Message too old for AI analysis (${Math.round(messageAge / 1000 / 60)} min old, max ${maxAgeHours}h)`,
      );
      return NextResponse.json({
        synced: true,
        messageId: newMessage.id,
        aiSkipped: "too_old",
      });
    }

    console.log("[Matrix Sync] Triggering agent for INBOUND message...");
    // Fire and forget - don't block the sync response
    triggerAgentForMessage(
      userId,
      newMessage.id,
      message,
      roomMapping.conversationId,
      roomMapping.conversation.channelId,
      roomMapping.conversation.channel.type,
      roomMapping.bridgeType, // Pass bridge type for platform-specific logic
    ).catch((err) => {
      console.error("[Matrix Sync] Agent trigger error (non-blocking):", err);
    });
  }

  return NextResponse.json({ synced: true, messageId: newMessage.id });
}

// Sync a room (create conversation + mapping if needed)
async function syncRoom(userId: string, data: unknown) {
  const room = syncRoomSchema.parse(data);

  // Check if room already mapped
  const existingMapping = await prisma.matrixRoomMapping.findUnique({
    where: { matrixRoomId: room.matrixRoomId },
    include: { conversation: true },
  });

  if (existingMapping && existingMapping.conversation.userId !== userId) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  if (existingMapping) {
    // Update conversation title if provided
    if (room.name && room.name !== existingMapping.conversation.title) {
      await prisma.conversation.update({
        where: { id: existingMapping.conversationId },
        data: { title: room.name },
      });
    }
    return NextResponse.json({
      synced: false,
      reason: "already_mapped",
      conversationId: existingMapping.conversationId,
    });
  }

  // Find or create the Matrix channel for this user (use upsert to prevent race conditions)
  const matrixAccountId = `matrix-${userId}`;
  const matrixChannel = await prisma.channel.upsert({
    where: {
      userId_type_accountId: {
        userId,
        type: "MATRIX",
        accountId: matrixAccountId,
      },
    },
    update: {}, // No updates needed
    create: {
      userId,
      type: "MATRIX",
      name: "Matrix",
      accountId: matrixAccountId,
    },
  });

  // Determine the bridge type from room members or provided type
  let bridgeType = room.bridgeType;
  if (!bridgeType && room.members) {
    // Detect bridge type from bot user IDs
    for (const member of room.members) {
      if (member.userId.includes("whatsappbot")) bridgeType = "WHATSAPP";
      else if (member.userId.includes("discordbot")) bridgeType = "DISCORD";
      else if (member.userId.includes("slackbot")) bridgeType = "SLACK";
      else if (member.userId.includes("signalbot")) bridgeType = "SIGNAL";
      else if (member.userId.includes("telegrambot")) bridgeType = "TELEGRAM";
      else if (member.userId.includes("imessagebot")) bridgeType = "IMESSAGE";
      else if (member.userId.includes("gmessagesbot")) bridgeType = "GOOGLEMESSAGES";
      else if (member.userId.includes("gvoicebot")) bridgeType = "GOOGLEVOICE";
    }
  }

  // Upsert conversation (avoid unique constraint errors)
  const conversation = await prisma.conversation.upsert({
    where: {
      channelId_externalId: {
        channelId: matrixChannel.id,
        externalId: room.matrixRoomId,
      },
    },
    update: {
      title: room.name || "Matrix Room",
      metadata: {
        isDirect: room.isDirect,
        members: room.members,
        bridgeType,
        matrixRoomId: room.matrixRoomId, // Include for message sending
      },
    },
    create: {
      userId,
      channelId: matrixChannel.id,
      externalId: room.matrixRoomId,
      title: room.name || "Matrix Room",
      metadata: {
        isDirect: room.isDirect,
        members: room.members,
        bridgeType,
        matrixRoomId: room.matrixRoomId, // Include for message sending
      },
    },
  });

  // Upsert room mapping
  const mapping = await prisma.matrixRoomMapping.upsert({
    where: { matrixRoomId: room.matrixRoomId },
    update: {},
    create: {
      conversationId: conversation.id,
      matrixRoomId: room.matrixRoomId,
      bridgeType: bridgeType || "DISCORD", // Default to DISCORD if unknown
    },
  });

  if (mapping.conversationId !== conversation.id) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  return NextResponse.json({ synced: true, conversationId: conversation.id });
}

// Sync batch of messages (more efficient)
async function syncBatch(
  userId: string,
  messages: unknown[],
  roomData: unknown,
) {
  // First ensure the room is synced
  const roomResult = await syncRoom(userId, roomData);
  const roomJson = await roomResult.json();

  if (roomJson.error) {
    return NextResponse.json(roomJson, { status: 400 });
  }

  const conversationId = roomJson.conversationId;

  // Get the conversation to find the channel
  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
    select: { channelId: true },
  });

  if (!conversation) {
    return NextResponse.json(
      { error: "Conversation not found" },
      { status: 404 },
    );
  }

  // Get existing synced event IDs to avoid duplicates
  const parsedMessages = messages.map((m) => syncMessageSchema.parse(m));
  const eventIds = parsedMessages.map((m) => m.matrixEventId);

  const existingSyncs = await prisma.matrixEventSync.findMany({
    where: { matrixEventId: { in: eventIds } },
    select: { matrixEventId: true },
  });
  const existingIds = new Set(existingSyncs.map((s) => s.matrixEventId));

  // Filter out already synced messages
  const newMessages = parsedMessages.filter(
    (m) => !existingIds.has(m.matrixEventId),
  );

  if (newMessages.length === 0) {
    return NextResponse.json({ synced: 0, skipped: messages.length });
  }

  // Create all new messages
  const createdMessages = await prisma.$transaction(
    newMessages.map((msg) =>
      prisma.message.create({
        data: {
          userId,
          channelId: conversation.channelId,
          conversationId,
          externalId: msg.matrixEventId,
          from: msg.senderDisplayName || msg.sender,
          content: msg.content,
          htmlContent: msg.htmlContent,
          direction: msg.direction,
          isRead: msg.direction === "OUTBOUND",
          sentAt: new Date(msg.timestamp),
          isEncrypted: msg.isEncrypted,
          metadata: {
            matrixSender: msg.sender,
          },
        },
      }),
    ),
  );

  // Create event sync records
  await prisma.$transaction(
    createdMessages.map((msg, i) =>
      prisma.matrixEventSync.create({
        data: {
          matrixEventId: newMessages[i].matrixEventId,
          messageId: msg.id,
          roomId: newMessages[i].matrixRoomId,
          eventType: newMessages[i].eventType,
        },
      }),
    ),
  );

  // Update conversation last message time
  const latestTimestamp = Math.max(...newMessages.map((m) => m.timestamp));
  await prisma.conversation.update({
    where: { id: conversationId },
    data: { lastMessageAt: new Date(latestTimestamp) },
  });

  return NextResponse.json({
    synced: newMessages.length,
    skipped: messages.length - newMessages.length,
    conversationId,
  });
}

// Sync all Discord rooms from Matrix
async function syncDiscordRooms(userId: string) {
  console.log("[Matrix Sync] Starting Discord rooms sync...");

  // We need the Matrix client to get rooms, but we don't have access to it here
  // Instead, let's query existing Matrix room mappings and check which are Discord rooms
  const matrixRoomMappings = await prisma.matrixRoomMapping.findMany({
    where: {
      conversation: { userId },
      bridgeType: "DISCORD",
    },
    include: {
      conversation: true,
    },
  });

  console.log(
    `[Matrix Sync] Found ${matrixRoomMappings.length} existing Discord room mappings`,
  );

  // Get Discord rooms from mautrix-discord database via our Matrix rooms
  // We'll need to rely on room syncs as messages come in

  return NextResponse.json({
    message:
      "Discord room sync relies on real-time message syncing. Send a message in your Discord DMs to sync them.",
    existingRooms: matrixRoomMappings.length,
  });
}

// ═══════════════════════════════════════════════════════════════════════════
// AGENT INTEGRATION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Trigger agent orchestrator for an inbound message
 * This runs asynchronously and doesn't block the sync response
 */
async function triggerAgentForMessage(
  userId: string,
  messageId: string,
  message: z.infer<typeof syncMessageSchema>,
  conversationId: string,
  channelId: string,
  channelType: ChannelType,
  bridgeType?: string, // Original platform (SLACK, DISCORD, WHATSAPP, etc.)
): Promise<void> {
  try {
    // Get conversation details to determine if DM or group
    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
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
    // - Explicit isDirect flag in metadata
    // - Or participant count <= 2 (user + one other person)
    const isDirect =
      convMetadata?.isDirect === true ||
      convMetadata?.type === "dm" ||
      (conversation?._count?.contacts ?? 0) <= 1; // 1 contact = DM (user is implicit)

    // Build the AgentEvent
    const agentEvent: AgentEvent = {
      id: `event_${messageId}`,
      type: "message",
      userId,
      source: {
        platform: channelType,
        channelId,
        conversationId,
      },
      payload: {
        messageId: message.matrixEventId,
        content: message.content,
        sender: {
          id: message.sender,
          name: message.senderDisplayName || message.sender,
        },
        timestamp: new Date(message.timestamp),
        metadata: {
          matrixRoomId: message.matrixRoomId,
          isEncrypted: message.isEncrypted,
          isDM: isDirect,
          participantCount: (conversation?._count?.contacts ?? 0) + 1, // +1 for user
          // Original platform info for engagement logic
          bridgeType, // SLACK, DISCORD, WHATSAPP, IMESSAGE, etc.
          originalPlatform: bridgeType || "MATRIX",
        },
      },
    };

    console.log("[Agent] Processing inbound message:", {
      eventId: agentEvent.id,
      platform: channelType,
      bridgeType: bridgeType || "native",
      conversationId,
      isDM: isDirect,
      contentPreview: message.content.substring(0, 50),
    });

    // Process through orchestrator
    const result = await orchestrator.process(agentEvent);

    console.log("[Agent] Orchestrator result:", {
      action: result.action,
      decision: result.decision?.action,
      confidence: result.decision?.confidence,
      requiresApproval: result.decision?.requiresApproval,
      error: result.error,
    });

    // If action was queued, log for visibility
    if (result.action === "queued" && result.pendingId) {
      console.log("[Agent] Action queued for approval:", result.pendingId);
    }

    // If action was executed, log success
    if (result.action === "executed" && result.result?.success) {
      console.log("[Agent] Action auto-executed successfully");
    }

    // If blocked by safety, log reason
    if (result.action === "blocked" && result.safetyResult) {
      console.log(
        "[Agent] Action blocked by safety:",
        result.safetyResult.blockReason,
      );
    }
  } catch (error) {
    // Log but don't throw - agent failures shouldn't break message sync
    console.error("[Agent] Failed to process message:", error);
  }
}
