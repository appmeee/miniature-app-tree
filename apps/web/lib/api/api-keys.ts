/**
 * API Key Management
 *
 * Utilities for generating, validating, and managing API keys
 * for external integrations (n8n, Zapier, etc.)
 */

import { randomBytes, createHmac } from "crypto";
import { prisma } from "@/lib/db/prisma";

/**
 * Server-side secret for HMAC key hashing.
 * This adds an additional layer of security (pepper) to API key storage.
 * Even if the database is compromised, keys cannot be verified without this secret.
 */
function apiKeySecret(): string {
  const secret =
    process.env.API_KEY_HMAC_SECRET || process.env.ENCRYPTION_KEY;
  if (secret) {
    return secret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "API_KEY_HMAC_SECRET or ENCRYPTION_KEY must be set in production",
    );
  }
  return "dev-only-insecure-key";
}

/**
 * Available API scopes for granular permissions
 */
export const API_SCOPES = {
  // Messages
  "messages:read": "Read messages and conversations",
  "messages:write": "Send messages",
  "messages:delete": "Delete messages",

  // Conversations
  "conversations:read": "List and view conversations",
  "conversations:write": "Create conversations",

  // Contacts
  "contacts:read": "List and view contacts",
  "contacts:write": "Create and update contacts",

  // Agent
  "agent:read": "View pending actions and history",
  "agent:approve": "Approve pending actions",
  "agent:reject": "Reject pending actions",
  "agent:settings": "Modify agent settings",

  // Sync
  "sync:trigger": "Trigger platform sync",

  // Webhooks
  "webhooks:manage": "Create and manage webhook subscriptions",
} as const;

export type ApiScope = keyof typeof API_SCOPES;

/**
 * Generate a new API key
 * Returns the raw key (only shown once) and the data to store
 */
export function generateApiKey(): {
  rawKey: string;
  keyHash: string;
  keyPrefix: string;
} {
  // Generate 32 random bytes (256 bits of entropy)
  const keyBytes = randomBytes(32);

  // Create the raw key with prefix for identification
  const rawKey = `apk_${keyBytes.toString("base64url")}`;

  // Hash the key for storage (we never store the raw key)
  const keyHash = hashApiKey(rawKey);

  // Store first 12 chars as prefix for identification in UI
  const keyPrefix = rawKey.substring(0, 12);

  return { rawKey, keyHash, keyPrefix };
}

/**
 * Hash an API key for storage/comparison using HMAC-SHA256.
 *
 * Uses HMAC instead of plain SHA256 for additional security:
 * - Server secret acts as a "pepper" making rainbow table attacks infeasible
 * - Even with database access, keys cannot be verified without the server secret
 *
 * Note: API keys have 256 bits of entropy (randomly generated), so they don't
 * need bcrypt/argon2 which are designed for low-entropy user passwords.
 */
export function hashApiKey(rawKey: string): string {
  return createHmac("sha256", apiKeySecret()).update(rawKey).digest("hex");
}

/**
 * Validate an API key and return the associated record
 */
export async function validateApiKey(rawKey: string): Promise<{
  id: string;
  userId: string;
  name: string;
  scopes: string[];
  user: { id: string; email: string | null; name: string | null };
} | null> {
  if (!rawKey || !rawKey.startsWith("apk_")) {
    return null;
  }

  const keyHash = hashApiKey(rawKey);

  const apiKey = await prisma.apiKey.findUnique({
    where: { keyHash },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          name: true,
        },
      },
    },
  });

  if (!apiKey) {
    return null;
  }

  // Check if revoked
  if (apiKey.revokedAt) {
    return null;
  }

  // Check if expired
  if (apiKey.expiresAt && apiKey.expiresAt < new Date()) {
    return null;
  }

  // Update last used timestamp (fire and forget)
  prisma.apiKey
    .update({
      where: { id: apiKey.id },
      data: { lastUsedAt: new Date() },
    })
    .catch(() => {
      // Ignore errors - this is just for tracking
    });

  return {
    id: apiKey.id,
    userId: apiKey.userId,
    name: apiKey.name,
    scopes: apiKey.scopes,
    user: apiKey.user,
  };
}

/**
 * Check if an API key has the required scopes
 */
export function hasScopes(
  keyScopes: string[],
  requiredScopes: ApiScope[],
): boolean {
  return requiredScopes.every((scope) => keyScopes.includes(scope));
}

/**
 * Create a new API key for a user
 */
export async function createApiKey(
  userId: string,
  name: string,
  scopes: ApiScope[],
  expiresAt?: Date,
): Promise<{
  id: string;
  rawKey: string;
  keyPrefix: string;
  name: string;
  scopes: string[];
  createdAt: Date;
  expiresAt: Date | null;
}> {
  const { rawKey, keyHash, keyPrefix } = generateApiKey();

  const apiKey = await prisma.apiKey.create({
    data: {
      userId,
      name,
      keyHash,
      keyPrefix,
      scopes,
      expiresAt,
    },
  });

  return {
    id: apiKey.id,
    rawKey, // Only returned once at creation
    keyPrefix: apiKey.keyPrefix,
    name: apiKey.name,
    scopes: apiKey.scopes,
    createdAt: apiKey.createdAt,
    expiresAt: apiKey.expiresAt,
  };
}

/**
 * List API keys for a user (without the actual key values)
 */
export async function listApiKeys(userId: string) {
  return prisma.apiKey.findMany({
    where: {
      userId,
      revokedAt: null,
    },
    select: {
      id: true,
      name: true,
      keyPrefix: true,
      scopes: true,
      lastUsedAt: true,
      expiresAt: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
  });
}

/**
 * Revoke an API key
 */
export async function revokeApiKey(
  keyId: string,
  userId: string,
): Promise<boolean> {
  const result = await prisma.apiKey.updateMany({
    where: {
      id: keyId,
      userId, // Ensure user owns the key
      revokedAt: null, // Not already revoked
    },
    data: {
      revokedAt: new Date(),
    },
  });

  return result.count > 0;
}

/**
 * Delete an API key permanently
 */
export async function deleteApiKey(
  keyId: string,
  userId: string,
): Promise<boolean> {
  const result = await prisma.apiKey.deleteMany({
    where: {
      id: keyId,
      userId, // Ensure user owns the key
    },
  });

  return result.count > 0;
}
