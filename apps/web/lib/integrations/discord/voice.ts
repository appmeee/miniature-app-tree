/**
 * Discord Voice Channel State Management
 *
 * Phase 1 of Discord Voice Integration: Voice channel presence tracking.
 * Shows who is in each voice channel without joining capabilities.
 */

// Voice state for a single user
export interface DiscordVoiceState {
  userId: string;
  channelId: string | null;
  guildId: string;
  selfMute: boolean;
  selfDeaf: boolean;
  mute: boolean; // Server muted
  deaf: boolean; // Server deafened
  streaming: boolean; // Screen sharing
  video: boolean; // Camera on
  suppress: boolean; // Suppressed in stage channel
  requestToSpeakTimestamp: Date | null;
}

// User info for display in voice channel
export interface VoiceParticipant {
  userId: string;
  username: string;
  discriminator: string;
  avatar: string | null;
  nickname: string | null; // Guild-specific nickname
  voiceState: Pick<
    DiscordVoiceState,
    "selfMute" | "selfDeaf" | "streaming" | "video"
  >;
  speaking: boolean; // Updated via voice activity
}

// Voice channel with participants
export interface VoiceChannel {
  id: string;
  name: string;
  guildId: string;
  guildName: string;
  position: number;
  parentId: string | null; // Category ID
  parentName: string | null; // Category name
  participants: VoiceParticipant[];
  userLimit: number; // 0 = unlimited
  bitrate: number; // In bps
  rtcRegion: string | null; // Voice region
}

// Guild voice state (all voice channels in a guild)
export interface GuildVoiceState {
  guildId: string;
  guildName: string;
  guildIcon: string | null;
  channels: VoiceChannel[];
  memberCount: number; // For context
}

// Event payloads for voice state updates
export interface VoiceStateUpdateEvent {
  type: "join" | "leave" | "move" | "update";
  userId: string;
  guildId: string;
  oldChannelId: string | null;
  newChannelId: string | null;
  voiceState: DiscordVoiceState;
}

// Callback types for voice event handlers
export type VoiceStateUpdateHandler = (event: VoiceStateUpdateEvent) => void;
export type SpeakingUpdateHandler = (
  userId: string,
  channelId: string,
  speaking: boolean,
) => void;

/**
 * Determine the type of voice state change
 */
export function getVoiceStateChangeType(
  oldChannelId: string | null,
  newChannelId: string | null,
): VoiceStateUpdateEvent["type"] {
  if (!oldChannelId && newChannelId) return "join";
  if (oldChannelId && !newChannelId) return "leave";
  if (oldChannelId && newChannelId && oldChannelId !== newChannelId)
    return "move";
  return "update";
}

/**
 * Generate Discord link to join a voice channel
 * Uses https URL which works universally - browser will prompt to open in Discord app if installed
 */
export function getDiscordVoiceLink(
  guildId: string,
  channelId: string,
): string {
  return `https://discord.com/channels/${guildId}/${channelId}`;
}

/**
 * Generate Discord web link to voice channel
 */
export function getDiscordVoiceWebLink(
  guildId: string,
  channelId: string,
): string {
  return `https://discord.com/channels/${guildId}/${channelId}`;
}
