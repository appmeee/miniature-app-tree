import { contextBridge, ipcRenderer } from "electron";

// Bridge status type
type BridgeType =
  | "imessage"
  | "whatsapp"
  | "discord"
  | "slack"
  | "telegram"
  | "signal";

interface BridgeStatus {
  type: BridgeType;
  connected: boolean;
  lastSync?: string;
  error?: string;
  roomCount: number;
  pendingMessages: number;
}

interface MatrixRoom {
  roomId: string;
  name: string;
  topic?: string;
  isDirect: boolean;
  memberCount: number;
  isEncrypted?: boolean;
}

interface MatrixMessage {
  id: string;
  roomId: string;
  sender: string;
  content: {
    body: string;
    msgtype: string;
  };
  timestamp: number;
  isEncrypted?: boolean;
}

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld("electronAPI", {
  // ============================================================
  // App Info
  // ============================================================
  getAppVersion: () => ipcRenderer.invoke("get-app-version"),
  getPlatform: () => ipcRenderer.invoke("get-platform"),
  isElectron: () => true, // Flag to detect we're in Electron

  // ============================================================
  // Window Controls
  // ============================================================
  minimizeToTray: () => ipcRenderer.invoke("minimize-to-tray"),
  toggleFullscreen: () => ipcRenderer.invoke("toggle-fullscreen"),

  // ============================================================
  // Settings
  // ============================================================
  getSettings: () => ipcRenderer.invoke("get-settings"),
  updateSettings: (settings: Record<string, unknown>) =>
    ipcRenderer.invoke("update-settings", settings),

  // ============================================================
  // Navigation
  // ============================================================
  onNavigate: (callback: (path: string) => void) => {
    const handler = (_: unknown, path: string) => callback(path);
    ipcRenderer.on("navigate", handler);
    return () => ipcRenderer.removeListener("navigate", handler);
  },
  navigate: (path: string) => ipcRenderer.invoke("navigate-to", path),

  // ============================================================
  // OAuth
  // ============================================================
  onOAuthCallback: (
    callback: (data: { provider: string; code: string }) => void,
  ) => {
    const handler = (_: unknown, data: { provider: string; code: string }) =>
      callback(data);
    ipcRenderer.on("oauth-callback", handler);
    return () => ipcRenderer.removeListener("oauth-callback", handler);
  },

  // ============================================================
  // Window State
  // ============================================================
  onFullscreenChanged: (callback: (isFullscreen: boolean) => void) => {
    const handler = (_: unknown, isFullscreen: boolean) =>
      callback(isFullscreen);
    ipcRenderer.on("fullscreen-changed", handler);
    return () => ipcRenderer.removeListener("fullscreen-changed", handler);
  },

  // ============================================================
  // Matrix Service API
  // ============================================================
  matrix: {
    // Initialize Matrix client
    initialize: (config: {
      homeserverUrl: string;
      accessToken: string;
      userId: string;
      deviceId?: string;
    }) => ipcRenderer.invoke("matrix:initialize", config),

    // Connection status
    isConnected: () => ipcRenderer.invoke("matrix:isConnected"),

    // Get user ID
    getUserId: () => ipcRenderer.invoke("matrix:getUserId"),

    // Rooms
    getRooms: () =>
      ipcRenderer.invoke("matrix:getRooms") as Promise<MatrixRoom[]>,
    createRoom: (options: {
      name?: string;
      topic?: string;
      invite?: string[];
      isDirect?: boolean;
      enableEncryption?: boolean;
    }) => ipcRenderer.invoke("matrix:createRoom", options),
    joinRoom: (roomIdOrAlias: string) =>
      ipcRenderer.invoke("matrix:joinRoom", roomIdOrAlias),
    leaveRoom: (roomId: string) =>
      ipcRenderer.invoke("matrix:leaveRoom", roomId),

    // Messages
    getMessages: (roomId: string, limit?: number) =>
      ipcRenderer.invoke("matrix:getMessages", roomId, limit) as Promise<
        MatrixMessage[]
      >,
    sendMessage: (
      roomId: string,
      message: string,
      options?: { formatted?: string; replyTo?: string },
    ) => ipcRenderer.invoke("matrix:sendMessage", roomId, message, options),

    // Encryption
    isRoomEncrypted: (roomId: string) =>
      ipcRenderer.invoke("matrix:isRoomEncrypted", roomId),
    enableRoomEncryption: (roomId: string) =>
      ipcRenderer.invoke("matrix:enableRoomEncryption", roomId),

    // Events
    onMessage: (callback: (message: MatrixMessage) => void) => {
      const handler = (_: unknown, message: MatrixMessage) => callback(message);
      ipcRenderer.on("matrix:message", handler);
      return () => ipcRenderer.removeListener("matrix:message", handler);
    },
    onRoomCreated: (callback: (room: MatrixRoom) => void) => {
      const handler = (_: unknown, room: MatrixRoom) => callback(room);
      ipcRenderer.on("matrix:room:created", handler);
      return () => ipcRenderer.removeListener("matrix:room:created", handler);
    },
    onSyncReady: (callback: () => void) => {
      const handler = () => callback();
      ipcRenderer.on("matrix:sync:ready", handler);
      return () => ipcRenderer.removeListener("matrix:sync:ready", handler);
    },
    onConnected: (callback: () => void) => {
      const handler = () => callback();
      ipcRenderer.on("matrix:connected", handler);
      return () => ipcRenderer.removeListener("matrix:connected", handler);
    },
    onDisconnected: (callback: () => void) => {
      const handler = () => callback();
      ipcRenderer.on("matrix:disconnected", handler);
      return () => ipcRenderer.removeListener("matrix:disconnected", handler);
    },

    // Stop client
    stop: () => ipcRenderer.invoke("matrix:stop"),
  },

  // ============================================================
  // Bridge Manager API
  // ============================================================
  bridges: {
    // Initialize bridge manager
    initialize: (matrixConfig: {
      homeserverUrl: string;
      accessToken: string;
      userId: string;
    }) => ipcRenderer.invoke("bridges:initialize", matrixConfig),

    // Get status of all bridges
    getAllStatuses: () =>
      ipcRenderer.invoke("bridges:getAllStatuses") as Promise<BridgeStatus[]>,

    // Get status of specific bridge
    getStatus: (type: BridgeType) =>
      ipcRenderer.invoke("bridges:getStatus", type) as Promise<
        BridgeStatus | undefined
      >,

    // Enable/disable bridges
    enableBridge: (type: BridgeType, credentials?: Record<string, string>) =>
      ipcRenderer.invoke("bridges:enable", type, credentials),
    disableBridge: (type: BridgeType) =>
      ipcRenderer.invoke("bridges:disable", type),

    // Get enabled bridges
    getEnabledBridges: () =>
      ipcRenderer.invoke("bridges:getEnabled") as Promise<BridgeType[]>,

    // Send message through specific bridge
    sendMessage: (bridgeType: BridgeType, recipient: string, content: string) =>
      ipcRenderer.invoke("bridges:sendMessage", bridgeType, recipient, content),

    // Events
    onBridgeConnected: (callback: (type: BridgeType) => void) => {
      const handler = (_: unknown, type: BridgeType) => callback(type);
      ipcRenderer.on("bridges:connected", handler);
      return () => ipcRenderer.removeListener("bridges:connected", handler);
    },
    onBridgeDisconnected: (callback: (type: BridgeType) => void) => {
      const handler = (_: unknown, type: BridgeType) => callback(type);
      ipcRenderer.on("bridges:disconnected", handler);
      return () => ipcRenderer.removeListener("bridges:disconnected", handler);
    },
    onBridgeError: (
      callback: (data: { type: BridgeType; error: string }) => void,
    ) => {
      const handler = (_: unknown, data: { type: BridgeType; error: string }) =>
        callback(data);
      ipcRenderer.on("bridges:error", handler);
      return () => ipcRenderer.removeListener("bridges:error", handler);
    },
    onMessage: (
      callback: (data: { bridge: BridgeType; message: unknown }) => void,
    ) => {
      const handler = (
        _: unknown,
        data: { bridge: BridgeType; message: unknown },
      ) => callback(data);
      ipcRenderer.on("bridges:message", handler);
      return () => ipcRenderer.removeListener("bridges:message", handler);
    },

    // QR code login (for WhatsApp, Signal, etc.)
    startQRLogin: (type: BridgeType) =>
      ipcRenderer.invoke("bridges:startQRLogin", type),
    cancelQRLogin: (type: BridgeType) =>
      ipcRenderer.invoke("bridges:cancelQRLogin", type),
    logout: (type: BridgeType) => ipcRenderer.invoke("bridges:logout", type),

    // QR code events
    onQRCode: (
      callback: (data: {
        type: BridgeType;
        qrCode: string;
        timeout: number;
      }) => void,
    ) => {
      const handler = (
        _: unknown,
        data: { type: BridgeType; qrCode: string; timeout: number },
      ) => callback(data);
      ipcRenderer.on("bridges:qr", handler);
      return () => ipcRenderer.removeListener("bridges:qr", handler);
    },
    onLoginSuccess: (
      callback: (data: {
        type: BridgeType;
        phone?: string;
        displayName?: string;
      }) => void,
    ) => {
      const handler = (
        _: unknown,
        data: { type: BridgeType; phone?: string; displayName?: string },
      ) => callback(data);
      ipcRenderer.on("bridges:login_success", handler);
      return () => ipcRenderer.removeListener("bridges:login_success", handler);
    },
    onLoginCancelled: (callback: (type: BridgeType) => void) => {
      const handler = (_: unknown, type: BridgeType) => callback(type);
      ipcRenderer.on("bridges:login_cancelled", handler);
      return () =>
        ipcRenderer.removeListener("bridges:login_cancelled", handler);
    },
    onQRTimeout: (callback: (type: BridgeType) => void) => {
      const handler = (_: unknown, type: BridgeType) => callback(type);
      ipcRenderer.on("bridges:qr_timeout", handler);
      return () => ipcRenderer.removeListener("bridges:qr_timeout", handler);
    },

    // Stop all bridges
    stopAll: () => ipcRenderer.invoke("bridges:stopAll"),
  },

  // ============================================================
  // iMessage-specific API (for native macOS integration)
  // ============================================================
  imessage: {
    // Check if iMessage is available (macOS only)
    isAvailable: () => ipcRenderer.invoke("imessage:isAvailable"),

    // Get connection status
    getStatus: () => ipcRenderer.invoke("imessage:getStatus"),

    // Initialize iMessage bridge
    initialize: () => ipcRenderer.invoke("imessage:initialize"),

    // Send message via iMessage
    sendMessage: (recipient: string, text: string) =>
      ipcRenderer.invoke("imessage:sendMessage", recipient, text),

    // Get or create Matrix room for contact
    getRoomForContact: (contact: string) =>
      ipcRenderer.invoke("imessage:getRoomForContact", contact),

    // Get bridged rooms
    getBridgedRooms: () => ipcRenderer.invoke("imessage:getBridgedRooms"),

    // Events
    onMessageBridged: (callback: (message: unknown) => void) => {
      const handler = (_: unknown, message: unknown) => callback(message);
      ipcRenderer.on("imessage:message:bridged", handler);
      return () =>
        ipcRenderer.removeListener("imessage:message:bridged", handler);
    },

    // Stop bridge
    stop: () => ipcRenderer.invoke("imessage:stop"),
  },

  // ============================================================
  // Mautrix iMessage API (native macOS bridge)
  // ============================================================
  mautrixImessage: {
    // Check if mautrix-imessage is available
    isAvailable: () =>
      ipcRenderer.invoke("mautrix-imessage:isAvailable") as Promise<{
        available: boolean;
        hasBinary: boolean;
        hasFullDiskAccess: boolean;
        reason?: string;
      }>,

    // Initialize the bridge with Matrix config
    initialize: (config: {
      homeserverUrl: string;
      userId: string;
      accessToken: string;
    }) => ipcRenderer.invoke("mautrix-imessage:initialize", config),

    // Get bridge status
    getStatus: () =>
      ipcRenderer.invoke("mautrix-imessage:getStatus") as Promise<{
        running: boolean;
        connected: boolean;
        error?: string;
        processId?: number;
      }>,

    // Start the bridge process
    start: () => ipcRenderer.invoke("mautrix-imessage:start"),

    // Stop the bridge process
    stop: () => ipcRenderer.invoke("mautrix-imessage:stop"),

    // Check Full Disk Access permission
    checkFullDiskAccess: () =>
      ipcRenderer.invoke(
        "mautrix-imessage:checkFullDiskAccess",
      ) as Promise<boolean>,

    // Get instructions for enabling FDA
    getFullDiskAccessInstructions: () =>
      ipcRenderer.invoke(
        "mautrix-imessage:getFullDiskAccessInstructions",
      ) as Promise<string[]>,

    // Events
    onStarted: (callback: (data: { pid: number }) => void) => {
      const handler = (_: unknown, data: { pid: number }) => callback(data);
      ipcRenderer.on("mautrix-imessage:started", handler);
      return () =>
        ipcRenderer.removeListener("mautrix-imessage:started", handler);
    },
    onStopped: (
      callback: (data: { code: number | null; signal: string | null }) => void,
    ) => {
      const handler = (
        _: unknown,
        data: { code: number | null; signal: string | null },
      ) => callback(data);
      ipcRenderer.on("mautrix-imessage:stopped", handler);
      return () =>
        ipcRenderer.removeListener("mautrix-imessage:stopped", handler);
    },
    onConnected: (callback: () => void) => {
      const handler = () => callback();
      ipcRenderer.on("mautrix-imessage:connected", handler);
      return () =>
        ipcRenderer.removeListener("mautrix-imessage:connected", handler);
    },
    onError: (callback: (data: { error: string }) => void) => {
      const handler = (_: unknown, data: { error: string }) => callback(data);
      ipcRenderer.on("mautrix-imessage:error", handler);
      return () =>
        ipcRenderer.removeListener("mautrix-imessage:error", handler);
    },
    onPermissionRequired: (
      callback: (data: { type: string; message: string }) => void,
    ) => {
      const handler = (_: unknown, data: { type: string; message: string }) =>
        callback(data);
      ipcRenderer.on("mautrix-imessage:permission-required", handler);
      return () =>
        ipcRenderer.removeListener(
          "mautrix-imessage:permission-required",
          handler,
        );
    },
    onContactsPermissionRequired: (
      callback: (data: { message: string; instructions: string[] }) => void,
    ) => {
      const handler = (
        _: unknown,
        data: { message: string; instructions: string[] },
      ) => callback(data);
      ipcRenderer.on("mautrix-imessage:contacts-permission-required", handler);
      return () =>
        ipcRenderer.removeListener(
          "mautrix-imessage:contacts-permission-required",
          handler,
        );
    },
    onSyncComplete: (callback: () => void) => {
      const handler = () => callback();
      ipcRenderer.on("mautrix-imessage:sync-complete", handler);
      return () =>
        ipcRenderer.removeListener("mautrix-imessage:sync-complete", handler);
    },
  },

  // ============================================================
  // Encryption API
  // ============================================================
  encryption: {
    // Get encryption status
    getStatus: () => ipcRenderer.invoke("encryption:getStatus"),

    // Create key backup
    createKeyBackup: () => ipcRenderer.invoke("encryption:createKeyBackup"),

    // Export room keys
    exportRoomKeys: (password: string) =>
      ipcRenderer.invoke("encryption:exportRoomKeys", password),

    // Import room keys
    importRoomKeys: (encryptedKeys: string, password: string) =>
      ipcRenderer.invoke("encryption:importRoomKeys", encryptedKeys, password),

    // Get user devices
    getUserDevices: (userId: string) =>
      ipcRenderer.invoke("encryption:getUserDevices", userId),

    // Verify device
    verifyDevice: (userId: string, deviceId: string) =>
      ipcRenderer.invoke("encryption:verifyDevice", userId, deviceId),
  },

  // ============================================================
  // Notifications API
  // ============================================================
  notifications: {
    // Check if notifications are supported
    isSupported: () =>
      ipcRenderer.invoke("notification:isSupported") as Promise<boolean>,

    // Show a notification
    show: (options: {
      title: string;
      body: string;
      icon?: string;
      silent?: boolean;
      tag?: string;
      data?: Record<string, unknown>;
    }) => ipcRenderer.invoke("notification:show", options) as Promise<boolean>,

    // Show a message notification
    showMessage: (params: {
      senderName: string;
      message: string;
      channelType: string;
      conversationId: string;
      avatar?: string;
    }) =>
      ipcRenderer.invoke(
        "notification:showMessage",
        params,
      ) as Promise<boolean>,

    // Get notification preferences
    getPreferences: () =>
      ipcRenderer.invoke("notification:getPreferences") as Promise<{
        enabled: boolean;
        soundEnabled: boolean;
        badgeEnabled: boolean;
        notifyFor: {
          allMessages: boolean;
          directMessages: boolean;
          mentions: boolean;
          priority: boolean;
        };
        channels: Record<string, boolean>;
        doNotDisturb: { enabled: boolean; startTime: string; endTime: string };
      }>,

    // Update notification preferences
    setPreferences: (
      updates: Partial<{
        enabled: boolean;
        soundEnabled: boolean;
        badgeEnabled: boolean;
        notifyFor: Partial<{
          allMessages: boolean;
          directMessages: boolean;
          mentions: boolean;
          priority: boolean;
        }>;
        channels: Record<string, boolean>;
        doNotDisturb: Partial<{
          enabled: boolean;
          startTime: string;
          endTime: string;
        }>;
      }>,
    ) =>
      ipcRenderer.invoke(
        "notification:setPreferences",
        updates,
      ) as Promise<boolean>,

    // Set channel notification preference
    setChannelEnabled: (channelType: string, enabled: boolean) =>
      ipcRenderer.invoke(
        "notification:setChannelEnabled",
        channelType,
        enabled,
      ) as Promise<boolean>,

    // Badge management
    setBadgeCount: (count: number) =>
      ipcRenderer.invoke(
        "notification:setBadgeCount",
        count,
      ) as Promise<boolean>,
    incrementBadge: () =>
      ipcRenderer.invoke("notification:incrementBadge") as Promise<number>,
    clearBadge: () =>
      ipcRenderer.invoke("notification:clearBadge") as Promise<boolean>,
    getBadgeCount: () =>
      ipcRenderer.invoke("notification:getBadgeCount") as Promise<number>,

    // Reset to defaults
    resetPreferences: () =>
      ipcRenderer.invoke("notification:resetPreferences") as Promise<boolean>,
  },

  // ============================================================
  // Discord Browser Login API
  // ============================================================
  discord: {
    // Start Discord browser login (opens Discord in a window for user to log in)
    startBrowserLogin: () =>
      ipcRenderer.invoke("discord:startBrowserLogin") as Promise<{
        success: boolean;
        token?: string;
        error?: string;
      }>,

    // Cancel ongoing login
    cancelLogin: () => ipcRenderer.invoke("discord:cancelLogin"),

    // Clear Discord session data
    clearSession: () => ipcRenderer.invoke("discord:clearSession"),

    // Check if we have a stored Discord session
    hasStoredSession: () =>
      ipcRenderer.invoke("discord:hasStoredSession") as Promise<boolean>,

    // Voice Channel Deep Links (Phase 2)
    // Opens Discord app (or web) to the specified voice channel
    joinVoiceChannel: (guildId: string, channelId: string) =>
      ipcRenderer.invoke(
        "discord:joinVoiceChannel",
        guildId,
        channelId,
      ) as Promise<{ success: boolean; error?: string }>,

    // Open Discord to a specific guild/server
    openGuild: (guildId: string) =>
      ipcRenderer.invoke("discord:openGuild", guildId) as Promise<{
        success: boolean;
        error?: string;
      }>,

    // Open Discord DMs
    openDMs: () =>
      ipcRenderer.invoke("discord:openDMs") as Promise<{
        success: boolean;
        error?: string;
      }>,

    // Get URL for a channel (for display/copying)
    getChannelUrl: (
      guildId: string,
      channelId: string,
      useAppProtocol?: boolean,
    ) =>
      ipcRenderer.invoke(
        "discord:getChannelUrl",
        guildId,
        channelId,
        useAppProtocol,
      ) as Promise<string>,

    // Events
    onLoginSuccess: (callback: (data: { token: string }) => void) => {
      const handler = (_: unknown, data: { token: string }) => callback(data);
      ipcRenderer.on("discord:login-success", handler);
      return () => ipcRenderer.removeListener("discord:login-success", handler);
    },
    onLoginError: (callback: (data: { error: string }) => void) => {
      const handler = (_: unknown, data: { error: string }) => callback(data);
      ipcRenderer.on("discord:login-error", handler);
      return () => ipcRenderer.removeListener("discord:login-error", handler);
    },
    onLoginCancelled: (callback: () => void) => {
      const handler = () => callback();
      ipcRenderer.on("discord:login-cancelled", handler);
      return () =>
        ipcRenderer.removeListener("discord:login-cancelled", handler);
    },
  },

  // ============================================================
  // Slack Browser Login API
  // ============================================================
  slack: {
    // Start Slack browser login (opens Slack in a window for user to log in)
    startBrowserLogin: () =>
      ipcRenderer.invoke("slack:startBrowserLogin") as Promise<{
        success: boolean;
        token?: string;
        teamId?: string;
        error?: string;
      }>,

    // Cancel ongoing login
    cancelLogin: () => ipcRenderer.invoke("slack:cancelLogin"),

    // Clear Slack session data
    clearSession: () => ipcRenderer.invoke("slack:clearSession"),

    // Check if we have a stored Slack session
    hasStoredSession: () =>
      ipcRenderer.invoke("slack:hasStoredSession") as Promise<boolean>,

    // Events
    onLoginSuccess: (
      callback: (data: { token: string; teamId?: string }) => void,
    ) => {
      const handler = (_: unknown, data: { token: string; teamId?: string }) =>
        callback(data);
      ipcRenderer.on("slack:login-success", handler);
      return () => ipcRenderer.removeListener("slack:login-success", handler);
    },
    onLoginError: (callback: (data: { error: string }) => void) => {
      const handler = (_: unknown, data: { error: string }) => callback(data);
      ipcRenderer.on("slack:login-error", handler);
      return () => ipcRenderer.removeListener("slack:login-error", handler);
    },
    onLoginCancelled: (callback: () => void) => {
      const handler = () => callback();
      ipcRenderer.on("slack:login-cancelled", handler);
      return () => ipcRenderer.removeListener("slack:login-cancelled", handler);
    },
  },

  // ============================================================
  // LinkedIn Browser Login API (mautrix-linkedin bridge)
  // Returns full headers required by the bridge: cookie_header, x_li_track, x_li_page_instance
  // ============================================================
  linkedin: {
    // Start LinkedIn browser login (opens LinkedIn in a window for user to log in)
    startBrowserLogin: () =>
      ipcRenderer.invoke("linkedin:startBrowserLogin") as Promise<{
        success: boolean;
        cookie_header?: string;
        x_li_track?: string;
        x_li_page_instance?: string;
        error?: string;
      }>,

    // Cancel ongoing login
    cancelLogin: () => ipcRenderer.invoke("linkedin:cancelLogin"),

    // Clear LinkedIn session data
    clearSession: () => ipcRenderer.invoke("linkedin:clearSession"),

    // Check if we have a stored LinkedIn session
    hasStoredSession: () =>
      ipcRenderer.invoke("linkedin:hasStoredSession") as Promise<boolean>,

    // Events
    onLoginSuccess: (
      callback: (data: {
        cookie_header: string;
        x_li_track?: string;
        x_li_page_instance?: string;
      }) => void,
    ) => {
      const handler = (
        _: unknown,
        data: {
          cookie_header: string;
          x_li_track?: string;
          x_li_page_instance?: string;
        },
      ) => callback(data);
      ipcRenderer.on("linkedin:login-success", handler);
      return () =>
        ipcRenderer.removeListener("linkedin:login-success", handler);
    },
    onLoginError: (callback: (data: { error: string }) => void) => {
      const handler = (_: unknown, data: { error: string }) => callback(data);
      ipcRenderer.on("linkedin:login-error", handler);
      return () => ipcRenderer.removeListener("linkedin:login-error", handler);
    },
    onLoginCancelled: (callback: () => void) => {
      const handler = () => callback();
      ipcRenderer.on("linkedin:login-cancelled", handler);
      return () =>
        ipcRenderer.removeListener("linkedin:login-cancelled", handler);
    },
  },

  // ============================================================
  // Messenger Browser Login API (mautrix-meta bridge - Facebook mode)
  // Returns cookies required by the bridge: c_user, xs, datr, sb
  // ============================================================
  messenger: {
    startBrowserLogin: () =>
      ipcRenderer.invoke("messenger:startBrowserLogin") as Promise<{
        success: boolean;
        c_user?: string;
        xs?: string;
        datr?: string;
        sb?: string;
        error?: string;
      }>,

    cancelLogin: () => ipcRenderer.invoke("messenger:cancelLogin"),

    clearSession: () => ipcRenderer.invoke("messenger:clearSession"),

    hasStoredSession: () =>
      ipcRenderer.invoke("messenger:hasStoredSession") as Promise<boolean>,

    onLoginSuccess: (
      callback: (data: {
        c_user: string;
        xs: string;
        datr?: string;
        sb?: string;
      }) => void,
    ) => {
      const handler = (
        _: unknown,
        data: {
          c_user: string;
          xs: string;
          datr?: string;
          sb?: string;
        },
      ) => callback(data);
      ipcRenderer.on("messenger:login-success", handler);
      return () =>
        ipcRenderer.removeListener("messenger:login-success", handler);
    },
    onLoginError: (callback: (data: { error: string }) => void) => {
      const handler = (_: unknown, data: { error: string }) => callback(data);
      ipcRenderer.on("messenger:login-error", handler);
      return () =>
        ipcRenderer.removeListener("messenger:login-error", handler);
    },
    onLoginCancelled: (callback: () => void) => {
      const handler = () => callback();
      ipcRenderer.on("messenger:login-cancelled", handler);
      return () =>
        ipcRenderer.removeListener("messenger:login-cancelled", handler);
    },
  },

  // ============================================================
  // Instagram Browser Login API (mautrix-meta bridge - Instagram mode)
  // Returns cookies required by the bridge: sessionid, csrftoken, mid, ig_did, ds_user_id
  // ============================================================
  instagram: {
    startBrowserLogin: () =>
      ipcRenderer.invoke("instagram:startBrowserLogin") as Promise<{
        success: boolean;
        sessionid?: string;
        csrftoken?: string;
        mid?: string;
        ig_did?: string;
        ds_user_id?: string;
        error?: string;
      }>,

    cancelLogin: () => ipcRenderer.invoke("instagram:cancelLogin"),

    clearSession: () => ipcRenderer.invoke("instagram:clearSession"),

    hasStoredSession: () =>
      ipcRenderer.invoke("instagram:hasStoredSession") as Promise<boolean>,

    onLoginSuccess: (
      callback: (data: {
        sessionid: string;
        csrftoken?: string;
        mid?: string;
        ig_did?: string;
        ds_user_id?: string;
      }) => void,
    ) => {
      const handler = (
        _: unknown,
        data: {
          sessionid: string;
          csrftoken?: string;
          mid?: string;
          ig_did?: string;
          ds_user_id?: string;
        },
      ) => callback(data);
      ipcRenderer.on("instagram:login-success", handler);
      return () =>
        ipcRenderer.removeListener("instagram:login-success", handler);
    },
    onLoginError: (callback: (data: { error: string }) => void) => {
      const handler = (_: unknown, data: { error: string }) => callback(data);
      ipcRenderer.on("instagram:login-error", handler);
      return () =>
        ipcRenderer.removeListener("instagram:login-error", handler);
    },
    onLoginCancelled: (callback: () => void) => {
      const handler = () => callback();
      ipcRenderer.on("instagram:login-cancelled", handler);
      return () =>
        ipcRenderer.removeListener("instagram:login-cancelled", handler);
    },
  },

  // ============================================================
  // FaceTime API (macOS only)
  // ============================================================
  facetime: {
    // Check if FaceTime is available (macOS only)
    isAvailable: () =>
      ipcRenderer.invoke("facetime:isAvailable") as Promise<boolean>,

    // Create a FaceTime link
    createLink: () =>
      ipcRenderer.invoke("facetime:createLink") as Promise<{
        success: boolean;
        link?: string;
        error?: string;
      }>,

    // Check permissions (camera, microphone, automation)
    checkPermissions: () =>
      ipcRenderer.invoke("facetime:checkPermissions") as Promise<{
        camera: boolean;
        microphone: boolean;
        automation: boolean;
      }>,

    // Request automation permission
    requestPermission: () =>
      ipcRenderer.invoke("facetime:requestPermission") as Promise<boolean>,

    // Start a FaceTime call with a recipient
    startCall: (recipient: string, video = true) =>
      ipcRenderer.invoke("facetime:startCall", recipient, video) as Promise<{
        success: boolean;
        error?: string;
      }>,

    // Get instructions for setting up permissions
    getPermissionInstructions: () =>
      ipcRenderer.invoke("facetime:getPermissionInstructions") as Promise<
        string[]
      >,

    // Start monitoring for incoming FaceTime calls
    startCallMonitoring: () =>
      ipcRenderer.invoke("facetime:startCallMonitoring") as Promise<{
        success: boolean;
      }>,

    // Stop monitoring for incoming FaceTime calls
    stopCallMonitoring: () =>
      ipcRenderer.invoke("facetime:stopCallMonitoring") as Promise<{
        success: boolean;
      }>,

    // Get currently active calls
    getActiveCalls: () =>
      ipcRenderer.invoke("facetime:getActiveCalls") as Promise<
        Array<{
          caller: string;
          callId: string;
          isVideo: boolean;
          link?: string;
          timestamp: number;
        }>
      >,

    // Accept an incoming call
    acceptCall: (callId: string) =>
      ipcRenderer.invoke("facetime:acceptCall", callId) as Promise<{
        success: boolean;
        error?: string;
      }>,

    // Decline an incoming call
    declineCall: (callId: string) =>
      ipcRenderer.invoke("facetime:declineCall", callId) as Promise<{
        success: boolean;
        error?: string;
      }>,

    // Subscribe to call events (incoming, accepted, declined, ended, missed)
    onCallEvent: (
      callback: (event: {
        type: "incoming" | "accepted" | "declined" | "ended" | "missed";
        call: {
          caller: string;
          callId: string;
          isVideo: boolean;
          link?: string;
          timestamp: number;
        };
      }) => void,
    ) => {
      ipcRenderer.on("facetime:callEvent", (_, event) => callback(event));
      return () => {
        ipcRenderer.removeAllListeners("facetime:callEvent");
      };
    },
  },

  // ============================================================
  // Quick Compose
  // ============================================================
  quickCompose: {
    // Trigger quick compose overlay
    show: () => ipcRenderer.invoke("quick-compose:show") as Promise<boolean>,

    // Listen for quick compose open events (from global shortcut)
    onOpen: (callback: () => void) => {
      const handler = () => callback();
      ipcRenderer.on("quick-compose:open", handler);
      return () => ipcRenderer.removeListener("quick-compose:open", handler);
    },
  },

  // ============================================================
  // Window Management (Multi-Window Mode - Business+ tier)
  // ============================================================
  windows: {
    // Open a conversation in a new window
    openConversation: (conversationId: string, title: string) =>
      ipcRenderer.invoke(
        "window:open-conversation",
        conversationId,
        title,
      ) as Promise<{
        success: boolean;
        windowId?: number;
        conversationId?: string;
        error?: string;
      }>,

    // Close a conversation window
    closeConversation: (conversationId: string) =>
      ipcRenderer.invoke(
        "window:close-conversation",
        conversationId,
      ) as Promise<{
        success: boolean;
        error?: string;
      }>,

    // Focus a conversation window
    focusConversation: (conversationId: string) =>
      ipcRenderer.invoke(
        "window:focus-conversation",
        conversationId,
      ) as Promise<{
        success: boolean;
        error?: string;
      }>,

    // List all open conversation windows
    listOpen: () =>
      ipcRenderer.invoke("window:list-open") as Promise<
        Array<{
          conversationId: string;
          title: string;
          createdAt: number;
        }>
      >,

    // Check if a conversation window is open
    isOpen: (conversationId: string) =>
      ipcRenderer.invoke("window:is-open", conversationId) as Promise<boolean>,

    // Close all conversation windows
    closeAllConversations: () =>
      ipcRenderer.invoke("window:close-all-conversations") as Promise<{
        success: boolean;
        error?: string;
      }>,

    // Get count of open conversation windows
    getCount: () => ipcRenderer.invoke("window:get-count") as Promise<number>,
  },

  // ============================================================
  // Utilities
  // ============================================================
  removeAllListeners: (channel: string) => {
    ipcRenderer.removeAllListeners(channel);
  },
});

