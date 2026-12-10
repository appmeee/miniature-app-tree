import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { z } from "zod";
import {
  muteConversation,
  unmuteConversation,
  isConversationMuted,
  extractSenderEmail,
  MUTE_PRESETS,
  type MutePreset,
} from "@/lib/email/mute";
import type { MuteType } from "@prisma/client";

const muteSchema = z.object({
  // When to unmute (ISO date string or null for permanent)
  mutedUntil: z
    .string()
    .nullable()
    .optional()
    .transform((val) => (val ? new Date(val) : null)),
  // Or use a preset
  preset: z.enum(["1h", "8h", "24h", "1w", "1m", "forever"]).optional(),
  // THREAD = just this conversation, SENDER = all from this sender
  muteType: z.enum(["THREAD", "SENDER"]).default("THREAD"),
  // Optional reason for muting
  reason: z.string().optional(),
});

/**
 * POST /api/conversations/[id]/mute
 *
 * Mute a conversation. Options:
 * - muteType: THREAD (just this conversation) or SENDER (all from sender)
 * - mutedUntil: Custom date, or use preset
 * - preset: 1h, 8h, 24h, 1w, 1m, forever
 *
 * Body examples:
 * 1. Mute thread for 1 hour: { preset: "1h", muteType: "THREAD" }
 * 2. Mute sender forever: { preset: "forever", muteType: "SENDER" }
 * 3. Custom time: { mutedUntil: "2024-02-01T00:00:00Z", muteType: "THREAD" }
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();

    const result = muteSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid request", details: result.error.issues },
        { status: 400 },
      );
    }

    const {
      mutedUntil: customMutedUntil,
      preset,
      muteType,
      reason,
    } = result.data;

    // Determine mute end time
    let mutedUntil: Date | null = null;
    if (preset) {
      mutedUntil = MUTE_PRESETS[preset as MutePreset]();
    } else if (customMutedUntil !== undefined) {
      mutedUntil = customMutedUntil;
    }

    // Validate mute time is in the future (unless it's permanent/null)
    if (mutedUntil && mutedUntil <= new Date()) {
      return NextResponse.json(
        { error: "Mute time must be in the future" },
        { status: 400 },
      );
    }

    // Handle Matrix room IDs
    let conversationId = id;
    if (id.startsWith("matrix:")) {
      const matrixRoomId = id.replace("matrix:", "");
      const roomMapping = await prisma.matrixRoomMapping.findUnique({
        where: { matrixRoomId },
        select: { conversationId: true },
      });

      if (!roomMapping) {
        return NextResponse.json(
          { error: "Matrix room not synced" },
          { status: 404 },
        );
      }
      conversationId = roomMapping.conversationId;
    }

    // Get sender info if muting sender
    let senderEmail: string | undefined;
    if (muteType === "SENDER") {
      const conversation = await prisma.conversation.findFirst({
        where: {
          id: conversationId,
          userId: session.user.id,
        },
        select: {
          messages: {
            where: { direction: "INBOUND" },
            orderBy: { sentAt: "desc" },
            take: 1,
            select: { from: true },
          },
        },
      });

      if (conversation?.messages[0]) {
        senderEmail =
          extractSenderEmail(conversation.messages[0].from) ?? undefined;
      }

      if (!senderEmail) {
        return NextResponse.json(
          { error: "Could not determine sender email for sender mute" },
          { status: 400 },
        );
      }
    }

    // Mute the conversation
    const muteResult = await muteConversation({
      conversationId,
      userId: session.user.id,
      muteType: muteType as MuteType,
      mutedUntil,
      senderEmail,
      reason,
    });

    console.log("[Mute] Conversation muted:", {
      conversationId: muteResult.conversationId,
      muteType: muteResult.muteType,
      mutedUntil: muteResult.mutedUntil,
      affectedConversations: muteResult.affectedConversations,
    });

    return NextResponse.json({
      success: true,
      mute: {
        conversationId: muteResult.conversationId,
        muteType: muteResult.muteType,
        mutedUntil: muteResult.mutedUntil,
        isPermanent: muteResult.mutedUntil === null,
        affectedConversations: muteResult.affectedConversations,
      },
    });
  } catch (error) {
    console.error("[Mute] Error:", error);

    if ((error as { code?: string }).code === "P2025") {
      return NextResponse.json(
        { error: "Conversation not found" },
        { status: 404 },
      );
    }

    return NextResponse.json(
      { error: "Failed to mute conversation" },
      { status: 500 },
    );
  }
}

/**
 * DELETE /api/conversations/[id]/mute
 *
 * Unmute a conversation.
 */
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    // Handle Matrix room IDs
    let conversationId = id;
    if (id.startsWith("matrix:")) {
      const matrixRoomId = id.replace("matrix:", "");
      const roomMapping = await prisma.matrixRoomMapping.findUnique({
        where: { matrixRoomId },
        select: { conversationId: true },
      });

      if (!roomMapping) {
        return NextResponse.json(
          { error: "Matrix room not synced" },
          { status: 404 },
        );
      }
      conversationId = roomMapping.conversationId;
    }

    // Unmute the conversation
    const result = await unmuteConversation(conversationId, session.user.id);

    console.log("[Mute] Conversation unmuted:", {
      conversationId: result.conversationId,
    });

    return NextResponse.json({
      success: true,
      conversationId: result.conversationId,
    });
  } catch (error) {
    console.error("[Mute] Unmute error:", error);

    if ((error as { code?: string }).code === "P2025") {
      return NextResponse.json(
        { error: "Conversation not found" },
        { status: 404 },
      );
    }

    return NextResponse.json(
      { error: "Failed to unmute conversation" },
      { status: 500 },
    );
  }
}

/**
 * GET /api/conversations/[id]/mute
 *
 * Get mute status for a conversation.
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    // Handle Matrix room IDs
    let conversationId = id;
    if (id.startsWith("matrix:")) {
      const matrixRoomId = id.replace("matrix:", "");
      const roomMapping = await prisma.matrixRoomMapping.findUnique({
        where: { matrixRoomId },
        select: { conversationId: true },
      });

      if (!roomMapping) {
        return NextResponse.json({ muted: false });
      }
      conversationId = roomMapping.conversationId;
    }

    const muteStatus = await isConversationMuted(
      conversationId,
      session.user.id,
    );

    return NextResponse.json({
      muted: muteStatus.isMuted,
      mutedUntil: muteStatus.mutedUntil,
      muteType: muteStatus.mutedType,
      isPermanent: muteStatus.isPermanent,
    });
  } catch (error) {
    console.error("[Mute] Get status error:", error);
    return NextResponse.json(
      { error: "Failed to get mute status" },
      { status: 500 },
    );
  }
}
