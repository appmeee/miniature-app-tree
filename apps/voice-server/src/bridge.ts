import { EventEmitter } from 'events';
import { randomUUID } from 'crypto';
import type { DiscordVoiceClient } from './discord-voice.js';
import type { LiveKitService } from './livekit.js';
import type { VoiceSession, VoiceParticipant } from './types.js';
import { AudioForwarder } from './audio/audio-forwarder.js';

export interface BridgeEvents {
  sessionCreated: (session: VoiceSession) => void;
  sessionDestroyed: (sessionId: string) => void;
  participantUpdated: (guildId: string, channelId: string, participant: VoiceParticipant) => void;
}

/**
 * Voice Bridge Service
 *
 * Orchestrates the connection between Discord voice and LiveKit WebRTC.
 * Manages voice sessions and audio routing.
 */
export class VoiceBridge extends EventEmitter {
  private discordVoice: DiscordVoiceClient;
  private livekit: LiveKitService;
  private sessions: Map<string, VoiceSession> = new Map();
  private channelSessions: Map<string, Set<string>> = new Map(); // channelKey -> sessionIds
  private audioForwarders: Map<string, AudioForwarder> = new Map(); // channelKey -> AudioForwarder
  private speakingUsers: Map<string, Set<string>> = new Map(); // channelKey -> userId set

  constructor(discordVoice: DiscordVoiceClient, livekit: LiveKitService) {
    super();
    this.discordVoice = discordVoice;
    this.livekit = livekit;
    this.setupEventHandlers();
  }

  private setupEventHandlers(): void {
    // Forward Discord voice state updates
    this.discordVoice.on('voiceStateUpdate', (guildId, channelId, participant, action) => {
      this.emit('participantUpdated', guildId, channelId, participant);

      // If we have active sessions for this channel and someone left,
      // check if we should disconnect the bot
      if (action === 'left') {
        this.checkBotConnection(guildId, channelId);
      }
    });

    // Handle Discord speaking events and trigger audio forwarding
    this.discordVoice.on('speaking', (guildId, channelId, userId, speaking) => {
      console.log(`[Bridge] User ${userId} speaking: ${speaking}`);

      const channelKey = this.getChannelKey(guildId, channelId);
      const forwarder = this.audioForwarders.get(channelKey);

      if (!forwarder) {
        return; // No active sessions for this channel
      }

      // Track speaking users
      if (!this.speakingUsers.has(channelKey)) {
        this.speakingUsers.set(channelKey, new Set());
      }
      const channelSpeakers = this.speakingUsers.get(channelKey)!;

      if (speaking) {
        if (!channelSpeakers.has(userId)) {
          channelSpeakers.add(userId);
          // Start forwarding this user's audio to LiveKit
          forwarder.startForwardingFromDiscord(userId).catch((err) => {
            console.error(`[Bridge] Failed to start forwarding for ${userId}:`, err);
          });
        }
      } else {
        if (channelSpeakers.has(userId)) {
          channelSpeakers.delete(userId);
          // Stop forwarding this user's audio
          forwarder.stopForwardingFromDiscord(userId).catch((err) => {
            console.error(`[Bridge] Failed to stop forwarding for ${userId}:`, err);
          });
        }
      }
    });

    // Handle bot connection/disconnection
    this.discordVoice.on('botConnected', (guildId, channelId) => {
      console.log(`[Bridge] Bot connected to ${guildId}/${channelId}`);
    });

    this.discordVoice.on('botDisconnected', (guildId, channelId) => {
      console.log(`[Bridge] Bot disconnected from ${guildId}/${channelId}`);
      // Clean up sessions for this channel
      this.handleBotDisconnected(guildId, channelId);
    });
  }

  /**
   * Generate a unique session ID
   */
  private generateSessionId(): string {
    // Use crypto.randomUUID() for cryptographically secure random IDs
    return `vs_${Date.now()}_${randomUUID().split('-')[0]}`;
  }

  /**
   * Get channel key
   */
  private getChannelKey(guildId: string, channelId: string): string {
    return `${guildId}:${channelId}`;
  }

