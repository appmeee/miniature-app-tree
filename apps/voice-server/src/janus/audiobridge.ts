import { JanusClient, type JanusMessage } from './client.js';
import { EventEmitter } from 'events';

export interface AudioBridgeRoom {
  roomId: number;
  description?: string;
  secret?: string;
  pin?: string;
  samplingRate?: number;
  spatialAudio?: boolean;
  record?: boolean;
}

export interface AudioBridgeParticipant {
  id: string;
  display?: string;
  muted: boolean;
  setup: boolean;
  talking?: boolean;
}

export interface AudioBridgeEvents {
  joined: (roomId: number, participantId: string, participants: AudioBridgeParticipant[]) => void;
  left: (roomId: number, participantId: string) => void;
  talking: (roomId: number, participantId: string, talking: boolean) => void;
  configured: (roomId: number, participantId: string) => void;
  error: (error: Error) => void;
}

/**
 * AudioBridge provides a high-level API for Janus AudioBridge plugin.
 * Manages audio conference rooms for cross-platform voice calls.
 */
export class AudioBridge extends EventEmitter {
  private client: JanusClient;
  private sessionId: bigint | null = null;
  private handleId: bigint | null = null;
  private currentRoom: number | null = null;
  private participantId: string | null = null;

  constructor(client: JanusClient) {
    super();
    this.client = client;
    this.setupEventHandlers();
  }

  private setupEventHandlers(): void {
    this.client.on('event', (message: JanusMessage) => {
      if (message.sender !== this.handleId) return;

      const data = message.plugindata?.data as Record<string, unknown> | undefined;
      if (!data) return;

      const audiobridge = data.audiobridge as string;

      switch (audiobridge) {
        case 'joined':
          this.handleJoined(data);
          break;
        case 'event':
          this.handleEvent(data);
          break;
        case 'left':
          this.handleLeft(data);
          break;
        case 'talking':
          this.handleTalking(data);
          break;
      }
    });
  }

  private handleJoined(data: Record<string, unknown>): void {
    const room = data.room as number;
    const id = String(data.id);
    const participants = (data.participants as Array<Record<string, unknown>> || []).map(
      (p) => ({
        id: String(p.id),
        display: p.display as string | undefined,
        muted: Boolean(p.muted),
        setup: Boolean(p.setup),
      })
    );

    this.currentRoom = room;
    this.participantId = id;
    this.emit('joined', room, id, participants);
  }

  private handleEvent(data: Record<string, unknown>): void {
    if (data.leaving) {
      const roomId = this.currentRoom ?? 0;
      const leftId = String(data.leaving);
      this.emit('left', roomId, leftId);
    }

    if (data.configured) {
      const roomId = this.currentRoom ?? 0;
      this.emit('configured', roomId, this.participantId ?? '');
    }
  }

  private handleLeft(data: Record<string, unknown>): void {
    const roomId = data.room as number;
    const leftId = String(data.id);
    this.emit('left', roomId, leftId);
  }

  private handleTalking(data: Record<string, unknown>): void {
    const roomId = data.room as number;
    const talkingId = String(data.id);
    const talking = Boolean(data.talking);
    this.emit('talking', roomId, talkingId, talking);
  }

  /**
   * Initialize the AudioBridge plugin
   */
  async init(): Promise<void> {
    if (this.handleId) return;

    this.sessionId = await this.client.createSession();
    this.handleId = await this.client.attachPlugin(this.sessionId, 'janus.plugin.audiobridge');
    console.log('[AudioBridge] Initialized');
  }

  /**
   * Cleanup and detach from plugin
   */
  async cleanup(): Promise<void> {
    if (this.sessionId && this.handleId) {
      await this.leave().catch(() => {});
      await this.client.detachHandle(this.sessionId, this.handleId).catch(() => {});
    }
    this.sessionId = null;
    this.handleId = null;
    this.currentRoom = null;
    this.participantId = null;
  }

  /**
   * Create a new audio conference room
   */
  async createRoom(options: Partial<AudioBridgeRoom>): Promise<number> {
    if (!this.sessionId || !this.handleId) {
      throw new Error('AudioBridge not initialized');
    }

    const response = await this.client.sendPluginMessage(this.sessionId, this.handleId, {
      request: 'create',
      room: options.roomId,
      description: options.description ?? 'AppMeee Conference Room',
      secret: options.secret,
      pin: options.pin,
      sampling_rate: options.samplingRate ?? 48000,
      spatial_audio: options.spatialAudio ?? false,
      record: options.record ?? false,
      audiolevel_ext: true,
      audiolevel_event: true,
      audio_active_packets: 10,
      audio_level_average: 25,
    });

    const data = response.plugindata?.data as Record<string, unknown>;
    if (data?.audiobridge !== 'created') {
      throw new Error(`Failed to create room: ${JSON.stringify(data)}`);
    }

    const roomId = data.room as number;
    console.log(`[AudioBridge] Created room: ${roomId}`);
    return roomId;
  }

