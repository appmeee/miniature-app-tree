import {
  app,
  BrowserWindow,
  ipcMain,
  Tray,
  Menu,
  nativeImage,
  shell,
  session,
  globalShortcut,
} from "electron";
import { join } from "path";
import Store from "electron-store";
import { windowBackgroundColor } from "./services/window-background";
import {
  getMatrixService,
  MatrixService,
} from "./services/matrix/matrix-service";
import {
  getBridgeManager,
  BridgeManager,
  BridgeType,
} from "./services/matrix/bridge-manager";
import {
  getIMessageBridge,
  IMessageBridge,
} from "./services/matrix/imessage-bridge";
import { getEncryptionService } from "./services/matrix/encryption-service";
import {
  getDiscordLoginService,
  DiscordLoginService,
} from "./services/discord-login";
import {
  getDiscordVoiceService,
  DiscordVoiceService,
} from "./services/discord-voice";
import {
  getSlackLoginService,
  SlackLoginService,
} from "./services/slack-login";
import {
  getLinkedInLoginService,
  LinkedInLoginService,
} from "./services/linkedin-login";
import {
  getMessengerLoginService,
  MessengerLoginService,
} from "./services/messenger-login";
import {
  getInstagramLoginService,
  InstagramLoginService,
} from "./services/instagram-login";
import {
  getMautrixImessageService,
  MautrixImessageService,
} from "./services/matrix/mautrix-imessage-service";
import {
  getNotificationService,
  NotificationService,
} from "./services/notification-service";
import {
  getFaceTimeService,
  FaceTimeService,
} from "./services/facetime-service";
import { getWindowManager, WindowManager } from "./services/window-manager";

// Increase memory limit for V8
app.commandLine.appendSwitch("js-flags", "--max-old-space-size=4096");

// Initialize electron store for settings
const store = new Store();

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;

// Services
let matrixService: MatrixService | null = null;
let bridgeManager: BridgeManager | null = null;
let imessageBridge: IMessageBridge | null = null;
let discordLoginService: DiscordLoginService | null = null;
let discordVoiceService: DiscordVoiceService | null = null;
let slackLoginService: SlackLoginService | null = null;
let linkedInLoginService: LinkedInLoginService | null = null;
let messengerLoginService: MessengerLoginService | null = null;
let instagramLoginService: InstagramLoginService | null = null;
let mautrixImessageService: MautrixImessageService | null = null;
let notificationService: NotificationService | null = null;
let faceTimeService: FaceTimeService | null = null;
let windowManager: WindowManager | null = null;

// Security: Enable sandbox for all renderers
app.enableSandbox();

