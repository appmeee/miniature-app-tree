import { describe, it, expect } from "vitest";
import { TelegramBridgeAdapter } from "../telegram";
import { MessengerBridgeAdapter } from "../messenger";
import { InstagramBridgeAdapter } from "../instagram";
import {
  TELEGRAM_BRIDGE_CAPABILITIES,
  MESSENGER_BRIDGE_CAPABILITIES,
  INSTAGRAM_BRIDGE_CAPABILITIES,
} from "../../../types";

describe("TelegramBridgeAdapter", () => {
  const adapter = new TelegramBridgeAdapter();

  describe("static properties", () => {
    it("has bridgeType 'telegram'", () => {
      expect(adapter.bridgeType).toBe("telegram");
    });

    it("has loginMethod 'qr'", () => {
      expect(adapter.loginMethod).toBe("qr");
    });

    it("has capabilities matching TELEGRAM_BRIDGE_CAPABILITIES", () => {
      expect(adapter.capabilities).toEqual(TELEGRAM_BRIDGE_CAPABILITIES);
    });
  });

  describe("capabilities", () => {
    it("supports editing", () => {
      expect(adapter.capabilities.supportsEditing).toBe(true);
    });

    it("supports deletion", () => {
      expect(adapter.capabilities.supportsDeletion).toBe(true);
    });

    it("supports groups", () => {
      expect(adapter.capabilities.supportsGroups).toBe(true);
    });

    it("supports reactions", () => {
      expect(adapter.capabilities.supportsReactions).toBe(true);
    });

    it("supports read receipts", () => {
      expect(adapter.capabilities.supportsReadReceipts).toBe(true);
    });

    it("supports typing indicators", () => {
      expect(adapter.capabilities.supportsTyping).toBe(true);
    });

    it("supports media", () => {
      expect(adapter.capabilities.supportsMedia).toBe(true);
    });

    it("supports replies", () => {
      expect(adapter.capabilities.supportsReplies).toBe(true);
    });

    it("supports contact sync", () => {
      expect(adapter.capabilities.supportsContactSync).toBe(true);
    });

    it("has qr as login method in capabilities", () => {
      expect(adapter.capabilities.loginMethods).toContain("qr");
    });
  });

  describe("uninitialized behavior", () => {
    it("getStatus returns disconnected", async () => {
      const status = await adapter.getStatus();
      expect(status.connected).toBe(false);
      expect(status.bridge).toBe("telegram");
      expect(status.error).toBe("Not initialized");
    });

    it("ping returns error", async () => {
      const result = await adapter.ping();
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.code).toBe("INVALID_CHANNEL");
        expect(result.error.message).toBe("Matrix client not initialized");
      }
    });

    it("send returns error", async () => {
      const result = await adapter.send("!room:example.com", "hello");
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.code).toBe("INVALID_CHANNEL");
      }
    });

    it("sendCommand returns error", async () => {
      const result = await adapter.sendCommand("ping");
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.code).toBe("INVALID_CHANNEL");
      }
    });

    it("startLogin returns error", async () => {
      const result = await adapter.startLogin();
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.code).toBe("INVALID_CHANNEL");
      }
    });

    it("getRateLimits returns null", () => {
      expect(adapter.getRateLimits()).toBeNull();
    });
  });
});

describe("MessengerBridgeAdapter", () => {
  const adapter = new MessengerBridgeAdapter();

  describe("static properties", () => {
    it("has bridgeType 'messenger'", () => {
      expect(adapter.bridgeType).toBe("messenger");
    });

    it("has loginMethod 'token'", () => {
      expect(adapter.loginMethod).toBe("token");
    });

    it("has capabilities matching MESSENGER_BRIDGE_CAPABILITIES", () => {
      expect(adapter.capabilities).toEqual(MESSENGER_BRIDGE_CAPABILITIES);
    });
  });

  describe("capabilities", () => {
    it("does not support editing", () => {
      expect(adapter.capabilities.supportsEditing).toBe(false);
    });

    it("supports deletion", () => {
      expect(adapter.capabilities.supportsDeletion).toBe(true);
    });

    it("supports groups", () => {
      expect(adapter.capabilities.supportsGroups).toBe(true);
    });

    it("supports reactions", () => {
      expect(adapter.capabilities.supportsReactions).toBe(true);
    });

    it("supports read receipts", () => {
      expect(adapter.capabilities.supportsReadReceipts).toBe(true);
    });

    it("supports typing indicators", () => {
      expect(adapter.capabilities.supportsTyping).toBe(true);
    });

    it("supports media", () => {
      expect(adapter.capabilities.supportsMedia).toBe(true);
    });

    it("supports replies", () => {
      expect(adapter.capabilities.supportsReplies).toBe(true);
    });

    it("supports contact sync", () => {
      expect(adapter.capabilities.supportsContactSync).toBe(true);
    });

    it("has token as login method in capabilities", () => {
      expect(adapter.capabilities.loginMethods).toContain("token");
    });
  });

  describe("uninitialized behavior", () => {
    it("getStatus returns disconnected", async () => {
      const status = await adapter.getStatus();
      expect(status.connected).toBe(false);
      expect(status.bridge).toBe("messenger");
      expect(status.error).toBe("Not initialized");
    });

    it("ping returns error", async () => {
      const result = await adapter.ping();
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.code).toBe("INVALID_CHANNEL");
        expect(result.error.message).toBe("Matrix client not initialized");
      }
    });

    it("send returns error", async () => {
      const result = await adapter.send("!room:example.com", "hello");
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.code).toBe("INVALID_CHANNEL");
      }
    });

    it("sendCommand returns error", async () => {
      const result = await adapter.sendCommand("ping");
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.code).toBe("INVALID_CHANNEL");
      }
    });

    it("startLogin returns error", async () => {
      const result = await adapter.startLogin();
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.code).toBe("INVALID_CHANNEL");
      }
    });

    it("getRateLimits returns null", () => {
      expect(adapter.getRateLimits()).toBeNull();
    });
  });
});

