// Matrix homeserver configuration
export const MATRIX_CONFIG = {
  homeserverUrl:
    process.env.NEXT_PUBLIC_MATRIX_HOMESERVER_URL || "http://localhost:8008",
  serverName: process.env.NEXT_PUBLIC_MATRIX_SERVER_NAME || "appmeee.local",
};

// Cloudflare Access headers for Matrix API (bypasses bot protection)
export function getCfAccessHeaders(): Record<string, string> {
  const clientId = process.env.CF_ACCESS_CLIENT_ID;
  const clientSecret = process.env.CF_ACCESS_CLIENT_SECRET;

  if (clientId && clientSecret) {
    return {
      "CF-Access-Client-Id": clientId,
      "CF-Access-Client-Secret": clientSecret,
    };
  }
  return {};
}

// Bridge bot user IDs
export const BRIDGE_BOTS = {
  whatsapp: `@whatsappbot:${MATRIX_CONFIG.serverName}`,
  discord: `@discordbot:${MATRIX_CONFIG.serverName}`,
  slack: `@slackbot:${MATRIX_CONFIG.serverName}`,
  signal: `@signalbot:${MATRIX_CONFIG.serverName}`,
  imessage: `@imessagebot:${MATRIX_CONFIG.serverName}`,
  googlemessages: `@gmessagesbot:${MATRIX_CONFIG.serverName}`,
  googlevoice: `@gvoicebot:${MATRIX_CONFIG.serverName}`,
  linkedin: `@linkedinbot:${MATRIX_CONFIG.serverName}`,
  telegram: `@telegrambot:${MATRIX_CONFIG.serverName}`,
  messenger: `@messengerbot:${MATRIX_CONFIG.serverName}`,
  instagram: `@instagrambot:${MATRIX_CONFIG.serverName}`,
} as const;

export type BridgeType = keyof typeof BRIDGE_BOTS;

// Import decryptCredentials lazily to avoid circular dependencies
import type { ClientType } from "@prisma/client";

// Credentials structure (matches matrix account route)
interface DeviceInfo {
  deviceId: string;
  accessToken: string;
  createdAt: string;
}

interface StoredCredentials {
  password: string;
  devices?: Record<ClientType, DeviceInfo>;
}

/**
 * Extract Matrix access token from encrypted channel credentials
 * Tokens are stored per-device in the encrypted credentials field.
 *
 * This is used by server-side API routes to access the Matrix API
 * when the client-side token isn't available.
 */
export async function getMatrixAccessTokenFromCredentials(
  credentials: string | null,
): Promise<string | null> {
  if (!credentials) return null;

  try {
    // Dynamic import to avoid circular dependencies
    const { decryptCredentials } = await import("@/lib/security/encryption");
    const storedCreds = (await decryptCredentials(
      credentials,
    )) as StoredCredentials;

    // Try to get token from any available device (prefer WEB)
    if (storedCreds.devices) {
      // Try WEB first, then any other device
      const webDevice = storedCreds.devices["WEB" as ClientType];
      if (webDevice?.accessToken) {
        return webDevice.accessToken;
      }

      // Fall back to any device with a token
      for (const deviceInfo of Object.values(storedCreds.devices)) {
        if (deviceInfo?.accessToken) {
          return deviceInfo.accessToken;
        }
      }
    }

    return null;
  } catch (error) {
    console.error(
      "[Matrix] Failed to extract access token from credentials:",
      error,
    );
    return null;
  }
}

// Cache for DM room lookups: Map<clientUserId, Map<targetUserId, roomId>>
// Using clientUserId as outer key to support multiple Matrix clients
const dmRoomCache = new Map<string, Map<string, string>>();

// Get or create the DM cache for a specific client
function getDMCacheForClient(clientUserId: string): Map<string, string> {
  let cache = dmRoomCache.get(clientUserId);
  if (!cache) {
    cache = new Map<string, string>();
    dmRoomCache.set(clientUserId, cache);
  }
  return cache;
}

// Clear DM cache for a client (useful when client reconnects or rooms change)
export function clearDMCache(clientUserId: string): void {
  dmRoomCache.delete(clientUserId);
}

// Login to Matrix homeserver
export async function matrixLogin(
  username: string,
  password: string,
): Promise<{ accessToken: string; userId: string; deviceId: string }> {
  const response = await fetch(
    `${MATRIX_CONFIG.homeserverUrl}/_matrix/client/v3/login`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...getCfAccessHeaders(),
      },
      body: JSON.stringify({
        type: "m.login.password",
        identifier: {
          type: "m.id.user",
          user: username,
        },
        password,
        initial_device_display_name: "AppMeee Web",
      }),
    },
  );

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || "Login failed");
  }

  const data = await response.json();
  return {
    accessToken: data.access_token,
    userId: data.user_id,
    deviceId: data.device_id,
  };
}

// Register new Matrix account
export async function matrixRegister(
  username: string,
  password: string,
): Promise<{ accessToken: string; userId: string; deviceId: string }> {
  const response = await fetch(
    `${MATRIX_CONFIG.homeserverUrl}/_matrix/client/v3/register`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...getCfAccessHeaders(),
      },
      body: JSON.stringify({
        username,
        password,
        initial_device_display_name: "AppMeee Web",
        auth: {
          type: "m.login.dummy",
        },
      }),
    },
  );

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || "Registration failed");
  }

  const data = await response.json();
  return {
    accessToken: data.access_token,
    userId: data.user_id,
    deviceId: data.device_id,
  };
}

// Get or create a DM room with a target user
export async function getOrCreateDMRoom(
  client: any, // MatrixClient
  targetUserId: string,
): Promise<string> {
  const clientUserId = client.getUserId();
  const cache = getDMCacheForClient(clientUserId);

  // Check cache first
  const cachedRoomId = cache.get(targetUserId);
  if (cachedRoomId) {
    // Verify room still exists
    try {
      const room = client.getRoom(cachedRoomId);
      if (room) {
        return cachedRoomId;
      }
    } catch {
      // Room no longer exists, remove from cache
    }
    cache.delete(targetUserId);
  }

  // Build index of all DM rooms (joined and invited)
  const existingRooms = client.getRooms();
  for (const room of existingRooms) {
    // Check joined members for 2-person DMs
    const members = room.getJoinedMembers();
    if (members.length === 2) {
      const otherMember = members.find((m: any) => m.userId !== clientUserId);
      if (otherMember) {
        cache.set(otherMember.userId, room.roomId);
      }
    }

    // Also index rooms with invited members (not yet joined)
    const invited = room.getMembersWithMembership("invite");
    for (const invitedMember of invited) {
      if (invitedMember.userId !== clientUserId) {
        // Only cache if not already present (prefer joined rooms)
        if (!cache.has(invitedMember.userId)) {
          cache.set(invitedMember.userId, room.roomId);
        }
      }
    }
  }

  // Check if target user was found in the index
  const roomId = cache.get(targetUserId);
  if (roomId) {
    return roomId;
  }

  // All DM rooms get Megolm encryption — including bridge bot rooms.
  // Bridge configs on the VPS must have encryption: allow: true enabled.
  const result = await client.createRoom({
    is_direct: true,
    invite: [targetUserId],
    preset: "trusted_private_chat",
    initial_state: [
      {
        type: "m.room.encryption",
        state_key: "",
        content: {
          algorithm: "m.megolm.v1.aes-sha2",
        },
      },
    ],
  });

  // Cache the newly created room
  cache.set(targetUserId, result.room_id);

  console.log(
    `[Matrix] Created encrypted DM room ${result.room_id} with ${targetUserId}`,
  );
  return result.room_id;
}