  /**
   * Create a new voice session for a user
   */
  async createSession(
    userId: string,
    userName: string,
    guildId: string,
    channelId: string
  ): Promise<{
    session: VoiceSession;
    livekit: {
      serverUrl: string;
      token: string;
      roomName: string;
    };
  }> {
    const channelKey = this.getChannelKey(guildId, channelId);

    // Check if user already has a session for this channel
    // If so, destroy the stale session and create a new one
    // (This handles cases where the browser closed without calling leave)
    const existingSessions = this.channelSessions.get(channelKey);
    if (existingSessions) {
      for (const sessionId of existingSessions) {
        const session = this.sessions.get(sessionId);
        if (session && session.userId === userId) {
          console.log(`[Bridge] Cleaning up stale session ${sessionId} for user ${userId}`);
          await this.destroySession(sessionId);
          break; // Only one session per user per channel
        }
      }
    }

    // Ensure the Discord bot is connected to the voice channel
    if (!this.discordVoice.isConnected(guildId, channelId)) {
      console.log(`[Bridge] Connecting bot to ${guildId}/${channelId}`);
      await this.discordVoice.joinChannel(guildId, channelId);
    }

    // Create or get the LiveKit room
    const roomName = await this.livekit.getOrCreateRoom(guildId, channelId);

    // Create AudioForwarder for this channel if it doesn't exist
    if (!this.audioForwarders.has(channelKey)) {
      console.log(`[Bridge] Creating AudioForwarder for ${channelKey}`);
      try {
        const bridgeToken = await this.livekit.generateBridgeToken(roomName);
        const forwarder = new AudioForwarder(
          {
            roomName,
            livekitUrl: this.livekit.getServerUrl(),
            livekitToken: bridgeToken,
          },
          this.discordVoice,
          guildId,
          channelId
        );

        await forwarder.connect();
        this.audioForwarders.set(channelKey, forwarder);

        // Handle forwarder events
        forwarder.on('error', (error) => {
          console.error('[Bridge] AudioForwarder error for channel:', channelKey, error);
        });

        console.log('[Bridge] AudioForwarder connected for channel:', channelKey);
      } catch (error) {
        console.error('[Bridge] Failed to create AudioForwarder for channel:', channelKey, error);
        // Continue without audio forwarding - session can still work for presence
      }
    }

    // Generate session
    const sessionId = this.generateSessionId();
    const session: VoiceSession = {
      sessionId,
      userId,
      guildId,
      channelId,
      livekitRoom: roomName,
      createdAt: new Date(),
      muted: false,
      deafened: false,
    };

    // Generate LiveKit token for the user
    const token = await this.livekit.generateToken(roomName, userId, userName);

    // Store session
    this.sessions.set(sessionId, session);

    // Track sessions by channel
    if (!this.channelSessions.has(channelKey)) {
      this.channelSessions.set(channelKey, new Set());
    }
    this.channelSessions.get(channelKey)!.add(sessionId);

    this.emit('sessionCreated', session);
    console.log(`[Bridge] Created session ${sessionId} for user ${userId} in ${guildId}/${channelId}`);

    return {
      session,
      livekit: {
        serverUrl: this.livekit.getServerUrl(),
        token,
        roomName,
      },
    };
  }

  /**
   * Destroy a voice session
   */
  async destroySession(sessionId: string): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (!session) {
      console.warn(`[Bridge] Session ${sessionId} not found`);
      return;
    }

    // Remove from sessions
    this.sessions.delete(sessionId);

    // Remove from channel tracking
    const channelKey = this.getChannelKey(session.guildId, session.channelId);
    const channelSessions = this.channelSessions.get(channelKey);
    if (channelSessions) {
      channelSessions.delete(sessionId);

      // If no more sessions for this channel, disconnect everything
      if (channelSessions.size === 0) {
        this.channelSessions.delete(channelKey);

        // Disconnect and cleanup AudioForwarder
        const forwarder = this.audioForwarders.get(channelKey);
        if (forwarder) {
          console.log(`[Bridge] Disconnecting AudioForwarder for ${channelKey}`);
          await forwarder.disconnect();
          this.audioForwarders.delete(channelKey);
        }

        // Clean up speaking users tracking
        this.speakingUsers.delete(channelKey);

        // Disconnect from Discord and delete LiveKit room
        this.discordVoice.leaveChannel(session.guildId, session.channelId);
        await this.livekit.deleteRoom(session.guildId, session.channelId);
      }
    }

