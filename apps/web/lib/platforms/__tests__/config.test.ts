import { describe, it, expect } from "vitest";
import {
  platformConfig,
  getPlatformConfig,
  getPlatformColor,
  getPlatformIcon,
  platformIds,
  bridgedPlatformIds,
  type PlatformId,
  type PlatformConfig,
} from "../config";

describe("platformConfig", () => {
  describe("platform entries", () => {
    it("should have all expected platforms", () => {
      const expectedPlatforms: PlatformId[] = [
        "discord",
        "slack",
        "gmail",
        "outlook",
        "imessage",
        "whatsapp",
        "signal",
        "telegram",
        "linkedin",
        "googlemessages",
        "googlevoice",
        "messenger",
        "instagram",
        "matrix",
      ];

      expect(Object.keys(platformConfig)).toEqual(
        expect.arrayContaining(expectedPlatforms),
      );
      expect(Object.keys(platformConfig)).toHaveLength(
        expectedPlatforms.length,
      );
    });

    it("should have consistent id and key for each platform", () => {
      for (const [key, config] of Object.entries(platformConfig)) {
        expect(config.id).toBe(key);
      }
    });

    it("should have required properties for each platform", () => {
      for (const config of Object.values(platformConfig)) {
        expect(config).toHaveProperty("id");
        expect(config).toHaveProperty("icon");
        expect(config).toHaveProperty("color");
        expect(config).toHaveProperty("label");
        expect(typeof config.id).toBe("string");
        // Icons can be functions or objects (forwardRef components)
        expect(["function", "object"]).toContain(typeof config.icon);
        expect(config.icon).toBeTruthy();
        expect(typeof config.color).toBe("string");
        expect(typeof config.label).toBe("string");
      }
    });
  });

  describe("platform colors", () => {
    it("should have valid hex color format for all platforms", () => {
      const hexColorRegex = /^#[0-9a-fA-F]{6}$/;

      for (const config of Object.values(platformConfig)) {
        expect(config.color).toMatch(hexColorRegex);
      }
    });

    it("should have correct brand colors", () => {
      expect(platformConfig.discord.color).toBe("#5865f2");
      expect(platformConfig.slack.color).toBe("#4a154b");
      expect(platformConfig.gmail.color).toBe("#ea4335");
      expect(platformConfig.outlook.color).toBe("#0078d4");
      expect(platformConfig.imessage.color).toBe("#34c759");
      expect(platformConfig.whatsapp.color).toBe("#25d366");
      expect(platformConfig.signal.color).toBe("#3a76f0");
      expect(platformConfig.telegram.color).toBe("#26a5e4");
      expect(platformConfig.linkedin.color).toBe("#0077b5");
      expect(platformConfig.googlemessages.color).toBe("#1a73e8");
      expect(platformConfig.googlevoice.color).toBe("#34a853");
      expect(platformConfig.messenger.color).toBe("#0084ff");
      expect(platformConfig.instagram.color).toBe("#e4405f");
      expect(platformConfig.matrix.color).toBe("#0dbd8b");
    });

    it("should have unique colors for each platform", () => {
      const colors = Object.values(platformConfig).map((c) => c.color);
      const uniqueColors = new Set(colors);

      expect(uniqueColors.size).toBe(colors.length);
    });
  });

  describe("platform labels", () => {
    it("should have non-empty labels for all platforms", () => {
      for (const config of Object.values(platformConfig)) {
        expect(config.label).toBeTruthy();
        expect(config.label.length).toBeGreaterThan(0);
      }
    });

    it("should have correct display labels", () => {
      expect(platformConfig.discord.label).toBe("Discord");
      expect(platformConfig.slack.label).toBe("Slack");
      expect(platformConfig.gmail.label).toBe("Gmail");
      expect(platformConfig.outlook.label).toBe("Outlook");
      expect(platformConfig.imessage.label).toBe("iMessage");
      expect(platformConfig.whatsapp.label).toBe("WhatsApp");
      expect(platformConfig.signal.label).toBe("Signal");
      expect(platformConfig.telegram.label).toBe("Telegram");
      expect(platformConfig.linkedin.label).toBe("LinkedIn");
      expect(platformConfig.googlemessages.label).toBe("Google Messages");
      expect(platformConfig.googlevoice.label).toBe("Google Voice");
      expect(platformConfig.messenger.label).toBe("Messenger");
      expect(platformConfig.instagram.label).toBe("Instagram");
      expect(platformConfig.matrix.label).toBe("Matrix");
    });
  });

  describe("platform icons", () => {
    it("should have valid icon components for all platforms", () => {
      for (const config of Object.values(platformConfig)) {
        // Icons can be functions or objects (forwardRef components)
        expect(["function", "object"]).toContain(typeof config.icon);
        expect(config.icon).toBeTruthy();
      }
    });
  });

  describe("bridgeType property", () => {
    it("should have bridgeType for platforms that use Matrix bridges", () => {
      const bridgedPlatforms: PlatformId[] = [
        "discord",
        "slack",
        "imessage",
        "whatsapp",
        "signal",
        "telegram",
        "linkedin",
        "googlemessages",
        "googlevoice",
        "messenger",
        "instagram",
      ];

      for (const platformId of bridgedPlatforms) {
        expect(platformConfig[platformId].bridgeType).toBeDefined();
        expect(typeof platformConfig[platformId].bridgeType).toBe("string");
      }
    });

    it("should not have bridgeType for non-bridged platforms", () => {
      const nonBridgedPlatforms: PlatformId[] = ["gmail", "outlook", "matrix"];

      for (const platformId of nonBridgedPlatforms) {
        expect(platformConfig[platformId].bridgeType).toBeUndefined();
      }
    });

    it("should have matching bridgeType and id for bridged platforms", () => {
      const bridgedPlatforms: PlatformId[] = [
        "discord",
        "slack",
        "imessage",
        "whatsapp",
        "signal",
        "telegram",
        "linkedin",
        "googlemessages",
        "googlevoice",
        "messenger",
        "instagram",
      ];

      for (const platformId of bridgedPlatforms) {
        expect(platformConfig[platformId].bridgeType).toBe(platformId);
      }
    });
  });
});

