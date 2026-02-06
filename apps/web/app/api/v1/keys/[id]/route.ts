/**
 * Individual API Key Management
 *
 * DELETE /api/v1/keys/[id] - Revoke an API key
 *
 * Uses session auth (web UI), not API key auth.
 */

import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { revokeApiKey, deleteApiKey } from "@/lib/api/api-keys";

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * DELETE /api/v1/keys/[id]
 * Revoke (soft delete) an API key
 *
 * Query params:
 *   ?permanent=true - Permanently delete instead of revoke
 */
export async function DELETE(
  request: Request,
  context: RouteContext,
): Promise<NextResponse> {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: keyId } = await context.params;
  const { searchParams } = new URL(request.url);
  const permanent = searchParams.get("permanent") === "true";

  try {
    let success: boolean;

    if (permanent) {
      success = await deleteApiKey(keyId, session.user.id);
    } else {
      success = await revokeApiKey(keyId, session.user.id);
    }

    if (!success) {
      return NextResponse.json(
        { error: "API key not found or already revoked" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      message: permanent ? "API key permanently deleted" : "API key revoked",
    });
  } catch (error) {
    console.error("[API Keys] Delete error:", error);
    return NextResponse.json(
      { error: "Failed to delete API key" },
      { status: 500 },
    );
  }
}
