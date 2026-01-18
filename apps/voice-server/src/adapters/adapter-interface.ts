import { EventEmitter } from 'events';

/**
 * Supported voice platforms
 */
export enum Platform {
  DISCORD = 'discord',
  WHATSAPP = 'whatsapp',
  TELEGRAM = 'telegram',
  BROWSER = 'browser',
}

/**
 * Voice call lifecycle events
 */
export enum CallEventType {
  RINGING = 'ringing',
  ACCEPTED = 'accepted',
  REJECTED = 'rejected',
  ENDED = 'ended',
  PARTICIPANT_JOINED = 'participant_joined',
  PARTICIPANT_LEFT = 'participant_left',
  MUTED = 'muted',
  UNMUTED = 'unmuted',
  SPEAKING = 'speaking',
  ERROR = 'error',
}

export interface CallEvent {
  type: CallEventType;
  callId: string;
  platform: Platform;
  participantId?: string;
  participantName?: string;
  timestamp: Date;
  metadata?: Record<string, unknown>;
}

/**
 * Participant in a voice call
 */
export interface VoiceParticipant {
  id: string;
  platform: Platform;
  displayName?: string;
  isMuted: boolean;
  isSpeaking: boolean;
  joinedAt: Date;
}

/**
 * Audio track abstraction for cross-platform compatibility
 * In Node.js, we work with raw PCM streams rather than browser MediaStreamTracks
 */
export interface AudioTrack {
  id: string;
  platform: Platform;
  participantId: string;
  /**
   * Get the underlying audio data stream
   * For Node.js environments, this returns a readable stream of PCM data
   */
  getStream(): NodeJS.ReadableStream | null;
  /**
   * Sample rate in Hz (typically 48000 for Discord/Opus)
   */
  sampleRate: number;
  /**
   * Number of audio channels (1 = mono, 2 = stereo)
   */
  channels: number;
}

/**
 * Configuration for connecting to a voice call
 */
export interface VoiceConnectionConfig {
  /** Unique identifier for this call/room */
  callId: string;
  /** User ID initiating the connection */
  userId: string;
  /** Display name for this participant */
  displayName?: string;
  /** Start muted */
  muted?: boolean;
  /** Platform-specific configuration */
  platformConfig?: Record<string, unknown>;
}

/**
 * Adapter events interface for type-safe event handling
 */
export interface AdapterEvents {
  connected: (callId: string) => void;
  disconnected: (callId: string, reason?: string) => void;
  audioTrackAdded: (track: AudioTrack) => void;
  audioTrackRemoved: (trackId: string) => void;
  participantJoined: (participant: VoiceParticipant) => void;
  participantLeft: (participantId: string) => void;
  callEvent: (event: CallEvent) => void;
  error: (error: Error) => void;
}

/**
 * IPlatformVoiceAdapter defines the contract for all voice platform integrations.
 *
 * Each platform (Discord, WhatsApp, Telegram, etc.) implements this interface
 * to provide a unified voice bridging experience. The adapter handles:
 * - Connecting to platform-specific voice infrastructure
 * - Extracting audio from the platform
 * - Injecting mixed audio back to the platform
 * - Managing participant state and events
 */
export interface IPlatformVoiceAdapter extends EventEmitter {
  /** Platform identifier */
  readonly platform: Platform;

  /** Current connection state */
  readonly isConnected: boolean;

  /** Current call ID if connected */
  readonly currentCallId: string | null;

  /**
   * Connect to a voice call/channel on this platform
   * @param config Connection configuration
   */
  connect(config: VoiceConnectionConfig): Promise<void>;

  /**
   * Disconnect from the current voice call
   */
  disconnect(): Promise<void>;

  /**
   * Get all active audio tracks from this platform
   * These are audio streams from participants on this platform
   */
  getAudioTracks(): AudioTrack[];

  /**
   * Get a specific audio track by participant ID
   */
  getAudioTrack(participantId: string): AudioTrack | null;