// Type definitions for TypeScript
export interface ElectronAPI {
  // App info
  getAppVersion: () => Promise<string>;
  getPlatform: () => Promise<string>;
  isElectron: () => boolean;

  // Window controls
  minimizeToTray: () => Promise<boolean>;
  toggleFullscreen: () => Promise<void>;

  // Settings
  getSettings: () => Promise<Record<string, unknown>>;
  updateSettings: (settings: Record<string, unknown>) => Promise<boolean>;

  // Navigation
  onNavigate: (callback: (path: string) => void) => () => void;
  navigate: (path: string) => Promise<void>;

  // OAuth
  onOAuthCallback: (
    callback: (data: { provider: string; code: string }) => void,
  ) => () => void;

  // Window state
  onFullscreenChanged: (
    callback: (isFullscreen: boolean) => void,
  ) => () => void;

  // Matrix
  matrix: {
    initialize: (config: {
      homeserverUrl: string;
      accessToken: string;
      userId: string;
      deviceId?: string;
    }) => Promise<void>;
    isConnected: () => Promise<boolean>;
    getUserId: () => Promise<string | null>;
    getRooms: () => Promise<MatrixRoom[]>;
    createRoom: (options: {
      name?: string;
      topic?: string;
      invite?: string[];
      isDirect?: boolean;
      enableEncryption?: boolean;
    }) => Promise<string>;
    joinRoom: (roomIdOrAlias: string) => Promise<string>;
    leaveRoom: (roomId: string) => Promise<void>;
    getMessages: (roomId: string, limit?: number) => Promise<MatrixMessage[]>;
    sendMessage: (
      roomId: string,
      message: string,
      options?: { formatted?: string; replyTo?: string },
    ) => Promise<string>;
    isRoomEncrypted: (roomId: string) => Promise<boolean>;
    enableRoomEncryption: (roomId: string) => Promise<void>;
    onMessage: (callback: (message: MatrixMessage) => void) => () => void;
    onRoomCreated: (callback: (room: MatrixRoom) => void) => () => void;
    onSyncReady: (callback: () => void) => () => void;
    onConnected: (callback: () => void) => () => void;
    onDisconnected: (callback: () => void) => () => void;
    stop: () => Promise<void>;
  };

