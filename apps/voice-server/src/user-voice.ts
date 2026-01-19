/**
 * User Voice Connection Manager
 *
 * Manages Discord voice connections using user tokens.
 * Each user gets their own Discord client instance that connects to voice
 * as themselves (not as a bot).
 *
 * This provides a better experience since the user appears in Discord
 * as themselves rather than through a bot relay.
 *
 * NOTE: Uses patched discord.js with user token support via:
 * - rest.authPrefix: '' (no "Bot " prefix on Authorization header)
 * - ws.identifyProperties: custom browser/device to avoid bot detection
 */

import {
  Client,
  GatewayIntentBits,
} from 'discord.js';
import {
  joinVoiceChannel,
  VoiceConnectionStatus,
  entersState,
  VoiceConnection,
  type DiscordGatewayAdapterCreator,
} from '@discordjs/voice';
import { EventEmitter } from 'events';
import { getDiscordTokenFromBridge } from './bridge-db.js';
import { UserAudioForwarder } from './audio/user-audio-forwarder.js';

interface UserConnection {
  client: Client;
  connection: VoiceConnection | null;
  audioForwarder: UserAudioForwarder | null;
  guildId: string;
  channelId: string;
  matrixUserId: string;
  createdAt: Date;
}

// Cache Discord clients for faster reconnects (don't re-login every time)
interface CachedClient {
  client: Client;
  matrixUserId: string;
  lastUsed: Date;
  destroyTimeout?: NodeJS.Timeout;
  voiceStates: Map<string, VoiceParticipant>; // channelId:memberId -> participant
}

// Voice participant data (tracked via user's client)
export interface VoiceParticipant {
  memberId: string;
  username: string;
  displayName: string;
  avatar: string | null;
  guildId: string;
  channelId: string;
  selfMute: boolean;
  selfDeaf: boolean;
  serverMute: boolean;
  serverDeaf: boolean;
  streaming: boolean;
  video: boolean;
}

// Voice state for a channel (with participants)
export interface ChannelVoiceState {
  channelId: string;
  channelName: string;
  participants: VoiceParticipant[];
}

// Voice state for a guild (all channels)
export interface GuildVoiceStateData {
  guildId: string;
  guildName: string;
  guildIcon: string | null;
  channels: ChannelVoiceState[];
}

// Keep clients alive for 5 minutes after disconnect
const CLIENT_CACHE_TTL_MS = 5 * 60 * 1000;

export interface UserVoiceEvents {
  userConnected: (userId: string, guildId: string, channelId: string) => void;
  userDisconnected: (userId: string, guildId: string, channelId: string) => void;
  error: (userId: string, error: Error) => void;
}

/**
 * Manages per-user Discord voice connections.
 */
export class UserVoiceManager extends EventEmitter {
  private userConnections: Map<string, UserConnection> = new Map();
  private clientCache: Map<string, CachedClient> = new Map();

  constructor() {
    super();
  }

  /**
   * Get or create a Discord client for a user.
   * Reuses cached clients for faster reconnects.
   */
  private async getOrCreateClient(
    appUserId: string,
    matrixUserId: string,
    token: string
  ): Promise<Client> {
    // Check cache first
    const cached = this.clientCache.get(appUserId);
    if (cached && cached.client.isReady()) {
      console.log(`[UserVoice] ⚡ Reusing cached Discord client for ${appUserId}`);
      // Clear any pending destroy timeout
      if (cached.destroyTimeout) {
        clearTimeout(cached.destroyTimeout);
        cached.destroyTimeout = undefined;
      }
      cached.lastUsed = new Date();
      return cached.client;
    }

    // Create new client
    console.log(`[UserVoice] Creating new Discord client for ${appUserId}...`);
    const client = new Client({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildVoiceStates,
      ],
      rest: {
        authPrefix: '' as 'Bot',
      },
      ws: {
        // @ts-expect-error - identifyProperties added via patch
        identifyProperties: {
          browser: 'Chrome',
          device: '',
          os: 'Windows',
        },
      },
    });

    await client.login(token);

