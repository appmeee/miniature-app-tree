import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { z } from "zod";
import { ChannelType } from "@prisma/client";
import {
  syncContactsFromPlatform,
  syncAllPlatforms,
  getSyncStatus,
  isPlatformSyncing,
} from "@/lib/contacts/sync";
import { rateLimiters, rateLimitResponse } from "@/lib/security/rate-limit";

// Validation schemas
const SyncRequestSchema = z.object({
  platform: z.nativeEnum(ChannelType).optional(),
});

/**
 * POST /api/contacts/sync
 *
 * Trigger contact sync for a specific platform or all connected platforms.
 *
 * Body:
 * - platform?: ChannelType - Optional platform to sync. If omitted, syncs all platforms.
 *
 * Returns:
 * - success: boolean
 * - results: Record<platform, { created, updated, skipped, errors, total }>
 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rateLimit = await rateLimiters.apiWrite.check(session.user.id);
    if (!rateLimit.allowed) {
      return rateLimitResponse(rateLimit.resetAt);
    }

    // Parse and validate request body
    let body: { platform?: ChannelType } = {};
    try {
      const rawBody = await request.json();
      body = SyncRequestSchema.parse(rawBody);
    } catch {
      // Empty body is valid - sync all platforms
    }

    // Check if already syncing
    if (body.platform && isPlatformSyncing(session.user.id, body.platform)) {
      return NextResponse.json(
        { error: "Sync already in progress for this platform" },
        { status: 409 },
      );
    }

    let results: Record<
      string,
      {
        created: number;
        updated: number;
        skipped: number;
        errors: number;
        total: number;
      }
    >;

    if (body.platform) {
      // Sync specific platform
      const result = await syncContactsFromPlatform(
        session.user.id,
        body.platform,
      );
      results = { [body.platform]: result };
    } else {
      // Sync all platforms
      results = await syncAllPlatforms(session.user.id);
    }

    // Calculate totals
    const totals = {
      created: 0,
      updated: 0,
      skipped: 0,
      errors: 0,
      total: 0,
    };

    for (const result of Object.values(results)) {
      totals.created += result.created;
      totals.updated += result.updated;
      totals.skipped += result.skipped;
      totals.errors += result.errors;
      totals.total += result.total;
    }

    return NextResponse.json({
      success: true,
      results,
      totals,
    });
  } catch (error) {
    console.error("Contact sync error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

/**
 * GET /api/contacts/sync
 *
 * Get sync status for all connected platforms.
 *
 * Returns:
 * - status: Array<{ platform, lastSyncAt, contactCount, isConnected, isSyncing }>
 */
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const status = await getSyncStatus(session.user.id);

    return NextResponse.json({
      success: true,
      status,
    });
  } catch (error) {
    console.error("Get sync status error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