// Configuration
const isDev = process.env.NODE_ENV !== "production";
// Production connects to www.appmeee.com (Vercel redirects non-www to www)
// Development connects to local dev server
// Can be overridden with APP_URL environment variable for staging/custom deployments
const PRODUCTION_URL = "https://www.appmeee.com";
const DEV_URL = "https://local.appmeee.com:3000";
let webAppUrl: string =
  process.env.APP_URL || (isDev ? DEV_URL : PRODUCTION_URL);

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 768,
    show: false,
    webPreferences: {
      preload: join(__dirname, "../preload/index.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: !isDev,
    },
    // Custom macOS title bar style with traffic lights inset
    titleBarStyle: "hiddenInset",
    trafficLightPosition: { x: 20, y: 20 },
    movable: true,
    backgroundColor: windowBackgroundColor(),
    icon: join(__dirname, "../../assets/icon.png"),
  });

  // Register DevTools shortcut (Cmd+Shift+I like Discord)
  // This works even in production builds
  mainWindow.webContents.on("before-input-event", (event, input) => {
    // Cmd+Shift+I (macOS) or Ctrl+Shift+I (Windows/Linux)
    if (
      input.type === "keyDown" &&
      input.shift &&
      (input.meta || input.control) &&
      input.key.toLowerCase() === "i"
    ) {
      mainWindow?.webContents.toggleDevTools();
      event.preventDefault();
    }
    // Also support Cmd+Option+I (macOS style like Safari)
    if (
      input.type === "keyDown" &&
      input.alt &&
      input.meta &&
      input.key.toLowerCase() === "i"
    ) {
      mainWindow?.webContents.toggleDevTools();
      event.preventDefault();
    }
  });

  // Load the web app - page.tsx will detect Electron and show desktop landing
  if (isDev) {
    mainWindow.loadURL(webAppUrl);
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadURL(webAppUrl);
  }

  mainWindow.on("ready-to-show", () => {
    mainWindow?.show();

    // Inject CSS for window dragging on macOS with hiddenInset titleBarStyle
    // This creates a draggable region at the top of the window
    if (process.platform === "darwin") {
      mainWindow?.webContents.insertCSS(`
        /* Draggable title bar region for macOS */
        body::before {
          content: '';
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          height: 38px;
          -webkit-app-region: drag;
          z-index: 9999;
          pointer-events: none;
        }
        /* Make buttons and interactive elements in the title bar area clickable */
        button, a, input, select, [role="button"], [onclick] {
          -webkit-app-region: no-drag;
        }
      `);
    }
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  // Handle window controls for macOS
  mainWindow.on("enter-full-screen", () => {
    mainWindow?.webContents.send("fullscreen-changed", true);
  });

  mainWindow.on("leave-full-screen", () => {
    mainWindow?.webContents.send("fullscreen-changed", false);
  });
}

function createTray() {
  const iconPath =
    process.platform === "darwin"
      ? join(__dirname, "../../assets/trayIconTemplate.png")
      : join(__dirname, "../../assets/icon.png");

  const icon = nativeImage.createFromPath(iconPath);

  if (process.platform === "darwin") {
    icon.setTemplateImage(true);
  }

  tray = new Tray(icon);

  const contextMenu = Menu.buildFromTemplate([
    {
      label: "Show AppMeee",
      click: () => {
        mainWindow?.show();
        if (process.platform === "darwin" && app.dock) {
          app.dock.show();
        }
      },
    },
    {
      label: "Messages",
      click: () => {
        mainWindow?.show();
        mainWindow?.webContents.send("navigate", "/");
      },
    },
    {
      label: "Integrations",
      click: () => {
        mainWindow?.show();
        mainWindow?.webContents.send("navigate", "/integrations");
      },
    },
    {
      label: "Settings",
      click: () => {
        mainWindow?.show();
        mainWindow?.webContents.send("navigate", "/settings");
      },
    },
    { type: "separator" },
    {
      label: "Quit AppMeee",
      click: () => app.quit(),
    },
  ]);

  tray.setToolTip("AppMeee - Unified Messaging");
  tray.setContextMenu(contextMenu);

  // Show window on tray click
  tray.on("click", () => {
    mainWindow?.show();
    if (process.platform === "darwin" && app.dock) {
      app.dock.show();
    }
  });
}

// Initialize Matrix services
async function initializeServices() {
  console.log("Initializing services...");

  // Get service instances
  matrixService = getMatrixService();
  bridgeManager = getBridgeManager();
  imessageBridge = getIMessageBridge();
  notificationService = getNotificationService();
  notificationService.setMainWindow(mainWindow);
  windowManager = getWindowManager();
  windowManager.setMainWindow(mainWindow);
  windowManager.setWebAppUrl(webAppUrl);

  // Set up Matrix service event forwarding
  matrixService.on("message", (message) => {
    mainWindow?.webContents.send("matrix:message", message);
  });

  matrixService.on("message:new", (message) => {
    mainWindow?.webContents.send("matrix:message", message);
  });

  matrixService.on("room:new", (room) => {
    mainWindow?.webContents.send("matrix:room:created", room);
  });

  matrixService.on("connected", () => {
    mainWindow?.webContents.send("matrix:connected");
  });

  matrixService.on("disconnected", () => {
    mainWindow?.webContents.send("matrix:disconnected");
  });

  matrixService.on("sync:ready", () => {
    mainWindow?.webContents.send("matrix:sync:ready");
  });

  // Set up Bridge Manager event forwarding
  bridgeManager.on("bridge:connected", (type) => {
    mainWindow?.webContents.send("bridges:connected", type);
  });

  bridgeManager.on("bridge:disconnected", (type) => {
    mainWindow?.webContents.send("bridges:disconnected", type);
  });

  bridgeManager.on("bridge:error", (data) => {
    mainWindow?.webContents.send("bridges:error", data);
  });

  // QR code events for mautrix bridges
  bridgeManager.on("bridge:qr", (data) => {
    mainWindow?.webContents.send("bridges:qr", data);
  });

  bridgeManager.on("bridge:login_success", (data) => {
    mainWindow?.webContents.send("bridges:login_success", data);
  });

  bridgeManager.on("bridge:login_cancelled", (type) => {
    mainWindow?.webContents.send("bridges:login_cancelled", type);
  });

  bridgeManager.on("bridge:qr_timeout", (type) => {
    mainWindow?.webContents.send("bridges:qr_timeout", type);
  });

  bridgeManager.on("message", (data) => {
    mainWindow?.webContents.send("bridges:message", data);
  });

  // Set up iMessage Bridge event forwarding
  imessageBridge.on("message:bridged", (message) => {
    mainWindow?.webContents.send("imessage:message:bridged", message);
  });

  console.log("Services initialized");
}

// ============================================================
// IPC Handlers - Basic App Functions
// ============================================================

ipcMain.handle("get-app-version", () => {
  return app.getVersion();
});

ipcMain.handle("get-platform", () => {
  return process.platform;
});

ipcMain.handle("minimize-to-tray", () => {
  mainWindow?.hide();
  if (process.platform === "darwin" && app.dock) {
    app.dock.hide();
  }
  return true;
});

ipcMain.handle("toggle-fullscreen", () => {
  if (mainWindow) {
    mainWindow.setFullScreen(!mainWindow.isFullScreen());
  }
});

ipcMain.handle("get-settings", async () => {
  return store.store;
});

ipcMain.handle("update-settings", async (_, settings) => {
  Object.keys(settings).forEach((key) => {
    store.set(key, settings[key]);
  });
  return true;
});

ipcMain.handle("navigate-to", async (_, path) => {
  mainWindow?.webContents.send("navigate", path);
});

// ============================================================
// IPC Handlers - Quick Compose
// ============================================================

ipcMain.handle("quick-compose:show", async () => {
  if (!mainWindow) return false;

  // Show the main window if it's hidden
  if (!mainWindow.isVisible()) {
    mainWindow.show();
    if (process.platform === "darwin" && app.dock) {
      app.dock.show();
    }
  }

  // Focus the window
  mainWindow.focus();

  // Send event to renderer to open quick compose overlay
  mainWindow.webContents.send("quick-compose:open");
  return true;
});

// Handle OAuth callbacks
ipcMain.handle("oauth-callback", async (_, provider, code) => {
  mainWindow?.webContents.send("oauth-callback", { provider, code });
});

// ============================================================
// IPC Handlers - Notifications
// ============================================================

ipcMain.handle("notification:isSupported", async () => {
  if (!notificationService) {
    notificationService = getNotificationService();
    if (mainWindow) {
      notificationService.setMainWindow(mainWindow);
    }
  }
  const supported = notificationService.isSupported();
  console.log("[IPC notification:isSupported] Result:", supported);
  return supported;
});

ipcMain.handle("notification:show", async (_, options) => {
  if (!notificationService) {
    notificationService = getNotificationService();
    notificationService.setMainWindow(mainWindow);
  }
  const notification = notificationService.show(options);
  return notification !== null;
});

ipcMain.handle("notification:showMessage", async (_, params) => {
  if (!notificationService) {
    notificationService = getNotificationService();
    notificationService.setMainWindow(mainWindow);
  }
  const notification = notificationService.showMessageNotification(params);
  return notification !== null;
});

ipcMain.handle("notification:getPreferences", async () => {
  if (!notificationService) {
    notificationService = getNotificationService();
  }
  return notificationService.getPreferences();
});

ipcMain.handle("notification:setPreferences", async (_, updates) => {
  if (!notificationService) {
    notificationService = getNotificationService();
  }
  notificationService.setPreferences(updates);
  return true;
});

ipcMain.handle(
  "notification:setChannelEnabled",
  async (_, channelType, enabled) => {
    if (!notificationService) {
      notificationService = getNotificationService();
    }
    notificationService.setChannelEnabled(channelType, enabled);
    return true;
  },
);

ipcMain.handle("notification:setBadgeCount", async (_, count) => {
  if (!notificationService) {
    notificationService = getNotificationService();
  }
  notificationService.setBadgeCount(count);
  return true;
});

ipcMain.handle("notification:incrementBadge", async () => {
  if (!notificationService) {
    notificationService = getNotificationService();
  }
  notificationService.incrementBadge();
  return notificationService.getBadgeCount();
});

ipcMain.handle("notification:clearBadge", async () => {
  if (!notificationService) {
    notificationService = getNotificationService();
  }
  notificationService.clearBadge();
  return true;
});

ipcMain.handle("notification:getBadgeCount", async () => {
  return notificationService?.getBadgeCount() ?? 0;
});

ipcMain.handle("notification:resetPreferences", async () => {
  if (!notificationService) {
    notificationService = getNotificationService();
  }
  notificationService.resetPreferences();
  return true;
});

// ============================================================
// IPC Handlers - Matrix Service
// ============================================================

ipcMain.handle("matrix:initialize", async (_, config) => {
  if (!matrixService) {
    matrixService = getMatrixService();
  }
  await matrixService.initialize(config);
});

ipcMain.handle("matrix:isConnected", async () => {
  return matrixService?.isConnected() ?? false;
});

ipcMain.handle("matrix:getUserId", async () => {
  return matrixService?.getUserId() ?? null;
});

ipcMain.handle("matrix:getRooms", async () => {
  return matrixService?.getRooms() ?? [];
});

ipcMain.handle("matrix:createRoom", async (_, options) => {
  if (!matrixService) throw new Error("Matrix service not initialized");
  return matrixService.createRoom(options);
});

ipcMain.handle("matrix:joinRoom", async (_, roomIdOrAlias) => {
  if (!matrixService) throw new Error("Matrix service not initialized");
  return matrixService.joinRoom(roomIdOrAlias);
});

ipcMain.handle("matrix:leaveRoom", async (_, roomId) => {
  if (!matrixService) throw new Error("Matrix service not initialized");
  return matrixService.leaveRoom(roomId);
});

ipcMain.handle("matrix:getMessages", async (_, roomId, limit) => {
  if (!matrixService) throw new Error("Matrix service not initialized");
  return matrixService.getMessages(roomId, limit);
});

ipcMain.handle("matrix:sendMessage", async (_, roomId, message, options) => {
  if (!matrixService) throw new Error("Matrix service not initialized");
  return matrixService.sendMessage(roomId, message, options);
});

ipcMain.handle("matrix:isRoomEncrypted", async (_, roomId) => {
  return matrixService?.isRoomEncrypted(roomId) ?? false;
});

ipcMain.handle("matrix:enableRoomEncryption", async (_, roomId) => {
  if (!matrixService) throw new Error("Matrix service not initialized");
  return matrixService.enableRoomEncryption(roomId);
});

ipcMain.handle("matrix:stop", async () => {
  await matrixService?.stop();
});

// ============================================================
// IPC Handlers - Bridge Manager
// ============================================================

ipcMain.handle("bridges:initialize", async (_, matrixConfig) => {
  if (!bridgeManager) {
    bridgeManager = getBridgeManager();
  }
  bridgeManager.setMatrixConfig(matrixConfig);
  await bridgeManager.initialize(matrixConfig);
});

ipcMain.handle("bridges:getAllStatuses", async () => {
  return bridgeManager?.getAllBridgeStatuses() ?? [];
});

ipcMain.handle("bridges:getStatus", async (_, type: BridgeType) => {
  return bridgeManager?.getBridgeStatus(type);
});

ipcMain.handle("bridges:enable", async (_, type: BridgeType, credentials) => {
  if (!bridgeManager) throw new Error("Bridge manager not initialized");
  await bridgeManager.enableBridge(type, credentials);
});

ipcMain.handle("bridges:disable", async (_, type: BridgeType) => {
  if (!bridgeManager) throw new Error("Bridge manager not initialized");
  await bridgeManager.disableBridge(type);
});

ipcMain.handle("bridges:getEnabled", async () => {
  return bridgeManager?.getEnabledBridges() ?? [];
});

ipcMain.handle(
  "bridges:sendMessage",
  async (_, bridgeType: BridgeType, recipient, content) => {
    if (!bridgeManager) throw new Error("Bridge manager not initialized");
    return bridgeManager.sendMessage(bridgeType, recipient, content);
  },
);

ipcMain.handle("bridges:stopAll", async () => {
  await bridgeManager?.stopAll();
});

ipcMain.handle("bridges:startQRLogin", async (_, type: BridgeType) => {
  if (!bridgeManager) throw new Error("Bridge manager not initialized");
  await bridgeManager.startQRLogin(type);
});

ipcMain.handle("bridges:cancelQRLogin", async (_, type: BridgeType) => {
  if (!bridgeManager) throw new Error("Bridge manager not initialized");
  await bridgeManager.cancelQRLogin(type);
});

ipcMain.handle("bridges:logout", async (_, type: BridgeType) => {
  if (!bridgeManager) throw new Error("Bridge manager not initialized");
  await bridgeManager.logoutBridge(type);
});

// ============================================================
// IPC Handlers - iMessage Bridge
// ============================================================

ipcMain.handle("imessage:isAvailable", async () => {
  return process.platform === "darwin";
});

ipcMain.handle("imessage:getStatus", async () => {
  return (
    imessageBridge?.getStatus() ?? {
      initialized: false,
      matrixConnected: false,
      imessageConnected: false,
      bridgedRooms: 0,
      pendingMessages: 0,
    }
  );
});

ipcMain.handle("imessage:initialize", async () => {
  if (!imessageBridge) {
    imessageBridge = getIMessageBridge();
  }
  // Get Matrix config from store
  const matrixConfig = store.get("matrixConfig") as
    | {
        homeserverUrl: string;
        accessToken: string;
        userId: string;
      }
    | undefined;

  if (!matrixConfig) {
    throw new Error(
      "Matrix configuration not found. Please configure Matrix first.",
    );
  }

  await imessageBridge.initialize({
    matrixHomeserver: matrixConfig.homeserverUrl,
    matrixAccessToken: matrixConfig.accessToken,
    matrixUserId: matrixConfig.userId,
  });
});

ipcMain.handle("imessage:sendMessage", async (_, recipient, text) => {
  if (!imessageBridge) throw new Error("iMessage bridge not initialized");
  return imessageBridge.sendImessage(recipient, text);
});

ipcMain.handle("imessage:getRoomForContact", async (_, contact) => {
  if (!imessageBridge) throw new Error("iMessage bridge not initialized");
  return imessageBridge.getOrCreateRoomForContact(contact);
});

ipcMain.handle("imessage:getBridgedRooms", async () => {
  return imessageBridge?.getBridgedRooms() ?? [];
});

ipcMain.handle("imessage:stop", async () => {
  await imessageBridge?.stop();
});

// ============================================================
// IPC Handlers - Mautrix iMessage Bridge (Native macOS)
// ============================================================

ipcMain.handle("mautrix-imessage:isAvailable", async () => {
  // Only available on macOS
  if (process.platform !== "darwin") {
    return { available: false, reason: "iMessage is only available on macOS" };
  }

  mautrixImessageService = getMautrixImessageService();
  const binaryAvailable = mautrixImessageService.isBinaryAvailable();
  const hasFDA = await mautrixImessageService.checkFullDiskAccess();

  return {
    available: binaryAvailable,
    hasBinary: binaryAvailable,
    hasFullDiskAccess: hasFDA,
    reason: !binaryAvailable
      ? "mautrix-imessage binary not found"
      : !hasFDA
        ? "Full Disk Access permission required"
        : undefined,
  };
});

ipcMain.handle(
  "mautrix-imessage:initialize",
  async (
    _,
    config: { homeserverUrl: string; userId: string; accessToken: string },
  ) => {
    if (process.platform !== "darwin") {
      throw new Error("iMessage is only available on macOS");
    }

    if (!config?.homeserverUrl || !config?.userId) {
      throw new Error(
        "Matrix configuration required. Please ensure you are logged into Matrix.",
      );
    }

    mautrixImessageService = getMautrixImessageService();

    // Set up event forwarding to renderer
    mautrixImessageService.on("started", (data) => {
      mainWindow?.webContents.send("mautrix-imessage:started", data);
    });

    mautrixImessageService.on("stopped", (data) => {
      mainWindow?.webContents.send("mautrix-imessage:stopped", data);
    });

    mautrixImessageService.on("connected", () => {
      mainWindow?.webContents.send("mautrix-imessage:connected");
    });

    mautrixImessageService.on("error", (error) => {
      mainWindow?.webContents.send("mautrix-imessage:error", {
        error: error.message,
      });
    });

    mautrixImessageService.on("error:permission", (data) => {
      mainWindow?.webContents.send(
        "mautrix-imessage:permission-required",
        data,
      );
    });

    mautrixImessageService.on("permission:contacts-required", (data) => {
      mainWindow?.webContents.send(
        "mautrix-imessage:contacts-permission-required",
        data,
      );
    });

    mautrixImessageService.on("sync:complete", () => {
      mainWindow?.webContents.send("mautrix-imessage:sync-complete");
    });

    // Extract server name from userId (e.g., @user:server.com -> server.com)
    const serverName = config.userId.split(":")[1] || "appmeee.local";

    await mautrixImessageService.initialize({
      homeserverUrl: config.homeserverUrl,
      matrixUserId: config.userId,
      serverName,
    });
  },
);

ipcMain.handle("mautrix-imessage:getStatus", async () => {
  return (
    mautrixImessageService?.getStatus() ?? {
      running: false,
      connected: false,
    }
  );
});

ipcMain.handle("mautrix-imessage:start", async () => {
  if (!mautrixImessageService) {
    throw new Error("Mautrix iMessage service not initialized");
  }
  await mautrixImessageService.start();
});

ipcMain.handle("mautrix-imessage:stop", async () => {
  await mautrixImessageService?.stop();
});

ipcMain.handle("mautrix-imessage:checkFullDiskAccess", async () => {
  mautrixImessageService = getMautrixImessageService();
  return mautrixImessageService.checkFullDiskAccess();
});

ipcMain.handle("mautrix-imessage:getFullDiskAccessInstructions", async () => {
  mautrixImessageService = getMautrixImessageService();
  return mautrixImessageService.getFullDiskAccessInstructions();
});

// ============================================================
// IPC Handlers - Encryption Service
// ============================================================

ipcMain.handle("encryption:getStatus", async () => {
  const encryptionService = getEncryptionService();
  return encryptionService.getStatus();
});

ipcMain.handle("encryption:createKeyBackup", async () => {
  const encryptionService = getEncryptionService();
  return encryptionService.createKeyBackup();
});

ipcMain.handle("encryption:exportRoomKeys", async (_, password) => {
  const encryptionService = getEncryptionService();
  return encryptionService.exportRoomKeys(password);
});

ipcMain.handle(
  "encryption:importRoomKeys",
  async (_, encryptedKeys, password) => {
    const encryptionService = getEncryptionService();
    return encryptionService.importRoomKeys(encryptedKeys, password);
  },
);

ipcMain.handle("encryption:getUserDevices", async (_, userId) => {
  const encryptionService = getEncryptionService();
  return encryptionService.getUserDevices(userId);
});

ipcMain.handle("encryption:verifyDevice", async (_, userId, deviceId) => {
  const encryptionService = getEncryptionService();
  return encryptionService.verifyDevice(userId, deviceId);
});

ipcMain.handle("encryption:bootstrapCrossSigning", async () => {
  const encryptionService = getEncryptionService();
  return encryptionService.bootstrapCrossSigning();
});

ipcMain.handle("encryption:isCrossSigningReady", async () => {
  const encryptionService = getEncryptionService();
  return encryptionService.isCrossSigningReady();
});

ipcMain.handle("encryption:getDetailedStatus", async () => {
  const encryptionService = getEncryptionService();
  return encryptionService.getDetailedStatus();
});

// ============================================================
// IPC Handlers - Discord Browser Login
// ============================================================

ipcMain.handle("discord:startBrowserLogin", async () => {
  discordLoginService = getDiscordLoginService();

  // Set up event forwarding to renderer
  discordLoginService.on("login-success", (token) => {
    mainWindow?.webContents.send("discord:login-success", { token });
  });

  discordLoginService.on("login-error", (error) => {
    mainWindow?.webContents.send("discord:login-error", { error });
  });

  discordLoginService.on("login-cancelled", () => {
    mainWindow?.webContents.send("discord:login-cancelled");
  });

  const result = await discordLoginService.startBrowserLogin();

  // If successful, send token to the mautrix-discord bridge
  if (result.success && result.token && bridgeManager) {
    try {
      console.log("[Discord] Login successful, sending token to bridge...");
      const discordBridge = bridgeManager.getMautrixClient("discord") as {
        loginWithToken?: (token: string) => Promise<void>;
      };
      if (discordBridge?.loginWithToken) {
        await discordBridge.loginWithToken(result.token);
        console.log("[Discord] Token sent to bridge successfully");
      } else {
        console.warn(
          "[Discord] Discord bridge not available or does not support token login",
        );
      }
    } catch (err) {
      console.error("[Discord] Failed to send token to bridge:", err);
      return {
        success: false,
        error: `Login succeeded but failed to connect to bridge: ${err instanceof Error ? err.message : "Unknown error"}`,
      };
    }
  }

  return result;
});

ipcMain.handle("discord:cancelLogin", async () => {
  discordLoginService?.cancel();
});

ipcMain.handle("discord:clearSession", async () => {
  await discordLoginService?.clearSession();
});

ipcMain.handle("discord:hasStoredSession", async () => {
  if (!discordLoginService) {
    discordLoginService = getDiscordLoginService();
  }
  return discordLoginService.hasStoredSession();
});

// ============================================================
// IPC Handlers - Discord Voice (Deep Links)
// ============================================================

ipcMain.handle(
  "discord:joinVoiceChannel",
  async (_, guildId: string, channelId: string) => {
    if (!discordVoiceService) {
      discordVoiceService = getDiscordVoiceService();
    }
    return discordVoiceService.joinVoiceChannel(guildId, channelId);
  },
);

ipcMain.handle("discord:openGuild", async (_, guildId: string) => {
  if (!discordVoiceService) {
    discordVoiceService = getDiscordVoiceService();
  }
  return discordVoiceService.openGuild(guildId);
});

ipcMain.handle("discord:openDMs", async () => {
  if (!discordVoiceService) {
    discordVoiceService = getDiscordVoiceService();
  }
  return discordVoiceService.openDMs();
});

ipcMain.handle(
  "discord:getChannelUrl",
  async (_, guildId: string, channelId: string, useAppProtocol?: boolean) => {
    if (!discordVoiceService) {
      discordVoiceService = getDiscordVoiceService();
    }
    return discordVoiceService.getChannelUrl(
      guildId,
      channelId,
      useAppProtocol,
    );
  },
);

// ============================================================
// IPC Handlers - Slack Browser Login
// ============================================================

ipcMain.handle("slack:startBrowserLogin", async () => {
  slackLoginService = getSlackLoginService();

  // Set up event forwarding to renderer
  slackLoginService.on("login-success", (token, teamId) => {
    mainWindow?.webContents.send("slack:login-success", { token, teamId });
  });

  slackLoginService.on("login-error", (error) => {
    mainWindow?.webContents.send("slack:login-error", { error });
  });

  slackLoginService.on("login-cancelled", () => {
    mainWindow?.webContents.send("slack:login-cancelled");
  });

  const result = await slackLoginService.startBrowserLogin();

  // If successful, send token to the mautrix-slack bridge
  if (result.success && result.token && bridgeManager) {
    try {
      console.log("[Slack] Login successful, sending token to bridge...");
      const slackBridge = bridgeManager.getMautrixClient("slack") as {
        loginWithToken?: (token: string) => Promise<void>;
      };
      if (slackBridge?.loginWithToken) {
        await slackBridge.loginWithToken(result.token);
        console.log("[Slack] Token sent to bridge successfully");
      } else {
        console.warn(
          "[Slack] Slack bridge not available or does not support token login",
        );
      }
    } catch (err) {
      console.error("[Slack] Failed to send token to bridge:", err);
      return {
        success: false,
        error: `Login succeeded but failed to connect to bridge: ${err instanceof Error ? err.message : "Unknown error"}`,
      };
    }
  }

  return result;
});

ipcMain.handle("slack:cancelLogin", async () => {
  slackLoginService?.cancel();
});

ipcMain.handle("slack:clearSession", async () => {
  await slackLoginService?.clearSession();
});

ipcMain.handle("slack:hasStoredSession", async () => {
  if (!slackLoginService) {
    slackLoginService = getSlackLoginService();
  }
  return slackLoginService.hasStoredSession();
});

// ============================================================
// IPC Handlers - LinkedIn Browser Login
// ============================================================

ipcMain.handle("linkedin:startBrowserLogin", async () => {
  linkedInLoginService = getLinkedInLoginService();

  // Set up event forwarding to renderer
  linkedInLoginService.on(
    "login-success",
    (cookie_header, x_li_track, x_li_page_instance) => {
      mainWindow?.webContents.send("linkedin:login-success", {
        cookie_header,
        x_li_track,
        x_li_page_instance,
      });
    },
  );

  linkedInLoginService.on("login-error", (error) => {
    mainWindow?.webContents.send("linkedin:login-error", { error });
  });

  linkedInLoginService.on("login-cancelled", () => {
    mainWindow?.webContents.send("linkedin:login-cancelled");
  });

  const result = await linkedInLoginService.startBrowserLogin();

  // Return the result - the renderer will handle sending to bridge
  // (credentials are passed directly, never stored)
  return result;
});

ipcMain.handle("linkedin:cancelLogin", async () => {
  linkedInLoginService?.cancel();
});

ipcMain.handle("linkedin:clearSession", async () => {
  await linkedInLoginService?.clearSession();
});

ipcMain.handle("linkedin:hasStoredSession", async () => {
  if (!linkedInLoginService) {
    linkedInLoginService = getLinkedInLoginService();
  }
  return linkedInLoginService.hasStoredSession();
});

// ============================================================
// IPC Handlers - Facebook Messenger (mautrix-meta bridge)
// ============================================================

ipcMain.handle("messenger:startBrowserLogin", async () => {
  messengerLoginService = getMessengerLoginService();

  messengerLoginService.on(
    "login-success",
    (c_user, xs, datr, sb) => {
      mainWindow?.webContents.send("messenger:login-success", {
        c_user,
        xs,
        datr,
        sb,
      });
    },
  );

  messengerLoginService.on("login-error", (error) => {
    mainWindow?.webContents.send("messenger:login-error", { error });
  });

  messengerLoginService.on("login-cancelled", () => {
    mainWindow?.webContents.send("messenger:login-cancelled");
  });

  const result = await messengerLoginService.startBrowserLogin();
  return result;
});

ipcMain.handle("messenger:cancelLogin", async () => {
  messengerLoginService?.cancel();
});

ipcMain.handle("messenger:clearSession", async () => {
  await messengerLoginService?.clearSession();
});

ipcMain.handle("messenger:hasStoredSession", async () => {
  if (!messengerLoginService) {
    messengerLoginService = getMessengerLoginService();
  }
  return messengerLoginService.hasStoredSession();
});

// ============================================================
// IPC Handlers - Instagram (mautrix-meta bridge)
// ============================================================

ipcMain.handle("instagram:startBrowserLogin", async () => {
  instagramLoginService = getInstagramLoginService();

  instagramLoginService.on(
    "login-success",
    (sessionid, csrftoken, mid, ig_did, ds_user_id) => {
      mainWindow?.webContents.send("instagram:login-success", {
        sessionid,
        csrftoken,
        mid,
        ig_did,
        ds_user_id,
      });
    },
  );

  instagramLoginService.on("login-error", (error) => {
    mainWindow?.webContents.send("instagram:login-error", { error });
  });

  instagramLoginService.on("login-cancelled", () => {
    mainWindow?.webContents.send("instagram:login-cancelled");
  });

  const result = await instagramLoginService.startBrowserLogin();
  return result;
});

ipcMain.handle("instagram:cancelLogin", async () => {
  instagramLoginService?.cancel();
});

ipcMain.handle("instagram:clearSession", async () => {
  await instagramLoginService?.clearSession();
});

ipcMain.handle("instagram:hasStoredSession", async () => {
  if (!instagramLoginService) {
    instagramLoginService = getInstagramLoginService();
  }
  return instagramLoginService.hasStoredSession();
});

// ============================================================
// IPC Handlers - FaceTime
// ============================================================

ipcMain.handle("facetime:isAvailable", async () => {
  return process.platform === "darwin";
});

ipcMain.handle("facetime:createLink", async () => {
  if (!faceTimeService) {
    faceTimeService = getFaceTimeService();
  }
  return faceTimeService.createLink();
});

ipcMain.handle("facetime:checkPermissions", async () => {
  if (!faceTimeService) {
    faceTimeService = getFaceTimeService();
  }
  return faceTimeService.checkPermissions();
});

ipcMain.handle("facetime:requestPermission", async () => {
  if (!faceTimeService) {
    faceTimeService = getFaceTimeService();
  }
  return faceTimeService.requestAutomationPermission();
});

ipcMain.handle(
  "facetime:startCall",
  async (_, recipient: string, video?: boolean) => {
    if (!faceTimeService) {
      faceTimeService = getFaceTimeService();
    }
    return faceTimeService.startCall(recipient, video);
  },
);

ipcMain.handle("facetime:getPermissionInstructions", async () => {
  if (!faceTimeService) {
    faceTimeService = getFaceTimeService();
  }
  return faceTimeService.getPermissionInstructions();
});

ipcMain.handle("facetime:startCallMonitoring", async () => {
  if (!faceTimeService) {
    faceTimeService = getFaceTimeService();
  }

  // Set up event forwarding to renderer
  faceTimeService.removeAllListeners("call");
  faceTimeService.on("call", (event) => {
    mainWindow?.webContents.send("facetime:callEvent", event);
  });

  faceTimeService.startCallMonitoring();
  return { success: true };
});

ipcMain.handle("facetime:stopCallMonitoring", async () => {
  if (faceTimeService) {
    faceTimeService.stopCallMonitoring();
  }
  return { success: true };
});

ipcMain.handle("facetime:getActiveCalls", async () => {
  if (!faceTimeService) {
    return [];
  }
  return faceTimeService.getActiveCalls();
});

ipcMain.handle("facetime:acceptCall", async (_, callId: string) => {
  if (!faceTimeService) {
    return { success: false, error: "FaceTime service not initialized" };
  }
  return faceTimeService.acceptCall(callId);
});

ipcMain.handle("facetime:declineCall", async (_, callId: string) => {
  if (!faceTimeService) {
    return { success: false, error: "FaceTime service not initialized" };
  }
  return faceTimeService.declineCall(callId);
});

// ============================================================
// IPC Handlers - Window Management (Multi-Window Mode)
// Business+ tier feature
// ============================================================

ipcMain.handle(
  "window:open-conversation",
  async (_, conversationId: string, title: string) => {
    if (!windowManager) {
      windowManager = getWindowManager();
      windowManager.setMainWindow(mainWindow);
    }

    try {
      const window = windowManager.openConversationWindow(
        conversationId,
        title,
      );
      return {
        success: true,
        windowId: window.id,
        conversationId,
      };
    } catch (error) {
      console.error("[IPC window:open-conversation] Error:", error);
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to open conversation window",
      };
    }
  },
);