  // Bridges
  bridges: {
    initialize: (matrixConfig: {
      homeserverUrl: string;
      accessToken: string;
      userId: string;
    }) => Promise<void>;
    getAllStatuses: () => Promise<BridgeStatus[]>;
    getStatus: (type: BridgeType) => Promise<BridgeStatus | undefined>;
    enableBridge: (
      type: BridgeType,
      credentials?: Record<string, string>,
    ) => Promise<void>;
    disableBridge: (type: BridgeType) => Promise<void>;
    getEnabledBridges: () => Promise<BridgeType[]>;
    sendMessage: (
      bridgeType: BridgeType,
      recipient: string,
      content: string,
    ) => Promise<string>;
    onBridgeConnected: (callback: (type: BridgeType) => void) => () => void;
    onBridgeDisconnected: (callback: (type: BridgeType) => void) => () => void;
    onBridgeError: (
      callback: (data: { type: BridgeType; error: string }) => void,
    ) => () => void;
    onMessage: (
      callback: (data: { bridge: BridgeType; message: unknown }) => void,
    ) => () => void;
    stopAll: () => Promise<void>;
  };

  // iMessage
  imessage: {
    isAvailable: () => Promise<boolean>;
    getStatus: () => Promise<{
      initialized: boolean;
      matrixConnected: boolean;
      imessageConnected: boolean;
      bridgedRooms: number;
      pendingMessages: number;
    }>;
    initialize: () => Promise<void>;
    sendMessage: (recipient: string, text: string) => Promise<unknown>;
    getRoomForContact: (contact: string) => Promise<string>;
    getBridgedRooms: () => Promise<
      Array<{ imessageConversation: string; matrixRoomId: string }>
    >;
    onMessageBridged: (callback: (message: unknown) => void) => () => void;
    stop: () => Promise<void>;
  };

