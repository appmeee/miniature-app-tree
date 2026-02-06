/**
 * API Key Authentication Middleware
 *
 * Wraps API route handlers to validate API keys and check scopes.
 * Used for external integrations (n8n, Zapier, etc.)
 */

import { NextRequest, NextResponse } from "next/server";
import { validateApiKey, hasScopes, type ApiScope } from "../api-keys";

/**
 * Authenticated user context passed to handlers
 */
export interface ApiKeyContext {
  keyId: string;
  userId: string;
  keyName: string;
  scopes: string[];
  user: {
    id: string;
    email: string | null;
    name: string | null;
  };
}

/**
 * Handler function signature with API key context
 */
export type ApiKeyHandler = (
  request: NextRequest,
  context: ApiKeyContext,
) => Promise<NextResponse>;

/**
 * Standard API error response
 */
function errorResponse(message: string, status: number): NextResponse {
  return NextResponse.json({ error: message }, { status });
}

/**
 * Wrap a route handler with API key authentication
 *
 * @param handler - The route handler function
 * @param requiredScopes - Scopes required to access this endpoint
 * @returns Wrapped handler that validates API key before calling original
 *
 * @example
 * ```typescript
 * export const GET = withApiKey(
 *   async (request, context) => {
 *     const messages = await getMessages(context.userId);
 *     return NextResponse.json(messages);
 *   },
 *   ['messages:read']
 * );
 * ```
 */
export function withApiKey(
  handler: ApiKeyHandler,
  requiredScopes: ApiScope[] = [],
): (request: NextRequest) => Promise<NextResponse> {
  return async (request: NextRequest): Promise<NextResponse> => {
    // Extract API key from header
    const apiKey = request.headers.get("x-api-key");

    if (!apiKey) {
      return errorResponse("Missing API key. Include X-API-Key header.", 401);
    }

    // Validate key and get associated data
    const keyData = await validateApiKey(apiKey);

    if (!keyData) {
      return errorResponse("Invalid or expired API key", 401);
    }

    // Check required scopes
    if (
      requiredScopes.length > 0 &&
      !hasScopes(keyData.scopes, requiredScopes)
    ) {
      const missing = requiredScopes.filter((s) => !keyData.scopes.includes(s));
      return errorResponse(
        `Insufficient permissions. Missing scopes: ${missing.join(", ")}`,
        403,
      );
    }

    // Build context for handler
    const context: ApiKeyContext = {
      keyId: keyData.id,
      userId: keyData.userId,
      keyName: keyData.name,
      scopes: keyData.scopes,
      user: keyData.user,
    };

    // Call the actual handler
    try {
      return await handler(request, context);
    } catch (error) {
      console.error("[API] Handler error:", error);
      return errorResponse(
        error instanceof Error ? error.message : "Internal server error",
        500,
      );
    }
  };
}

/**
 * Validate API key without wrapping a handler
 * Useful for custom validation logic
 */
export async function authenticateApiKey(
  request: NextRequest,
): Promise<ApiKeyContext | null> {
  const apiKey = request.headers.get("x-api-key");
  if (!apiKey) return null;

  const keyData = await validateApiKey(apiKey);
  if (!keyData) return null;

  return {
    keyId: keyData.id,
    userId: keyData.userId,
    keyName: keyData.name,
    scopes: keyData.scopes,
    user: keyData.user,
  };
}