ipcMain.handle(
  "window:close-conversation",
  async (_, conversationId: string) => {
    if (!windowManager) {
      return { success: false, error: "Window manager not initialized" };
    }

    const closed = windowManager.closeConversationWindow(conversationId);
    return { success: closed };
  },
);

ipcMain.handle(
  "window:focus-conversation",
  async (_, conversationId: string) => {
    if (!windowManager) {
      return { success: false, error: "Window manager not initialized" };
    }

    const focused = windowManager.focusConversationWindow(conversationId);
    return { success: focused };
  },
);

ipcMain.handle("window:list-open", async () => {
  if (!windowManager) {
    return [];
  }

  return windowManager.getOpenWindows();
});

ipcMain.handle("window:is-open", async (_, conversationId: string) => {
  if (!windowManager) {
    return false;
  }

  return windowManager.isConversationWindowOpen(conversationId);
});

ipcMain.handle("window:close-all-conversations", async () => {
  if (!windowManager) {
    return { success: false, error: "Window manager not initialized" };
  }

  windowManager.closeAllConversationWindows();
  return { success: true };
});

ipcMain.handle("window:get-count", async () => {
  if (!windowManager) {
    return 0;
  }

  return windowManager.getWindowCount();
});

// ============================================================
// App Event Handlers
// ============================================================