  // Mautrix iMessage (native macOS bridge)
  mautrixImessage: {
    isAvailable: () => Promise<{
      available: boolean;
      hasBinary: boolean;
      hasFullDiskAccess: boolean;
      reason?: string;
    }>;
    initialize: (config: {
      homeserverUrl: string;
      userId: string;
      accessToken: string;
    }) => Promise<void>;
    getStatus: () => Promise<{
      running: boolean;
      connected: boolean;
      error?: string;
      processId?: number;
    }>;
    start: () => Promise<void>;
    stop: () => Promise<void>;
    checkFullDiskAccess: () => Promise<boolean>;
    getFullDiskAccessInstructions: () => Promise<string[]>;
    onStarted: (callback: (data: { pid: number }) => void) => () => void;
    onStopped: (
      callback: (data: { code: number | null; signal: string | null }) => void,
    ) => () => void;
    onConnected: (callback: () => void) => () => void;
    onError: (callback: (data: { error: string }) => void) => () => void;
    onPermissionRequired: (
      callback: (data: { type: string; message: string }) => void,
    ) => () => void;
    onContactsPermissionRequired: (
      callback: (data: { message: string; instructions: string[] }) => void,
    ) => () => void;
    onSyncComplete: (callback: () => void) => () => void;
  };

  // Encryption
  encryption: {
    getStatus: () => Promise<{
      initialized: boolean;
      deviceId: string | null;
      crossSigningReady: boolean;
      backupEnabled: boolean;
    }>;
    createKeyBackup: () => Promise<unknown>;
    exportRoomKeys: (password: string) => Promise<string>;
    importRoomKeys: (
      encryptedKeys: string,
      password: string,
    ) => Promise<number>;
    getUserDevices: (
      userId: string,
    ) => Promise<
      Array<{ deviceId: string; displayName: string; verified: boolean }>
    >;
    verifyDevice: (userId: string, deviceId: string) => Promise<void>;
  };

