import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ControlMode } from "@prisma/client";

// ═══════════════════════════════════════════════════════════════════════════
// VALIDATION SCHEMAS
// ═══════════════════════════════════════════════════════════════════════════

const updateSettingsSchema = z.object({
  controlMode: z.nativeEnum(ControlMode).optional(),
  minConfidenceThreshold: z.number().min(0).max(1).optional(),
  autoApprovalThreshold: z.number().min(0).max(1).optional(),
  maxActionsPerHour: z.number().min(1).max(1000).optional(),
  maxActionsPerDay: z.number().min(1).max(10000).optional(),
  operatingStartHour: z.number().min(0).max(23).nullable().optional(),
  operatingEndHour: z.number().min(0).max(23).nullable().optional(),
  operatingTimezone: z.string().nullable().optional(),
  operatingDays: z.array(z.number().min(0).max(6)).optional(),
});

// ═══════════════════════════════════════════════════════════════════════════
// GET - Retrieve agent settings with status
// ═══════════════════════════════════════════════════════════════════════════

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // Get agent settings for user (returns null if not initialized)
    const settings = await prisma.agentSettings.findUnique({
      where: { userId: session.user.id },
      include: {
        featureSettings: true,
        platformSettings: true,
        contactRules: {
          include: {
            contact: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
      },
    });

    // If not initialized, return null settings with empty status
    if (!settings) {
      return NextResponse.json({
        settings: null,
        status: null,
      });
    }

    // Calculate current status
    const now = new Date();
    const hourAgo = new Date(now.getTime() - 60 * 60 * 1000);
    const startOfDay = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
    );

    const [actionsThisHour, actionsToday, pendingActionsCount, lastAction] =
      await Promise.all([
        prisma.agentActionHistory.count({
          where: {
            agentSettingsId: settings.id,
            proposedAt: { gte: hourAgo },
          },
        }),
        prisma.agentActionHistory.count({
          where: {
            agentSettingsId: settings.id,
            proposedAt: { gte: startOfDay },
          },
        }),
        prisma.agentPendingAction.count({
          where: {
            agentSettingsId: settings.id,
            status: "PENDING",
          },
        }),
        prisma.agentActionHistory.findFirst({
          where: { agentSettingsId: settings.id },
          orderBy: { proposedAt: "desc" },
          select: { proposedAt: true },
        }),
      ]);

    // Check if within operating hours
    const isWithinOperatingHours = checkOperatingHours(settings);

    const status = {
      controlMode: settings.controlMode,
      isPaused: settings.isPaused,
      pauseReason: settings.pauseReason,
      isWithinOperatingHours,
      actionsThisHour,
      actionsToday,
      pendingActionsCount,
      lastActionAt: lastAction?.proposedAt || null,
    };

    return NextResponse.json({ settings, status });
  } catch (error) {
    console.error("Failed to get agent settings:", error);
    return NextResponse.json(
      { error: "Failed to get agent settings" },
      { status: 500 },
    );
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// POST - Initialize agent settings (explicit creation)
// ═══════════════════════════════════════════════════════════════════════════

export async function POST() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // Check if settings already exist
    const existing = await prisma.agentSettings.findUnique({
      where: { userId: session.user.id },
    });

    if (existing) {
      return NextResponse.json(
        { error: "Agent settings already exist" },
        { status: 409 },
      );
    }

    // Create default settings
    const settings = await prisma.agentSettings.create({
      data: {
        userId: session.user.id,
      },
      include: {
        featureSettings: true,
        platformSettings: true,
        contactRules: {
          include: {
            contact: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
      },
    });

    const status = {
      controlMode: settings.controlMode,
      isPaused: settings.isPaused,
      pauseReason: settings.pauseReason,
      isWithinOperatingHours: true,
      actionsThisHour: 0,
      actionsToday: 0,
      pendingActionsCount: 0,
      lastActionAt: null,
    };

    return NextResponse.json({ settings, status }, { status: 201 });
  } catch (error) {
    console.error("Failed to initialize agent settings:", error);
    return NextResponse.json(
      { error: "Failed to initialize agent settings" },
      { status: 500 },
    );
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// PATCH - Update agent settings
// ═══════════════════════════════════════════════════════════════════════════

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    console.log("[Agent API PATCH] Received body:", body);
    const result = updateSettingsSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid input", details: result.error.flatten() },
        { status: 400 },
      );
    }

    const data = result.data;

    // Validate thresholds relationship
    if (
      data.minConfidenceThreshold !== undefined &&
      data.autoApprovalThreshold !== undefined &&
      data.minConfidenceThreshold > data.autoApprovalThreshold
    ) {
      return NextResponse.json(
        {
          error:
            "minConfidenceThreshold cannot be greater than autoApprovalThreshold",
        },
        { status: 400 },
      );
    }

    // Upsert settings
    console.log("[Agent API PATCH] Updating with data:", data);
    const settings = await prisma.agentSettings.upsert({
      where: { userId: session.user.id },
      create: {
        userId: session.user.id,
        ...data,
      },
      update: data,
      include: {
        featureSettings: true,
        platformSettings: true,
        contactRules: true,
      },
    });
    console.log(
      "[Agent API PATCH] Saved settings, controlMode:",
      settings.controlMode,
    );

    return NextResponse.json({ settings });
  } catch (error) {
    console.error("Failed to update agent settings:", error);
    return NextResponse.json(
      { error: "Failed to update agent settings" },
      { status: 500 },
    );
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// DELETE - Reset agent settings to defaults
// ═══════════════════════════════════════════════════════════════════════════

export async function DELETE() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // Delete existing settings (cascade will clean up related records)
    await prisma.agentSettings.deleteMany({
      where: { userId: session.user.id },
    });

    // Create fresh default settings
    const settings = await prisma.agentSettings.create({
      data: {
        userId: session.user.id,
      },
      include: {
        featureSettings: true,
        platformSettings: true,
        contactRules: true,
      },
    });

    return NextResponse.json({
      settings,
      message: "Settings reset to defaults",
    });
  } catch (error) {
    console.error("Failed to reset agent settings:", error);
    return NextResponse.json(
      { error: "Failed to reset agent settings" },
      { status: 500 },
    );
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// HELPER FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════════

function checkOperatingHours(settings: {
  operatingStartHour: number | null;
  operatingEndHour: number | null;
  operatingTimezone: string | null;
  operatingDays: number[];
}): boolean {
  // If no operating hours configured, always active
  if (
    settings.operatingStartHour === null ||
    settings.operatingEndHour === null
  ) {
    return true;
  }

  const now = new Date();

  // Get current time in the configured timezone
  let currentHour: number;
  let currentDay: number;

  if (settings.operatingTimezone) {
    try {
      const formatter = new Intl.DateTimeFormat("en-US", {
        timeZone: settings.operatingTimezone,
        hour: "numeric",
        hour12: false,
        weekday: "short",
      });
      const parts = formatter.formatToParts(now);
      currentHour = parseInt(
        parts.find((p) => p.type === "hour")?.value || "0",
      );
      const weekday = parts.find((p) => p.type === "weekday")?.value || "";
      const dayMap: Record<string, number> = {
        Sun: 0,
        Mon: 1,
        Tue: 2,
        Wed: 3,
        Thu: 4,
        Fri: 5,
        Sat: 6,
      };
      currentDay = dayMap[weekday] ?? now.getDay();
    } catch {
      // Invalid timezone, fall back to server time
      currentHour = now.getHours();
      currentDay = now.getDay();
    }
  } else {
    currentHour = now.getHours();
    currentDay = now.getDay();
  }

  // Check day of week
  if (settings.operatingDays.length > 0) {
    if (!settings.operatingDays.includes(currentDay)) {
      return false;
    }
  }

  // Check hour range
  const { operatingStartHour, operatingEndHour } = settings;

  if (operatingStartHour <= operatingEndHour) {
    // Normal range (e.g., 9-17)
    return currentHour >= operatingStartHour && currentHour < operatingEndHour;
  } else {
    // Overnight range (e.g., 22-6)
    return currentHour >= operatingStartHour || currentHour < operatingEndHour;
  }
}