app.whenReady().then(async () => {
  console.log("[App] Starting AppMeee Desktop...");

  // URL is already set based on isDev at initialization time
  // Production: ONLY connects to appmeee.com (no fallbacks)
  // Development: connects to local dev server
  console.log(
    `[App] ${isDev ? "Development" : "Production"} mode - connecting to ${webAppUrl}`,
  );

  // Set up Content Security Policy for the main app (default session only)
  // We only apply CSP to our app, not to Discord login windows (they use persist:discord-login partition)
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    // Build CSP based on environment
    const localSources = isDev
      ? "https://localhost:* http://localhost:* https://127.0.0.1:* http://127.0.0.1:* https://local.appmeee.com:*"
      : "";
    // Always include wss://*.appmeee.com for LiveKit, add local WS sources in dev
    const wsSources = `wss://appmeee.com wss://*.appmeee.com${isDev ? " ws://localhost:* wss://localhost:* ws://127.0.0.1:* wss://127.0.0.1:* wss://local.appmeee.com:*" : ""}`;

    callback({
      responseHeaders: {
        ...details.responseHeaders,
        "Content-Security-Policy": [
          `default-src 'self' 'unsafe-inline' 'unsafe-eval' https://appmeee.com https://*.appmeee.com ${localSources}; ` +
            `script-src 'self' 'unsafe-inline' 'unsafe-eval' https://appmeee.com ${localSources} https://js.hcaptcha.com https://newassets.hcaptcha.com https://*.google.com https://*.gstatic.com https://accounts.google.com https://static.cloudflareinsights.com; ` +
            "worker-src 'self' blob: https://newassets.hcaptcha.com; " +
            `connect-src 'self' https://appmeee.com https://*.appmeee.com ${localSources} ${wsSources} https://api.openai.com https://*.supabase.co wss://*.supabase.co https://*.discord.com wss://*.discord.com https://*.discord.gg wss://*.discord.gg https://discord.com wss://discord.com https://*.matrix.org wss://*.matrix.org https://sentry.io wss://sentry.io https://*.sentry.io wss://*.sentry.io https://*.hcaptcha.com https://*.google.com https://*.googleapis.com https://accounts.google.com https://play.google.com; ` +
            `img-src 'self' data: https: ${isDev ? "http://localhost:* http://127.0.0.1:*" : ""} blob:; ` +
            "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://*.hcaptcha.com https://*.google.com https://*.gstatic.com; " +
            "font-src 'self' https://fonts.gstatic.com https://*.google.com; " +
            "frame-src 'self' https://*.hcaptcha.com https://*.google.com https://*.youtube.com https://accounts.google.com;",
        ],
      },
    });
  });

  // Initialize services
  await initializeServices();

  createWindow();
  createTray();

  // Create application menu
  const template: Electron.MenuItemConstructorOptions[] = [
    {
      label: "AppMeee",
      submenu: [
        {
          label: "About AppMeee",
          click: () => {
            mainWindow?.webContents.send("navigate", "/about");
          },
        },
        { type: "separator" },
        {
          label: "Integrations",
          accelerator: "CmdOrCtrl+I",
          click: () => {
            mainWindow?.webContents.send("navigate", "/integrations");
          },
        },
        {
          label: "Preferences...",
          accelerator: "CmdOrCtrl+,",
          click: () => {
            mainWindow?.webContents.send("navigate", "/settings");
          },
        },
        { type: "separator" },
        {
          label: "Quit AppMeee",
          accelerator: "CmdOrCtrl+Q",
          click: () => app.quit(),
        },
      ],
    },
    {
      label: "Edit",
      submenu: [
        { label: "Undo", accelerator: "CmdOrCtrl+Z", role: "undo" },
        { label: "Redo", accelerator: "Shift+CmdOrCtrl+Z", role: "redo" },
        { type: "separator" },
        { label: "Cut", accelerator: "CmdOrCtrl+X", role: "cut" },
        { label: "Copy", accelerator: "CmdOrCtrl+C", role: "copy" },
        { label: "Paste", accelerator: "CmdOrCtrl+V", role: "paste" },
        { label: "Select All", accelerator: "CmdOrCtrl+A", role: "selectAll" },
      ],
    },
    {
      label: "View",
      submenu: [
        {
          label: "Reload",
          accelerator: "CmdOrCtrl+R",
          click: () => mainWindow?.reload(),
        },
        {
          label: "Toggle Developer Tools",
          accelerator: "Alt+CmdOrCtrl+I",
          click: () => mainWindow?.webContents.toggleDevTools(),
        },
        { type: "separator" },
        {
          label: "Toggle Fullscreen",
          accelerator: "F11",
          click: () => mainWindow?.setFullScreen(!mainWindow?.isFullScreen()),
        },
      ],
    },
    {
      label: "Window",
      submenu: [
        { label: "Minimize", accelerator: "CmdOrCtrl+M", role: "minimize" },
        { label: "Close", accelerator: "CmdOrCtrl+W", role: "close" },
      ],
    },
    {
      label: "Help",
      submenu: [
        {
          label: "Documentation",
          click: () => shell.openExternal("https://github.com/appmeee/miniature-app-tree#readme"),
        },
        {
          label: "Report Issue",
          click: () => shell.openExternal("https://github.com/appmeee/miniature-app-tree/issues"),
        },
      ],
    },
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);

  // Set dock icon (macOS)
  if (process.platform === "darwin" && app.dock) {
    const iconPath = join(__dirname, "..", "..", "assets", "icon.png");
    app.dock.setIcon(iconPath);
  }

  // Handle protocol for OAuth callbacks
  app.setAsDefaultProtocolClient("appmeee");

  // Register global shortcut for Quick Compose
  // Cmd+Shift+M on macOS, Control+Shift+M on Windows/Linux
  const quickComposeShortcut =
    process.platform === "darwin"
      ? "CommandOrControl+Shift+M"
      : "Control+Shift+M";

  const registered = globalShortcut.register(quickComposeShortcut, () => {
    console.log("[App] Quick Compose shortcut triggered");

    if (!mainWindow) {
      createWindow();
      return;
    }

    // Show the main window if it's hidden
    if (!mainWindow.isVisible()) {
      mainWindow.show();
      if (process.platform === "darwin" && app.dock) {
        app.dock.show();
      }
    }

    // Focus the window
    mainWindow.focus();

    // Send event to renderer to open quick compose overlay
    mainWindow.webContents.send("quick-compose:open");
  });

  if (!registered) {
    console.warn("[App] Failed to register Quick Compose shortcut");
  } else {
    console.log(
      `[App] Quick Compose shortcut registered: ${quickComposeShortcut}`,
    );
  }
});

