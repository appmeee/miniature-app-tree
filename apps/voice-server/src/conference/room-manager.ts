import { EventEmitter } from 'events';
import { JanusClient } from '../janus/client.js';
import { AudioBridge } from '../janus/audiobridge.js';
import {
  type IPlatformVoiceAdapter,
  type AudioTrack,
  type VoiceParticipant,
  Platform,
  CallEventType,
} from '../adapters/adapter-interface.js';
import { PassThrough, type Readable } from 'stream';

const SAMPLE_RATE = 48000;

/**
 * Conference room state
 */
export interface ConferenceRoom {
  id: string;
  janusRoomId: number;
  adapters: Map<Platform, IPlatformVoiceAdapter>;
  participants: Map<string, ConferenceParticipant>;
  createdAt: Date;
  isActive: boolean;
}

/**
 * Participant in a conference room
 */
export interface ConferenceParticipant {
  id: string;
  platform: Platform;
  displayName?: string;
  isMuted: boolean;
  isSpeaking: boolean;
  joinedAt: Date;
}

/**
 * Events emitted by the conference manager
 */
export interface ConferenceManagerEvents {
  roomCreated: (roomId: string, janusRoomId: number) => void;
  roomDestroyed: (roomId: string) => void;
  participantJoined: (roomId: string, participant: ConferenceParticipant) => void;
  participantLeft: (roomId: string, participantId: string) => void;
  participantSpeaking: (roomId: string, participantId: string, speaking: boolean) => void;
  adapterConnected: (roomId: string, platform: Platform) => void;
  adapterDisconnected: (roomId: string, platform: Platform) => void;
  error: (roomId: string, error: Error) => void;
}

/**
 * ConferenceRoomManager orchestrates cross-platform voice conferences.
 *
 * It creates Janus AudioBridge rooms for mixing audio from multiple platforms,
 * and routes audio between platform adapters and Janus for true multi-platform
 * conferencing (e.g., Discord + WhatsApp + Browser all hearing each other).
 */
export class ConferenceRoomManager extends EventEmitter {
  private janusClient: JanusClient;
  private audioBridge: AudioBridge | null = null;
  private rooms: Map<string, ConferenceRoom> = new Map();
  private nextRoomId = 1000; // Start room IDs at 1000

  // Audio processing
  private audioProcessors: Map<string, AudioProcessor> = new Map();

  constructor(janusWsUrl: string, janusApiSecret?: string) {
    super();
    this.janusClient = new JanusClient({
      wsUrl: janusWsUrl,
      apiSecret: janusApiSecret,
      reconnectInterval: 5000,
      keepAliveInterval: 30000,
    });
  }

  /**
   * Initialize the conference manager
   */
  async initialize(): Promise<void> {
    console.log('[ConferenceManager] Initializing...');

    // Connect to Janus
    await this.janusClient.connect();

    // Initialize AudioBridge plugin
    this.audioBridge = new AudioBridge(this.janusClient);
    await this.audioBridge.init();

    // Set up AudioBridge event handlers
    this.setupAudioBridgeEvents();

    console.log('[ConferenceManager] Initialized successfully');
  }

  /**
   * Set up event handlers for AudioBridge
   */
  private setupAudioBridgeEvents(): void {
    if (!this.audioBridge) return;

    this.audioBridge.on('joined', (roomId, participantId, participants) => {
      console.log(`[ConferenceManager] AudioBridge joined room ${roomId} as ${participantId}`);
      // Handle local participant joined
    });

    this.audioBridge.on('talking', (roomId, participantId, talking) => {
      // Find the room and emit speaking event
      for (const [conferenceId, room] of this.rooms) {
        if (room.janusRoomId === roomId) {
          this.emit('participantSpeaking', conferenceId, participantId, talking);
          break;
        }
      }
    });

    this.audioBridge.on('left', (roomId, participantId) => {
      console.log(`[ConferenceManager] Participant ${participantId} left room ${roomId}`);
    });
  }

