import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
import { z } from "zod";

// ═══════════════════════════════════════════════════════════════════════════
// VALIDATION SCHEMAS
// ═══════════════════════════════════════════════════════════════════════════

const pauseSchema = z.object({
  reason: z.string().max(500).optional(),
});

// ═══════════════════════════════════════════════════════════════════════════
// POST - Pause the agent (kill switch)
// ═══════════════════════════════════════════════════════════════════════════

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const result = pauseSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid input", details: z.flattenError(result.error) },
        { status: 400 },
      );
    }

    const settings = await prisma.agentSettings.upsert({
      where: { userId: session.user.id },
      create: {
        userId: session.user.id,
        isPaused: true,
        pausedAt: new Date(),
        pauseReason: result.data.reason || null,
      },
      update: {
        isPaused: true,
        pausedAt: new Date(),
        pauseReason: result.data.reason || null,
      },
    });

    // Expire all pending actions when pausing
    await prisma.agentPendingAction.updateMany({
      where: {
        agentSettingsId: settings.id,
        status: "PENDING",
      },
      data: {
        status: "EXPIRED",
        processedAt: new Date(),
      },
    });

    return NextResponse.json({
      message: "Agent paused",
      isPaused: true,
      pausedAt: settings.pausedAt,
      pauseReason: settings.pauseReason,
    });
  } catch (error) {
    console.error("Failed to pause agent:", error);
    return NextResponse.json(
      { error: "Failed to pause agent" },
      { status: 500 },
    );
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// DELETE - Resume the agent
// ═══════════════════════════════════════════════════════════════════════════

export async function DELETE() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const settings = await prisma.agentSettings.upsert({
      where: { userId: session.user.id },
      create: {
        userId: session.user.id,
        isPaused: false,
        pausedAt: null,
        pauseReason: null,
      },
      update: {
        isPaused: false,
        pausedAt: null,
        pauseReason: null,
      },
    });

    return NextResponse.json({
      message: "Agent resumed",
      isPaused: false,
      controlMode: settings.controlMode,
    });
  } catch (error) {
    console.error("Failed to resume agent:", error);
    return NextResponse.json(
      { error: "Failed to resume agent" },
      { status: 500 },
    );
  }
}
