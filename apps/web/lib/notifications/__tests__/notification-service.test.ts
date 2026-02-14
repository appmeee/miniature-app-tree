import { describe, it, expect, vi, beforeEach } from "vitest";

// =============================================================================
// Mock browser APIs before importing the service
// =============================================================================

let mockPermission = "granted";

// Track all Notification constructor calls
const calls: Array<{ title: string; options: Record<string, unknown> }> = [];
let lastInstance: Record<string, unknown> = {};

// Real constructor function (not vi.fn) so `new` works
function MockNotification(title: string, options: Record<string, unknown>) {
  calls.push({ title, options });
  lastInstance = { title, ...options, close: vi.fn(), onclick: null };
  return lastInstance;
}

Object.defineProperty(MockNotification, "permission", {
  get: () => mockPermission,
  configurable: true,
});
Object.defineProperty(MockNotification, "requestPermission", {
  value: async () => mockPermission,
  configurable: true,
});

vi.stubGlobal("Notification", MockNotification);

// In-memory localStorage mock
let store: Record<string, string> = {};
vi.stubGlobal("localStorage", {
  getItem: (key: string) => store[key] ?? null,
  setItem: (key: string, value: string) => {
    store[key] = value;
  },
  removeItem: (key: string) => {
    delete store[key];
  },
  clear: () => {
    store = {};
  },
});

// Mock AudioContext
function MockAudioContext() {
  return {
    currentTime: 0,
    destination: {},
    createOscillator: () => ({
      connect: vi.fn(),
      frequency: { value: 0 },
      type: "sine",
      start: vi.fn(),
      stop: vi.fn(),
    }),
    createGain: () => ({
      connect: vi.fn(),
      gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
    }),
  };
}
vi.stubGlobal("AudioContext", MockAudioContext);

// Must import after mocks
import { NotificationService } from "../notification-service";

// =============================================================================
// Helpers
// =============================================================================

function freshService(): NotificationService {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (NotificationService as any).instance = undefined;
  return NotificationService.getInstance();
}

function lastTitle(): string {
  return calls[calls.length - 1]?.title ?? "";
}

function lastOptions(): Record<string, unknown> {
  return calls[calls.length - 1]?.options ?? {};
}

// =============================================================================
// Tests
// =============================================================================

