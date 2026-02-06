// Type definitions for Electron API exposed via preload script
// These are only available when running inside the Electron desktop app

interface ElectronAPI {
  // Check if running in Electron
  isElectron: () => boolean;

  // Discord Browser Login & Voice
  discord: {
    // Login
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
    getRooms: () => Promise<unknown[]>;
    sendMessage: (
      roomId: string,
      message: string,
      options?: unknown,
    ) => Promise<string>;
    stop: () => Promise<void>;
  };

  // Bridges
  bridges: {
    initialize: (matrixConfig: {
      homeserverUrl: string;
      accessToken: string;
      userId: string;
    }) => Promise<void>;
    getAllStatuses: () => Promise<unknown[]>;
    getStatus: (type: string) => Promise<unknown>;
    enableBridge: (
      type: string,
      credentials?: Record<string, string>,
    ) => Promise<void>;
    disableBridge: (type: string) => Promise<void>;
    startQRLogin: (type: string) => Promise<void>;
    cancelQRLogin: (type: string) => Promise<void>;
    logout: (type: string) => Promise<void>;
    onQRCode: (
      callback: (data: {
        type: string;
        qrCode: string;
        timeout: number;
      }) => void,
    ) => () => void;
    onLoginSuccess: (
      callback: (data: {
        type: string;
        phone?: string;
        displayName?: string;
      }) => void,
    ) => () => void;
    stopAll: () => Promise<void>;
  };

  // iMessage
  imessage: {
    isAvailable: () => Promise<boolean>;
    getStatus: () => Promise<unknown>;
    initialize: () => Promise<void>;
    sendMessage: (recipient: string, text: string) => Promise<unknown>;
    stop: () => Promise<void>;
  };

  // Encryption
  encryption: {
    getStatus: () => Promise<unknown>;
    createKeyBackup: () => Promise<unknown>;
    exportRoomKeys: (password: string) => Promise<string>;
    importRoomKeys: (
      encryptedKeys: string,
      password: string,
    ) => Promise<number>;
  };

  // Mautrix iMessage Bridge (native macOS)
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
    }>;
    start: () => Promise<void>;
    stop: () => Promise<void>;
    checkFullDiskAccess: () => Promise<boolean>;
    getFullDiskAccessInstructions: () => Promise<string[]>;
    onConnected: (callback: () => void) => () => void;
    onError: (callback: (data: { error: string }) => void) => () => void;
  };

  // FaceTime (macOS only)
  facetime: {
    isAvailable: () => Promise<boolean>;
    createLink: () => Promise<{
      success: boolean;
      link?: string;
      error?: string;
    }>;
    startCall: (
      recipient: string,
      video?: boolean,
    ) => Promise<{ success: boolean; error?: string }>;
    checkPermissions: () => Promise<{
      camera: boolean;
      microphone: boolean;
      automation: boolean;
    }>;
    requestPermission: () => Promise<boolean>;
    getPermissionInstructions: () => Promise<string[]>;
    startCallMonitoring: () => Promise<{ success: boolean }>;
    stopCallMonitoring: () => Promise<{ success: boolean }>;
    getActiveCalls: () => Promise<FaceTimeCallInfo[]>;
    acceptCall: (
      callId: string,
    ) => Promise<{ success: boolean; error?: string }>;
    declineCall: (
      callId: string,
    ) => Promise<{ success: boolean; error?: string }>;
    onCallEvent: (callback: (event: FaceTimeCallEvent) => void) => () => void;
  };

  // Quick Compose (global hotkey)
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
    listOpen: () => Promise<OpenConversationWindow[]>;
    isOpen: (conversationId: string) => Promise<boolean>;
    closeAllConversations: () => Promise<{
      success: boolean;
      error?: string;
    }>;
    getCount: () => Promise<number>;
  };
}

// Open conversation window info
interface OpenConversationWindow {
  conversationId: string;
  title: string;
  createdAt: number;
}

// FaceTime call types
interface FaceTimeCallInfo {
  caller: string;
  callId: string;
  isVideo: boolean;
  link?: string;
  timestamp: number;
}

interface FaceTimeCallEvent {
  type: "incoming" | "accepted" | "declined" | "ended" | "missed";
  call: FaceTimeCallInfo;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}

export {};