    // Remove participant from LiveKit room
    await this.livekit.removeParticipant(session.livekitRoom, session.userId);

    this.emit('sessionDestroyed', sessionId);
    console.log(`[Bridge] Destroyed session ${sessionId}`);
  }

  /**
   * Get a session by ID
   */
  getSession(sessionId: string): VoiceSession | undefined {
    return this.sessions.get(sessionId);
  }

  /**
   * Get all sessions for a user
   */
  getUserSessions(userId: string): VoiceSession[] {
    return Array.from(this.sessions.values()).filter((s) => s.userId === userId);
  }

  /**
   * Get all sessions for a channel
   */
  getChannelSessions(guildId: string, channelId: string): VoiceSession[] {
    const channelKey = this.getChannelKey(guildId, channelId);
    const sessionIds = this.channelSessions.get(channelKey);

    if (!sessionIds) return [];

    return Array.from(sessionIds)
      .map((id) => this.sessions.get(id))
      .filter((s): s is VoiceSession => s !== undefined);
  }

  /**
   * Get all active sessions (for debugging)
   */
  getAllSessions(): VoiceSession[] {
    return Array.from(this.sessions.values());
  }

  /**
   * Update session mute/deafen state
   */
  updateSessionState(
    sessionId: string,
    state: { muted?: boolean; deafened?: boolean }
  ): void {
    const session = this.sessions.get(sessionId);
    if (!session) return;

    if (state.muted !== undefined) session.muted = state.muted;
    if (state.deafened !== undefined) session.deafened = state.deafened;
  }

  /**
   * Check if bot should disconnect from a channel
   */
  private checkBotConnection(guildId: string, channelId: string): void {
    const channelKey = this.getChannelKey(guildId, channelId);
    const sessions = this.channelSessions.get(channelKey);

    // If no AppMeee sessions, disconnect the bot
    if (!sessions || sessions.size === 0) {
      console.log(`[Bridge] No active sessions, disconnecting bot from ${guildId}/${channelId}`);
      this.discordVoice.leaveChannel(guildId, channelId);
    }
  }

  /**
   * Handle bot disconnection
   */
  private handleBotDisconnected(guildId: string, channelId: string): void {
    const channelKey = this.getChannelKey(guildId, channelId);
    const sessions = this.channelSessions.get(channelKey);

    if (sessions) {
      // Destroy all sessions for this channel
      for (const sessionId of sessions) {
        this.destroySession(sessionId);
      }
    }
  }

  /**
   * Get statistics
   */
  getStats(): {
    activeSessions: number;
    activeChannels: number;
    audioForwarders: number;
    speakingUsers: number;
  } {
    let totalSpeakingUsers = 0;
    for (const speakers of this.speakingUsers.values()) {
      totalSpeakingUsers += speakers.size;
    }

    return {
      activeSessions: this.sessions.size,
      activeChannels: this.channelSessions.size,
      audioForwarders: this.audioForwarders.size,
      speakingUsers: totalSpeakingUsers,
    };
  }

  /**
   * Cleanup all sessions
   */
  async cleanup(): Promise<void> {
    console.log('[Bridge] Cleaning up all sessions...');

    // Destroy all sessions (this will also cleanup audio forwarders)
    for (const sessionId of this.sessions.keys()) {
      await this.destroySession(sessionId);
    }

    // Ensure all audio forwarders are cleaned up
    for (const [channelKey, forwarder] of this.audioForwarders) {
      console.log(`[Bridge] Force cleanup AudioForwarder for ${channelKey}`);
      await forwarder.disconnect();
    }

    this.sessions.clear();
    this.channelSessions.clear();
    this.audioForwarders.clear();
    this.speakingUsers.clear();
  }
}
