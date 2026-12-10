/**
 * Desktop Notification Service
 * Uses Electron's native Notification API and macOS dock badge
 */

import { Notification, app, nativeImage, BrowserWindow } from "electron";
import Store from "electron-store";
import path from "path";
import { existsSync } from "fs";

export interface NotificationOptions {
  title: string;
  body: string;
  icon?: string;
  silent?: boolean;
  tag?: string;
  data?: Record<string, unknown>;
}

export interface NotificationPreferences {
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

const DEFAULT_PREFERENCES: NotificationPreferences = {
  enabled: true,
  soundEnabled: true,
  badgeEnabled: true,
  notifyFor: {
    allMessages: true,
    directMessages: true,
    mentions: true,
    priority: true,
  },
  channels: {},
  doNotDisturb: {
    enabled: false,
    startTime: "22:00",
    endTime: "08:00",
  },
};

interface StoreSchema {
  preferences: NotificationPreferences;
}

class NotificationService {
  private static instance: NotificationService;
  private store: Store<StoreSchema>;
  private unreadCount: number = 0;
  private mainWindow: BrowserWindow | null = null;

  private constructor() {
    this.store = new Store<StoreSchema>({
      name: "notification-preferences",
      defaults: {
        preferences: DEFAULT_PREFERENCES,
      },
    });
  }

  static getInstance(): NotificationService {
    if (!NotificationService.instance) {
      NotificationService.instance = new NotificationService();
    }
    return NotificationService.instance;
  }

  /**
   * Set the main window reference for click handling
   */
  setMainWindow(window: BrowserWindow | null): void {
    this.mainWindow = window;
  }

  /**
   * Check if notifications are supported
   */
  isSupported(): boolean {
    const supported = Notification.isSupported();
    console.log(
      "[Notifications] isSupported check:",
      supported,
      "platform:",
      process.platform,
    );
    return supported;
  }

  /**
   * Get current preferences
   */
  getPreferences(): NotificationPreferences {
    return this.store.get("preferences") as NotificationPreferences;
  }

  /**
   * Update preferences
   */
  setPreferences(updates: Partial<NotificationPreferences>): void {
    const current = this.getPreferences();
    const updated = {
      ...current,
      ...updates,
      notifyFor: {
        ...current.notifyFor,
        ...(updates.notifyFor || {}),
      },
      channels: {
        ...current.channels,
        ...(updates.channels || {}),
      },
      doNotDisturb: {
        ...current.doNotDisturb,
        ...(updates.doNotDisturb || {}),
      },
    };
    this.store.set("preferences", updated);
  }

  /**
   * Set channel notification preference
   */
  setChannelEnabled(channelType: string, enabled: boolean): void {
    const prefs = this.getPreferences();
    prefs.channels[channelType] = enabled;
    this.store.set("preferences", prefs);
  }

  /**
   * Check if notifications should be shown based on preferences
   */
  private shouldShowNotification(): boolean {
    const prefs = this.getPreferences();
    if (!prefs.enabled) return false;

    // Check Do Not Disturb
    if (prefs.doNotDisturb.enabled) {
      const now = new Date();
      const currentTime = `${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}`;
      const { startTime, endTime } = prefs.doNotDisturb;

      // Handle overnight DND (e.g., 22:00 - 08:00)
      if (startTime > endTime) {
        if (currentTime >= startTime || currentTime < endTime) {
          return false;
        }
      } else {
        if (currentTime >= startTime && currentTime < endTime) {
          return false;
        }
      }
    }

    return true;
  }

  /**
   * Check if notifications are enabled for a specific channel
   */
  isChannelEnabled(channelType: string): boolean {
    const prefs = this.getPreferences();
    return prefs.channels[channelType] ?? true;
  }

  /**
   * Show a notification
   */
  show(options: NotificationOptions): Notification | null {
    if (!this.isSupported()) {
      console.warn("[Notifications] Not supported on this platform");
      return null;
    }

    if (!this.shouldShowNotification()) {
      return null;
    }

    const prefs = this.getPreferences();

    try {
      // Get icon path
      let iconPath: string | undefined;
      if (options.icon) {
        iconPath = options.icon;
      } else {
        // Try multiple paths for the app icon (dev vs production)
        const possiblePaths = [
          // Development: relative to dist folder
          path.join(__dirname, "../../assets/icon.png"),
          // Development: relative to app root
          path.join(app.getAppPath(), "assets/icon.png"),
          // Production: in resources
          path.join(process.resourcesPath || "", "assets/icon.png"),
          // Production: in app.asar
          path.join(app.getAppPath(), "resources/icon.png"),
        ];

        for (const p of possiblePaths) {
          if (existsSync(p)) {
            iconPath = p;
            break;
          }
        }

        if (!iconPath) {
          console.warn(
            "[Notifications] Could not find app icon, tried:",
            possiblePaths,
          );
        }
      }

      // On macOS, use a specific system sound for notifications
      // Available sounds: Basso, Blow, Bottle, Frog, Funk, Glass, Hero, Morse, Ping, Pop, Purr, Sosumi, Submarine, Tink
      const soundName = process.platform === "darwin" ? "Glass" : undefined;

      const notification = new Notification({
        title: options.title,
        body: options.body,
        icon: iconPath ? nativeImage.createFromPath(iconPath) : undefined,
        silent: options.silent ?? !prefs.soundEnabled,
        sound: !options.silent && prefs.soundEnabled ? soundName : undefined,
        hasReply: process.platform === "darwin",
        actions:
          process.platform === "darwin"
            ? [{ type: "button" as const, text: "Mark as Read" }]
            : [],
      });

      // Handle notification click
      notification.on("click", () => {
        // Show and focus the main window
        if (this.mainWindow) {
          this.mainWindow.show();
          this.mainWindow.focus();

          // Navigate to conversation if data includes conversationId
          if (options.data?.conversationId) {
            // Sanitize conversationId - only allow alphanumeric, dash, and underscore
            const safeConversationId = String(
              options.data.conversationId,
            ).replace(/[^a-zA-Z0-9_-]/g, "");
            if (safeConversationId) {
              this.mainWindow.webContents.send(
                "navigate",
                `/app?conversation=${safeConversationId}`,
              );
            }
          }
        }

        // Show dock icon on macOS
        if (process.platform === "darwin" && app.dock) {
          app.dock.show();
        }
      });

      // Handle inline reply (macOS)
      notification.on("reply" as any, (_event: any, reply: string) => {
        if (reply?.trim() && options.data?.conversationId) {
          this.handleNotificationReply(
            String(options.data.conversationId),
            reply.trim(),
            String(options.data.channelType || ""),
          );
        }
      });

      // Handle action button (Mark as Read)
      notification.on("action" as any, () => {
        if (options.data?.conversationId) {
          this.mainWindow?.webContents.send(
            "mark-as-read",
            String(options.data.conversationId),
          );
        }
      });

      notification.on("failed", (_event, error) => {
        console.error("[Notifications] Failed to show notification:", error);
      });

      notification.show();
      return notification;
    } catch (error) {
      console.error("[Notifications] Failed to show notification:", error);
      return null;
    }
  }

