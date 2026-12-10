import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const updatePendingMessageSchema = z.object({
  sent: z.boolean().optional(),
  error: z.string().max(500).optional(),
  matrixEventId: z.string().max(500).optional(),
});

/**
 * PATCH - Update a pending message after it's been sent (or failed)
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body = await request.json();
    const result = updatePendingMessageSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid request", details: result.error.issues },
        { status: 400 },
      );
    }

    const { sent, error, matrixEventId } = result.data;

    // Find the message and verify ownership
    const message = await prisma.message.findFirst({
      where: {
        id,
        userId: session.user.id,
      },
    });

    if (!message) {
      return NextResponse.json({ error: "Message not found" }, { status: 404 });
    }

    const currentMetadata = (message.metadata as Record<string, unknown>) || {};

    if (sent) {
      // Message was sent successfully - clear pending flag
      const updatedMetadata = {
        ...currentMetadata,
        pendingSend: false,
        sentViaAgent: true,
        sentAt: new Date().toISOString(),
      };

      // If we got the Matrix event ID, update externalId
      const updateData: Record<string, unknown> = {
        metadata: updatedMetadata,
      };

      if (matrixEventId) {
        updateData.externalId = matrixEventId;
      }

      await prisma.message.update({
        where: { id },
        data: updateData,
      });

      console.log("[PendingMessages] Marked as sent:", id);
    } else if (error) {
      // Message failed to send - mark with error
      const updatedMetadata = {
        ...currentMetadata,
        pendingSend: false,
        sendError: error,
        failedAt: new Date().toISOString(),
      };

      await prisma.message.update({
        where: { id },
        data: { metadata: updatedMetadata },
      });

      console.log("[PendingMessages] Marked as failed:", id, error);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[PendingMessages] Error updating:", error);
    return NextResponse.json(
      { error: "Failed to update message" },
      { status: 500 },
    );
  }
}
