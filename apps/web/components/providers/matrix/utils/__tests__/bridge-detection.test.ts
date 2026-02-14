import { describe, it, expect } from "vitest";
import {
  detectBridgeType,
  detectBridgeTypeFromUser,
} from "../bridge-detection";

const DOMAIN = "appmeee.com";

describe("bridge-detection", () => {
  describe("detectBridgeTypeFromUser", () => {
    const platformMap: Record<string, string> = {
      [`@discordbot:${DOMAIN}`]: "DISCORD",
      [`@whatsappbot:${DOMAIN}`]: "WHATSAPP",
      [`@slackbot:${DOMAIN}`]: "SLACK",
      [`@signalbot:${DOMAIN}`]: "SIGNAL",
      [`@telegrambot:${DOMAIN}`]: "TELEGRAM",
      [`@imessagebot:${DOMAIN}`]: "IMESSAGE",
      [`@linkedinbot:${DOMAIN}`]: "LINKEDIN",
      [`@gmessagesbot:${DOMAIN}`]: "GOOGLEMESSAGES",
      [`@gvoicebot:${DOMAIN}`]: "GOOGLEVOICE",
      [`@messengerbot:${DOMAIN}`]: "MESSENGER",
      [`@instagrambot:${DOMAIN}`]: "INSTAGRAM",
    };

    describe("new platforms", () => {
      it("detects Telegram bot user", () => {
        expect(detectBridgeTypeFromUser(`@telegrambot:${DOMAIN}`)).toBe(
          "TELEGRAM",
        );
      });

      it("detects Messenger bot user", () => {
        expect(detectBridgeTypeFromUser(`@messengerbot:${DOMAIN}`)).toBe(
          "MESSENGER",
        );
      });

      it("detects Instagram bot user", () => {
        expect(detectBridgeTypeFromUser(`@instagrambot:${DOMAIN}`)).toBe(
          "INSTAGRAM",
        );
      });
    });

    describe("all existing platforms", () => {
      for (const [userId, expected] of Object.entries(platformMap)) {
        it(`detects ${expected} from ${userId}`, () => {
          expect(detectBridgeTypeFromUser(userId)).toBe(expected);
        });
      }
    });

    describe("non-bot users return undefined", () => {
      it("returns undefined for a regular Matrix user", () => {
        expect(
          detectBridgeTypeFromUser(`@user:${DOMAIN}`),
        ).toBeUndefined();
      });

      it("returns undefined for a Discord puppet user", () => {
        expect(
          detectBridgeTypeFromUser(`@discord_123456:${DOMAIN}`),
        ).toBeUndefined();
      });

      it("returns undefined for a WhatsApp puppet user", () => {
        expect(
          detectBridgeTypeFromUser(`@whatsapp_15551234567:${DOMAIN}`),
        ).toBeUndefined();
      });

      it("returns undefined for a Telegram puppet user", () => {
        expect(
          detectBridgeTypeFromUser(`@telegram_987654:${DOMAIN}`),
        ).toBeUndefined();
      });

      it("returns undefined for a Messenger puppet user", () => {
        expect(
          detectBridgeTypeFromUser(`@messenger_111222:${DOMAIN}`),
        ).toBeUndefined();
      });

      it("returns undefined for an Instagram puppet user", () => {
        expect(
          detectBridgeTypeFromUser(`@instagram_333444:${DOMAIN}`),
        ).toBeUndefined();
      });

      it("returns undefined for an empty string", () => {
        expect(detectBridgeTypeFromUser("")).toBeUndefined();
      });

      it("returns undefined for a user ID containing 'bot' but not matching pattern", () => {
        expect(
          detectBridgeTypeFromUser(`@mybot:${DOMAIN}`),
        ).toBeUndefined();
      });
    });
  });

  describe("detectBridgeType", () => {
    it("returns undefined when members is undefined", () => {
      expect(detectBridgeType(undefined)).toBeUndefined();
    });

    it("returns undefined for an empty members array", () => {
      expect(detectBridgeType([])).toBeUndefined();
    });

    it("returns undefined when no bot is present", () => {
      const members = [
        { userId: `@alice:${DOMAIN}` },
        { userId: `@bob:${DOMAIN}` },
      ];
      expect(detectBridgeType(members)).toBeUndefined();
    });

    describe("new platforms", () => {
      it("detects Telegram from members array", () => {
        const members = [
          { userId: `@telegrambot:${DOMAIN}` },
          { userId: `@telegram_12345:${DOMAIN}`, displayName: "John" },
          { userId: `@user:${DOMAIN}` },
        ];
        expect(detectBridgeType(members)).toBe("TELEGRAM");
      });

      it("detects Messenger from members array", () => {
        const members = [
          { userId: `@messengerbot:${DOMAIN}` },
          { userId: `@messenger_67890:${DOMAIN}`, displayName: "Jane" },
          { userId: `@user:${DOMAIN}` },
        ];
        expect(detectBridgeType(members)).toBe("MESSENGER");
      });

      it("detects Instagram from members array", () => {
        const members = [
          { userId: `@instagrambot:${DOMAIN}` },
          { userId: `@instagram_54321:${DOMAIN}`, displayName: "Alex" },
          { userId: `@user:${DOMAIN}` },
        ];
        expect(detectBridgeType(members)).toBe("INSTAGRAM");
      });
    });

    describe("all existing platforms from members", () => {
      const botUsers: Record<string, string> = {
        DISCORD: `@discordbot:${DOMAIN}`,
        WHATSAPP: `@whatsappbot:${DOMAIN}`,
        SLACK: `@slackbot:${DOMAIN}`,
        SIGNAL: `@signalbot:${DOMAIN}`,
        TELEGRAM: `@telegrambot:${DOMAIN}`,
        IMESSAGE: `@imessagebot:${DOMAIN}`,
        LINKEDIN: `@linkedinbot:${DOMAIN}`,
        GOOGLEMESSAGES: `@gmessagesbot:${DOMAIN}`,
        GOOGLEVOICE: `@gvoicebot:${DOMAIN}`,
        MESSENGER: `@messengerbot:${DOMAIN}`,
        INSTAGRAM: `@instagrambot:${DOMAIN}`,
      };

      for (const [expected, botUserId] of Object.entries(botUsers)) {
        it(`detects ${expected} when bot is among other members`, () => {
          const members = [
            { userId: `@user:${DOMAIN}` },
            { userId: botUserId, displayName: `${expected} Bridge Bot` },
          ];
          expect(detectBridgeType(members)).toBe(expected);
        });
      }
    });

    it("does not detect bridge from puppet users alone", () => {
      const members = [
        { userId: `@discord_123456:${DOMAIN}`, displayName: "SomeUser#1234" },
        { userId: `@user:${DOMAIN}` },
      ];
      expect(detectBridgeType(members)).toBeUndefined();
    });

    it("returns the first detected bridge when multiple bots exist", () => {
      const members = [
        { userId: `@discordbot:${DOMAIN}` },
        { userId: `@telegrambot:${DOMAIN}` },
      ];
      expect(detectBridgeType(members)).toBe("DISCORD");
    });

    it("works with members that have displayName set", () => {
      const members = [
        {
          userId: `@instagrambot:${DOMAIN}`,
          displayName: "Instagram Bridge Bot",
        },
      ];
      expect(detectBridgeType(members)).toBe("INSTAGRAM");
    });
  });
});
