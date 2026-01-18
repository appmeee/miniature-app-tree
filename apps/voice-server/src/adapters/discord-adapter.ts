import { PassThrough, Readable } from 'stream';
import {
  BasePlatformAdapter,
  Platform,
  CallEventType,
  type AudioTrack,
  type VoiceConnectionConfig,
  type VoiceParticipant,
} from './adapter-interface.js';
import { DiscordVoiceClient } from '../discord-voice.js';
import type { AudioReceiveStream } from '@discordjs/voice';

const DISCORD_SAMPLE_RATE = 48000;
const DISCORD_CHANNELS = 2;

/**
 * Discord-specific audio track implementation
 */
class DiscordAudioTrack implements AudioTrack {
  readonly id: string;
  readonly platform = Platform.DISCORD;
  readonly participantId: string;
  readonly sampleRate = DISCORD_SAMPLE_RATE;
  readonly channels = DISCORD_CHANNELS;

  private audioStream: AudioReceiveStream | null;
  private isActive = true;

  constructor(participantId: string, audioStream: AudioReceiveStream | null) {
    this.id = `discord-audio-${participantId}`;
    this.participantId = participantId;
    this.audioStream = audioStream;

    // Handle stream end
    if (this.audioStream) {
      this.audioStream.on('end', () => {
        this.isActive = false;
      });
      this.audioStream.on('error', () => {
        this.isActive = false;
      });
    }
  }

  getStream(): NodeJS.ReadableStream | null {
    if (!this.isActive || !this.audioStream) {
      return null;
    }
    return this.audioStream;
  }

  destroy(): void {
    this.isActive = false;
    if (this.audioStream) {
      this.audioStream.destroy();
      this.audioStream = null;
    }
  }
}

/**
 * Platform-specific config for Discord voice connections
 */
export interface DiscordPlatformConfig {
  /** Discord guild (server) ID */
  guildId: string;
  /** Discord voice channel ID */
  channelId: string;
}

/**
 * DiscordVoiceAdapter wraps DiscordVoiceClient to implement IPlatformVoiceAdapter.
 *
 * This adapter bridges Discord voice channels to the unified voice system,
 * allowing Discord audio to be mixed with other platforms via Janus AudioBridge.
 */
export class DiscordVoiceAdapter extends BasePlatformAdapter {
  readonly platform = Platform.DISCORD;

  private discordClient: DiscordVoiceClient;
  private guildId: string | null = null;
  private channelId: string | null = null;
  private speakingUsers: Set<string> = new Set();
  private audioTracks: Map<string, DiscordAudioTrack> = new Map();
  private injectionStream: PassThrough | null = null;

  constructor(discordClient: DiscordVoiceClient) {
    super();
    this.discordClient = discordClient;
    this.setupDiscordEventHandlers();
  }

  /**
   * Set up event handlers for Discord voice events
   */
  private setupDiscordEventHandlers(): void {
    // Handle voice state updates (participants joining/leaving)
    this.discordClient.on('voiceStateUpdate', (guildId, channelId, participant, action) => {
      // Only process events for our connected channel
      if (guildId !== this.guildId || channelId !== this.channelId) return;

      const voiceParticipant: VoiceParticipant = {
        id: participant.id,
        platform: Platform.DISCORD,
        displayName: participant.name,
        isMuted: participant.muted,
        isSpeaking: false,
        joinedAt: new Date(),
      };

      if (action === 'joined') {
        this.addParticipant(voiceParticipant);
      } else if (action === 'left') {
        this.removeParticipant(participant.id);
        // Cleanup audio track if exists
        const track = this.audioTracks.get(participant.id);
        if (track) {
          track.destroy();
          this.audioTracks.delete(participant.id);
          this.removeAudioTrack(participant.id);
        }
      } else if (action === 'updated') {
        // Update participant state
        const existingParticipant = this._participants.get(participant.id);
        if (existingParticipant) {
          existingParticipant.isMuted = participant.muted;
          this.emit('callEvent', {
            type: participant.muted ? CallEventType.MUTED : CallEventType.UNMUTED,
            callId: this._currentCallId ?? '',
            platform: this.platform,
            participantId: participant.id,
            timestamp: new Date(),
          });
        }
      }
    });

    // Handle speaking events
    this.discordClient.on('speaking', (guildId, channelId, userId, speaking) => {
      if (guildId !== this.guildId || channelId !== this.channelId) return;

      const participant = this._participants.get(userId);
      if (participant) {
        participant.isSpeaking = speaking;
      }

      if (speaking) {
        this.speakingUsers.add(userId);
        this.handleUserStartedSpeaking(userId);
      } else {
        this.speakingUsers.delete(userId);
      }

      this.emit('callEvent', {
        type: CallEventType.SPEAKING,
        callId: this._currentCallId ?? '',
        platform: this.platform,
        participantId: userId,
        timestamp: new Date(),
        metadata: { speaking },
      });
    });

    // Handle bot connection events
    this.discordClient.on('botConnected', (guildId, channelId) => {
      if (guildId === this.guildId && channelId === this.channelId) {
        this._isConnected = true;
        this.emit('connected', this._currentCallId ?? '');
      }
    });

    this.discordClient.on('botDisconnected', (guildId, channelId) => {
      if (guildId === this.guildId && channelId === this.channelId) {
        this._isConnected = false;
        this.emit('disconnected', this._currentCallId ?? '', 'Bot disconnected');
      }
    });
  }

