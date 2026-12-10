"use client";

import { useState, useEffect, useCallback } from "react";

// Bridge status type
type BridgeType =
  | "imessage"
  | "whatsapp"
  | "discord"
  | "slack"
  | "telegram"
  | "signal"
  | "googlemessages"
  | "googlevoice"
  | "linkedin";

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

// Notification types
interface NotificationOptions {
  title: string;
  body: string;
  icon?: string;
  silent?: boolean;
  urgency?: "low" | "normal" | "critical";
}

interface MessageNotificationParams {
  senderName: string;
  message: string;
  conversationId: string;
  channelType: string;
  avatar?: string;
}

interface NotificationPreferences {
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
  doNotDisturb: {
    enabled: boolean;
    startTime: string;
    endTime: string;
  };
}

// ElectronAPI type (mirrors preload script)
interface ElectronAPI {
  getAppVersion: () => Promise<string>;
  getPlatform: () => Promise<string>;
  isElectron: () => boolean;
  minimizeToTray: () => Promise<boolean>;
  toggleFullscreen: () => Promise<void>;
  getSettings: () => Promise<Record<string, unknown>>;
  updateSettings: (settings: Record<string, unknown>) => Promise<boolean>;
  onNavigate: (callback: (path: string) => void) => () => void;
  navigate: (path: string) => Promise<void>;
  onOAuthCallback: (
    callback: (data: { provider: string; code: string }) => void,
  ) => () => void;
  onFullscreenChanged: (
    callback: (isFullscreen: boolean) => void,
  ) => () => void;
  notifications: {
    isSupported: () => Promise<boolean>;
    show: (options: NotificationOptions) => Promise<boolean>;
    showMessage: (params: MessageNotificationParams) => Promise<boolean>;
    getPreferences: () => Promise<NotificationPreferences>;
    setPreferences: (
      updates: Partial<NotificationPreferences>,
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
    // QR code login
    startQRLogin: (type: BridgeType) => Promise<void>;
    cancelQRLogin: (type: BridgeType) => Promise<void>;
    logout: (type: BridgeType) => Promise<void>;
    // QR code events
    onQRCode: (
      callback: (data: {
        type: BridgeType;
        qrCode: string;
        timeout: number;
      }) => void,
    ) => () => void;
    onLoginSuccess: (
      callback: (data: {
        type: BridgeType;
        phone?: string;
        displayName?: string;
      }) => void,
    ) => () => void;
    onLoginCancelled: (callback: (type: BridgeType) => void) => () => void;
    onQRTimeout: (callback: (type: BridgeType) => void) => () => void;
  };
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
  slack: {
    startBrowserLogin: () => Promise<{
      success: boolean;
      token?: string;
      cookie?: string;
      teamId?: string;
      error?: string;
    }>;
    cancelLogin: () => Promise<void>;
    clearSession: () => Promise<void>;
    hasStoredSession: () => Promise<boolean>;
    onLoginSuccess: (
      callback: (data: {
        token: string;
        cookie?: string;
        teamId?: string;
      }) => void,
    ) => () => void;
    onLoginError: (callback: (data: { error: string }) => void) => () => void;
    onLoginCancelled: (callback: () => void) => () => void;
  };
  // Messenger Browser Login (mautrix-meta bridge - Messenger mode)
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
  removeAllListeners: (channel: string) => void;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}

/**
 * Hook to detect if running in Electron and access native APIs
 */
export function useElectron() {
  const [isElectron, setIsElectron] = useState(false);
  const [platform, setPlatform] = useState<string | null>(null);
  const [appVersion, setAppVersion] = useState<string | null>(null);

  useEffect(() => {
    // Check if we're in Electron
    const electronAPI =
      typeof window !== "undefined" ? window.electronAPI : null;

    if (electronAPI?.isElectron?.()) {
      setIsElectron(true);

      // Get platform and version
      electronAPI.getPlatform().then(setPlatform);
      electronAPI.getAppVersion().then(setAppVersion);
    }
  }, []);

  // Get the Electron API (returns null if not in Electron)
  const getAPI = useCallback((): ElectronAPI | null => {
    if (typeof window === "undefined") return null;
    return window.electronAPI ?? null;
  }, []);

  return {
    isElectron,
    platform,
    appVersion,
    api: getAPI(),
  };
}

/**
 * Hook to handle navigation from Electron
 */
export function useElectronNavigation(onNavigate: (path: string) => void) {
  const { api } = useElectron();

  useEffect(() => {
    if (!api) return;

    const cleanup = api.onNavigate(onNavigate);
    return cleanup;
  }, [api, onNavigate]);
}

/**
 * Hook to access Matrix service via Electron
 */
export function useElectronMatrix() {
  const { api, isElectron } = useElectron();
  const [isConnected, setIsConnected] = useState(false);
  const [rooms, setRooms] = useState<MatrixRoom[]>([]);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    if (!api?.matrix) return;

    // Set up event listeners
    const cleanupConnected = api.matrix.onConnected(() => {
      setIsConnected(true);
      // Refresh rooms when connected
      api.matrix.getRooms().then(setRooms);
      api.matrix.getUserId().then(setUserId);
    });

    const cleanupDisconnected = api.matrix.onDisconnected(() => {
      setIsConnected(false);
    });

    const cleanupRoomCreated = api.matrix.onRoomCreated((room) => {
      setRooms((prev) => [...prev, room]);
    });

    // Check initial state
    api.matrix.isConnected().then((connected) => {
      setIsConnected(connected);
      if (connected) {
        api.matrix.getRooms().then(setRooms);
        api.matrix.getUserId().then(setUserId);
      }
    });

    return () => {
      cleanupConnected();
      cleanupDisconnected();
      cleanupRoomCreated();
    };
  }, [api]);

  const initialize = useCallback(
    async (config: {
      homeserverUrl: string;
      accessToken: string;
      userId: string;
      deviceId?: string;
    }) => {
      if (!api?.matrix) throw new Error("Matrix API not available");
      await api.matrix.initialize(config);
    },
    [api],
  );

  const sendMessage = useCallback(
    async (
      roomId: string,
      message: string,
      options?: { formatted?: string; replyTo?: string },
    ) => {
      if (!api?.matrix) throw new Error("Matrix API not available");
      return api.matrix.sendMessage(roomId, message, options);
    },
    [api],
  );

  const createRoom = useCallback(
    async (options: {
      name?: string;
      topic?: string;
      invite?: string[];
      isDirect?: boolean;
      enableEncryption?: boolean;
    }) => {
      if (!api?.matrix) throw new Error("Matrix API not available");
      return api.matrix.createRoom(options);
    },
    [api],
  );

  return {
    isAvailable: isElectron && !!api?.matrix,
    isConnected,
    rooms,
    userId,
    initialize,
    sendMessage,
    createRoom,
    getMessages: api?.matrix?.getMessages,
    joinRoom: api?.matrix?.joinRoom,
    leaveRoom: api?.matrix?.leaveRoom,
    enableRoomEncryption: api?.matrix?.enableRoomEncryption,
    isRoomEncrypted: api?.matrix?.isRoomEncrypted,
    stop: api?.matrix?.stop,
  };
}

