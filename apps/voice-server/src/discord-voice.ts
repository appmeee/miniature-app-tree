import {
  Client,
  GatewayIntentBits,
  VoiceChannel,
  type Guild,
  type VoiceState,
} from 'discord.js';
import {
  joinVoiceChannel,
  VoiceConnectionStatus,
  entersState,
  createAudioPlayer,
  createAudioResource,
  VoiceConnection,
  AudioReceiveStream,
  EndBehaviorType,
  StreamType,
  type AudioPlayer,
  type DiscordGatewayAdapterCreator,
} from '@discordjs/voice';
import { Readable } from 'stream';
import { EventEmitter } from 'events';
import type { VoiceParticipant, VoiceChannelState } from './types.js';

export interface DiscordVoiceEvents {
  ready: () => void;
  error: (error: Error) => void;
  voiceStateUpdate: (guildId: string, channelId: string, participant: VoiceParticipant, action: 'joined' | 'left' | 'updated') => void;
  speaking: (guildId: string, channelId: string, userId: string, speaking: boolean) => void;
  botConnected: (guildId: string, channelId: string) => void;
  botDisconnected: (guildId: string, channelId: string) => void;
}

/**
 * Discord Voice Client
 *
 * Manages Discord bot connections to voice channels.
 * Handles receiving and sending audio from/to Discord.
 */
export class DiscordVoiceClient extends EventEmitter {
  private client: Client;
  private connections: Map<string, VoiceConnection> = new Map();
  private audioPlayers: Map<string, ReturnType<typeof createAudioPlayer>> = new Map();
  private isReady = false;

  constructor(token: string) {
    super();

    this.client = new Client({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.GuildMembers,
      ],
    });