  // Notifications
  notifications: {
    isSupported: () => Promise<boolean>;
    show: (options: {
      title: string;
      body: string;
      icon?: string;
      silent?: boolean;
      tag?: string;
      data?: Record<string, unknown>;
    }) => Promise<boolean>;
    showMessage: (params: {
      senderName: string;
      message: string;
      channelType: string;
      conversationId: string;
      avatar?: string;
    }) => Promise<boolean>;
    getPreferences: () => Promise<{
      enabled: boolean;
      soundEnabled: boolean;
      badgeEnabled: boolean;
      notifyFor: {
        allMessages: boolean;
        directMessages: boolean;
        mentions: boolean;
        priority: boolean;
      };
      channels: Record<string, boolean>;
      doNotDisturb: { enabled: boolean; startTime: string; endTime: string };
    }>;
    setPreferences: (
      updates: Partial<{
        enabled: boolean;
        soundEnabled: boolean;
        badgeEnabled: boolean;
        notifyFor: Partial<{
          allMessages: boolean;
          directMessages: boolean;
          mentions: boolean;
          priority: boolean;
        }>;
        channels: Record<string, boolean>;
        doNotDisturb: Partial<{
          enabled: boolean;
          startTime: string;
          endTime: string;
        }>;
      }>,
    ) => Promise<boolean>;
    setChannelEnabled: (
      channelType: string,
      enabled: boolean,
    ) => Promise<boolean>;
    setBadgeCount: (count: number) => Promise<boolean>;
    incrementBadge: () => Promise<number>;
    clearBadge: () => Promise<boolean>;
    getBadgeCount: () => Promise<number>;
    resetPreferences: () => Promise<boolean>;
  };