/**
 * Hook to access bridge manager via Electron
 */
export function useElectronBridges() {
  const { api, isElectron } = useElectron();
  const [bridgeStatuses, setBridgeStatuses] = useState<BridgeStatus[]>([]);
  const [enabledBridges, setEnabledBridges] = useState<BridgeType[]>([]);

  useEffect(() => {
    if (!api?.bridges) return;

    // Set up event listeners
    const cleanupConnected = api.bridges.onBridgeConnected((type) => {
      setBridgeStatuses((prev) =>
        prev.map((b) => (b.type === type ? { ...b, connected: true } : b)),
      );
    });

    const cleanupDisconnected = api.bridges.onBridgeDisconnected((type) => {
      setBridgeStatuses((prev) =>
        prev.map((b) => (b.type === type ? { ...b, connected: false } : b)),
      );
    });

    const cleanupError = api.bridges.onBridgeError(({ type, error }) => {
      setBridgeStatuses((prev) =>
        prev.map((b) => (b.type === type ? { ...b, error } : b)),
      );
    });

    // Load initial state
    api.bridges.getAllStatuses().then(setBridgeStatuses);
    api.bridges.getEnabledBridges().then(setEnabledBridges);

    return () => {
      cleanupConnected();
      cleanupDisconnected();
      cleanupError();
    };
  }, [api]);

  const enableBridge = useCallback(
    async (type: BridgeType, credentials?: Record<string, string>) => {
      if (!api?.bridges) throw new Error("Bridges API not available");
      await api.bridges.enableBridge(type, credentials);
      setEnabledBridges((prev) => [...prev, type]);
    },
    [api],
  );

  const disableBridge = useCallback(
    async (type: BridgeType) => {
      if (!api?.bridges) throw new Error("Bridges API not available");
      await api.bridges.disableBridge(type);
      setEnabledBridges((prev) => prev.filter((b) => b !== type));
    },
    [api],
  );

  // QR code login functions
  const startQRLogin = useCallback(
    async (type: BridgeType) => {
      if (!api?.bridges?.startQRLogin)
        throw new Error("QR Login API not available");
      await api.bridges.startQRLogin(type);
    },
    [api],
  );

  const cancelQRLogin = useCallback(
    async (type: BridgeType) => {
      if (!api?.bridges?.cancelQRLogin)
        throw new Error("QR Login API not available");
      await api.bridges.cancelQRLogin(type);
    },
    [api],
  );

  const logout = useCallback(
    async (type: BridgeType) => {
      if (!api?.bridges?.logout) throw new Error("Logout API not available");
      await api.bridges.logout(type);
    },
    [api],
  );

  return {
    isAvailable: isElectron && !!api?.bridges,
    bridgeStatuses,
    enabledBridges,
    enableBridge,
    disableBridge,
    sendMessage: api?.bridges?.sendMessage,
    initialize: api?.bridges?.initialize,
    stopAll: api?.bridges?.stopAll,
    // QR code login
    startQRLogin,
    cancelQRLogin,
    logout,
    // QR code event listeners
    onQRCode: api?.bridges?.onQRCode,
    onLoginSuccess: api?.bridges?.onLoginSuccess,
    onLoginCancelled: api?.bridges?.onLoginCancelled,
    onQRTimeout: api?.bridges?.onQRTimeout,
  };
}

