/**
 * Discord Voice Service
 *
 * Handles voice channel presence tracking (Phase 1).
 * Separated from DiscordClient to maintain clean architecture.
 */

import {
  Client,
  VoiceChannel as DiscordVoiceChannel,
  StageChannel,
  Guild,
  VoiceState,
  ChannelType as DiscordChannelType,
} from "discord.js";
import type {
  VoiceChannel,
  VoiceParticipant,
  GuildVoiceState,
  VoiceStateUpdateEvent,
  VoiceStateUpdateHandler,
} from "./voice";
import { getVoiceStateChangeType } from "./voice";
import { DiscordClient } from "./client";

/**
 * Service for Discord voice channel state management.
 * Uses DiscordClient's underlying discord.js Client for voice operations.
 */
export class DiscordVoiceService {
  private discordClient: DiscordClient;

  constructor(discordClient: DiscordClient) {
    this.discordClient = discordClient;
  }

  /**
   * Get the raw discord.js Client (must be initialized)
   */
  private getClient(): Client {
    return this.discordClient.getRawClient();
  }

  /**
   * Get all voice channels with their current participants for all guilds
   */
  async getGuildVoiceStates(): Promise<GuildVoiceState[]> {
    if (!this.discordClient.isInitialized()) {
      await this.discordClient.initialize();
    }

    const client = this.getClient();
    const guildStates: GuildVoiceState[] = [];

    for (const guild of client.guilds.cache.values()) {
      const voiceChannels = this.extractVoiceChannels(guild);

      guildStates.push({
        guildId: guild.id,
        guildName: guild.name,
        guildIcon: guild.iconURL() ?? null,
        channels: voiceChannels,
        memberCount: guild.memberCount,
      });
    }

    return guildStates;
  }

  /**
   * Extract voice channels from a guild
   */
  private extractVoiceChannels(guild: Guild): VoiceChannel[] {
    const voiceChannels: VoiceChannel[] = [];

    for (const channel of guild.channels.cache.values()) {
      if (
        channel.type === DiscordChannelType.GuildVoice ||
        channel.type === DiscordChannelType.GuildStageVoice
      ) {
        const voiceChannel = channel as DiscordVoiceChannel | StageChannel;
        const participants = this.getParticipants(voiceChannel, guild);

        voiceChannels.push({
          id: channel.id,
          name: channel.name,
          guildId: guild.id,
          guildName: guild.name,
          position: channel.position,
          parentId: channel.parentId,
          parentName: channel.parent?.name ?? null,
          participants,
          userLimit: voiceChannel.userLimit,
          bitrate: voiceChannel.bitrate,
          rtcRegion: voiceChannel.rtcRegion,
        });
      }
    }

    // Sort by position for consistent display
    return voiceChannels.sort((a, b) => a.position - b.position);
  }

  /**
   * Get participants in a specific voice channel
   */
  private getParticipants(
    channel: DiscordVoiceChannel | StageChannel,
    _guild: Guild,
  ): VoiceParticipant[] {
    const participants: VoiceParticipant[] = [];

    // channel.members is Collection<Snowflake, GuildMember>
    for (const [memberId, member] of channel.members) {
      const voiceState = member.voice;

      participants.push({
        userId: memberId,
        username: member.user.username,
        discriminator: member.user.discriminator,
        avatar: member.user.avatarURL() ?? null,
        nickname: member.nickname,
        voiceState: {
          selfMute: voiceState.selfMute ?? false,
          selfDeaf: voiceState.selfDeaf ?? false,
          streaming: voiceState.streaming ?? false,
          video: voiceState.selfVideo ?? false,
        },
        speaking: false, // Updated via voice activity detection
      });
    }

    return participants;
  }

  /**
   * Convert discord.js VoiceState to our VoiceParticipant type
   */
  private convertVoiceState(voiceState: VoiceState): VoiceParticipant | null {
    const member = voiceState.member;
    if (!member) return null;

    return {
      userId: member.id,
      username: member.user.username,
      discriminator: member.user.discriminator,
      avatar: member.user.avatarURL() ?? null,
      nickname: member.nickname,
      voiceState: {
        selfMute: voiceState.selfMute ?? false,
        selfDeaf: voiceState.selfDeaf ?? false,
        streaming: voiceState.streaming ?? false,
        video: voiceState.selfVideo ?? false,
      },
      speaking: false,
    };
  }

  /**
   * Set up voice state event handlers for real-time updates
   */
  setupEventHandlers(onVoiceStateUpdate: VoiceStateUpdateHandler): void {
    const client = this.getClient();

    client.on("voiceStateUpdate", (oldState, newState) => {
      const type = getVoiceStateChangeType(
        oldState.channelId,
        newState.channelId,
      );
      const participant = this.convertVoiceState(newState);

      if (!participant) return;

      // Convert timestamp to Date if present
      const requestToSpeakTimestamp = newState.requestToSpeakTimestamp
        ? new Date(newState.requestToSpeakTimestamp)
        : null;

      const event: VoiceStateUpdateEvent = {
        type,
        userId: newState.id,
        guildId: newState.guild.id,
        oldChannelId: oldState.channelId,
        newChannelId: newState.channelId,
        voiceState: {
          userId: newState.id,
          channelId: newState.channelId,
          guildId: newState.guild.id,
          selfMute: newState.selfMute ?? false,
          selfDeaf: newState.selfDeaf ?? false,
          mute: newState.mute ?? false,
          deaf: newState.deaf ?? false,
          streaming: newState.streaming ?? false,
          video: newState.selfVideo ?? false,
          suppress: newState.suppress ?? false,
          requestToSpeakTimestamp,
        },
      };

      onVoiceStateUpdate(event);
    });
  }

  /**
   * Get voice channel info for a specific channel
   */
  async getVoiceChannelInfo(channelId: string): Promise<VoiceChannel | null> {
    if (!this.discordClient.isInitialized()) {
      await this.discordClient.initialize();
    }

    const client = this.getClient();
    const channel = client.channels.cache.get(channelId);

    if (!channel) return null;

    if (
      channel.type !== DiscordChannelType.GuildVoice &&
      channel.type !== DiscordChannelType.GuildStageVoice
    ) {
      return null;
    }

    const voiceChannel = channel as DiscordVoiceChannel | StageChannel;
    const guild = voiceChannel.guild;
    const participants = this.getParticipants(voiceChannel, guild);

    return {
      id: channel.id,
      name: channel.name,
      guildId: guild.id,
      guildName: guild.name,
      position: channel.position,
      parentId: channel.parentId,
      parentName: channel.parent?.name ?? null,
      participants,
      userLimit: voiceChannel.userLimit,
      bitrate: voiceChannel.bitrate,
      rtcRegion: voiceChannel.rtcRegion,
    };
  }

  /**
   * Get voice states for a specific guild only
   */
  async getGuildVoiceState(guildId: string): Promise<GuildVoiceState | null> {
    if (!this.discordClient.isInitialized()) {
      await this.discordClient.initialize();
    }

    const client = this.getClient();
    const guild = client.guilds.cache.get(guildId);

    if (!guild) return null;

    const voiceChannels = this.extractVoiceChannels(guild);

    return {
      guildId: guild.id,
      guildName: guild.name,
      guildIcon: guild.iconURL() ?? null,
      channels: voiceChannels,
      memberCount: guild.memberCount,
    };
  }
}

/**
 * Create a DiscordVoiceService from a DiscordClient
 */
export function createVoiceService(
  discordClient: DiscordClient,
): DiscordVoiceService {
  return new DiscordVoiceService(discordClient);
}
