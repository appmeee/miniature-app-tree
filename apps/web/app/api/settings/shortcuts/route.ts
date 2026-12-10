/**
 * Keyboard Shortcuts Settings API
 *
 * GET - Get user's custom shortcut overrides
 * POST - Save user's custom shortcut overrides
 */

import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import {
  shortcutOverridesSchema,
  type ShortcutOverride,
} from "@/lib/keyboard/shortcuts";

// ═══════════════════════════════════════════════════════════════════════════
// GET - Retrieve user's shortcut overrides
// ═══════════════════════════════════════════════════════════════════════════

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // Get user preferences which stores shortcut overrides
    const preferences = await prisma.userPreferences.findUnique({
      where: { userId: session.user.id },
      select: {
        // We'll store shortcut overrides in a custom field
        // For now, return from custom labels JSON field structure
        customLabels: true,
      },
    });

    // Parse shortcut overrides from preferences
    // Since schema doesn't have a dedicated field, we'll use a convention
    // In production, you'd add a `shortcutOverrides Json?` field to UserPreferences
    const overrides: ShortcutOverride[] = [];

    // Check if we have stored overrides in customLabels (temporary storage)
    if (preferences?.customLabels) {
      const customData = preferences.customLabels as Record<string, unknown>;
      if (
        customData._shortcutOverrides &&
        Array.isArray(customData._shortcutOverrides)
      ) {
        const parsed = shortcutOverridesSchema.safeParse(
          customData._shortcutOverrides,
        );
        if (parsed.success) {
          overrides.push(...parsed.data);
        }
      }
    }

    return NextResponse.json({
      overrides,
      count: overrides.length,
    });
  } catch (error) {
    console.error("Failed to get shortcut overrides:", error);
    return NextResponse.json(
      { error: "Failed to get shortcut overrides" },
      { status: 500 },
    );
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// POST - Save user's shortcut overrides
// ═══════════════════════════════════════════════════════════════════════════

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();

    // Validate input
    const result = shortcutOverridesSchema.safeParse(body.overrides);
    if (!result.success) {
      return NextResponse.json(
        {
          error: "Invalid request",
          details: z.formatError(result.error),
        },
        { status: 400 },
      );
    }

    const overrides = result.data;

    // Get existing preferences
    const existingPrefs = await prisma.userPreferences.findUnique({
      where: { userId: session.user.id },
    });

    // Merge shortcut overrides into customLabels (temporary storage)
    // In production, add a dedicated `shortcutOverrides` field
    const existingCustomLabels =
      (existingPrefs?.customLabels as Record<string, unknown>) || {};
    const updatedCustomLabels = {
      ...existingCustomLabels,
      _shortcutOverrides: overrides,
    };

    // Upsert preferences
    await prisma.userPreferences.upsert({
      where: { userId: session.user.id },
      create: {
        userId: session.user.id,
        customLabels: updatedCustomLabels,
      },
      update: {
        customLabels: updatedCustomLabels,
      },
    });

    return NextResponse.json({
      overrides,
      message: "Shortcut overrides saved successfully",
    });
  } catch (error) {
    console.error("Failed to save shortcut overrides:", error);
    return NextResponse.json(
      { error: "Failed to save shortcut overrides" },
      { status: 500 },
    );
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// DELETE - Reset shortcut overrides to defaults
// ═══════════════════════════════════════════════════════════════════════════

export async function DELETE() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // Get existing preferences
    const existingPrefs = await prisma.userPreferences.findUnique({
      where: { userId: session.user.id },
    });

    if (existingPrefs?.customLabels) {
      // Remove shortcut overrides from customLabels
      const existingCustomLabels = existingPrefs.customLabels as Record<
        string,
        unknown
      >;
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { _shortcutOverrides, ...restLabels } = existingCustomLabels;

      await prisma.userPreferences.update({
        where: { userId: session.user.id },
        data: {
          customLabels:
            Object.keys(restLabels).length > 0
              ? (restLabels as Prisma.InputJsonValue)
              : Prisma.JsonNull,
        },
      });
    }

    return NextResponse.json({
      message: "Shortcut overrides reset to defaults",
    });
  } catch (error) {
    console.error("Failed to reset shortcut overrides:", error);
    return NextResponse.json(
      { error: "Failed to reset shortcut overrides" },
      { status: 500 },
    );
  }
}