/**
 * Hook to access iMessage bridge via Electron (macOS only)
 */
export function useElectronIMessage() {
  const { api, isElectron, platform } = useElectron();
  const [isAvailable, setIsAvailable] = useState(false);
  const [status, setStatus] = useState<{
    initialized: boolean;
    matrixConnected: boolean;
    imessageConnected: boolean;
    bridgedRooms: number;
    pendingMessages: number;
  } | null>(null);

  useEffect(() => {
    if (!api?.imessage || platform !== "darwin") {
      setIsAvailable(false);
      return;
    }

    api.imessage.isAvailable().then(setIsAvailable);
    api.imessage.getStatus().then(setStatus);

    const cleanup = api.imessage.onMessageBridged(() => {
      // Refresh status when message is bridged
      api.imessage.getStatus().then(setStatus);
    });

    return cleanup;
  }, [api, platform]);

  return {
    isAvailable: isElectron && isAvailable,
    status,
    initialize: api?.imessage?.initialize,
    sendMessage: api?.imessage?.sendMessage,
    getRoomForContact: api?.imessage?.getRoomForContact,
    getBridgedRooms: api?.imessage?.getBridgedRooms,
    stop: api?.imessage?.stop,
  };
}

/**
 * Hook to access encryption service via Electron
 */
