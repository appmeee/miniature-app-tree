import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { z } from "zod";

const leaveSchema = z.object({
  sessionId: z.string().min(1).optional(),
  forceCleanup: z.boolean().optional(),
});

/**
 * POST /api/integrations/discord/voice/leave
 *
 * Leaves a Discord voice channel via the voice relay server.
 * Supports both bot relay sessions (via sessionId) and user token connections (via userId).
 *
 * Request body:
 * - sessionId: Voice session ID from join response (optional if using userId)
 * - forceCleanup: If true, cleanup all sessions for the user (used before joining to clear stale sessions)
 *
 * Returns:
 * - success: boolean
 */
export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    // Parse request body - sessionId is optional since we can use userId for user connections
    const body = await request.json();
    const result = leaveSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: "Invalid request" },
        { status: 400 },
      );
    }

    const { sessionId, forceCleanup } = result.data;

    // Get voice server URL from environment
    const voiceServerUrl = process.env.VOICE_SERVER_URL;
    if (!voiceServerUrl) {
      console.error("[Voice Leave] VOICE_SERVER_URL not configured");
      return NextResponse.json(
        { success: false, error: "Voice server not configured" },
        { status: 503 },
      );
    }

    // Forward request to voice server with both sessionId and userId
    // This allows cleanup of both bot relay sessions and user token connections
    // forceCleanup=true cleans up all sessions for this user (used before joining to clear stale sessions)
    const voiceServerSecret = process.env.VOICE_SERVER_SECRET;
    const voiceResponse = await fetch(`${voiceServerUrl}/api/voice/leave`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(voiceServerSecret && { Authorization: `Bearer ${voiceServerSecret}` }),
      },
      body: JSON.stringify({
        sessionId,
        userId: session.user.id,
        forceCleanup: forceCleanup || false,
      }),
    });

    const voiceData = await voiceResponse.json();

    if (!voiceResponse.ok) {
      return NextResponse.json(
        {
          success: false,
          error: voiceData.error || "Failed to leave voice channel",
        },
        { status: voiceResponse.status || 500 },
      );
    }

    // Update voice call record
    if (sessionId) {
      await prisma.voiceCall
        .update({
          where: { sessionId },
          data: {
            status: "ENDED",
            endedAt: new Date(),
            duration: await prisma.voiceCall
              .findUnique({ where: { sessionId }, select: { startedAt: true } })
              .then((call) =>
                call?.startedAt
                  ? Math.round((Date.now() - call.startedAt.getTime()) / 1000)
                  : null,
              ),
          },
        })
        .catch((err) => {
          console.error("[Voice Leave] Failed to update call record:", err);
        });

      // Mark participant as left
      await prisma.voiceCallParticipant
        .updateMany({
          where: {
            call: { sessionId },
            identifier: session.user.id,
            leftAt: null,
          },
          data: { leftAt: new Date() },
        })
        .catch((err) => {
          console.error("[Voice Leave] Failed to update participant:", err);
        });
    } else if (forceCleanup) {
      // End all active calls for this user
      await prisma.voiceCall
        .updateMany({
          where: {
            userId: session.user.id,
            status: "ACTIVE",
          },
          data: {
            status: "ENDED",
            endedAt: new Date(),
          },
        })
        .catch((err) => {
          console.error("[Voice Leave] Force cleanup failed:", err);
        });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[Voice Leave] Error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to leave voice channel" },
      { status: 500 },
    );
  }
}