// Handle OAuth protocol
app.on("open-url", (_, url) => {
  // Parse OAuth callback URL
  const urlObj = new URL(url);
  if (urlObj.protocol === "appmeee:" && urlObj.hostname === "oauth") {
    const provider = urlObj.searchParams.get("provider");
    const code = urlObj.searchParams.get("code");
    if (provider && code) {
      mainWindow?.webContents.send("oauth-callback", { provider, code });
    }
  }
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("activate", () => {
  if (mainWindow === null) {
    createWindow();
  }
});

// Cleanup on quit
app.on("before-quit", async () => {
  console.log("[App] Cleaning up services...");

  // Unregister all global shortcuts
  globalShortcut.unregisterAll();
  console.log("[App] Global shortcuts unregistered");

  await matrixService?.stop();
  await bridgeManager?.stopAll();
  await imessageBridge?.stop();
  await mautrixImessageService?.stop();
  windowManager?.cleanup();
  console.log("[App] Cleanup complete");
});

// Security: Prevent new window creation
app.on("web-contents-created", (_, contents) => {
  // Domains that should stay within the app (login windows + OAuth/SSO flows)
  // The isAllowedHost check matches exact domain AND subdomains,
  // so "google.com" also allows "accounts.google.com", etc.
  const oauthProviders = [
    // SSO / OAuth providers
    "google.com",
    "microsoft.com",
    "microsoftonline.com",
    "live.com",
    "apple.com",
    "github.com",
    // CAPTCHA services used by login pages
    "hcaptcha.com",
    "recaptcha.net",
    "gstatic.com",
    // Platform login windows
    "discord.com",
    "slack.com",
    "linkedin.com",
    "facebook.com",
    "messenger.com",
    "instagram.com",
    "fbcdn.net",
  ];

  // Helper to safely check if a hostname matches an allowed domain
  // Uses exact match or subdomain match (e.g., "sub.discord.com" matches "discord.com")
  const isAllowedHost = (hostname: string, allowedDomain: string): boolean => {
    return hostname === allowedDomain || hostname.endsWith(`.${allowedDomain}`);
  };

  // Helper to check if URL is from our app
  const isAppUrl = (urlStr: string): boolean => {
    try {
      const url = new URL(urlStr);
      return (
        isAllowedHost(url.hostname, "appmeee.com") ||
        url.hostname === "localhost" ||
        url.hostname === "local.appmeee.com"
      );
    } catch {
      return false;
    }
  };

  // Helper to check if URL is an OAuth provider
  const isOAuthProvider = (urlStr: string): boolean => {
    try {
      const url = new URL(urlStr);
      return oauthProviders.some((provider) =>
        isAllowedHost(url.hostname, provider),
      );
    } catch {
      return false;
    }
  };

  contents.on("will-navigate", (event, navigationUrl) => {
    // Allow data URIs
    if (navigationUrl.startsWith("data:")) {
      return;
    }

    // Allow navigation to our app URLs
    if (isAppUrl(navigationUrl)) {
      // In production, only allow HTTPS for appmeee.com
      try {
        const url = new URL(navigationUrl);
        if (
          !isDev &&
          url.hostname !== "localhost" &&
          url.hostname !== "local.appmeee.com" &&
          url.protocol !== "https:"
        ) {
          event.preventDefault();
          return;
        }
      } catch {
        event.preventDefault();
        return;
      }
      return;
    }

    // In development mode only, also allow localhost variants
    if (isDev) {
      try {
        const url = new URL(navigationUrl);
        if (
          url.hostname === "localhost" ||
          url.hostname === "local.appmeee.com"
        ) {
          return;
        }
      } catch {
        // Invalid URL
      }
    }

    // Allow OAuth provider URLs to stay in-app for authentication flow
    if (isOAuthProvider(navigationUrl)) {
      return;
    }

    // Open other external URLs in default browser
    event.preventDefault();
    shell.openExternal(navigationUrl);
  });

  contents.setWindowOpenHandler(({ url }) => {
    // Allow our app URLs (both www and non-www)
    if (isAppUrl(url)) {
      return { action: "allow" };
    }

    // Allow OAuth providers to open in popup if needed
    if (isOAuthProvider(url)) {
      return { action: "allow" };
    }

    // Open other external links in default browser
    if (url.startsWith("http")) {
      shell.openExternal(url);
    }
    return { action: "deny" };
  });
});

// Handle certificate errors - allow self-signed certs ONLY in development
app.on(
  "certificate-error",
  (event, _webContents, url, _error, _certificate, callback) => {
    if (isDev) {
      // In development, allow self-signed certificates for localhost
      if (
        url.startsWith("https://localhost:") ||
        url.startsWith("https://127.0.0.1:") ||
        url.startsWith("https://local.appmeee.com:")
      ) {
        event.preventDefault();
        callback(true);
        return;
      }
    }
    // In production, always use default behavior (reject invalid certs)
    callback(false);
  },
);
