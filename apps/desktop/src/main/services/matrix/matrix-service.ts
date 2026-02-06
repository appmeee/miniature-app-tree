import * as sdk from "matrix-js-sdk";
import { EventEmitter } from "events";
import Store from "electron-store";
import { getEncryptionService, EncryptionService } from "./encryption-service";

export interface MatrixMessage {
  id: string;
  roomId: string;
  sender: string;
  content: {
    body: string;
    msgtype: string;
    format?: string;
    formatted_body?: string;
  };
  timestamp: number;
  type: string;
  isEncrypted?: boolean;
}

export interface MatrixRoom {
  roomId: string;
  name: string;
  topic?: string;
  isDirect: boolean;
  memberCount: number;
  lastMessage?: MatrixMessage;
  isEncrypted?: boolean;
}

export interface MatrixServiceConfig {
  homeserverUrl: string;
  userId: string;
  accessToken: string;
  deviceId?: string;
}

/**
 * Matrix service for desktop app
 * Handles connection to Matrix homeserver and message sync
 */
export class MatrixService extends EventEmitter {
  private client: sdk.MatrixClient | null = null;
  private store: Store;
  private syncToken: string | null = null;
  private isInitialized = false;
  private encryptionService: EncryptionService;

  constructor() {
    super();
    this.store = new Store({ name: "matrix-service" });
    this.encryptionService = getEncryptionService();
  }

  /**
   * Initialize Matrix client with credentials
   */
  async initialize(config: MatrixServiceConfig): Promise<void> {
    if (this.isInitialized && this.client) {
      console.log("Matrix client already initialized");
      return;
    }

    try {
      // Create Matrix client
      this.client = sdk.createClient({
        baseUrl: config.homeserverUrl,
        accessToken: config.accessToken,
        userId: config.userId,
        deviceId: config.deviceId,
        timelineSupport: true,
      });

      // Set up event handlers
      this.setupEventHandlers();

      // Initialize encryption
      await this.encryptionService.initialize(this.client, {
        userId: config.userId,
        deviceId: config.deviceId || "default",
        homeserverUrl: config.homeserverUrl,
      });

      // Start syncing
      await this.startSync();

      this.isInitialized = true;
      console.log("Matrix client initialized successfully");
    } catch (error) {
      console.error("Failed to initialize Matrix client:", error);
      throw error;
    }
  }

  /**
   * Set up Matrix event handlers
   */
  private setupEventHandlers(): void {
    if (!this.client) return;

    // Room timeline events (messages)
    this.client.on(sdk.RoomEvent.Timeline, (event, room, toStartOfTimeline) => {
      if (toStartOfTimeline) return; // Historical messages
      if (!room) return;

      const eventType = event.getType();

      if (eventType === "m.room.message") {
        const message = this.convertEventToMessage(event, room);
        this.emit("message", message);
        this.emit("message:new", message);
      } else if (eventType === "m.room.encrypted") {
        // Check if this is a decryption failure (UTD - Unable To Decrypt)
        const content = event.getContent();
        if (
          content.body?.includes("Unable to decrypt") ||
          event.isDecryptionFailure?.()
        ) {
          console.log(
            `Decryption failed for event ${event.getId()} in room ${room.roomId}`,
          );

          // Extract session info for key request
          const wireContent = event.getWireContent?.() || {};
          this.encryptionService.handleUTDEvent({
            roomId: room.roomId,
            eventId: event.getId() || "",
            sessionId: wireContent.session_id,
            senderKey: wireContent.sender_key,
          });
        }
      } else if (eventType === "m.room.member") {
        this.emit("member:update", {
          roomId: room.roomId,
          userId: event.getStateKey(),
          membership: event.getContent().membership,
        });
      }
    });

    // Room membership events
    this.client.on(sdk.RoomMemberEvent.Membership, (_event, member) => {
      if (
        member.membership === "invite" &&
        member.userId === this.client!.getUserId()
      ) {
        // Auto-join rooms we're invited to
        this.client!.joinRoom(member.roomId).catch((err) => {
          console.error("Failed to auto-join room:", err);
        });
      }
    });

    // Sync state changes
    this.client.on(sdk.ClientEvent.Sync, (state, _prevState, data) => {
      if (state === "PREPARED") {
        this.syncToken = data?.nextSyncToken || null;
        this.emit("connected");
        this.emit("sync:ready");
      } else if (state === "SYNCING") {
        this.emit("sync:active");
      } else if (state === "STOPPED") {
        this.emit("disconnected");
      } else if (state === "ERROR") {
        this.emit("error", new Error("Matrix sync error"));
      }
    });

    // Room events
    this.client.on(sdk.ClientEvent.Room, (room) => {
      this.emit("room:new", this.convertRoom(room));
    });
  }

  /**
   * Start Matrix sync
   */
  private async startSync(): Promise<void> {
    if (!this.client) return;

    // Load previous sync token
    const savedToken = this.store.get("syncToken") as string | undefined;

    await this.client.startClient({
      initialSyncLimit: 20,
      includeArchivedRooms: false,
      lazyLoadMembers: true,
      ...(savedToken && { since: savedToken }),
    });
  }

  /**
   * Stop Matrix client
   */
  async stop(): Promise<void> {
    if (this.client) {
      // Save sync token
      if (this.syncToken) {
        this.store.set("syncToken", this.syncToken);
      }

      this.client.stopClient();
      this.client.removeAllListeners();
      this.client = null;
      this.isInitialized = false;
    }
  }

  /**
   * Check if client is connected
   */
  isConnected(): boolean {
    return this.isInitialized && this.client !== null;
  }

  /**
   * Get all rooms
   */
  getRooms(): MatrixRoom[] {
    if (!this.client) return [];
    return this.client.getRooms().map((room) => this.convertRoom(room));
  }

