/**
 * Browser Notification Service
 * Handles Web Push API notifications for the web app
 */

export type NotificationPermission = "default" | "granted" | "denied";

export interface NotificationOptions {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  tag?: string;
  data?: Record<string, unknown>;
  requireInteraction?: boolean;
  silent?: boolean;
  actions?: NotificationAction[];
}

export interface NotificationAction {
  action: string;
  title: string;
  icon?: string;
}

export interface NotificationPreferences {
  enabled: boolean;
  soundEnabled: boolean;
  notifyFor: {
    allMessages: boolean;
    directMessages: boolean;
    mentions: boolean;
    priority: boolean;
  };
  channels: Record<string, boolean>;
  doNotDisturb: {
    enabled: boolean;
    startTime: string; // HH:mm format
    endTime: string;
  };
}

const DEFAULT_PREFERENCES: NotificationPreferences = {
  enabled: true,
  soundEnabled: true,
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

const STORAGE_KEY = "notification-preferences";

class NotificationService {
  private static instance: NotificationService;
  private preferences: NotificationPreferences = structuredClone(DEFAULT_PREFERENCES);
  private audioContext: AudioContext | null = null;

  private constructor() {
    this.loadPreferences();
  }

  static getInstance(): NotificationService {
    if (!NotificationService.instance) {
      NotificationService.instance = new NotificationService();
    }
    return NotificationService.instance;
  }

  /**
   * Check if browser supports notifications
   */
  isSupported(): boolean {
    return typeof window !== "undefined" && "Notification" in window;
  }

  /**
   * Get current permission status
   */
  getPermission(): NotificationPermission {
    if (!this.isSupported()) return "denied";
    return Notification.permission as NotificationPermission;
  }

  /**
   * Request notification permission from user
   */
  async requestPermission(): Promise<NotificationPermission> {
    if (!this.isSupported()) {
      console.warn("[Notifications] Not supported in this browser");
      return "denied";
    }

    try {
      const permission = await Notification.requestPermission();
      return permission as NotificationPermission;
    } catch (error) {
      console.error("[Notifications] Permission request failed:", error);
      return "denied";
    }
  }

  /**
   * Show a notification
   */
  async show(options: NotificationOptions): Promise<Notification | null> {
    if (!this.isSupported()) return null;
    if (this.getPermission() !== "granted") return null;
    if (!this.shouldShowNotification()) return null;

    try {
      const notification = new Notification(options.title, {
        body: options.body,
        icon: options.icon || "/icon-192.png",
        badge: options.badge || "/badge-72.png",
        tag: options.tag,
        data: options.data,
        requireInteraction: options.requireInteraction ?? false,
        silent: options.silent ?? !this.preferences.soundEnabled,
      });

      // Play notification sound if enabled
      if (this.preferences.soundEnabled && !options.silent) {
        this.playNotificationSound();
      }

      // Handle notification click
      notification.onclick = (event) => {
        event.preventDefault();
        window.focus();

        // Navigate to conversation if data includes conversationId
        const data = options.data;
        if (data?.conversationId) {
          const safeConversationId = encodeURIComponent(
            String(data.conversationId),
          );
          if (safeConversationId) {
            window.location.href = `/app?conversation=${safeConversationId}`;
          }
        }

        notification.close();
      };

      return notification;
    } catch (error) {
      console.error("[Notifications] Failed to show notification:", error);
      return null;
    }
  }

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
      messenger: "Messenger",
      instagram: "Instagram",
    };
    return names[channelType.toLowerCase()] || "";
  }

  /**
   * Show a message notification
   */
  async showMessageNotification(params: {
    senderName: string;
    message: string;
    channelType: string;
    conversationId: string;
    avatar?: string;
  }): Promise<Notification | null> {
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
      icon: params.avatar || "/icon-192.png",
      tag: `message-${params.conversationId}`,
      data: {
        conversationId: params.conversationId,
        channelType: params.channelType,
      },
    });
  }

  /**
   * Check if notification should be shown based on preferences
   */
  private shouldShowNotification(): boolean {
    if (!this.preferences.enabled) return false;

    // Check Do Not Disturb
    if (this.preferences.doNotDisturb.enabled) {
      const now = new Date();
      const currentTime = `${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}`;
      const { startTime, endTime } = this.preferences.doNotDisturb;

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
    // If channel not in preferences, default to enabled
    return this.preferences.channels[channelType] ?? true;
  }

  /**
   * Play notification sound
   */
  private playNotificationSound(): void {
    try {
      // Use Web Audio API for better control
      if (!this.audioContext) {
        this.audioContext = new AudioContext();
      }

      // Simple notification beep
      const oscillator = this.audioContext.createOscillator();
      const gainNode = this.audioContext.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(this.audioContext.destination);

      oscillator.frequency.value = 800;
      oscillator.type = "sine";

      gainNode.gain.setValueAtTime(0.1, this.audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(
        0.01,
        this.audioContext.currentTime + 0.3,
      );

      oscillator.start(this.audioContext.currentTime);
      oscillator.stop(this.audioContext.currentTime + 0.3);
    } catch (error) {
      // Silently fail - sound is not critical
      console.debug("[Notifications] Could not play sound:", error);
    }
  }

  /**
   * Get current preferences
   */
  getPreferences(): NotificationPreferences {
    return { ...this.preferences };
  }

  /**
   * Update preferences
   */
  setPreferences(updates: Partial<NotificationPreferences>): void {
    this.preferences = {
      ...this.preferences,
      ...updates,
      notifyFor: {
        ...this.preferences.notifyFor,
        ...(updates.notifyFor || {}),
      },
      channels: {
        ...this.preferences.channels,
        ...(updates.channels || {}),
      },
      doNotDisturb: {
        ...this.preferences.doNotDisturb,
        ...(updates.doNotDisturb || {}),
      },
    };
    this.savePreferences();
  }

  /**
   * Set channel notification preference
   */
  setChannelEnabled(channelType: string, enabled: boolean): void {
    this.preferences.channels[channelType] = enabled;
    this.savePreferences();
  }

  /**
   * Load preferences from localStorage
   */
  private loadPreferences(): void {
    if (typeof window === "undefined") return;

    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        this.preferences = {
          ...DEFAULT_PREFERENCES,
          ...parsed,
          notifyFor: { ...DEFAULT_PREFERENCES.notifyFor, ...parsed.notifyFor },
          channels: { ...DEFAULT_PREFERENCES.channels, ...parsed.channels },
          doNotDisturb: {
            ...DEFAULT_PREFERENCES.doNotDisturb,
            ...parsed.doNotDisturb,
          },
        };
      }
    } catch (error) {
      console.error("[Notifications] Failed to load preferences:", error);
    }
  }

  /**
   * Save preferences to localStorage
   */
  private savePreferences(): void {
    if (typeof window === "undefined") return;

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.preferences));
    } catch (error) {
      console.error("[Notifications] Failed to save preferences:", error);
    }
  }

  /**
   * Reset preferences to defaults
   */
  resetPreferences(): void {
    this.preferences = structuredClone(DEFAULT_PREFERENCES);
    this.savePreferences();
  }
}

// Export singleton instance
export const notificationService = NotificationService.getInstance();

// Export class for testing
export { NotificationService };
