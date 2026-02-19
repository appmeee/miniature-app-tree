import * as sdk from "matrix-js-sdk";
import { MsgType } from "matrix-js-sdk";
import { BRIDGE_BOTS, BridgeType, getOrCreateDMRoom } from "./client";

export interface BridgeStatus {
  bridge: BridgeType;
  connected: boolean;
  username?: string;
  error?: string;
}

export interface BridgeLoginResult {
  success: boolean;
  message: string;
  qrCode?: string; // For WhatsApp/Signal QR login
  loginUrl?: string; // For OAuth-based login
}

// Send a command to a bridge bot
export async function sendBridgeCommand(
  client: sdk.MatrixClient,
  bridge: BridgeType,
  command: string,
): Promise<string> {
  const botUserId = BRIDGE_BOTS[bridge];
  const roomId = await getOrCreateDMRoom(client, botUserId);

  // Send the command
  await client.sendMessage(roomId, {
    msgtype: MsgType.Text,
    body: command,
  });

  // Wait for response (simplified - in production, use event listener)
  return new Promise((resolve) => {
    const timeout = setTimeout(() => resolve("Command sent"), 10000);

    const handleTimeline = (
      event: sdk.MatrixEvent,
      room: sdk.Room | undefined,
    ) => {
      if (room?.roomId !== roomId) return;
      if (
        event.getSender() === botUserId &&
        event.getType() === "m.room.message"
      ) {
        clearTimeout(timeout);
        client.removeListener(sdk.RoomEvent.Timeline, handleTimeline);
        resolve(event.getContent().body || "Response received");
      }
    };

    client.on(sdk.RoomEvent.Timeline, handleTimeline);
  });
}