  /**
   * Handle when a user starts speaking - subscribe to their audio
   */
  private handleUserStartedSpeaking(userId: string): void {
    // Check if we already have an active track for this user
    const existingTrack = this.audioTracks.get(userId);
    if (existingTrack && existingTrack.getStream()) {
      return; // Already have active track
    }

    // Subscribe to user's audio
    const audioStream = this.discordClient.subscribeToUser(
      this.guildId!,
      this.channelId!,
      userId
    );

    if (audioStream) {
      const track = new DiscordAudioTrack(userId, audioStream);
      this.audioTracks.set(userId, track);
      this.addAudioTrack(track);
      console.log(`[DiscordAdapter] Subscribed to audio from user ${userId}`);
    }
  }

  /**
   * Connect to a Discord voice channel
   */
  async connect(config: VoiceConnectionConfig): Promise<void> {
    const platformConfig = config.platformConfig as DiscordPlatformConfig | undefined;

    if (!platformConfig?.guildId || !platformConfig?.channelId) {
      throw new Error('Discord adapter requires guildId and channelId in platformConfig');
    }

    this.guildId = platformConfig.guildId;
    this.channelId = platformConfig.channelId;
    this._currentCallId = config.callId;

    console.log(`[DiscordAdapter] Connecting to guild=${this.guildId} channel=${this.channelId}`);

    try {
      await this.discordClient.joinChannel(this.guildId, this.channelId);
      this._isConnected = true;

      // Load current participants
      const channelState = await this.discordClient.getChannelState(this.guildId, this.channelId);
      if (channelState) {
        for (const p of channelState.participants) {
          this.addParticipant({
            id: p.id,
            platform: Platform.DISCORD,
            displayName: p.name,
            isMuted: p.muted,
            isSpeaking: p.speaking,
            joinedAt: new Date(),
          });
        }
      }

      this.emit('connected', config.callId);
      this.emit('callEvent', {
        type: CallEventType.ACCEPTED,
        callId: config.callId,
        platform: this.platform,
        timestamp: new Date(),
      });
    } catch (error) {
      this._isConnected = false;
      this.guildId = null;
      this.channelId = null;
      this._currentCallId = null;
      throw error;
    }
  }

  /**
   * Disconnect from the Discord voice channel
   */
  async disconnect(): Promise<void> {
    if (!this.guildId || !this.channelId) {
      return;
    }

    console.log(`[DiscordAdapter] Disconnecting from channel ${this.channelId}`);

    // Cleanup audio tracks
    for (const track of this.audioTracks.values()) {
      track.destroy();
    }
    this.audioTracks.clear();
    this._audioTracks.clear();

    // Stop audio injection
    this.stopAudioInjection();

    // Leave the voice channel
    this.discordClient.leaveChannel(this.guildId, this.channelId);

    const callId = this._currentCallId;
    this._isConnected = false;
    this._participants.clear();
    this.speakingUsers.clear();
    this.guildId = null;
    this.channelId = null;
    this._currentCallId = null;

    if (callId) {
      this.emit('disconnected', callId, 'Manual disconnect');
      this.emit('callEvent', {
        type: CallEventType.ENDED,
        callId,
        platform: this.platform,
        timestamp: new Date(),
      });
    }
  }

  /**
   * Inject audio from another platform into Discord
   */
  injectAudio(
    pcmStream: NodeJS.ReadableStream,
    sampleRate: number,
    channels: number
  ): void {
    if (!this.guildId || !this.channelId) {
      console.warn('[DiscordAdapter] Cannot inject audio: not connected');
      return;
    }

    // Stop any existing injection
    this.stopAudioInjection();

    // Create passthrough for the PCM stream
    this.injectionStream = new PassThrough();

    // Pipe the incoming PCM to our passthrough
    (pcmStream as Readable).pipe(this.injectionStream);

    // Play to Discord
    // Note: Discord expects 48kHz stereo PCM, may need resampling if different
    if (sampleRate !== DISCORD_SAMPLE_RATE || channels !== DISCORD_CHANNELS) {
      console.warn(
        `[DiscordAdapter] Audio format mismatch: got ${sampleRate}Hz ${channels}ch, ` +
        `Discord expects ${DISCORD_SAMPLE_RATE}Hz ${DISCORD_CHANNELS}ch. ` +
        `Resampling not implemented yet.`
      );
    }

    this.discordClient.playPcmStream(this.guildId, this.channelId, this.injectionStream);
    console.log('[DiscordAdapter] Started audio injection');
  }

  /**
   * Stop injecting audio
   */
  stopAudioInjection(): void {
    if (this.injectionStream) {
      this.injectionStream.destroy();
      this.injectionStream = null;
      console.log('[DiscordAdapter] Stopped audio injection');
    }
  }

  /**
   * Set mute state - Discord bots don't have typical mute,
   * but we can stop sending audio
   */
  async setMuted(muted: boolean): Promise<void> {
    // For Discord bot, muting means stopping audio injection
    if (muted) {
      this.stopAudioInjection();
    }
    console.log(`[DiscordAdapter] Set muted: ${muted}`);
  }

  /**
   * Get audio tracks for all speaking users
   */
  getAudioTracks(): AudioTrack[] {
    return Array.from(this.audioTracks.values()).filter(
      (track) => track.getStream() !== null
    );
  }

  /**
   * Get audio track for a specific participant
   */
  getAudioTrack(participantId: string): AudioTrack | null {
    const track = this.audioTracks.get(participantId);
    return track && track.getStream() ? track : null;
  }

  /**
   * Cleanup all resources
   */
  async cleanup(): Promise<void> {
    await this.disconnect();
  }

  /**
   * Get the underlying Discord client (for advanced operations)
   */
  getDiscordClient(): DiscordVoiceClient {
    return this.discordClient;
  }

  /**
   * Get the current guild ID
   */
  getGuildId(): string | null {
    return this.guildId;
  }

  /**
   * Get the current channel ID
   */
  getChannelId(): string | null {
    return this.channelId;
  }
}