  /**
   * Create a new conference room
   */
  async createRoom(roomId?: string): Promise<ConferenceRoom> {
    if (!this.audioBridge) {
      throw new Error('Conference manager not initialized');
    }

    const conferenceId = roomId ?? `conf_${Date.now()}`;

    // Check if room already exists
    if (this.rooms.has(conferenceId)) {
      return this.rooms.get(conferenceId)!;
    }

    // Create Janus AudioBridge room
    const janusRoomId = this.nextRoomId++;
    await this.audioBridge.createRoom({
      roomId: janusRoomId,
      description: `AppMeee Conference ${conferenceId}`,
      samplingRate: SAMPLE_RATE,
      spatialAudio: false,
      record: false,
    });

    const room: ConferenceRoom = {
      id: conferenceId,
      janusRoomId,
      adapters: new Map(),
      participants: new Map(),
      createdAt: new Date(),
      isActive: true,
    };

    this.rooms.set(conferenceId, room);
    this.emit('roomCreated', conferenceId, janusRoomId);

    console.log(`[ConferenceManager] Created room ${conferenceId} (Janus: ${janusRoomId})`);
    return room;
  }

  /**
   * Destroy a conference room
   */
  async destroyRoom(roomId: string): Promise<void> {
    const room = this.rooms.get(roomId);
    if (!room) return;

    console.log(`[ConferenceManager] Destroying room ${roomId}`);

    // Disconnect all adapters
    for (const [platform, adapter] of room.adapters) {
      await adapter.disconnect().catch((e) => {
        console.error(`[ConferenceManager] Error disconnecting ${platform}:`, e);
      });
    }

    // Stop audio processors
    const processor = this.audioProcessors.get(roomId);
    if (processor) {
      processor.stop();
      this.audioProcessors.delete(roomId);
    }

    // Destroy Janus room
    if (this.audioBridge) {
      await this.audioBridge.destroyRoom(room.janusRoomId).catch((e) => {
        console.error(`[ConferenceManager] Error destroying Janus room:`, e);
      });
    }

    room.isActive = false;
    this.rooms.delete(roomId);
    this.emit('roomDestroyed', roomId);
  }

  /**
   * Add a platform adapter to a conference room
   * This connects the platform's audio to the Janus mixer
   */
  async addAdapter(
    roomId: string,
    adapter: IPlatformVoiceAdapter
  ): Promise<void> {
    const room = this.rooms.get(roomId);
    if (!room) {
      throw new Error(`Room ${roomId} not found`);
    }

    if (room.adapters.has(adapter.platform)) {
      console.warn(`[ConferenceManager] ${adapter.platform} already in room ${roomId}`);
      return;
    }

    console.log(`[ConferenceManager] Adding ${adapter.platform} adapter to room ${roomId}`);

    // Set up adapter event handlers
    this.setupAdapterEvents(room, adapter);

    // Store adapter
    room.adapters.set(adapter.platform, adapter);
    this.emit('adapterConnected', roomId, adapter.platform);

    // Start audio processing for this adapter
    this.startAudioProcessing(room, adapter);
  }

  /**
   * Remove a platform adapter from a conference room
   */
  async removeAdapter(roomId: string, platform: Platform): Promise<void> {
    const room = this.rooms.get(roomId);
    if (!room) return;

    const adapter = room.adapters.get(platform);
    if (!adapter) return;

    console.log(`[ConferenceManager] Removing ${platform} adapter from room ${roomId}`);

    // Stop audio injection
    adapter.stopAudioInjection();

    // Remove adapter
    room.adapters.delete(platform);
    this.emit('adapterDisconnected', roomId, platform);
  }