    this.setupEventHandlers();
    this.login(token);
  }

  private async login(token: string): Promise<void> {
    try {
      await this.client.login(token);
    } catch (error) {
      this.emit('error', error instanceof Error ? error : new Error(String(error)));
    }
  }

  private setupEventHandlers(): void {
    this.client.on('ready', () => {
      this.isReady = true;
      console.log(`[Discord] Bot ready as ${this.client.user?.tag}`);
      this.emit('ready');
    });

    this.client.on('error', (error) => {
      console.error('[Discord] Client error:', error);
      this.emit('error', error);
    });

    // Track voice state changes
    this.client.on('voiceStateUpdate', (oldState, newState) => {
      this.handleVoiceStateUpdate(oldState, newState);
    });
  }

  private handleVoiceStateUpdate(oldState: VoiceState, newState: VoiceState): void {
    const userId = newState.id;
    const member = newState.member;

    if (!member || member.user.bot) return; // Ignore bot voice state changes

    const participant: VoiceParticipant = {
      id: userId,
      name: member.displayName,
      avatar: member.user.displayAvatarURL(),
      source: 'discord',
      speaking: false,
      muted: newState.selfMute ?? false,
      deafened: newState.selfDeaf ?? false,
    };

    // User joined a voice channel
    if (!oldState.channelId && newState.channelId) {
      this.emit('voiceStateUpdate', newState.guild.id, newState.channelId, participant, 'joined');
    }
    // User left a voice channel
    else if (oldState.channelId && !newState.channelId) {
      this.emit('voiceStateUpdate', oldState.guild.id, oldState.channelId, participant, 'left');
    }
    // User moved to a different channel
    else if (oldState.channelId !== newState.channelId) {
      if (oldState.channelId) {
        this.emit('voiceStateUpdate', oldState.guild.id, oldState.channelId, participant, 'left');
      }
      if (newState.channelId) {
        this.emit('voiceStateUpdate', newState.guild.id, newState.channelId, participant, 'joined');
      }
    }
    // User updated their voice state (mute/deafen)
    else if (newState.channelId) {
      this.emit('voiceStateUpdate', newState.guild.id, newState.channelId, participant, 'updated');
    }
  }

  /**
   * Get connection key for a channel
   */
  private getConnectionKey(guildId: string, channelId: string): string {
    return `${guildId}:${channelId}`;
  }

  /**
   * Join a Discord voice channel
   */
  async joinChannel(guildId: string, channelId: string): Promise<VoiceConnection> {
    const key = this.getConnectionKey(guildId, channelId);

    // Check if already connected
    const existing = this.connections.get(key);
    if (existing && existing.state.status !== VoiceConnectionStatus.Destroyed) {
      return existing;
    }

    const guild = await this.client.guilds.fetch(guildId);
    const channel = await guild.channels.fetch(channelId);

    if (!channel || !(channel instanceof VoiceChannel)) {
      throw new Error(`Channel ${channelId} is not a voice channel`);
    }

    console.log(`[Discord] Joining voice channel: ${channel.name} in ${guild.name}`);

    // Cast adapter creator to work around discord.js type mismatch
    const connection = joinVoiceChannel({
      channelId: channel.id,
      guildId: guild.id,
      adapterCreator: guild.voiceAdapterCreator as unknown as DiscordGatewayAdapterCreator,
      selfDeaf: false, // We need to hear others
      selfMute: false, // We need to speak
    });

    // Wait for connection to be ready
    try {
      await entersState(connection, VoiceConnectionStatus.Ready, 30_000);
    } catch (error) {
      connection.destroy();
      throw new Error(`Failed to connect to voice channel: ${error}`);
    }

    // Set up audio player for this connection
    const player = createAudioPlayer();
    connection.subscribe(player);
    this.audioPlayers.set(key, player);

    // Set up audio receiver
    this.setupAudioReceiver(connection, guildId, channelId);

    // Handle connection state changes
    connection.on('stateChange', (oldState, newState) => {
      console.log(`[Discord] Connection ${key} state: ${oldState.status} -> ${newState.status}`);

      if (newState.status === VoiceConnectionStatus.Disconnected) {
        // Try to reconnect
        try {
          entersState(connection, VoiceConnectionStatus.Ready, 5_000).catch(() => {
            connection.destroy();
            this.connections.delete(key);
            this.audioPlayers.delete(key);
            this.emit('botDisconnected', guildId, channelId);
          });
        } catch {
          // Ignore
        }
      } else if (newState.status === VoiceConnectionStatus.Destroyed) {
        this.connections.delete(key);
        this.audioPlayers.delete(key);
        this.emit('botDisconnected', guildId, channelId);
      }
    });

    this.connections.set(key, connection);
    this.emit('botConnected', guildId, channelId);

    return connection;
  }

  /**
   * Set up audio receiver for a voice connection
   */
  private setupAudioReceiver(connection: VoiceConnection, guildId: string, channelId: string): void {
    const receiver = connection.receiver;

    // Track when users start/stop speaking
    receiver.speaking.on('start', (userId) => {
      console.log(`[Discord] User ${userId} started speaking in ${channelId}`);
      this.emit('speaking', guildId, channelId, userId, true);
    });

    receiver.speaking.on('end', (userId) => {
      console.log(`[Discord] User ${userId} stopped speaking in ${channelId}`);
      this.emit('speaking', guildId, channelId, userId, false);
    });
  }

  /**
   * Subscribe to a user's audio stream
   *
   * @returns The audio stream, or null if user is not speaking
   */
  subscribeToUser(guildId: string, channelId: string, userId: string): AudioReceiveStream | null {
    const key = this.getConnectionKey(guildId, channelId);
    const connection = this.connections.get(key);

    if (!connection) {
      console.warn(`[Discord] No connection found for ${key}`);
      return null;
    }

    try {
      const stream = connection.receiver.subscribe(userId, {
        end: {
          behavior: EndBehaviorType.Manual,
        },
      });
      return stream;
    } catch (error) {
      console.error(`[Discord] Failed to subscribe to user ${userId}:`, error);
      return null;
    }
  }

  /**
   * Get the audio player for a channel
   */
  getAudioPlayer(guildId: string, channelId: string): AudioPlayer | null {
    const key = this.getConnectionKey(guildId, channelId);
    return this.audioPlayers.get(key) ?? null;
  }

  /**
   * Play an Opus audio stream to a Discord voice channel
   * @param guildId Guild ID
   * @param channelId Channel ID
   * @param opusStream Readable stream of Opus-encoded audio
   */
  playOpusStream(guildId: string, channelId: string, opusStream: Readable): void {
    const key = this.getConnectionKey(guildId, channelId);
    const player = this.audioPlayers.get(key);

    if (!player) {
      console.warn(`[Discord] No audio player for ${key}`);
      return;
    }

    try {
      const resource = createAudioResource(opusStream, {
        inputType: StreamType.Opus,
      });
      player.play(resource);
      console.log(`[Discord] Playing audio to ${channelId}`);
    } catch (error) {
      console.error(`[Discord] Failed to play audio:`, error);
    }
  }

  /**
   * Play raw PCM audio to a Discord voice channel
   * The PCM data will be encoded to Opus before sending
   * @param guildId Guild ID
   * @param channelId Channel ID
   * @param pcmStream Readable stream of signed 16-bit little-endian PCM audio at 48kHz stereo
   */
  playPcmStream(guildId: string, channelId: string, pcmStream: Readable): void {
    const key = this.getConnectionKey(guildId, channelId);
    const player = this.audioPlayers.get(key);

    if (!player) {
      console.warn(`[Discord] No audio player for ${key}`);
      return;
    }

    try {
      const resource = createAudioResource(pcmStream, {
        inputType: StreamType.Raw,
        inlineVolume: false,
      });
      player.play(resource);
      console.log(`[Discord] Playing PCM audio to ${channelId}`);
    } catch (error) {
      console.error(`[Discord] Failed to play PCM audio:`, error);
    }
  }

  /**
   * Leave a Discord voice channel
   */
  leaveChannel(guildId: string, channelId: string): void {
    const key = this.getConnectionKey(guildId, channelId);
    const connection = this.connections.get(key);

    if (connection) {
      connection.destroy();
      this.connections.delete(key);
      this.audioPlayers.delete(key);
      console.log(`[Discord] Left voice channel ${channelId}`);
    }
  }

  /**
   * Check if bot is connected to a channel
   */
  isConnected(guildId: string, channelId: string): boolean {
    const key = this.getConnectionKey(guildId, channelId);
    const connection = this.connections.get(key);
    return connection?.state.status === VoiceConnectionStatus.Ready;
  }

  /**
   * Get current voice channel state
   */
  async getChannelState(guildId: string, channelId: string): Promise<VoiceChannelState | null> {
    try {
      const guild = await this.client.guilds.fetch(guildId);
      const channel = await guild.channels.fetch(channelId);

      if (!channel || !(channel instanceof VoiceChannel)) {
        return null;
      }

      const participants: VoiceParticipant[] = [];

      for (const [memberId, member] of channel.members) {
        if (member.user.bot) continue; // Skip bots

        const voiceState = member.voice;
        participants.push({
          id: memberId,
          name: member.displayName,
          avatar: member.user.displayAvatarURL(),
          source: 'discord',
          speaking: false, // Would need to track this separately
          muted: voiceState.selfMute ?? false,
          deafened: voiceState.selfDeaf ?? false,
        });
      }

      return {
        guildId: guild.id,
        guildName: guild.name,
        channelId: channel.id,
        channelName: channel.name,
        participants,
        botConnected: this.isConnected(guildId, channelId),
      };
    } catch (error) {
      console.error(`[Discord] Failed to get channel state:`, error);
      return null;
    }
  }

  /**
   * Get all guilds the bot is in
   */
  async getGuilds(): Promise<Guild[]> {
    const guilds = await this.client.guilds.fetch();
    return Promise.all(guilds.map((g) => g.fetch()));
  }

  /**
   * Disconnect and cleanup
   */
  async destroy(): Promise<void> {
    // Leave all voice channels
    for (const connection of this.connections.values()) {
      connection.destroy();
    }
    this.connections.clear();
    this.audioPlayers.clear();

    // Disconnect the client
    await this.client.destroy();
  }

  /**
   * Check if the client is ready
   */
  get ready(): boolean {
    return this.isReady;
  }
}
