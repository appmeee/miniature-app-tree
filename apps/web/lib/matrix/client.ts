// Matrix homeserver configuration
export const MATRIX_CONFIG = {
  homeserverUrl: process.env.NEXT_PUBLIC_MATRIX_HOMESERVER_URL || 'http://localhost:8008',
  serverName: process.env.NEXT_PUBLIC_MATRIX_SERVER_NAME || 'appmeee.local',
};

// Cloudflare Access headers for Matrix API (bypasses bot protection)
export function getCfAccessHeaders(): Record<string, string> {
  const clientId = process.env.CF_ACCESS_CLIENT_ID;
  const clientSecret = process.env.CF_ACCESS_CLIENT_SECRET;

  if (clientId && clientSecret) {
    return {
      'CF-Access-Client-Id': clientId,
      'CF-Access-Client-Secret': clientSecret,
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
} as const;

export type BridgeType = keyof typeof BRIDGE_BOTS;

// Login to Matrix homeserver
export async function matrixLogin(
  username: string,
  password: string
): Promise<{ accessToken: string; userId: string; deviceId: string }> {
  const response = await fetch(`${MATRIX_CONFIG.homeserverUrl}/_matrix/client/v3/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getCfAccessHeaders(),
    },
    body: JSON.stringify({
      type: 'm.login.password',
      identifier: {
        type: 'm.id.user',
        user: username,
      },
      password,
      initial_device_display_name: 'AppMeee Web',
    }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Login failed');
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
  password: string
): Promise<{ accessToken: string; userId: string; deviceId: string }> {
  const response = await fetch(`${MATRIX_CONFIG.homeserverUrl}/_matrix/client/v3/register`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getCfAccessHeaders(),
    },
    body: JSON.stringify({
      username,
      password,
      initial_device_display_name: 'AppMeee Web',
      auth: {
        type: 'm.login.dummy',
      },
    }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Registration failed');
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
  targetUserId: string
): Promise<string> {
  // Check for existing DM in client rooms
  const existingRooms = client.getRooms();
  for (const room of existingRooms) {
    const members = room.getJoinedMembers();
    if (members.length === 2 && members.some((m: any) => m.userId === targetUserId)) {
      return room.roomId;
    }
  }

  // Also check rooms with just invited members (not yet joined)
  for (const room of existingRooms) {
    const invited = room.getMembersWithMembership('invite');
    if (invited.some((m: any) => m.userId === targetUserId)) {
      return room.roomId;
    }
  }

  // Create new encrypted DM room
  const result = await client.createRoom({
    is_direct: true,
    invite: [targetUserId],
    preset: 'trusted_private_chat',
    initial_state: [
      {
        type: 'm.room.encryption',
        state_key: '',
        content: {
          algorithm: 'm.megolm.v1.aes-sha2',
        },
      },
    ],
  });

  console.log(`[Matrix] Created encrypted DM room ${result.room_id} with ${targetUserId}`);
  return result.room_id;
}