describe("getPlatformConfig", () => {
  it("should return correct config for valid platform IDs", () => {
    const platforms: PlatformId[] = [
      "discord",
      "slack",
      "gmail",
      "outlook",
      "imessage",
      "whatsapp",
      "signal",
      "telegram",
      "linkedin",
      "googlemessages",
      "googlevoice",
      "messenger",
      "instagram",
      "matrix",
    ];

    for (const platformId of platforms) {
      const config = getPlatformConfig(platformId);

      expect(config).toEqual(platformConfig[platformId]);
    }
  });

  it("should handle case-insensitive platform IDs", () => {
    expect(getPlatformConfig("DISCORD")).toEqual(platformConfig.discord);
    expect(getPlatformConfig("Discord")).toEqual(platformConfig.discord);
    expect(getPlatformConfig("dIsCoRd")).toEqual(platformConfig.discord);
    expect(getPlatformConfig("SLACK")).toEqual(platformConfig.slack);
    expect(getPlatformConfig("Slack")).toEqual(platformConfig.slack);
    expect(getPlatformConfig("GMAIL")).toEqual(platformConfig.gmail);
    expect(getPlatformConfig("Gmail")).toEqual(platformConfig.gmail);
  });

  it("should return matrix config as fallback for unknown platforms", () => {
    expect(getPlatformConfig("unknown")).toEqual(platformConfig.matrix);
    expect(getPlatformConfig("invalid")).toEqual(platformConfig.matrix);
    expect(getPlatformConfig("nonexistent")).toEqual(platformConfig.matrix);
    expect(getPlatformConfig("")).toEqual(platformConfig.matrix);
    expect(getPlatformConfig("facebook")).toEqual(platformConfig.matrix);
    expect(getPlatformConfig("twitter")).toEqual(platformConfig.matrix);
  });

  it("should return a valid PlatformConfig object", () => {
    const config = getPlatformConfig("discord");

    expect(config).toHaveProperty("id");
    expect(config).toHaveProperty("icon");
    expect(config).toHaveProperty("color");
    expect(config).toHaveProperty("label");
  });
});