  // Discord Browser Login & Voice
  discord: {
    startBrowserLogin: () => Promise<{
      success: boolean;
      token?: string;
      error?: string;
    }>;
    cancelLogin: () => Promise<void>;
    clearSession: () => Promise<void>;
    hasStoredSession: () => Promise<boolean>;
    // Voice Channel Deep Links (Phase 2)
    joinVoiceChannel: (
      guildId: string,
      channelId: string,
    ) => Promise<{ success: boolean; error?: string }>;
    openGuild: (
      guildId: string,
    ) => Promise<{ success: boolean; error?: string }>;
    openDMs: () => Promise<{ success: boolean; error?: string }>;
    getChannelUrl: (
      guildId: string,
      channelId: string,
      useAppProtocol?: boolean,
    ) => Promise<string>;
    // Events
    onLoginSuccess: (callback: (data: { token: string }) => void) => () => void;
    onLoginError: (callback: (data: { error: string }) => void) => () => void;
    onLoginCancelled: (callback: () => void) => () => void;
  };

  // Slack Browser Login
  slack: {
    startBrowserLogin: () => Promise<{
      success: boolean;
      token?: string;
      teamId?: string;
      error?: string;
    }>;
    cancelLogin: () => Promise<void>;
    clearSession: () => Promise<void>;
    hasStoredSession: () => Promise<boolean>;
    onLoginSuccess: (
      callback: (data: { token: string; teamId?: string }) => void,
    ) => () => void;
    onLoginError: (callback: (data: { error: string }) => void) => () => void;
    onLoginCancelled: (callback: () => void) => () => void;
  };

