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
 * NOTE: Uses discord.js-selfbot-v13 which supports user tokens, unlike
 * the official discord.js library which only supports bot tokens.
 */

import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { Client, Intents } = require('discord-selfbot');
import {
  joinVoiceChannel,
  VoiceConnectionStatus,
  entersState,
  VoiceConnection,
  type DiscordGatewayAdapterCreator,
} from '@discordjs/voice';
import { EventEmitter } from 'events';
import { getDiscordTokenFromBridge } from './bridge-db.js';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type SelfbotClient = any;

interface UserConnection {
  client: SelfbotClient;
  connection: VoiceConnection | null;
  guildId: string;
  channelId: string;
  matrixUserId: string;
  createdAt: Date;
}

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

  constructor() {
    super();
  }

  /**
   * Join a voice channel using the user's own Discord token.
   *
   * @param appUserId - The AppMeee user ID
   * @param matrixUserId - The user's Matrix MXID (for token lookup)
   * @param guildId - Discord guild ID
   * @param channelId - Discord voice channel ID
   * @returns True if successfully connected, false if no token available
   */
  async joinAsUser(
    appUserId: string,
    matrixUserId: string,
    guildId: string,
    channelId: string
  ): Promise<{ success: boolean; connectionType: 'user' | 'bot'; error?: string }> {
    // Try to get user's Discord token from bridge
    let token: string | null = null;
    try {
      token = await getDiscordTokenFromBridge(matrixUserId);
    } catch (error) {
      console.log(`[UserVoice] Bridge DB not configured or error:`, error);
    }

    if (!token) {
      console.log(`[UserVoice] No token for ${appUserId}, will use bot relay`);
      return { success: false, connectionType: 'bot' };
    }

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

    // Create new client for this user (using selfbot v13 API)
    const client: SelfbotClient = new Client({
      intents: [
        Intents.FLAGS.GUILDS,
        Intents.FLAGS.GUILD_VOICE_STATES,
      ],
      checkUpdate: false,
    });

    try {
      console.log(`[UserVoice] Logging in as user for ${appUserId}...`);
      await client.login(token);

      // Wait for client to be ready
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

      // Fetch guild and channel
      const guild = await client.guilds.fetch(guildId);
      const channel = await guild.channels.fetch(channelId);

      if (!channel || !channel.isVoice?.()) {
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

      // Store connection
      this.userConnections.set(appUserId, {
        client,
        connection,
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
      console.error(`[UserVoice] Failed to connect user ${appUserId}:`, error);

      // Cleanup on error
      try {
        await client.destroy();
      } catch {
        // Ignore cleanup errors
      }

      return {
        success: false,
        connectionType: 'bot',
        error: error instanceof Error ? error.message : 'Failed to connect',
      };
    }
  }

  /**
   * Disconnect a user from voice.
   */
  async disconnect(appUserId: string): Promise<void> {
    const userConnection = this.userConnections.get(appUserId);
    if (!userConnection) return;

    const { client, connection, guildId, channelId } = userConnection;

    console.log(`[UserVoice] Disconnecting user ${appUserId}`);

    try {
      if (connection) {
        connection.destroy();
      }
      await client.destroy();
    } catch (error) {
      console.error(`[UserVoice] Error disconnecting user ${appUserId}:`, error);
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

    const { guildId, channelId, client } = userConnection;

    console.log(`[UserVoice] User ${appUserId} disconnected unexpectedly`);

    // Cleanup
    try {
      client.destroy();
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
   * Cleanup all connections.
   */
  async cleanup(): Promise<void> {
    console.log(`[UserVoice] Cleaning up ${this.userConnections.size} user connections`);

    const disconnectPromises = Array.from(this.userConnections.keys()).map((userId) =>
      this.disconnect(userId)
    );

    await Promise.all(disconnectPromises);
  }
}
