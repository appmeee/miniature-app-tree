import {
  RoomServiceClient,
  AccessToken,
  VideoGrant,
  type Room,
  type ParticipantInfo,
} from 'livekit-server-sdk';
import { EventEmitter } from 'events';

export interface LiveKitConfig {
  apiKey: string;
  apiSecret: string;
  serverUrl: string;
  /** Public URL for browser clients (via Cloudflare Tunnel, etc.) */
  publicUrl?: string;
}

export interface LiveKitEvents {
  roomCreated: (roomName: string) => void;
  roomDeleted: (roomName: string) => void;
  participantJoined: (roomName: string, participantId: string) => void;
  participantLeft: (roomName: string, participantId: string) => void;
}

/**
 * LiveKit Service
 *
 * Manages LiveKit rooms for WebRTC voice connections.
 * Each Discord voice channel maps to a LiveKit room.
 */
export class LiveKitService extends EventEmitter {
  private roomService: RoomServiceClient;
  private config: LiveKitConfig;
  private activeRooms: Map<string, string> = new Map(); // channelKey -> roomName

  constructor(config: LiveKitConfig) {
    super();
    this.config = config;
    this.roomService = new RoomServiceClient(config.serverUrl, config.apiKey, config.apiSecret);
  }

  /**
   * Get room name for a Discord channel
   */
  getRoomName(guildId: string, channelId: string): string {
    return `discord-voice-${guildId}-${channelId}`;
  }

  /**
   * Create or get a LiveKit room for a Discord voice channel
   */
  async getOrCreateRoom(guildId: string, channelId: string): Promise<string> {
    const roomName = this.getRoomName(guildId, channelId);
    const channelKey = `${guildId}:${channelId}`;

    // Check if room already exists
    if (this.activeRooms.has(channelKey)) {
      return roomName;
    }

    try {
      // Try to get existing room
      const rooms = await this.roomService.listRooms([roomName]);
      if (rooms.length > 0) {
        this.activeRooms.set(channelKey, roomName);
        return roomName;
      }
    } catch {
      // Room doesn't exist, we'll create it
    }

    // Create new room
    try {
      await this.roomService.createRoom({
        name: roomName,
        emptyTimeout: 300, // 5 minutes empty timeout
        maxParticipants: 50, // Discord voice channel limit
      });

      this.activeRooms.set(channelKey, roomName);
      this.emit('roomCreated', roomName);
      console.log(`[LiveKit] Created room: ${roomName}`);

      return roomName;
    } catch (error) {
      console.error(`[LiveKit] Failed to create room:`, error);
      throw error;
    }
  }

  /**
   * Generate an access token for a user to join a room
   */
  async generateToken(
    roomName: string,
    userId: string,
    userName: string,
    options: {
      canPublish?: boolean;
      canSubscribe?: boolean;
      canPublishData?: boolean;
    } = {}
  ): Promise<string> {
    const {
      canPublish = true,
      canSubscribe = true,
      canPublishData = true,
    } = options;

    const token = new AccessToken(this.config.apiKey, this.config.apiSecret, {
      identity: userId,
      name: userName,
      ttl: '1h', // Token valid for 1 hour
    });

    const grant: VideoGrant = {
      roomJoin: true,
      room: roomName,
      canPublish,
      canSubscribe,
      canPublishData,
    };

    token.addGrant(grant);

    return await token.toJwt();
  }

  /**
   * Generate a token for the voice bridge bot
   * This token has special permissions to publish audio from Discord
   */
  async generateBridgeToken(roomName: string): Promise<string> {
    const token = new AccessToken(this.config.apiKey, this.config.apiSecret, {
      identity: 'discord-bridge',
      name: 'Discord Voice Bridge',
      ttl: '24h', // Longer TTL for bridge
    });

    const grant: VideoGrant = {
      roomJoin: true,
      room: roomName,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
      // Additional permissions for bridge
      roomAdmin: true,
    };

    token.addGrant(grant);

    return await token.toJwt();
  }

  /**
   * Get participants in a room
   */
  async getParticipants(roomName: string): Promise<ParticipantInfo[]> {
    try {
      return await this.roomService.listParticipants(roomName);
    } catch (error) {
      console.error(`[LiveKit] Failed to list participants:`, error);
      return [];
    }
  }

  /**
   * Remove a participant from a room
   */
  async removeParticipant(roomName: string, participantId: string): Promise<void> {
    try {
      await this.roomService.removeParticipant(roomName, participantId);
      console.log(`[LiveKit] Removed participant ${participantId} from ${roomName}`);
    } catch (error) {
      console.error(`[LiveKit] Failed to remove participant:`, error);
    }
  }

  /**
   * Delete a room
   */
  async deleteRoom(guildId: string, channelId: string): Promise<void> {
    const roomName = this.getRoomName(guildId, channelId);
    const channelKey = `${guildId}:${channelId}`;

    try {
      await this.roomService.deleteRoom(roomName);
      this.activeRooms.delete(channelKey);
      this.emit('roomDeleted', roomName);
      console.log(`[LiveKit] Deleted room: ${roomName}`);
    } catch (error) {
      console.error(`[LiveKit] Failed to delete room:`, error);
    }
  }

  /**
   * List all active rooms
   */
  async listRooms(): Promise<Room[]> {
    try {
      return await this.roomService.listRooms();
    } catch (error) {
      console.error(`[LiveKit] Failed to list rooms:`, error);
      return [];
    }
  }

  /**
   * Get the LiveKit server URL for browser clients.
   * Returns publicUrl if configured, otherwise falls back to serverUrl.
   */
  getServerUrl(): string {
    return this.config.publicUrl || this.config.serverUrl;
  }

  /**
   * Check if a room exists
   */
  async roomExists(guildId: string, channelId: string): Promise<boolean> {
    const roomName = this.getRoomName(guildId, channelId);
    try {
      const rooms = await this.roomService.listRooms([roomName]);
      return rooms.length > 0;
    } catch {
      return false;
    }
  }
}