  // LinkedIn Browser Login (mautrix-linkedin bridge)
  // Returns full headers required by the bridge: cookie_header, x_li_track, x_li_page_instance
  linkedin: {
    startBrowserLogin: () => Promise<{
      success: boolean;
      cookie_header?: string;
      x_li_track?: string;
      x_li_page_instance?: string;
      error?: string;
    }>;
    cancelLogin: () => Promise<void>;
    clearSession: () => Promise<void>;
    hasStoredSession: () => Promise<boolean>;
    onLoginSuccess: (
      callback: (data: {
        cookie_header: string;
        x_li_track?: string;
        x_li_page_instance?: string;
      }) => void,
    ) => () => void;
    onLoginError: (callback: (data: { error: string }) => void) => () => void;
    onLoginCancelled: (callback: () => void) => () => void;
  };

  // Messenger Browser Login (mautrix-meta bridge - Facebook mode)
  messenger: {
    startBrowserLogin: () => Promise<{
      success: boolean;
      c_user?: string;
      xs?: string;
      datr?: string;
      sb?: string;
      error?: string;
    }>;
    cancelLogin: () => Promise<void>;
    clearSession: () => Promise<void>;
    hasStoredSession: () => Promise<boolean>;
    onLoginSuccess: (
      callback: (data: {
        c_user: string;
        xs: string;
        datr?: string;
        sb?: string;
      }) => void,
    ) => () => void;
    onLoginError: (callback: (data: { error: string }) => void) => () => void;
    onLoginCancelled: (callback: () => void) => () => void;
  };