  /**
   * Check if a room exists
   */
  async roomExists(roomId: number): Promise<boolean> {
    if (!this.sessionId || !this.handleId) {
      throw new Error('AudioBridge not initialized');
    }

    const response = await this.client.sendPluginMessage(this.sessionId, this.handleId, {
      request: 'exists',
      room: roomId,
    });

    const data = response.plugindata?.data as Record<string, unknown>;
    return Boolean(data?.exists);
  }

  /**
   * Join an audio conference room
   */
  async join(roomId: number, options: {
    display?: string;
    muted?: boolean;
    pin?: string;
  } = {}): Promise<void> {
    if (!this.sessionId || !this.handleId) {
      throw new Error('AudioBridge not initialized');
    }

    await this.client.sendPluginMessage(this.sessionId, this.handleId, {
      request: 'join',
      room: roomId,
      display: options.display ?? 'AppMeee Participant',
      muted: options.muted ?? false,
      pin: options.pin,
    });

    // Note: The actual 'joined' confirmation comes as an async event
    console.log(`[AudioBridge] Join request sent for room: ${roomId}`);
  }

  /**
   * Leave the current room
   */
  async leave(): Promise<void> {
    if (!this.sessionId || !this.handleId || !this.currentRoom) {
      return;
    }

    await this.client.sendPluginMessage(this.sessionId, this.handleId, {
      request: 'leave',
    });

    this.currentRoom = null;
    this.participantId = null;
    console.log('[AudioBridge] Left room');
  }

  /**
   * Configure the participant (mute/unmute, etc.)
   */
  async configure(options: {
    muted?: boolean;
    display?: string;
    quality?: number;
  }): Promise<void> {
    if (!this.sessionId || !this.handleId) {
      throw new Error('AudioBridge not initialized');
    }

    await this.client.sendPluginMessage(this.sessionId, this.handleId, {
      request: 'configure',
      muted: options.muted,
      display: options.display,
      quality: options.quality,
    });
  }

  /**
   * Configure with SDP offer for WebRTC setup
   */
  async configureWithOffer(
    sdpOffer: string,
    options: { muted?: boolean } = {}
  ): Promise<string | null> {
    if (!this.sessionId || !this.handleId) {
      throw new Error('AudioBridge not initialized');
    }

    const response = await this.client.sendPluginMessage(
      this.sessionId,
      this.handleId,
      {
        request: 'configure',
        muted: options.muted ?? false,
      },
      {
        type: 'offer',
        sdp: sdpOffer,
      }
    );

    // Return SDP answer if present
    return response.jsep?.sdp ?? null;
  }

  /**
   * Destroy a room
   */
  async destroyRoom(roomId: number, secret?: string): Promise<void> {
    if (!this.sessionId || !this.handleId) {
      throw new Error('AudioBridge not initialized');
    }

    await this.client.sendPluginMessage(this.sessionId, this.handleId, {
      request: 'destroy',
      room: roomId,
      secret,
    });

    console.log(`[AudioBridge] Destroyed room: ${roomId}`);
  }

  /**
   * List participants in a room
   */
  async listParticipants(roomId: number): Promise<AudioBridgeParticipant[]> {
    if (!this.sessionId || !this.handleId) {
      throw new Error('AudioBridge not initialized');
    }

    const response = await this.client.sendPluginMessage(this.sessionId, this.handleId, {
      request: 'listparticipants',
      room: roomId,
    });

    const data = response.plugindata?.data as Record<string, unknown>;
    const participants = data?.participants as Array<Record<string, unknown>> ?? [];

    return participants.map((p) => ({
      id: String(p.id),
      display: p.display as string | undefined,
      muted: Boolean(p.muted),
      setup: Boolean(p.setup),
      talking: p.talking as boolean | undefined,
    }));
  }

  /**
   * List all rooms
   */
  async listRooms(): Promise<AudioBridgeRoom[]> {
    if (!this.sessionId || !this.handleId) {
      throw new Error('AudioBridge not initialized');
    }

    const response = await this.client.sendPluginMessage(this.sessionId, this.handleId, {
      request: 'list',
    });

    const data = response.plugindata?.data as Record<string, unknown>;
    const rooms = data?.list as Array<Record<string, unknown>> ?? [];

    return rooms.map((r) => ({
      roomId: r.room as number,
      description: r.description as string | undefined,
      samplingRate: r.sampling_rate as number | undefined,
      spatialAudio: r.spatial_audio as boolean | undefined,
      record: r.record as boolean | undefined,
    }));
  }

  /**
   * Get current room ID
   */
  getCurrentRoom(): number | null {
    return this.currentRoom;
  }

  /**
   * Get current participant ID
   */
  getParticipantId(): string | null {
    return this.participantId;
  }

  /**
   * Get the Janus session ID
   */
  getSessionId(): bigint | null {
    return this.sessionId;
  }

  /**
   * Get the plugin handle ID
   */
  getHandleId(): bigint | null {
    return this.handleId;
  }
}
