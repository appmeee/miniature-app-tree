import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";

/**
 * GET - Fetch pending agent messages that need to be sent via Matrix
 *
 * These are messages created by the agent that haven't been sent yet.
 * The client polls this endpoint and sends them via the Matrix SDK.
 */
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // Find messages with pendingSend flag in metadata
    const messages = await prisma.message.findMany({
      where: {
        userId: session.user.id,
        direction: "OUTBOUND",
        // Use JSON path to find pendingSend: true
        metadata: {
          path: ["pendingSend"],
          equals: true,
        },
      },
      select: {
        id: true,
        content: true,
        conversationId: true,
        metadata: true,
        createdAt: true,
      },
      orderBy: { createdAt: "asc" },
      take: 10, // Process max 10 at a time
    });

    return NextResponse.json({ messages });
  } catch (error) {
    console.error("[PendingMessages] Error fetching:", error);
    return NextResponse.json(
      { error: "Failed to fetch pending messages" },
      { status: 500 },
    );
  }
}