  // Instagram Browser Login (mautrix-meta bridge - Instagram mode)
  instagram: {
    startBrowserLogin: () => Promise<{
      success: boolean;
      sessionid?: string;
      csrftoken?: string;
      mid?: string;
      ig_did?: string;
      ds_user_id?: string;
      error?: string;
    }>;
    cancelLogin: () => Promise<void>;
    clearSession: () => Promise<void>;
    hasStoredSession: () => Promise<boolean>;
    onLoginSuccess: (
      callback: (data: {
        sessionid: string;
        csrftoken?: string;
        mid?: string;
        ig_did?: string;
        ds_user_id?: string;
      }) => void,
    ) => () => void;
    onLoginError: (callback: (data: { error: string }) => void) => () => void;
    onLoginCancelled: (callback: () => void) => () => void;
  };

  // FaceTime
  facetime: {
    isAvailable: () => Promise<boolean>;
    createLink: () => Promise<{
      success: boolean;
      link?: string;
      error?: string;
    }>;
    checkPermissions: () => Promise<{
      camera: boolean;
      microphone: boolean;
      automation: boolean;
    }>;
    requestPermission: () => Promise<boolean>;
    startCall: (
      recipient: string,
      video?: boolean,
    ) => Promise<{ success: boolean; error?: string }>;
    getPermissionInstructions: () => Promise<string[]>;
    startCallMonitoring: () => Promise<{ success: boolean }>;
    stopCallMonitoring: () => Promise<{ success: boolean }>;
    getActiveCalls: () => Promise<
      Array<{
        caller: string;
        callId: string;
        isVideo: boolean;
        link?: string;
        timestamp: number;
      }>
    >;
    acceptCall: (
      callId: string,
    ) => Promise<{ success: boolean; error?: string }>;
    declineCall: (
      callId: string,
    ) => Promise<{ success: boolean; error?: string }>;
    onCallEvent: (
      callback: (event: {
        type: "incoming" | "accepted" | "declined" | "ended" | "missed";
        call: {
          caller: string;
          callId: string;
          isVideo: boolean;
          link?: string;
          timestamp: number;
        };
      }) => void,
    ) => () => void;
  };

  // Quick Compose
  quickCompose: {
    show: () => Promise<boolean>;
    onOpen: (callback: () => void) => () => void;
  };

  // Window Management (Multi-Window Mode - Business+ tier)
  windows: {
    openConversation: (
      conversationId: string,
      title: string,
    ) => Promise<{
      success: boolean;
      windowId?: number;
      conversationId?: string;
      error?: string;
    }>;
    closeConversation: (conversationId: string) => Promise<{
      success: boolean;
      error?: string;
    }>;
    focusConversation: (conversationId: string) => Promise<{
      success: boolean;
      error?: string;
    }>;
    listOpen: () => Promise<
      Array<{
        conversationId: string;
        title: string;
        createdAt: number;
      }>
    >;
    isOpen: (conversationId: string) => Promise<boolean>;
    closeAllConversations: () => Promise<{
      success: boolean;
      error?: string;
    }>;
    getCount: () => Promise<number>;
  };

  // Utilities
  removeAllListeners: (channel: string) => void;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}