  /**
   * Get messages for a room
   */
  async getMessages(roomId: string, limit = 50): Promise<MatrixMessage[]> {
    if (!this.client) return [];

    const room = this.client.getRoom(roomId);
    if (!room) return [];

    const timeline = room.getLiveTimeline();
    const events = timeline
      .getEvents()
      .filter((e) => e.getType() === "m.room.message")
      .slice(-limit);

    return events.map((event) => this.convertEventToMessage(event, room));
  }

  /**
   * Send a message to a room
   */
  async sendMessage(
    roomId: string,
    message: string,
    options?: {
      formatted?: string;
      replyTo?: string;
    },
  ): Promise<string> {
    if (!this.client) throw new Error("Matrix client not initialized");

    const content: sdk.IContent = {
      msgtype: "m.text",
      body: message,
    };

    if (options?.formatted) {
      content.format = "org.matrix.custom.html";
      content.formatted_body = options.formatted;
    }

    if (options?.replyTo) {
      content["m.relates_to"] = {
        "m.in_reply_to": {
          event_id: options.replyTo,
        },
      };
    }

    // Use type assertion to work around strict typing in newer matrix-js-sdk versions
    const sendEvent = this.client.sendEvent.bind(this.client) as (
      roomId: string,
      eventType: string,
      content: sdk.IContent,
    ) => Promise<{ event_id: string }>;

    const result = await sendEvent(roomId, "m.room.message", content);
    return result.event_id;
  }

  /**
   * Create a new room
   */
  async createRoom(options: {
    name?: string;
    topic?: string;
    invite?: string[];
    isDirect?: boolean;
    enableEncryption?: boolean;
  }): Promise<string> {
    if (!this.client) throw new Error("Matrix client not initialized");

    // Enable encryption by default for direct messages
    const shouldEncrypt = options.enableEncryption ?? options.isDirect ?? false;

    const initialState: sdk.ICreateRoomStateEvent[] = [];

    // Add encryption state event if enabled
    if (shouldEncrypt) {
      initialState.push({
        type: "m.room.encryption",
        state_key: "",
        content: {
          algorithm: "m.megolm.v1.aes-sha2",
          rotation_period_ms: 604800000, // 7 days
          rotation_period_msgs: 100,
        },
      });
    }

    const result = await this.client.createRoom({
      name: options.name,
      topic: options.topic,
      invite: options.invite,
      is_direct: options.isDirect,
      preset: options.isDirect
        ? sdk.Preset.TrustedPrivateChat
        : sdk.Preset.PrivateChat,
      visibility: sdk.Visibility.Private,
      initial_state: initialState,
    });

    return result.room_id;
  }

  /**
   * Join a room
   */
  async joinRoom(roomIdOrAlias: string): Promise<string> {
    if (!this.client) throw new Error("Matrix client not initialized");
    const result = await this.client.joinRoom(roomIdOrAlias);
    return result.roomId;
  }

  /**
   * Leave a room
   */
  async leaveRoom(roomId: string): Promise<void> {
    if (!this.client) throw new Error("Matrix client not initialized");
    await this.client.leave(roomId);
  }

  /**
   * Get the current user ID
   */
  getUserId(): string | null {
    return this.client?.getUserId() || null;
  }

  /**
   * Convert Matrix event to our message format
   */
  private convertEventToMessage(
    event: sdk.MatrixEvent,
    room: sdk.Room,
  ): MatrixMessage {
    const content = event.getContent();

    return {
      id: event.getId()!,
      roomId: room.roomId,
      sender: event.getSender()!,
      content: {
        body: content.body || "",
        msgtype: content.msgtype || "m.text",
        format: content.format,
        formatted_body: content.formatted_body,
      },
      timestamp: event.getTs(),
      type: event.getType(),
    };
  }

  /**
   * Convert Matrix room to our room format
   */
  private convertRoom(room: sdk.Room): MatrixRoom {
    const isDirect = room.getJoinedMemberCount() === 2;
    const timeline = room.getLiveTimeline();
    const events = timeline.getEvents();
    const lastEvent = events[events.length - 1];

    // Check if room has encryption enabled
    const encryptionEvent = room.currentState.getStateEvents(
      "m.room.encryption" as sdk.EventType,
      "",
    );
    const isEncrypted = encryptionEvent !== null;

    // Get topic from state events
    const topicEvent = room.currentState.getStateEvents(
      "m.room.topic" as sdk.EventType,
      "",
    );
    const topic = topicEvent?.getContent?.()?.topic;

    return {
      roomId: room.roomId,
      name: room.name || "Unnamed Room",
      topic,
      isDirect,
      memberCount: room.getJoinedMemberCount(),
      lastMessage:
        lastEvent?.getType() === "m.room.message"
          ? this.convertEventToMessage(lastEvent, room)
          : undefined,
      isEncrypted,
    };
  }

  /**
   * Enable encryption for an existing room
   */
  async enableRoomEncryption(roomId: string): Promise<void> {
    await this.encryptionService.enableRoomEncryption(roomId);
  }

  /**
   * Check if a room is encrypted
   */
  isRoomEncrypted(roomId: string): boolean {
    return this.encryptionService.isRoomEncrypted(roomId);
  }

  /**
   * Get the Matrix client (for advanced operations)
   */
  getClient(): sdk.MatrixClient | null {
    return this.client;
  }

  /**
   * Get the encryption service
   */
  getEncryptionService(): EncryptionService {
    return this.encryptionService;
  }
}

// Singleton instance
let instance: MatrixService | null = null;

export function getMatrixService(): MatrixService {
  if (!instance) {
    instance = new MatrixService();
  }
  return instance;
}