describe("getPlatformColor", () => {
  it("should return correct color for valid platform IDs", () => {
    expect(getPlatformColor("discord")).toBe("#5865f2");
    expect(getPlatformColor("slack")).toBe("#4a154b");
    expect(getPlatformColor("gmail")).toBe("#ea4335");
    expect(getPlatformColor("imessage")).toBe("#34c759");
    expect(getPlatformColor("whatsapp")).toBe("#25d366");
    expect(getPlatformColor("signal")).toBe("#3a76f0");
    expect(getPlatformColor("linkedin")).toBe("#0077b5");
    expect(getPlatformColor("googlemessages")).toBe("#1a73e8");
    expect(getPlatformColor("googlevoice")).toBe("#34a853");
    expect(getPlatformColor("matrix")).toBe("#0dbd8b");
  });

  it("should handle case-insensitive platform IDs", () => {
    expect(getPlatformColor("DISCORD")).toBe("#5865f2");
    expect(getPlatformColor("Discord")).toBe("#5865f2");
    expect(getPlatformColor("SLACK")).toBe("#4a154b");
    expect(getPlatformColor("Slack")).toBe("#4a154b");
  });

  it("should return matrix color for unknown platforms", () => {
    expect(getPlatformColor("unknown")).toBe("#0dbd8b");
    expect(getPlatformColor("invalid")).toBe("#0dbd8b");
    expect(getPlatformColor("")).toBe("#0dbd8b");
  });

  it("should always return a valid hex color string", () => {
    const hexColorRegex = /^#[0-9a-fA-F]{6}$/;

    expect(getPlatformColor("discord")).toMatch(hexColorRegex);
    expect(getPlatformColor("unknown")).toMatch(hexColorRegex);
  });
});

describe("getPlatformIcon", () => {
  it("should return an icon component for valid platform IDs", () => {
    const platforms: PlatformId[] = [
      "discord",
      "slack",
      "gmail",
      "outlook",
      "imessage",
      "whatsapp",
      "signal",
      "telegram",
      "linkedin",
      "googlemessages",
      "googlevoice",
      "messenger",
      "instagram",
      "matrix",
    ];

    for (const platformId of platforms) {
      const icon = getPlatformIcon(platformId);

      // Icons can be functions or objects (forwardRef components)
      expect(["function", "object"]).toContain(typeof icon);
      expect(icon).toBeTruthy();
    }
  });

  it("should handle case-insensitive platform IDs", () => {
    const discordIconLower = getPlatformIcon("discord");
    const discordIconUpper = getPlatformIcon("DISCORD");
    const discordIconMixed = getPlatformIcon("Discord");

    expect(discordIconLower).toBe(discordIconUpper);
    expect(discordIconLower).toBe(discordIconMixed);
  });

  it("should return matrix icon for unknown platforms", () => {
    const matrixIcon = getPlatformIcon("matrix");
    const unknownIcon = getPlatformIcon("unknown");
    const invalidIcon = getPlatformIcon("invalid");

    expect(unknownIcon).toBe(matrixIcon);
    expect(invalidIcon).toBe(matrixIcon);
  });
});

describe("platformIds", () => {
  it("should contain all platform IDs", () => {
    const expectedPlatforms: PlatformId[] = [
      "discord",
      "slack",
      "gmail",
      "outlook",
      "imessage",
      "whatsapp",
      "signal",
      "telegram",
      "linkedin",
      "googlemessages",
      "googlevoice",
      "messenger",
      "instagram",
      "matrix",
    ];

    expect(platformIds).toEqual(expect.arrayContaining(expectedPlatforms));
    expect(platformIds).toHaveLength(expectedPlatforms.length);
  });

  it("should match keys of platformConfig", () => {
    const configKeys = Object.keys(platformConfig);

    expect(platformIds).toEqual(expect.arrayContaining(configKeys));
    expect(platformIds).toHaveLength(configKeys.length);
  });

  it("should be an array of strings", () => {
    expect(Array.isArray(platformIds)).toBe(true);

    for (const id of platformIds) {
      expect(typeof id).toBe("string");
    }
  });

  it("should not have duplicates", () => {
    const uniqueIds = new Set(platformIds);

    expect(uniqueIds.size).toBe(platformIds.length);
  });
});

