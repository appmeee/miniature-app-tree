/**
 * API Key Management Endpoints
 *
 * GET  /api/v1/keys - List user's API keys
 * POST /api/v1/keys - Create new API key
 *
 * These endpoints use session auth (web UI), not API key auth.
 */

import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { z } from "zod";
import {
  createApiKey,
  listApiKeys,
  API_SCOPES,
  type ApiScope,
} from "@/lib/api/api-keys";
import {
  requireSecureSession,
  validateTokenVersion,
} from "@/lib/security/session-guard";

const validScopes = Object.keys(API_SCOPES) as ApiScope[];

const createKeySchema = z.object({
  name: z
    .string()
    .min(1, "Name is required")
    .max(100, "Name must be 100 characters or less"),
  scopes: z
    .array(z.enum(validScopes as [ApiScope, ...ApiScope[]]))
    .min(1, "At least one scope is required"),
  expiresIn: z.enum(["never", "30d", "90d", "1y"]).optional().default("never"),
});

/**
 * GET /api/v1/keys
 * List all API keys for the authenticated user
 */
export async function GET() {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const keys = await listApiKeys(session.user.id);

    return NextResponse.json({
      keys: keys.map((key) => ({
        id: key.id,
        name: key.name,
        keyPrefix: key.keyPrefix,
        scopes: key.scopes,
        lastUsedAt: key.lastUsedAt,
        expiresAt: key.expiresAt,
        createdAt: key.createdAt,
      })),
      availableScopes: API_SCOPES,
    });
  } catch (error) {
    console.error("[API Keys] List error:", error);
    return NextResponse.json(
      { error: "Failed to list API keys" },
      { status: 500 },
    );
  }
}

/**
 * POST /api/v1/keys
 * Create a new API key
 *
 * Body: { name: string, scopes: string[], expiresIn?: string }
 * Returns the full key ONCE - it cannot be retrieved later
 */
export async function POST(request: Request) {
  const guard = await requireSecureSession(request);
  if (!guard.valid) return guard.response;

  try {
    if (
      !(await validateTokenVersion(guard.userId, guard.tokenVersion, {
        fresh: true,
      }))
    ) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = createKeySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: z.flattenError(parsed.error) },
        { status: 400 },
      );
    }

    const { name, scopes, expiresIn } = parsed.data;

    // Calculate expiration date
    let expiresAt: Date | undefined;
    if (expiresIn !== "never") {
      expiresAt = new Date();
      switch (expiresIn) {
        case "30d":
          expiresAt.setDate(expiresAt.getDate() + 30);
          break;
        case "90d":
          expiresAt.setDate(expiresAt.getDate() + 90);
          break;
        case "1y":
          expiresAt.setFullYear(expiresAt.getFullYear() + 1);
          break;
      }
    }

    const apiKey = await createApiKey(guard.userId, name, scopes, expiresAt);

    return NextResponse.json(
      {
        id: apiKey.id,
        name: apiKey.name,
        key: apiKey.rawKey, // Only shown once!
        keyPrefix: apiKey.keyPrefix,
        scopes: apiKey.scopes,
        expiresAt: apiKey.expiresAt,
        createdAt: apiKey.createdAt,
        warning: "Store this key securely. It will not be shown again.",
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("[API Keys] Create error:", error);
    return NextResponse.json(
      { error: "Failed to create API key" },
      { status: 500 },
    );
  }
}