// Get bridge status
export async function getBridgeStatus(
  client: sdk.MatrixClient,
  bridge: BridgeType,
): Promise<BridgeStatus> {
  try {
    const response = await sendBridgeCommand(client, bridge, "ping");
    return {
      bridge,
      connected: !response.toLowerCase().includes("not logged in"),
      username: undefined, // Parse from response if needed
    };
  } catch (error) {
    return {
      bridge,
      connected: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

// WhatsApp bridge commands
export const whatsappBridge = {
  async login(client: sdk.MatrixClient): Promise<BridgeLoginResult> {
    // mautrix-whatsapp requires 'login qr' or 'login phone', not just 'login'
    const response = await sendBridgeCommand(client, "whatsapp", "login qr");
    // Response contains QR code or success message
    if (response.includes("Scan this QR code") || response.includes("qr:")) {
      return {
        success: false,
        message: "Scan QR code in WhatsApp mobile app",
        qrCode: response, // Contains ASCII QR code
      };
    }
    return { success: true, message: response };
  },

  async logout(client: sdk.MatrixClient): Promise<string> {
    return sendBridgeCommand(client, "whatsapp", "logout");
  },

  async sync(client: sdk.MatrixClient): Promise<string> {
    return sendBridgeCommand(client, "whatsapp", "sync");
  },
};

// Discord bridge commands
export const discordBridge = {
  async login(
    client: sdk.MatrixClient,
    token: string,
    tokenType: "user" | "bot" | "oauth" = "user",
  ): Promise<BridgeLoginResult> {
    // Use login-token command for direct token authentication
    // Format: login-token <user/bot/oauth> <token>
    // See: https://docs.mau.fi/bridges/go/discord/authentication.html
    const response = await sendBridgeCommand(
      client,
      "discord",
      `login-token ${tokenType} ${token}`,
    );
    return {
      success: !response.toLowerCase().includes("error"),
      message: response,
    };
  },

  async logout(client: sdk.MatrixClient): Promise<string> {
    return sendBridgeCommand(client, "discord", "logout");
  },

  async guilds(client: sdk.MatrixClient): Promise<string> {
    return sendBridgeCommand(client, "discord", "guilds");
  },
};

// Slack bridge commands
export const slackBridge = {
  async login(client: sdk.MatrixClient): Promise<BridgeLoginResult> {
    const response = await sendBridgeCommand(client, "slack", "login");
    // Response contains OAuth URL
    if (response.includes("http")) {
      const urlMatch = response.match(/https?:\/\/[^\s]+/);
      return {
        success: false,
        message: "Complete Slack OAuth login",
        loginUrl: urlMatch?.[0],
      };
    }
    return { success: true, message: response };
  },

  async logout(client: sdk.MatrixClient): Promise<string> {
    return sendBridgeCommand(client, "slack", "logout");
  },
};

// Signal bridge commands
export const signalBridge = {
  async login(
    client: sdk.MatrixClient,
    phoneNumber: string,
  ): Promise<BridgeLoginResult> {
    const response = await sendBridgeCommand(
      client,
      "signal",
      `link ${phoneNumber}`,
    );
    // Response contains QR code for Signal linking
    if (response.includes("Scan this QR") || response.includes("qr:")) {
      return {
        success: false,
        message: "Scan QR code in Signal mobile app",
        qrCode: response,
      };
    }
    return { success: true, message: response };
  },

  async logout(client: sdk.MatrixClient): Promise<string> {
    return sendBridgeCommand(client, "signal", "logout");
  },
};

// iMessage bridge commands
// Note: iMessage bridge runs natively on macOS via Electron, not containerized
export const imessageBridge = {
  async status(client: sdk.MatrixClient): Promise<BridgeLoginResult> {
    // Check if bridge is running and connected
    const response = await sendBridgeCommand(client, "imessage", "ping");
    const isConnected =
      !response.toLowerCase().includes("not logged in") &&
      !response.toLowerCase().includes("error");
    return {
      success: isConnected,
      message: response,
    };
  },

  async sync(client: sdk.MatrixClient): Promise<string> {
    return sendBridgeCommand(client, "imessage", "sync");
  },

  async contacts(client: sdk.MatrixClient): Promise<string> {
    return sendBridgeCommand(client, "imessage", "list-contacts");
  },

  async chats(client: sdk.MatrixClient): Promise<string> {
    return sendBridgeCommand(client, "imessage", "list-chats");
  },
};

// LinkedIn bridge commands
// mautrix-linkedin uses flow-based login with JSON object containing request headers
// Field IDs must be fully qualified: fi.mau.linkedin.login.<field_name>
export const linkedinBridge = {
  async login(
    client: sdk.MatrixClient,
    credentials?: {
      cookie: string;
      "x-li-track"?: string;
      "x-li-page-instance"?: string;
    },
  ): Promise<BridgeLoginResult> {
    if (!credentials) {
      const response = await sendBridgeCommand(
        client,
        "linkedin",
        "login cookies",
      );
      return { success: false, message: response };
    }
    // Step 1: Start login flow
    await sendBridgeCommand(client, "linkedin", "login cookies");
    // Step 2: Send fields as JSON with full qualified field IDs
    // Only include fields that have values - empty fields fail validation
    const fields: Record<string, string> = {
      "fi.mau.linkedin.login.cookie_header": credentials.cookie,
    };
    if (credentials["x-li-track"]) {
      fields["fi.mau.linkedin.login.x_li_track"] =
        credentials["x-li-track"];
    }
    if (credentials["x-li-page-instance"]) {
      fields["fi.mau.linkedin.login.x_li_page_instance"] =
        credentials["x-li-page-instance"];
    }
    const response = await sendBridgeCommand(
      client,
      "linkedin",
      JSON.stringify(fields),
    );
    return {
      success: !response.toLowerCase().includes("error"),
      message: response,
    };
  },

  async logout(client: sdk.MatrixClient): Promise<string> {
    return sendBridgeCommand(client, "linkedin", "logout");
  },

  async sync(client: sdk.MatrixClient): Promise<string> {
    return sendBridgeCommand(client, "linkedin", "sync");
  },

  async contacts(client: sdk.MatrixClient): Promise<string> {
    return sendBridgeCommand(client, "linkedin", "list-contacts");
  },

  async cancel(client: sdk.MatrixClient): Promise<string> {
    return sendBridgeCommand(client, "linkedin", "cancel");
  },
};

// Google Messages bridge commands
// mautrix-gmessages uses QR code pairing
export const googlemessagesBridge = {
  async login(client: sdk.MatrixClient): Promise<BridgeLoginResult> {
    const response = await sendBridgeCommand(
      client,
      "googlemessages",
      "login qr",
    );
    // Response contains QR code for pairing
    if (response.includes("Scan") || response.includes("qr:")) {
      return {
        success: false,
        message: "Scan QR code in Google Messages app",
        qrCode: response,
      };
    }
    return { success: true, message: response };
  },

  async logout(client: sdk.MatrixClient): Promise<string> {
    return sendBridgeCommand(client, "googlemessages", "logout");
  },

  async sync(client: sdk.MatrixClient): Promise<string> {
    return sendBridgeCommand(client, "googlemessages", "sync");
  },
};

// Google Voice bridge commands
export const googlevoiceBridge = {
  async login(client: sdk.MatrixClient): Promise<BridgeLoginResult> {
    const response = await sendBridgeCommand(client, "googlevoice", "login");
    // Response may contain OAuth URL
    if (response.includes("http")) {
      const urlMatch = response.match(/https?:\/\/[^\s]+/);
      return {
        success: false,
        message: "Complete Google Voice OAuth login",
        loginUrl: urlMatch?.[0],
      };
    }
    return { success: true, message: response };
  },

  async logout(client: sdk.MatrixClient): Promise<string> {
    return sendBridgeCommand(client, "googlevoice", "logout");
  },

  async sync(client: sdk.MatrixClient): Promise<string> {
    return sendBridgeCommand(client, "googlevoice", "sync");
  },
};

// Telegram bridge commands
// mautrix-telegram uses QR code login
export const telegramBridge = {
  async login(client: sdk.MatrixClient): Promise<BridgeLoginResult> {
    const response = await sendBridgeCommand(client, "telegram", "login-qr");
    if (response.includes("Scan") || response.includes("qr:")) {
      return {
        success: false,
        message: "Scan QR code in Telegram mobile app",
        qrCode: response,
      };
    }
    return { success: true, message: response };
  },

  async logout(client: sdk.MatrixClient): Promise<string> {
    return sendBridgeCommand(client, "telegram", "logout");
  },

  async sync(client: sdk.MatrixClient): Promise<string> {
    return sendBridgeCommand(client, "telegram", "sync");
  },
};

// Messenger bridge commands (mautrix-meta in messenger mode)
export const messengerBridge = {
  async login(
    client: sdk.MatrixClient,
    cookies: string,
  ): Promise<BridgeLoginResult> {
    // Step 1: Start the Facebook cookie login flow
    await sendBridgeCommand(client, "messenger", "login facebook");
    // Step 2: Send cookies as JSON (or raw cookie string)
    const response = await sendBridgeCommand(client, "messenger", cookies);
    return {
      success: !response.toLowerCase().includes("error"),
      message: response,
    };
  },

  async logout(client: sdk.MatrixClient): Promise<string> {
    return sendBridgeCommand(client, "messenger", "logout");
  },

  async sync(client: sdk.MatrixClient): Promise<string> {
    return sendBridgeCommand(client, "messenger", "sync");
  },

  async cancel(client: sdk.MatrixClient): Promise<string> {
    return sendBridgeCommand(client, "messenger", "cancel");
  },
};

// Instagram bridge commands (mautrix-meta in instagram mode)
export const instagramBridge = {
  async login(
    client: sdk.MatrixClient,
    cookies: string,
  ): Promise<BridgeLoginResult> {
    // Step 1: Start the Instagram cookie login flow
    await sendBridgeCommand(client, "instagram", "login instagram");
    // Step 2: Send cookies as JSON (or raw cookie string)
    const response = await sendBridgeCommand(client, "instagram", cookies);
    return {
      success: !response.toLowerCase().includes("error"),
      message: response,
    };
  },

  async logout(client: sdk.MatrixClient): Promise<string> {
    return sendBridgeCommand(client, "instagram", "logout");
  },

  async sync(client: sdk.MatrixClient): Promise<string> {
    return sendBridgeCommand(client, "instagram", "sync");
  },

  async cancel(client: sdk.MatrixClient): Promise<string> {
    return sendBridgeCommand(client, "instagram", "cancel");
  },
};

// Unified bridge interface
export const bridges = {
  whatsapp: whatsappBridge,
  discord: discordBridge,
  slack: slackBridge,
  signal: signalBridge,
  imessage: imessageBridge,
  linkedin: linkedinBridge,
  googlemessages: googlemessagesBridge,
  googlevoice: googlevoiceBridge,
  telegram: telegramBridge,
  messenger: messengerBridge,
  instagram: instagramBridge,
};