describe("bridgedPlatformIds", () => {
  it("should contain only platforms with bridgeType", () => {
    for (const platformId of bridgedPlatformIds) {
      expect(platformConfig[platformId].bridgeType).toBeDefined();
    }
  });

  it("should not contain non-bridged platforms", () => {
    expect(bridgedPlatformIds).not.toContain("gmail");
    expect(bridgedPlatformIds).not.toContain("outlook");
    expect(bridgedPlatformIds).not.toContain("matrix");
  });

  it("should contain all expected bridged platforms", () => {
    const expectedBridged: PlatformId[] = [
      "discord",
      "slack",
      "imessage",
      "whatsapp",
      "signal",
      "telegram",
      "linkedin",
      "googlemessages",
      "googlevoice",
      "messenger",
      "instagram",
    ];

    expect(bridgedPlatformIds).toEqual(expect.arrayContaining(expectedBridged));
    expect(bridgedPlatformIds).toHaveLength(expectedBridged.length);
  });

  it("should be a subset of platformIds", () => {
    for (const id of bridgedPlatformIds) {
      expect(platformIds).toContain(id);
    }
  });

  it("should not have duplicates", () => {
    const uniqueIds = new Set(bridgedPlatformIds);

    expect(uniqueIds.size).toBe(bridgedPlatformIds.length);
  });

  it("should be an array of strings", () => {
    expect(Array.isArray(bridgedPlatformIds)).toBe(true);

    for (const id of bridgedPlatformIds) {
      expect(typeof id).toBe("string");
    }
  });
});

describe("type exports", () => {
  it("should have PlatformId type covering all platforms", () => {
    // This test verifies type coverage at compile time
    const validIds: PlatformId[] = [
      "discord",
      "slack",
      "gmail",
      "outlook",
      "imessage",
      "whatsapp",
      "signal",
      "telegram",
      "linkedin",
      "googlemessages",
      "googlevoice",
      "messenger",
      "instagram",
      "matrix",
    ];

    expect(validIds).toHaveLength(14);
  });

  it("should have PlatformConfig interface with correct shape", () => {
    // Verify the shape of PlatformConfig at runtime
    const config: PlatformConfig = platformConfig.discord;

    expect(config.id).toBe("discord");
    // Icons can be functions or objects (forwardRef components)
    expect(["function", "object"]).toContain(typeof config.icon);
    expect(config.icon).toBeTruthy();
    expect(typeof config.color).toBe("string");
    expect(typeof config.label).toBe("string");
    expect(config.bridgeType).toBe("discord");
  });
});

describe("edge cases", () => {
  it("should handle whitespace-only platform IDs as unknown", () => {
    expect(getPlatformConfig("   ")).toEqual(platformConfig.matrix);
    expect(getPlatformColor("   ")).toBe("#0dbd8b");
  });

  it("should handle platform IDs with extra characters as unknown", () => {
    expect(getPlatformConfig("discord!")).toEqual(platformConfig.matrix);
    expect(getPlatformConfig(" discord")).toEqual(platformConfig.matrix);
    expect(getPlatformConfig("discord ")).toEqual(platformConfig.matrix);
  });

  it("should handle numeric-like platform IDs as unknown", () => {
    expect(getPlatformConfig("123")).toEqual(platformConfig.matrix);
    expect(getPlatformColor("456")).toBe("#0dbd8b");
  });

  it("should be immutable in structure", () => {
    // Verify that the config object has expected structure
    expect(Object.keys(platformConfig)).toHaveLength(14);
    expect(platformIds).toHaveLength(14);
  });
});

describe("consistency checks", () => {
  it("should have all platformIds present in platformConfig", () => {
    for (const id of platformIds) {
      expect(platformConfig[id]).toBeDefined();
    }
  });

  it("should have matching icon for each platform", () => {
    for (const id of platformIds) {
      const configIcon = platformConfig[id].icon;
      const helperIcon = getPlatformIcon(id);

      expect(configIcon).toBe(helperIcon);
    }
  });

  it("should have matching color for each platform", () => {
    for (const id of platformIds) {
      const configColor = platformConfig[id].color;
      const helperColor = getPlatformColor(id);

      expect(configColor).toBe(helperColor);
    }
  });

  it("should have correct number of bridged vs non-bridged platforms", () => {
    const totalPlatforms = platformIds.length;
    const bridgedCount = bridgedPlatformIds.length;
    const nonBridgedCount = platformIds.filter(
      (id) => !platformConfig[id].bridgeType,
    ).length;

    expect(bridgedCount + nonBridgedCount).toBe(totalPlatforms);
    expect(bridgedCount).toBe(11); // 11 bridged platforms
    expect(nonBridgedCount).toBe(3); // gmail, outlook, and matrix
  });
});