describe("NotificationService", () => {
  beforeEach(() => {
    calls.length = 0;
    lastInstance = {};
    store = {};
    mockPermission = "granted";
    // Seed clean defaults so loadPreferences() overrides the (potentially
    // mutated) DEFAULT_PREFERENCES object reference in the service class.
    store["notification-preferences"] = JSON.stringify({
      enabled: true,
      soundEnabled: true,
      notifyFor: {
        allMessages: true,
        directMessages: true,
        mentions: true,
        priority: true,
      },
      channels: {},
      doNotDisturb: { enabled: false, startTime: "22:00", endTime: "08:00" },
    });
  });

  // ---------------------------------------------------------------------------
  // formatPlatformName (tested via showMessageNotification title)
  // ---------------------------------------------------------------------------

  describe("platform name formatting", () => {
    it("should format Discord notification title as 'sender via Discord'", async () => {
      const service = freshService();
      await service.showMessageNotification({
        senderName: "jeff",
        message: "check this out",
        channelType: "discord",
        conversationId: "!room:server",
      });

      expect(lastTitle()).toBe("jeff via Discord");
    });

    it("should format WhatsApp notification title", async () => {
      const service = freshService();
      await service.showMessageNotification({
        senderName: "Jane",
        message: "hello",
        channelType: "whatsapp",
        conversationId: "!room:server",
      });

      expect(lastTitle()).toBe("Jane via WhatsApp");
    });

    it("should format all supported platform names correctly", async () => {
      const platforms: Record<string, string> = {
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

      for (const [input, expected] of Object.entries(platforms)) {
        calls.length = 0;
        const service = freshService();
        await service.showMessageNotification({
          senderName: "User",
          message: "test",
          channelType: input,
          conversationId: "!room:server",
        });

        expect(lastTitle()).toBe(`User via ${expected}`);
      }
    });

    it("should use case-insensitive channel type matching", async () => {
      const service = freshService();
      await service.showMessageNotification({
        senderName: "User",
        message: "test",
        channelType: "DISCORD",
        conversationId: "!room:server",
      });

      expect(lastTitle()).toBe("User via Discord");
    });

    it("should fall back to sender name only for unknown platforms", async () => {
      const service = freshService();
      await service.showMessageNotification({
        senderName: "User",
        message: "test",
        channelType: "unknownplatform",
        conversationId: "!room:server",
      });

      expect(lastTitle()).toBe("User");
    });

    it("should fall back to sender name for MATRIX channel type", async () => {
      const service = freshService();
      await service.showMessageNotification({
        senderName: "User",
        message: "test",
        channelType: "matrix",
        conversationId: "!room:server",
      });

      expect(lastTitle()).toBe("User");
    });
  });

  // ---------------------------------------------------------------------------
  // showMessageNotification
  // ---------------------------------------------------------------------------

  describe("showMessageNotification", () => {
    it("should truncate messages longer than 100 chars", async () => {
      const service = freshService();
      const longMessage = "A".repeat(150);
      await service.showMessageNotification({
        senderName: "User",
        message: longMessage,
        channelType: "discord",
        conversationId: "!room:server",
      });

      expect(lastOptions().body).toBe("A".repeat(100) + "...");
    });

    it("should not truncate messages at or under 100 chars", async () => {
      const service = freshService();
      const shortMessage = "A".repeat(100);
      await service.showMessageNotification({
        senderName: "User",
        message: shortMessage,
        channelType: "discord",
        conversationId: "!room:server",
      });

      expect(lastOptions().body).toBe(shortMessage);
    });

    it("should set tag based on conversationId", async () => {
      const service = freshService();
      await service.showMessageNotification({
        senderName: "User",
        message: "test",
        channelType: "discord",
        conversationId: "!abc:server.com",
      });

      expect(lastOptions().tag).toBe("message-!abc:server.com");
    });

    it("should include conversationId and channelType in data", async () => {
      const service = freshService();
      await service.showMessageNotification({
        senderName: "User",
        message: "test",
        channelType: "slack",
        conversationId: "!room:server",
      });

      expect(lastOptions().data).toEqual({
        conversationId: "!room:server",
        channelType: "slack",
      });
    });

    it("should return null when channel is disabled", async () => {
      const service = freshService();
      service.setChannelEnabled("discord", false);

      const result = await service.showMessageNotification({
        senderName: "User",
        message: "test",
        channelType: "discord",
        conversationId: "!room:server",
      });

      expect(result).toBeNull();
      expect(calls).toHaveLength(0);
    });

    it("should use custom avatar when provided", async () => {
      const service = freshService();
      await service.showMessageNotification({
        senderName: "User",
        message: "test",
        channelType: "discord",
        conversationId: "!room:server",
        avatar: "https://cdn.example.com/avatar.png",
      });

      expect(calls).toHaveLength(1);
      expect(lastOptions().icon).toBe("https://cdn.example.com/avatar.png");
    });

    it("should use default icon when no avatar provided", async () => {
      const service = freshService();
      await service.showMessageNotification({
        senderName: "User",
        message: "test",
        channelType: "discord",
        conversationId: "!room:server",
      });

      expect(calls).toHaveLength(1);
      expect(lastOptions().icon).toBe("/icon-192.png");
    });
  });

  // ---------------------------------------------------------------------------
  // Click handler
  // ---------------------------------------------------------------------------

  describe("notification click handler", () => {
    it("should set onclick handler with conversationId data", async () => {
      const service = freshService();
      await service.show({
        title: "Test",
        body: "Test",
        data: { conversationId: "!abc123:matrix.appmeee.com" },
      });

      expect(calls).toHaveLength(1);
      expect(lastInstance.onclick).not.toBeNull();
    });
  });

  // ---------------------------------------------------------------------------
  // Channel enabled/disabled
  // ---------------------------------------------------------------------------

  describe("isChannelEnabled", () => {
    it("should default to enabled for unknown channels", () => {
      const service = freshService();
      expect(service.isChannelEnabled("newchannel")).toBe(true);
    });

    it("should respect explicit channel disable", () => {
      const service = freshService();
      service.setChannelEnabled("discord", false);
      expect(service.isChannelEnabled("discord")).toBe(false);
    });

    it("should persist channel preferences to localStorage", () => {
      const service = freshService();
      service.setChannelEnabled("slack", false);

      const saved = JSON.parse(store["notification-preferences"] ?? "{}");
      expect(saved.channels.slack).toBe(false);
    });
  });

  // ---------------------------------------------------------------------------
  // Singleton pattern
  // ---------------------------------------------------------------------------

  describe("singleton", () => {
    it("should return same instance on repeated calls", () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (NotificationService as any).instance = undefined;
      const a = NotificationService.getInstance();
      const b = NotificationService.getInstance();
      expect(a).toBe(b);
    });
  });
});