export function useElectronEncryption() {
  const { api, isElectron } = useElectron();
  const [status, setStatus] = useState<{
    initialized: boolean;
    deviceId: string | null;
    crossSigningReady: boolean;
    backupEnabled: boolean;
  } | null>(null);

  useEffect(() => {
    if (!api?.encryption) return;

    api.encryption.getStatus().then(setStatus);
  }, [api]);

  return {
    isAvailable: isElectron && !!api?.encryption,
    status,
    createKeyBackup: api?.encryption?.createKeyBackup,
    exportRoomKeys: api?.encryption?.exportRoomKeys,
    importRoomKeys: api?.encryption?.importRoomKeys,
    getUserDevices: api?.encryption?.getUserDevices,
    verifyDevice: api?.encryption?.verifyDevice,
  };
}

/**
 * Hook to access notification service via Electron
 */
export function useElectronNotifications() {
  const { api, isElectron } = useElectron();
  const [isSupported, setIsSupported] = useState(false);
  const [preferences, setPreferences] =
    useState<NotificationPreferences | null>(null);
  const [badgeCount, setBadgeCount] = useState(0);

  useEffect(() => {
    if (!api?.notifications) {
      console.log("[useElectronNotifications] No notifications API available");
      return;
    }

    // Check if notifications are supported
    api.notifications
      .isSupported()
      .then((supported) => {
        console.log(
          "[useElectronNotifications] isSupported result:",
          supported,
        );
        setIsSupported(supported);
      })
      .catch((err) => {
        console.error("[useElectronNotifications] isSupported error:", err);
      });
    api.notifications
      .getPreferences()
      .then(setPreferences)
      .catch(console.error);
    api.notifications.getBadgeCount().then(setBadgeCount).catch(console.error);
  }, [api]);

  const showNotification = useCallback(
    async (options: NotificationOptions) => {
      if (!api?.notifications) return false;
      return api.notifications.show(options);
    },
    [api],
  );

  const showMessageNotification = useCallback(
    async (params: MessageNotificationParams) => {
      if (!api?.notifications) return false;
      const result = await api.notifications.showMessage(params);
      // Increment badge when showing message notification
      if (result) {
        const newCount = await api.notifications.incrementBadge();
        setBadgeCount(newCount);
      }
      return result;
    },
    [api],
  );

  const updatePreferences = useCallback(
    async (updates: Partial<NotificationPreferences>) => {
      if (!api?.notifications) return false;
      const result = await api.notifications.setPreferences(updates);
      if (result) {
        const newPrefs = await api.notifications.getPreferences();
        setPreferences(newPrefs);
      }
      return result;
    },
    [api],
  );

  const setChannelEnabled = useCallback(
    async (channelType: string, enabled: boolean) => {
      if (!api?.notifications) return false;
      return api.notifications.setChannelEnabled(channelType, enabled);
    },
    [api],
  );

  const updateBadgeCount = useCallback(
    async (count: number) => {
      if (!api?.notifications) return false;
      const result = await api.notifications.setBadgeCount(count);
      if (result) setBadgeCount(count);
      return result;
    },
    [api],
  );

  const clearBadge = useCallback(async () => {
    if (!api?.notifications) return false;
    const result = await api.notifications.clearBadge();
    if (result) setBadgeCount(0);
    return result;
  }, [api]);

  return {
    isAvailable: isElectron && isSupported,
    isSupported,
    preferences,
    badgeCount,
    showNotification,
    showMessageNotification,
    updatePreferences,
    setChannelEnabled,
    updateBadgeCount,
    clearBadge,
  };
}

// Export types
export type {
  BridgeType,
  BridgeStatus,
  MatrixRoom,
  MatrixMessage,
  ElectronAPI,
  NotificationPreferences,
  NotificationOptions,
  MessageNotificationParams,
};
