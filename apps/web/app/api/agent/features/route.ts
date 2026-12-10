import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
import { z } from "zod";
import { AgentAction, Prisma } from "@prisma/client";

// Helper to convert config to Prisma-compatible JSON
function toJsonValue(
  config: Record<string, unknown> | null | undefined,
): Prisma.InputJsonValue | typeof Prisma.JsonNull {
  if (config === null || config === undefined) {
    return Prisma.JsonNull;
  }
  return config as Prisma.InputJsonValue;
}

// ═══════════════════════════════════════════════════════════════════════════
// VALIDATION SCHEMAS
// ═══════════════════════════════════════════════════════════════════════════

const updateFeatureSchema = z.object({
  action: z.enum(AgentAction),
  enabled: z.boolean().optional(),
  requiresApproval: z.boolean().optional(),
  config: z.record(z.string(), z.unknown()).nullable().optional(),
});

const batchUpdateSchema = z.array(updateFeatureSchema);

// ═══════════════════════════════════════════════════════════════════════════
// GET - Get all feature settings
// ═══════════════════════════════════════════════════════════════════════════

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const settings = await prisma.agentSettings.findUnique({
      where: { userId: session.user.id },
      include: { featureSettings: true },
    });

    if (!settings) {
      return NextResponse.json({ features: [] });
    }

    return NextResponse.json({ features: settings.featureSettings });
  } catch (error) {
    console.error("Failed to get feature settings:", error);
    return NextResponse.json(
      { error: "Failed to get feature settings" },
      { status: 500 },
    );
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// PUT - Update a single feature setting
// ═══════════════════════════════════════════════════════════════════════════

export async function PUT(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const result = updateFeatureSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid input", details: z.flattenError(result.error) },
        { status: 400 },
      );
    }

    const { action, ...data } = result.data;

    // Ensure agent settings exist
    const settings = await prisma.agentSettings.upsert({
      where: { userId: session.user.id },
      create: { userId: session.user.id },
      update: {},
    });

    // Prepare update data with proper null handling for JSON field
    const updateData: Prisma.AgentFeatureSettingsUpdateInput = {};
    if (data.enabled !== undefined) updateData.enabled = data.enabled;
    if (data.requiresApproval !== undefined)
      updateData.requiresApproval = data.requiresApproval;
    if (data.config !== undefined) {
      updateData.config = toJsonValue(data.config);
    }

    // Upsert the feature setting
    const feature = await prisma.agentFeatureSettings.upsert({
      where: {
        agentSettingsId_action: {
          agentSettingsId: settings.id,
          action,
        },
      },
      create: {
        agentSettingsId: settings.id,
        action,
        enabled: data.enabled ?? false,
        requiresApproval: data.requiresApproval ?? true,
        config: toJsonValue(data.config),
      },
      update: updateData,
    });

    return NextResponse.json({ feature });
  } catch (error) {
    console.error("Failed to update feature setting:", error);
    return NextResponse.json(
      { error: "Failed to update feature setting" },
      { status: 500 },
    );
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// PATCH - Batch update multiple feature settings
// ═══════════════════════════════════════════════════════════════════════════

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const result = batchUpdateSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid input", details: z.flattenError(result.error) },
        { status: 400 },
      );
    }

    // Ensure agent settings exist
    const settings = await prisma.agentSettings.upsert({
      where: { userId: session.user.id },
      create: { userId: session.user.id },
      update: {},
    });

    // Update all features in a transaction
    const features = await prisma.$transaction(
      result.data.map(({ action, ...data }) => {
        // Prepare update data with proper null handling for JSON field
        const updateData: Prisma.AgentFeatureSettingsUpdateInput = {};
        if (data.enabled !== undefined) updateData.enabled = data.enabled;
        if (data.requiresApproval !== undefined)
          updateData.requiresApproval = data.requiresApproval;
        if (data.config !== undefined) {
          updateData.config = toJsonValue(data.config);
        }

        return prisma.agentFeatureSettings.upsert({
          where: {
            agentSettingsId_action: {
              agentSettingsId: settings.id,
              action,
            },
          },
          create: {
            agentSettingsId: settings.id,
            action,
            enabled: data.enabled ?? false,
            requiresApproval: data.requiresApproval ?? true,
            config: toJsonValue(data.config),
          },
          update: updateData,
        });
      }),
    );

    return NextResponse.json({ features });
  } catch (error) {
    console.error("Failed to batch update feature settings:", error);
    return NextResponse.json(
      { error: "Failed to batch update feature settings" },
      { status: 500 },
    );
  }
}
