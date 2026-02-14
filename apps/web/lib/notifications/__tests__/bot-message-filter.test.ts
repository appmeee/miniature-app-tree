import { describe, it, expect } from "vitest";

/**
 * Tests for the bridge bot message filter logic from use-matrix-events.ts.
 *
 * The actual filter lives inside a useCallback closure so we extract and test
 * the regex patterns directly to ensure they catch all known bot patterns
 * and don't accidentally filter real user messages.
 */

// Extracted regex patterns matching use-matrix-events.ts lines 216-225
const BRIDGE_BOT_REGEX =
  /^@(whatsapp|discord|slack|signal|telegram|imessage|gmessages|gvoice|linkedin|messenger|instagram)bot:/i;
const MAUTRIX_BOT_REGEX = /^@mautrix-/i;
const STATUS_MESSAGE_REGEX =
  /logged in|signed in|authenticated|connected|bridge (is |has )?(now )?running|successfully|bridge state|your message was not bridged/i;

function isBridgeBot(sender: string): boolean {
  return BRIDGE_BOT_REGEX.test(sender) || MAUTRIX_BOT_REGEX.test(sender);
}

function isBotStatusMessage(sender: string, body: string): boolean {
  return isBridgeBot(sender) && STATUS_MESSAGE_REGEX.test(body);
}

// =============================================================================
// Tests
// =============================================================================

describe("bridge bot detection", () => {
  describe("isBridgeBot", () => {
    it("should detect Discord bridge bot", () => {
      expect(isBridgeBot("@discordbot:appmeee.com")).toBe(true);
    });

    it("should detect WhatsApp bridge bot", () => {
      expect(isBridgeBot("@whatsappbot:appmeee.com")).toBe(true);
    });

    it("should detect Slack bridge bot", () => {
      expect(isBridgeBot("@slackbot:appmeee.com")).toBe(true);
    });

    it("should detect Signal bridge bot", () => {
      expect(isBridgeBot("@signalbot:appmeee.com")).toBe(true);
    });

    it("should detect Telegram bridge bot", () => {
      expect(isBridgeBot("@telegrambot:appmeee.com")).toBe(true);
    });

    it("should detect iMessage bridge bot", () => {
      expect(isBridgeBot("@imessagebot:appmeee.com")).toBe(true);
    });

    it("should detect Google Messages bridge bot", () => {
      expect(isBridgeBot("@gmessagesbot:appmeee.com")).toBe(true);
    });

    it("should detect Google Voice bridge bot", () => {
      expect(isBridgeBot("@gvoicebot:appmeee.com")).toBe(true);
    });

    it("should detect LinkedIn bridge bot", () => {
      expect(isBridgeBot("@linkedinbot:appmeee.com")).toBe(true);
    });

    it("should detect Messenger bridge bot", () => {
      expect(isBridgeBot("@messengerbot:appmeee.com")).toBe(true);
    });

    it("should detect Instagram bridge bot", () => {
      expect(isBridgeBot("@instagrambot:appmeee.com")).toBe(true);
    });

    it("should detect mautrix bridge bots", () => {
      expect(isBridgeBot("@mautrix-whatsapp:appmeee.com")).toBe(true);
      expect(isBridgeBot("@mautrix-discord:appmeee.com")).toBe(true);
      expect(isBridgeBot("@mautrix-signal:appmeee.com")).toBe(true);
      expect(isBridgeBot("@mautrix-telegram:appmeee.com")).toBe(true);
    });

    it("should be case-insensitive", () => {
      expect(isBridgeBot("@DiscordBot:appmeee.com")).toBe(true);
      expect(isBridgeBot("@WHATSAPPBOT:appmeee.com")).toBe(true);
      expect(isBridgeBot("@Mautrix-Signal:appmeee.com")).toBe(true);
    });

    it("should NOT match real users", () => {
      expect(isBridgeBot("@jeff:appmeee.com")).toBe(false);
      expect(isBridgeBot("@alice:matrix.org")).toBe(false);
    });

    it("should NOT match bridge puppet users", () => {
      // Bridge puppets represent real people on the other side
      expect(isBridgeBot("@discord_123456:appmeee.com")).toBe(false);
      expect(isBridgeBot("@whatsapp_15551234567:appmeee.com")).toBe(false);
    });
  });

  describe("isBotStatusMessage", () => {
    it("should match 'logged in' status messages from bots", () => {
      expect(
        isBotStatusMessage(
          "@discordbot:appmeee.com",
          "You're logged in as @angrygremlin0",
        ),
      ).toBe(true);
    });

    it("should match 'signed in' messages from bots", () => {
      expect(
        isBotStatusMessage(
          "@whatsappbot:appmeee.com",
          "Successfully signed in to WhatsApp",
        ),
      ).toBe(true);
    });

    it("should match 'authenticated' messages from bots", () => {
      expect(
        isBotStatusMessage(
          "@telegrambot:appmeee.com",
          "Authenticated with Telegram API",
        ),
      ).toBe(true);
    });

    it("should match 'connected' messages from bots", () => {
      expect(
        isBotStatusMessage(
          "@signalbot:appmeee.com",
          "Connected to Signal",
        ),
      ).toBe(true);
    });

    it("should match 'bridge is running' messages from bots", () => {
      expect(
        isBotStatusMessage(
          "@discordbot:appmeee.com",
          "bridge is now running",
        ),
      ).toBe(true);
    });

    it("should match 'bridge has now running' variant", () => {
      expect(
        isBotStatusMessage(
          "@discordbot:appmeee.com",
          "bridge has now running",
        ),
      ).toBe(true);
    });

    it("should match 'successfully' messages from bots", () => {
      expect(
        isBotStatusMessage(
          "@whatsappbot:appmeee.com",
          "Successfully paired your device",
        ),
      ).toBe(true);
    });

    it("should match 'bridge state' messages from bots", () => {
      expect(
        isBotStatusMessage(
          "@telegrambot:appmeee.com",
          "bridge state changed to CONNECTED",
        ),
      ).toBe(true);
    });

    it("should match 'not bridged' error messages from bots", () => {
      expect(
        isBotStatusMessage(
          "@discordbot:appmeee.com",
          "your message was not bridged: error",
        ),
      ).toBe(true);
    });

    it("should NOT filter actual user messages relayed through bots", () => {
      // This is the key test — real user content should pass through
      // even if it comes from a sender that looks like a bot prefix.
      // In practice, user messages come from puppet accounts, not bots.
      expect(
        isBotStatusMessage(
          "@discord_12345:appmeee.com",
          "hey check out this spotify link",
        ),
      ).toBe(false);
    });

    it("should NOT filter messages from real users even with status-like content", () => {
      expect(
        isBotStatusMessage(
          "@jeff:appmeee.com",
          "I just logged in to the game",
        ),
      ).toBe(false);
    });

    it("should NOT filter regular messages from bots that aren't status updates", () => {
      // If somehow a bot sends a non-status message, it should pass through.
      // However, in practice bots only send status messages.
      expect(
        isBotStatusMessage(
          "@discordbot:appmeee.com",
          "Guild channel list updated",
        ),
      ).toBe(false);
    });
  });
});