  /**
   * Inject audio from another platform into this platform's call
   * This is how we send mixed audio back to platform participants
   * @param pcmStream Readable stream of raw PCM audio data
   * @param sampleRate Sample rate of the PCM data
   * @param channels Number of audio channels
   */
  injectAudio(
    pcmStream: NodeJS.ReadableStream,
    sampleRate: number,
    channels: number
  ): void;

  /**
   * Stop injecting audio
   */
  stopAudioInjection(): void;

  /**
   * Set mute state for the local participant
   */
  setMuted(muted: boolean): Promise<void>;

  /**
   * Get list of participants in the current call
   */
  getParticipants(): VoiceParticipant[];

  /**
   * Cleanup all resources
   */
  cleanup(): Promise<void>;

  // Type-safe event emitter methods
  on<K extends keyof AdapterEvents>(event: K, listener: AdapterEvents[K]): this;
  off<K extends keyof AdapterEvents>(event: K, listener: AdapterEvents[K]): this;
  emit<K extends keyof AdapterEvents>(event: K, ...args: Parameters<AdapterEvents[K]>): boolean;
}

/**
 * Base class for platform adapters with common functionality
 */
export abstract class BasePlatformAdapter extends EventEmitter implements IPlatformVoiceAdapter {
  abstract readonly platform: Platform;

  protected _isConnected = false;
  protected _currentCallId: string | null = null;
  protected _participants: Map<string, VoiceParticipant> = new Map();
  protected _audioTracks: Map<string, AudioTrack> = new Map();

  get isConnected(): boolean {
    return this._isConnected;
  }

  get currentCallId(): string | null {
    return this._currentCallId;
  }

  abstract connect(config: VoiceConnectionConfig): Promise<void>;
  abstract disconnect(): Promise<void>;
  abstract injectAudio(
    pcmStream: NodeJS.ReadableStream,
    sampleRate: number,
    channels: number
  ): void;
  abstract stopAudioInjection(): void;
  abstract setMuted(muted: boolean): Promise<void>;
  abstract cleanup(): Promise<void>;

  getAudioTracks(): AudioTrack[] {
    return Array.from(this._audioTracks.values());
  }

  getAudioTrack(participantId: string): AudioTrack | null {
    return this._audioTracks.get(participantId) ?? null;
  }

  getParticipants(): VoiceParticipant[] {
    return Array.from(this._participants.values());
  }

  protected addParticipant(participant: VoiceParticipant): void {
    this._participants.set(participant.id, participant);
    this.emit('participantJoined', participant);
    this.emit('callEvent', {
      type: CallEventType.PARTICIPANT_JOINED,
      callId: this._currentCallId ?? '',
      platform: this.platform,
      participantId: participant.id,
      participantName: participant.displayName,
      timestamp: new Date(),
    });
  }

  protected removeParticipant(participantId: string): void {
    const participant = this._participants.get(participantId);
    if (participant) {
      this._participants.delete(participantId);
      this._audioTracks.delete(participantId);
      this.emit('participantLeft', participantId);
      this.emit('callEvent', {
        type: CallEventType.PARTICIPANT_LEFT,
        callId: this._currentCallId ?? '',
        platform: this.platform,
        participantId,
        participantName: participant.displayName,
        timestamp: new Date(),
      });
    }
  }

  protected addAudioTrack(track: AudioTrack): void {
    this._audioTracks.set(track.participantId, track);
    this.emit('audioTrackAdded', track);
  }

  protected removeAudioTrack(participantId: string): void {
    const track = this._audioTracks.get(participantId);
    if (track) {
      this._audioTracks.delete(participantId);
      this.emit('audioTrackRemoved', track.id);
    }
  }

  protected emitError(error: Error): void {
    this.emit('error', error);
    this.emit('callEvent', {
      type: CallEventType.ERROR,
      callId: this._currentCallId ?? '',
      platform: this.platform,
      timestamp: new Date(),
      metadata: { message: error.message },
    });
  }
}