  /**
   * Format platform name for notification title
   */
  private formatPlatformName(channelType: string): string {
    const names: Record<string, string> = {
      whatsapp: "WhatsApp",
      discord: "Discord",
      slack: "Slack",
      signal: "Signal",
      imessage: "iMessage",
      gmail: "Gmail",
      telegram: "Telegram",
      linkedin: "LinkedIn",
      googlemessages: "Google Messages",
      googlevoice: "Google Voice",
      outlook: "Outlook",
      teams: "Teams",
    };
    return names[channelType.toLowerCase()] || channelType;
  }

  /**
   * Handle reply from notification inline text field
   */
  private async handleNotificationReply(
    conversationId: string,
    text: string,
    channelType: string,
  ): Promise<void> {
    try {
      if (channelType.toLowerCase() === "gmail") {
        // Gmail replies go through the web app API
        this.mainWindow?.webContents.send("notification-reply", {
          conversationId,
          text,
          platform: "gmail",
        });
      } else {
        // All chat platforms route through Matrix
        const { getMatrixService } = await import("./matrix/matrix-service");
        const matrixService = getMatrixService();
        await matrixService.sendMessage(conversationId, text);
      }
    } catch (error) {
      console.error("[Notifications] Failed to send reply:", error);
    }
  }

  /**
   * Show a message notification
   */
  showMessageNotification(params: {
    senderName: string;
    message: string;
    channelType: string;
    conversationId: string;
    avatar?: string;
  }): Notification | null {
    // Check if notifications are enabled for this channel
    if (!this.isChannelEnabled(params.channelType)) {
      return null;
    }

    const platformName = this.formatPlatformName(params.channelType);
    const title = platformName
      ? `${params.senderName} via ${platformName}`
      : params.senderName;

    return this.show({
      title,
      body:
        params.message.length > 100
          ? params.message.substring(0, 100) + "..."
          : params.message,
      icon: params.avatar,
      tag: `message-${params.conversationId}`,
      data: {
        conversationId: params.conversationId,
        channelType: params.channelType,
      },
    });
  }

  /**
   * Update dock badge count (macOS only)
   */
  setBadgeCount(count: number): void {
    const prefs = this.getPreferences();
    if (!prefs.badgeEnabled) {
      this.clearBadge();
      return;
    }

    this.unreadCount = count;

    if (process.platform === "darwin" && app.dock) {
      if (count > 0) {
        app.dock.setBadge(count > 99 ? "99+" : count.toString());
      } else {
        app.dock.setBadge("");
      }
    }

    // Windows taskbar badge (if supported)
    if (process.platform === "win32" && this.mainWindow) {
      if (count > 0) {
        this.mainWindow.setOverlayIcon(
          nativeImage.createFromPath(
            path.join(__dirname, "../../assets/badge.png"),
          ),
          `${count} unread`,
        );
      } else {
        this.mainWindow.setOverlayIcon(null, "");
      }
    }
  }

  /**
   * Increment badge count
   */
  incrementBadge(): void {
    this.setBadgeCount(this.unreadCount + 1);
  }

  /**
   * Clear badge
   */
  clearBadge(): void {
    this.unreadCount = 0;

    if (process.platform === "darwin" && app.dock) {
      app.dock.setBadge("");
    }

    if (process.platform === "win32" && this.mainWindow) {
      this.mainWindow.setOverlayIcon(null, "");
    }
  }

  /**
   * Get current badge count
   */
  getBadgeCount(): number {
    return this.unreadCount;
  }

  /**
   * Reset preferences to defaults
   */
  resetPreferences(): void {
    this.store.set("preferences", DEFAULT_PREFERENCES);
  }
}

// Singleton getter
let notificationService: NotificationService | null = null;

export function getNotificationService(): NotificationService {
  if (!notificationService) {
    notificationService = NotificationService.getInstance();
  }
  return notificationService;
}

export { NotificationService };