describe("InstagramBridgeAdapter", () => {
  const adapter = new InstagramBridgeAdapter();

  describe("static properties", () => {
    it("has bridgeType 'instagram'", () => {
      expect(adapter.bridgeType).toBe("instagram");
    });

    it("has loginMethod 'token'", () => {
      expect(adapter.loginMethod).toBe("token");
    });

    it("has capabilities matching INSTAGRAM_BRIDGE_CAPABILITIES", () => {
      expect(adapter.capabilities).toEqual(INSTAGRAM_BRIDGE_CAPABILITIES);
    });
  });

  describe("capabilities", () => {
    it("does not support editing", () => {
      expect(adapter.capabilities.supportsEditing).toBe(false);
    });

    it("supports deletion", () => {
      expect(adapter.capabilities.supportsDeletion).toBe(true);
    });

    it("supports groups", () => {
      expect(adapter.capabilities.supportsGroups).toBe(true);
    });

    it("supports reactions", () => {
      expect(adapter.capabilities.supportsReactions).toBe(true);
    });

    it("supports read receipts", () => {
      expect(adapter.capabilities.supportsReadReceipts).toBe(true);
    });

    it("supports typing indicators", () => {
      expect(adapter.capabilities.supportsTyping).toBe(true);
    });

    it("supports media", () => {
      expect(adapter.capabilities.supportsMedia).toBe(true);
    });

    it("supports replies", () => {
      expect(adapter.capabilities.supportsReplies).toBe(true);
    });

    it("supports contact sync", () => {
      expect(adapter.capabilities.supportsContactSync).toBe(true);
    });

    it("has token as login method in capabilities", () => {
      expect(adapter.capabilities.loginMethods).toContain("token");
    });
  });

  describe("uninitialized behavior", () => {
    it("getStatus returns disconnected", async () => {
      const status = await adapter.getStatus();
      expect(status.connected).toBe(false);
      expect(status.bridge).toBe("instagram");
      expect(status.error).toBe("Not initialized");
    });

    it("ping returns error", async () => {
      const result = await adapter.ping();
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.code).toBe("INVALID_CHANNEL");
        expect(result.error.message).toBe("Matrix client not initialized");
      }
    });

    it("send returns error", async () => {
      const result = await adapter.send("!room:example.com", "hello");
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.code).toBe("INVALID_CHANNEL");
      }
    });

    it("sendCommand returns error", async () => {
      const result = await adapter.sendCommand("ping");
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.code).toBe("INVALID_CHANNEL");
      }
    });

    it("startLogin returns error", async () => {
      const result = await adapter.startLogin();
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.code).toBe("INVALID_CHANNEL");
      }
    });

    it("getRateLimits returns null", () => {
      expect(adapter.getRateLimits()).toBeNull();
    });
  });
});

describe("cross-adapter comparisons", () => {
  it("telegram supports editing while messenger and instagram do not", () => {
    expect(TELEGRAM_BRIDGE_CAPABILITIES.supportsEditing).toBe(true);
    expect(MESSENGER_BRIDGE_CAPABILITIES.supportsEditing).toBe(false);
    expect(INSTAGRAM_BRIDGE_CAPABILITIES.supportsEditing).toBe(false);
  });

  it("all three support reactions", () => {
    expect(TELEGRAM_BRIDGE_CAPABILITIES.supportsReactions).toBe(true);
    expect(MESSENGER_BRIDGE_CAPABILITIES.supportsReactions).toBe(true);
    expect(INSTAGRAM_BRIDGE_CAPABILITIES.supportsReactions).toBe(true);
  });

  it("all three support groups", () => {
    expect(TELEGRAM_BRIDGE_CAPABILITIES.supportsGroups).toBe(true);
    expect(MESSENGER_BRIDGE_CAPABILITIES.supportsGroups).toBe(true);
    expect(INSTAGRAM_BRIDGE_CAPABILITIES.supportsGroups).toBe(true);
  });

  it("telegram uses qr login while messenger and instagram use token", () => {
    const telegram = new TelegramBridgeAdapter();
    const messenger = new MessengerBridgeAdapter();
    const instagram = new InstagramBridgeAdapter();

    expect(telegram.loginMethod).toBe("qr");
    expect(messenger.loginMethod).toBe("token");
    expect(instagram.loginMethod).toBe("token");
  });

  it("all three support contact sync", () => {
    expect(TELEGRAM_BRIDGE_CAPABILITIES.supportsContactSync).toBe(true);
    expect(MESSENGER_BRIDGE_CAPABILITIES.supportsContactSync).toBe(true);
    expect(INSTAGRAM_BRIDGE_CAPABILITIES.supportsContactSync).toBe(true);
  });

  it("all three support deletion", () => {
    expect(TELEGRAM_BRIDGE_CAPABILITIES.supportsDeletion).toBe(true);
    expect(MESSENGER_BRIDGE_CAPABILITIES.supportsDeletion).toBe(true);
    expect(INSTAGRAM_BRIDGE_CAPABILITIES.supportsDeletion).toBe(true);
  });
});
