import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { z } from "zod";

/**
 * User Preferences API
 *
 * Handles fetching and updating user preferences including premium themes, accent colors, and focus mode.
 * These preferences sync across devices for authenticated users.
 */

// Schema for PATCH request - only allow updating specific fields
const updatePreferencesSchema = z.object({
  premiumTheme: z.string().nullable().optional(),
  accentColor: z.string().nullable().optional(),
  focusModeEnabled: z.boolean().optional(),
});

/**
 * GET /api/user/preferences
 *
 * Fetch user preferences (premiumTheme, accentColor, focusModeEnabled).
 * Returns null values if user has no preferences saved yet.
 */
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const preferences = await prisma.userPreferences.findUnique({
      where: { userId: session.user.id },
      select: {
        premiumTheme: true,
        accentColor: true,
        focusModeEnabled: true,
      },
    });

    // Return preferences or defaults if none exist
    return NextResponse.json({
      premiumTheme: preferences?.premiumTheme ?? null,
      accentColor: preferences?.accentColor ?? null,
      focusModeEnabled: preferences?.focusModeEnabled ?? false,
    });
  } catch (error) {
    console.error("[Preferences API] GET error:", error);
    return NextResponse.json(
      { error: "Failed to fetch preferences" },
      { status: 500 },
    );
  }
}

/**
 * PATCH /api/user/preferences
 *
 * Update user preferences (premiumTheme, accentColor, focusModeEnabled).
 * Creates the UserPreferences record if it doesn't exist.
 */
export async function PATCH(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const result = updatePreferencesSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid request", details: z.formatError(result.error) },
        { status: 400 },
      );
    }

    const { premiumTheme, accentColor, focusModeEnabled } = result.data;

    // Build update data only with provided fields
    const updateData: {
      premiumTheme?: string | null;
      accentColor?: string | null;
      focusModeEnabled?: boolean;
    } = {};
    if (premiumTheme !== undefined) {
      updateData.premiumTheme = premiumTheme;
    }
    if (accentColor !== undefined) {
      updateData.accentColor = accentColor;
    }
    if (focusModeEnabled !== undefined) {
      updateData.focusModeEnabled = focusModeEnabled;
    }

    // Upsert preferences - create if doesn't exist, update if it does
    const preferences = await prisma.userPreferences.upsert({
      where: { userId: session.user.id },
      create: {
        userId: session.user.id,
        ...updateData,
      },
      update: updateData,
      select: {
        premiumTheme: true,
        accentColor: true,
        focusModeEnabled: true,
      },
    });

    return NextResponse.json({
      premiumTheme: preferences.premiumTheme,
      accentColor: preferences.accentColor,
      focusModeEnabled: preferences.focusModeEnabled,
    });
  } catch (error) {
    console.error("[Preferences API] PATCH error:", error);
    return NextResponse.json(
      { error: "Failed to update preferences" },
      { status: 500 },
    );
  }
}