    // Wait for ready
    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Login timeout')), 15000);
      client.once('ready', () => {
        clearTimeout(timeout);
        resolve();
      });
      client.once('error', (err: Error) => {
        clearTimeout(timeout);
        reject(err);
      });
    });

    console.log(`[UserVoice] Logged in as ${client.user?.tag}`);

    // Create voice states map
    const voiceStates = new Map<string, VoiceParticipant>();

    // Initialize voice states from all guilds the client is in
    for (const [, guild] of client.guilds.cache) {
      for (const [, voiceState] of guild.voiceStates.cache) {
        if (voiceState.channelId && voiceState.member) {
          const key = `${voiceState.channelId}:${voiceState.member.id}`;
          voiceStates.set(key, {
            memberId: voiceState.member.id,
            username: voiceState.member.user.username,
            displayName: voiceState.member.displayName,
            avatar: voiceState.member.user.avatarURL(),
            guildId: guild.id,
            channelId: voiceState.channelId,
            selfMute: voiceState.selfMute ?? false,
            selfDeaf: voiceState.selfDeaf ?? false,
            serverMute: voiceState.serverMute ?? false,
            serverDeaf: voiceState.serverDeaf ?? false,
            streaming: voiceState.streaming ?? false,
            video: voiceState.selfVideo ?? false,
          });
        }
      }
    }

    console.log(`[UserVoice] Initialized ${voiceStates.size} voice states for ${appUserId}`);

    // Set up voice state update listener
    client.on('voiceStateUpdate', (oldState, newState) => {
      const cached = this.clientCache.get(appUserId);
      if (!cached) return;

      const member = newState.member;
      if (!member) return;

      // Remove from old channel
      if (oldState.channelId) {
        const oldKey = `${oldState.channelId}:${member.id}`;
        cached.voiceStates.delete(oldKey);
      }

      // Add to new channel
      if (newState.channelId) {
        const newKey = `${newState.channelId}:${member.id}`;
        cached.voiceStates.set(newKey, {
          memberId: member.id,
          username: member.user.username,
          displayName: member.displayName,
          avatar: member.user.avatarURL(),
          guildId: newState.guild.id,
          channelId: newState.channelId,
          selfMute: newState.selfMute ?? false,
          selfDeaf: newState.selfDeaf ?? false,
          serverMute: newState.serverMute ?? false,
          serverDeaf: newState.serverDeaf ?? false,
          streaming: newState.streaming ?? false,
          video: newState.selfVideo ?? false,
        });
      }
    });

    // Cache the client
    this.clientCache.set(appUserId, {
      client,
      matrixUserId,
      lastUsed: new Date(),
      voiceStates,
    });

    return client;
  }

  /**
   * Schedule a cached client for destruction after TTL.
   */
  private scheduleCacheCleanup(appUserId: string): void {
    const cached = this.clientCache.get(appUserId);
    if (!cached) return;

    // Clear existing timeout if any
    if (cached.destroyTimeout) {
      clearTimeout(cached.destroyTimeout);
    }

    // Schedule destruction
    cached.destroyTimeout = setTimeout(() => {
      console.log(`[UserVoice] Cache TTL expired, destroying client for ${appUserId}`);
      try {
        cached.client.destroy();
      } catch {
        // Ignore
      }
      this.clientCache.delete(appUserId);
    }, CLIENT_CACHE_TTL_MS);
  }

  /**
   * Join a voice channel using the user's own Discord token.
   *
   * @param appUserId - The AppMeee user ID
   * @param matrixUserId - The user's Matrix MXID (for token lookup)
   * @param guildId - Discord guild ID
   * @param channelId - Discord voice channel ID
   * @param livekitConfig - LiveKit configuration for audio bridging
   * @returns True if successfully connected, false if no token available
   */
  async joinAsUser(
    appUserId: string,
    matrixUserId: string,
    guildId: string,
    channelId: string,
    livekitConfig?: {
      roomName: string;
      livekitUrl: string;
      livekitToken: string;
    }
  ): Promise<{ success: boolean; connectionType: 'user' | 'bot'; error?: string }> {
    console.log(`[UserVoice] ========== JOIN AS USER ==========`);
    console.log(`[UserVoice] App User ID: ${appUserId}`);
    console.log(`[UserVoice] Matrix MXID: ${matrixUserId}`);
    console.log(`[UserVoice] Guild: ${guildId}, Channel: ${channelId}`);

    // Try to get user's Discord token from bridge
    let token: string | null = null;
    try {
      console.log(`[UserVoice] Querying bridge DB for token...`);
      token = await getDiscordTokenFromBridge(matrixUserId);
      console.log(`[UserVoice] Token query result: ${token ? `Found (${token.length} chars)` : 'NOT FOUND'}`);
    } catch (error) {
      console.log(`[UserVoice] ❌ Bridge DB error:`, error);
      return {
        success: false,
        connectionType: 'bot',
        error: `Bridge DB error: ${error instanceof Error ? error.message : String(error)}`,
      };
    }

    if (!token) {
      console.log(`[UserVoice] ❌ No token for ${appUserId} (MXID: ${matrixUserId})`);
      console.log(`[UserVoice] This means the user hasn't logged into Discord through the mautrix bridge`);
      return {
        success: false,
        connectionType: 'bot',
        error: 'No Discord token found for this Matrix user. User must login to Discord through mautrix bridge first.',
      };
    }

    console.log(`[UserVoice] ✅ Token found, proceeding with user token connection...`);

    // Check if user already has a connection
    const existing = this.userConnections.get(appUserId);
    if (existing) {
      if (existing.guildId === guildId && existing.channelId === channelId) {
        console.log(`[UserVoice] User ${appUserId} already connected to this channel`);
        return { success: true, connectionType: 'user' };
      }
      // Leave old channel first
      await this.disconnect(appUserId);
    }

    // Get or create Discord client (cached for faster reconnects)
    let client: Client;
    try {
      client = await this.getOrCreateClient(appUserId, matrixUserId, token);

      // Fetch guild and channel
      const guild = await client.guilds.fetch(guildId);
      const channel = await guild.channels.fetch(channelId);

      if (!channel || !channel.isVoiceBased()) {
        throw new Error(`Channel ${channelId} is not a voice channel`);
      }

      console.log(`[UserVoice] Joining ${channel.name} in ${guild.name}...`);

      // Join voice channel
      const connection = joinVoiceChannel({
        channelId: channel.id,
        guildId: guild.id,
        adapterCreator: guild.voiceAdapterCreator as unknown as DiscordGatewayAdapterCreator,
        selfDeaf: false,
        selfMute: false,
      });

      // Wait for connection to be ready
      await entersState(connection, VoiceConnectionStatus.Ready, 30_000);

      console.log(`[UserVoice] User ${appUserId} connected to voice as themselves`);

      // Create audio forwarder if LiveKit config is provided
      let audioForwarder: UserAudioForwarder | null = null;
      if (livekitConfig) {
        console.log(`[UserVoice] Setting up audio bridge for ${appUserId}...`);
        audioForwarder = new UserAudioForwarder(
          {
            roomName: livekitConfig.roomName,
            livekitUrl: livekitConfig.livekitUrl,
            livekitToken: livekitConfig.livekitToken,
          },
          connection,
          appUserId
        );

        try {
          await audioForwarder.connect();
          console.log(`[UserVoice] Audio bridge connected for ${appUserId}`);
        } catch (audioError) {
          console.error(`[UserVoice] Failed to setup audio bridge:`, audioError);
          // Continue without audio bridge - user can still be in VC
        }
      }

      // Store connection
      this.userConnections.set(appUserId, {
        client,
        connection,
        audioForwarder,
        guildId,
        channelId,
        matrixUserId,
        createdAt: new Date(),
      });

      // Handle connection state changes
      connection.on('stateChange', (_oldState, newState) => {
        if (newState.status === VoiceConnectionStatus.Destroyed) {
          this.handleDisconnect(appUserId);
        }
      });

      this.emit('userConnected', appUserId, guildId, channelId);

      return { success: true, connectionType: 'user' };
    } catch (error) {
      console.error('[UserVoice] Failed to connect user:', appUserId, error);

      // Schedule cache cleanup on error (don't destroy immediately)
      this.scheduleCacheCleanup(appUserId);

      return {
        success: false,
        connectionType: 'bot',
        error: error instanceof Error ? error.message : 'Failed to connect',
      };
    }
  }

  /**
   * Disconnect a user from voice.
   * Keeps Discord client cached for faster reconnects.
   */
  async disconnect(appUserId: string): Promise<void> {
    const userConnection = this.userConnections.get(appUserId);
    if (!userConnection) return;

    const { connection, audioForwarder, guildId, channelId } = userConnection;

    console.log('[UserVoice] Disconnecting user:', appUserId);

    try {
      // Disconnect audio forwarder first
      if (audioForwarder) {
        await audioForwarder.disconnect();
      }
      // Destroy voice connection but keep client alive
      if (connection) {
        connection.destroy();
      }
      // Schedule client cleanup after TTL (not immediate)
      this.scheduleCacheCleanup(appUserId);
    } catch (error) {
      console.error('[UserVoice] Error disconnecting user:', appUserId, error);
    }

    this.userConnections.delete(appUserId);
    this.emit('userDisconnected', appUserId, guildId, channelId);
  }

  /**
   * Handle unexpected disconnection.
   */
  private handleDisconnect(appUserId: string): void {
    const userConnection = this.userConnections.get(appUserId);
    if (!userConnection) return;

    const { guildId, channelId, audioForwarder } = userConnection;

    console.log(`[UserVoice] User ${appUserId} disconnected unexpectedly`);

    // Cleanup voice but keep client cached
    try {
      // Disconnect audio forwarder first (fire and forget)
      if (audioForwarder) {
        audioForwarder.disconnect().catch(() => {});
      }
      // Schedule client cleanup after TTL
      this.scheduleCacheCleanup(appUserId);
    } catch {
      // Ignore
    }

    this.userConnections.delete(appUserId);
    this.emit('userDisconnected', appUserId, guildId, channelId);
  }

  /**
   * Check if a user is connected via their own token.
   */
  isUserConnected(appUserId: string): boolean {
    const conn = this.userConnections.get(appUserId);
    return !!(conn?.connection?.state.status === VoiceConnectionStatus.Ready);
  }

  /**
   * Get user's voice connection.
   */
  getUserConnection(appUserId: string): VoiceConnection | null {
    return this.userConnections.get(appUserId)?.connection ?? null;
  }

  /**
   * Get stats about user connections.
   */
  getStats(): { activeUserConnections: number } {
    return {
      activeUserConnections: this.userConnections.size,
    };
  }

  /**
   * Get voice states for a user's cached client.
   * Returns all voice participants across all guilds the user is in.
   */
  getVoiceStates(appUserId: string): GuildVoiceStateData[] {
    const cached = this.clientCache.get(appUserId);
    if (!cached || !cached.client.isReady()) {
      return [];
    }

    // Group voice states by guild, then by channel
    const guildMap = new Map<string, {
      guildId: string;
      guildName: string;
      guildIcon: string | null;
      channels: Map<string, { channelId: string; channelName: string; participants: VoiceParticipant[] }>;
    }>();

    // Get guild info from client cache
    for (const [, guild] of cached.client.guilds.cache) {
      guildMap.set(guild.id, {
        guildId: guild.id,
        guildName: guild.name,
        guildIcon: guild.iconURL(),
        channels: new Map(),
      });

      // Initialize voice channels
      for (const [, channel] of guild.channels.cache) {
        if (channel.isVoiceBased()) {
          guildMap.get(guild.id)!.channels.set(channel.id, {
            channelId: channel.id,
            channelName: channel.name,
            participants: [],
          });
        }
      }
    }

    // Add participants to channels
    for (const [, participant] of cached.voiceStates) {
      const guildData = guildMap.get(participant.guildId);
      if (guildData) {
        let channelData = guildData.channels.get(participant.channelId);
        if (!channelData) {
          // Channel might have been created after we cached - try to get it
          const guild = cached.client.guilds.cache.get(participant.guildId);
          const channel = guild?.channels.cache.get(participant.channelId);
          if (channel && channel.isVoiceBased()) {
            channelData = {
              channelId: channel.id,
              channelName: channel.name,
              participants: [],
            };
            guildData.channels.set(channel.id, channelData);
          }
        }
        if (channelData) {
          channelData.participants.push(participant);
        }
      }
    }

    // Convert to array format
    const result: GuildVoiceStateData[] = [];
    for (const [, guildData] of guildMap) {
      result.push({
        guildId: guildData.guildId,
        guildName: guildData.guildName,
        guildIcon: guildData.guildIcon,
        channels: Array.from(guildData.channels.values()),
      });
    }

    return result;
  }

  /**
   * Check if a user has a cached client (for voice state queries).
   */
  hasCachedClient(appUserId: string): boolean {
    const cached = this.clientCache.get(appUserId);
    return !!(cached && cached.client.isReady());
  }

  /**
   * Initialize a client for voice state tracking without joining voice.
   * This allows fetching real-time participant data.
   */
  async initializeClient(
    appUserId: string,
    matrixUserId: string
  ): Promise<{ success: boolean; error?: string }> {
    // Check if already cached
    if (this.hasCachedClient(appUserId)) {
      // Update last used time to keep it alive
      const cached = this.clientCache.get(appUserId)!;
      if (cached.destroyTimeout) {
        clearTimeout(cached.destroyTimeout);
        cached.destroyTimeout = undefined;
      }
      cached.lastUsed = new Date();
      return { success: true };
    }

    // Get token
    let token: string | null = null;
    try {
      token = await getDiscordTokenFromBridge(matrixUserId);
    } catch (error) {
      return {
        success: false,
        error: `Bridge DB error: ${error instanceof Error ? error.message : String(error)}`,
      };
    }

    if (!token) {
      return {
        success: false,
        error: 'No Discord token found for this user',
      };
    }

    // Create and cache client
    try {
      await this.getOrCreateClient(appUserId, matrixUserId, token);
      // Schedule cleanup after TTL (client not actively in voice)
      this.scheduleCacheCleanup(appUserId);
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to initialize client',
      };
    }
  }

  /**
   * Cleanup all connections and cached clients.
   */
  async cleanup(): Promise<void> {
    console.log(`[UserVoice] Cleaning up ${this.userConnections.size} user connections and ${this.clientCache.size} cached clients`);

    const disconnectPromises = Array.from(this.userConnections.keys()).map((userId) =>
      this.disconnect(userId)
    );

    await Promise.all(disconnectPromises);

    // Destroy all cached clients immediately
    for (const [, cached] of this.clientCache) {
      if (cached.destroyTimeout) {
        clearTimeout(cached.destroyTimeout);
      }
      try {
        cached.client.destroy();
      } catch {
        // Ignore
      }
    }
    this.clientCache.clear();
  }
}