  /**
   * Set up event handlers for a platform adapter
   */
  private setupAdapterEvents(room: ConferenceRoom, adapter: IPlatformVoiceAdapter): void {
    // Handle participant events
    adapter.on('participantJoined', (participant: VoiceParticipant) => {
      const conferenceParticipant: ConferenceParticipant = {
        id: `${adapter.platform}-${participant.id}`,
        platform: adapter.platform,
        displayName: participant.displayName,
        isMuted: participant.isMuted,
        isSpeaking: participant.isSpeaking,
        joinedAt: participant.joinedAt,
      };
      room.participants.set(conferenceParticipant.id, conferenceParticipant);
      this.emit('participantJoined', room.id, conferenceParticipant);
    });

    adapter.on('participantLeft', (participantId: string) => {
      const fullId = `${adapter.platform}-${participantId}`;
      room.participants.delete(fullId);
      this.emit('participantLeft', room.id, fullId);
    });

    // Handle audio tracks
    adapter.on('audioTrackAdded', (track: AudioTrack) => {
      console.log(`[ConferenceManager] Audio track added: ${track.id} from ${adapter.platform}`);
      // Audio processing is handled in startAudioProcessing
    });

    adapter.on('audioTrackRemoved', (trackId: string) => {
      console.log(`[ConferenceManager] Audio track removed: ${trackId}`);
    });

    // Handle call events
    adapter.on('callEvent', (event) => {
      if (event.type === CallEventType.SPEAKING && event.participantId) {
        const fullId = `${adapter.platform}-${event.participantId}`;
        const participant = room.participants.get(fullId);
        if (participant) {
          participant.isSpeaking = event.metadata?.speaking as boolean ?? false;
        }
      }
    });

    // Handle errors
    adapter.on('error', (error: Error) => {
      console.error(`[ConferenceManager] ${adapter.platform} adapter error:`, error);
      this.emit('error', room.id, error);
    });

    // Handle disconnection
    adapter.on('disconnected', () => {
      this.removeAdapter(room.id, adapter.platform).catch(console.error);
    });
  }

  /**
   * Start audio processing for an adapter
   * Routes audio from the adapter to all other adapters in the room
   */
  private startAudioProcessing(room: ConferenceRoom, adapter: IPlatformVoiceAdapter): void {
    // For now, we'll do a simple approach:
    // When we have audio tracks from an adapter, forward them to other adapters
    // In a full implementation, this would go through Janus AudioBridge

    const checkAndForwardAudio = (): void => {
      if (!room.isActive) return;

      const tracks = adapter.getAudioTracks();
      for (const track of tracks) {
        const stream = track.getStream();
        if (stream) {
          // Forward this audio to all other adapters
          for (const [platform, otherAdapter] of room.adapters) {
            if (platform !== adapter.platform) {
              // Create a passthrough to avoid consuming the stream
              const passthrough = new PassThrough();
              (stream as Readable).pipe(passthrough);
              otherAdapter.injectAudio(passthrough, track.sampleRate, track.channels);
            }
          }
        }
      }
    };

    // Check for new audio periodically
    const intervalId = setInterval(checkAndForwardAudio, 100);

    // Store the processor info
    let processor = this.audioProcessors.get(room.id);
    if (!processor) {
      processor = new AudioProcessor();
      this.audioProcessors.set(room.id, processor);
    }
    processor.addInterval(intervalId);
  }

  /**
   * Get a conference room by ID
   */
  getRoom(roomId: string): ConferenceRoom | null {
    return this.rooms.get(roomId) ?? null;
  }

  /**
   * Get all active rooms
   */
  getRooms(): ConferenceRoom[] {
    return Array.from(this.rooms.values());
  }

  /**
   * Get participants in a room
   */
  getParticipants(roomId: string): ConferenceParticipant[] {
    const room = this.rooms.get(roomId);
    return room ? Array.from(room.participants.values()) : [];
  }

  /**
   * Cleanup and shutdown
   */
  async shutdown(): Promise<void> {
    console.log('[ConferenceManager] Shutting down...');

    // Destroy all rooms
    for (const roomId of this.rooms.keys()) {
      await this.destroyRoom(roomId);
    }

    // Cleanup AudioBridge
    if (this.audioBridge) {
      await this.audioBridge.cleanup();
    }

    // Disconnect from Janus
    await this.janusClient.disconnect();

    console.log('[ConferenceManager] Shutdown complete');
  }
}

/**
 * Helper class to manage audio processing intervals
 */
class AudioProcessor {
  private intervals: NodeJS.Timeout[] = [];

  addInterval(interval: NodeJS.Timeout): void {
    this.intervals.push(interval);
  }

  stop(): void {
    for (const interval of this.intervals) {
      clearInterval(interval);
    }
    this.intervals = [];
  }
}
