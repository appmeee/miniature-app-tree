import { shell } from "electron";
import { EventEmitter } from "events";

export interface VoiceJoinResult {
  success: boolean;
  error?: string;
}

export interface DiscordVoiceEvents {
  "join-requested": (guildId: string, channelId: string) => void;
  "join-success": (guildId: string, channelId: string) => void;
  "join-error": (error: string) => void;
}

/**
 * Discord Voice Service
 *
 * Handles voice channel deep links to open Discord desktop/web app.
 * Phase 2 of Discord Voice Integration - enables "Join in Discord" from desktop app.
 *
 * Uses Discord deep links (discord://) which work when Discord is installed,
 * or falls back to web URL (https://discord.com/channels/...).
 */
export class DiscordVoiceService extends EventEmitter {
  /**
   * Open a Discord voice channel via deep link
   * This will open the Discord app (if installed) or Discord web
   *
   * @param guildId - Discord server/guild ID
   * @param channelId - Voice channel ID
   * @param preferApp - If true, try discord:// protocol first (default: true)
   */
  async joinVoiceChannel(
    guildId: string,
    channelId: string,
    preferApp = true,
  ): Promise<VoiceJoinResult> {
    if (!guildId || !channelId) {
      const error = "Guild ID and Channel ID are required";
      this.emit("join-error", error);
      return { success: false, error };
    }

    this.emit("join-requested", guildId, channelId);

    try {
      if (preferApp) {
        // Try Discord app deep link first
        // Format: discord://discord.com/channels/{guildId}/{channelId}
        const discordAppUrl = `discord://discord.com/channels/${guildId}/${channelId}`;

        console.log(`[Discord Voice] Opening Discord app: ${discordAppUrl}`);

        // shell.openExternal returns a promise that resolves when the URL is opened
        // It will use the system's default handler for discord:// protocol
        await shell.openExternal(discordAppUrl);

        this.emit("join-success", guildId, channelId);
        return { success: true };
      } else {
        // Use web URL directly
        return this.openWebFallback(guildId, channelId);
      }
    } catch (error) {
      console.warn(
        "[Discord Voice] Discord app deep link failed, trying web fallback",
      );
      // If discord:// protocol fails, fall back to web
      return this.openWebFallback(guildId, channelId);
    }
  }

  /**
   * Open voice channel in Discord web
   */
  private async openWebFallback(
    guildId: string,
    channelId: string,
  ): Promise<VoiceJoinResult> {
    try {
      const webUrl = `https://discord.com/channels/${guildId}/${channelId}`;
      console.log(`[Discord Voice] Opening Discord web: ${webUrl}`);

      await shell.openExternal(webUrl);

      this.emit("join-success", guildId, channelId);
      return { success: true };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to open Discord";
      console.error("[Discord Voice] Error opening Discord:", error);
      this.emit("join-error", message);
      return { success: false, error: message };
    }
  }

  /**
   * Open Discord to a specific server (guild)
   */
  async openGuild(guildId: string): Promise<VoiceJoinResult> {
    if (!guildId) {
      return { success: false, error: "Guild ID is required" };
    }

    try {
      const url = `discord://discord.com/channels/${guildId}`;
      await shell.openExternal(url);
      return { success: true };
    } catch {
      // Fallback to web
      try {
        await shell.openExternal(`https://discord.com/channels/${guildId}`);
        return { success: true };
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Failed to open Discord";
        return { success: false, error: message };
      }
    }
  }

  /**
   * Open Discord DMs
   */
  async openDMs(): Promise<VoiceJoinResult> {
    try {
      // @me is the DMs "guild"
      await shell.openExternal("discord://discord.com/channels/@me");
      return { success: true };
    } catch {
      try {
        await shell.openExternal("https://discord.com/channels/@me");
        return { success: true };
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Failed to open Discord";
        return { success: false, error: message };
      }
    }
  }

  /**
   * Generate a Discord channel URL (for display/copying)
   */
  getChannelUrl(
    guildId: string,
    channelId: string,
    useAppProtocol = false,
  ): string {
    if (useAppProtocol) {
      return `discord://discord.com/channels/${guildId}/${channelId}`;
    }
    return `https://discord.com/channels/${guildId}/${channelId}`;
  }
}

// Singleton instance
let discordVoiceService: DiscordVoiceService | null = null;

export function getDiscordVoiceService(): DiscordVoiceService {
  if (!discordVoiceService) {
    discordVoiceService = new DiscordVoiceService();
  }
  return discordVoiceService;
}
