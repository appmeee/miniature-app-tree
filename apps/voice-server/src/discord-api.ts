/**
 * Discord REST API Client
 *
 * Makes Discord API calls using user tokens.
 * Used to fetch guilds and channels without needing a bot.
 */

const DISCORD_API_BASE = 'https://discord.com/api/v10';
const MAX_RETRIES = 3;

/**
 * Helper to make rate-limit-aware API calls with retry logic
 */
async function discordFetch(
  url: string,
  token: string,
  retries = MAX_RETRIES
): Promise<Response> {
  const response = await fetch(url, {
    headers: {
      Authorization: token,
      'Content-Type': 'application/json',
    },
  });

  // Handle rate limiting with retry
  if (response.status === 429 && retries > 0) {
    const data = await response.json() as { retry_after?: number };
    const retryAfter = (data.retry_after || 1) * 1000; // Convert to ms
    console.log(`[DiscordAPI] Rate limited, waiting ${retryAfter}ms before retry...`);
    await new Promise(resolve => setTimeout(resolve, retryAfter + 100)); // Add buffer
    return discordFetch(url, token, retries - 1);
  }

  return response;
}

export interface DiscordGuild {
  id: string;
  name: string;
  icon: string | null;
  owner: boolean;
  permissions: string;
}

export interface DiscordChannel {
  id: string;
  name: string;
  type: number;
  guild_id?: string;
  position?: number;
  parent_id?: string | null;
  bitrate?: number;
  user_limit?: number;
}

export interface VoiceChannelInfo {
  id: string;
  name: string;
  guildId: string;
  guildName: string;
  guildIcon: string | null;
  position: number;
  userLimit: number;
  bitrate: number;
}

export interface GuildWithChannels {
  id: string;
  name: string;
  icon: string | null;
  voiceChannels: {
    id: string;
    name: string;
    position: number;
    userLimit: number;
  }[];
}

// Channel type constants
const CHANNEL_TYPE_GUILD_VOICE = 2;
const CHANNEL_TYPE_GUILD_STAGE_VOICE = 13;

/**
 * Fetch user's guilds using their token.
 */
export async function fetchUserGuilds(token: string): Promise<DiscordGuild[]> {
  const response = await discordFetch(`${DISCORD_API_BASE}/users/@me/guilds`, token);

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Failed to fetch guilds: ${response.status} - ${error}`);
  }

  return response.json() as Promise<DiscordGuild[]>;
}

/**
 * Fetch channels for a guild using user token.
 */
export async function fetchGuildChannels(
  token: string,
  guildId: string
): Promise<DiscordChannel[]> {
  const response = await discordFetch(`${DISCORD_API_BASE}/guilds/${guildId}/channels`, token);

  if (!response.ok) {
    // User might not have permission to view channels in this guild
    if (response.status === 403) {
      return [];
    }
    const error = await response.text();
    throw new Error(`Failed to fetch channels for ${guildId}: ${response.status} - ${error}`);
  }

  return response.json() as Promise<DiscordChannel[]>;
}

/**
 * Fetch all voice channels the user has access to.
 * Returns guilds with their voice channels.
 */
export async function fetchUserVoiceChannels(token: string): Promise<GuildWithChannels[]> {
  console.log('[DiscordAPI] Fetching user guilds...');
  const guilds = await fetchUserGuilds(token);
  console.log(`[DiscordAPI] Found ${guilds.length} guilds`);

  const results: GuildWithChannels[] = [];

  // Fetch channels for each guild (with rate limit awareness)
  for (const guild of guilds) {
    try {
      const channels = await fetchGuildChannels(token, guild.id);

      // Filter to only voice channels
      const voiceChannels = channels
        .filter(
          (ch) =>
            ch.type === CHANNEL_TYPE_GUILD_VOICE ||
            ch.type === CHANNEL_TYPE_GUILD_STAGE_VOICE
        )
        .map((ch) => ({
          id: ch.id,
          name: ch.name,
          position: ch.position ?? 0,
          userLimit: ch.user_limit ?? 0,
        }))
        .sort((a, b) => a.position - b.position);

      // Debug: log channel counts per guild
      console.log(`[DiscordAPI] ${guild.name}: ${channels.length} total channels, ${voiceChannels.length} voice channels`);

      if (voiceChannels.length > 0) {
        results.push({
          id: guild.id,
          name: guild.name,
          icon: guild.icon,
          voiceChannels,
        });
      }

      // Delay between requests to stay well under rate limits
      // Discord allows ~50 requests/second, but user tokens may have stricter limits
      await new Promise((resolve) => setTimeout(resolve, 100));
    } catch (error) {
      console.warn(`[DiscordAPI] Failed to fetch channels for guild ${guild.name}:`, error);
      // Continue with other guilds
    }
  }

  console.log(`[DiscordAPI] Found ${results.length} guilds with voice channels`);
  return results;
}

/**
 * Get guild icon URL.
 */
export function getGuildIconUrl(guildId: string, iconHash: string | null): string | null {
  if (!iconHash) return null;
  const ext = iconHash.startsWith('a_') ? 'gif' : 'png';
  return `https://cdn.discordapp.com/icons/${guildId}/${iconHash}.${ext}`;
}
