import { EventEmitter } from "events";
import Store from "electron-store";
import { getMatrixService, MatrixMessage } from "./matrix-service";

// Import the native bindings - path will be resolved at runtime
let nativeBindings: NativeIMessageBindings | null = null;

interface NativeIMessageBindings {
  generateRegistration(): Promise<Record<string, string>>;
  validateRegistration(registration: Record<string, string>): Promise<boolean>;
  refreshRegistration(): Promise<Record<string, string>>;
  connect(registration: Record<string, string>): Promise<boolean>;
  disconnect(): Promise<void>;
  isConnected(): Promise<boolean>;
  sendMessage(recipient: string, text: string): Promise<Record<string, string>>;
  getMessages(): Promise<Array<Record<string, string>>>;
}

export interface IMessageBridgeConfig {
  matrixHomeserver: string;
  matrixAccessToken: string;
  matrixUserId: string;
  bridgeBotUserId?: string;
}

export interface BridgedMessage {
  id: string;
  matrixEventId?: string;
  imessageId?: string;
  conversationId: string;
  matrixRoomId?: string;
  sender: string;
  content: string;
  timestamp: Date;
  direction: "inbound" | "outbound";
  status: "pending" | "sent" | "delivered" | "read" | "failed";
}

/**
 * iMessage Bridge for Matrix
 * Connects native iMessage functionality to Matrix protocol
 * Following mautrix-imessage architecture
 */
export class IMessageBridge extends EventEmitter {
  private store: Store;
  private matrixService = getMatrixService();
  private isInitialized = false;
  private registration: Record<string, string> | null = null;
  private messagePollingInterval: ReturnType<typeof setInterval> | null = null;
  private roomMappings: Map<string, string> = new Map(); // imessage conversation -> matrix room
  private pendingMessages: Map<string, BridgedMessage> = new Map();
  private lastMessageTimestamp = 0;

  constructor() {
    super();
    this.store = new Store({ name: "imessage-bridge" });
    this.loadState();
  }

  /**
   * Load persisted state from store
   */
  private loadState(): void {
    const savedRegistration = this.store.get("registration") as
      | Record<string, string>
      | undefined;
    if (savedRegistration) {
      this.registration = savedRegistration;
    }

    const savedMappings = this.store.get("roomMappings") as
      | Record<string, string>
      | undefined;
    if (savedMappings) {
      this.roomMappings = new Map(Object.entries(savedMappings));
    }

    this.lastMessageTimestamp =
      (this.store.get("lastMessageTimestamp") as number) || 0;
  }

  /**
   * Save state to store
   */
  private saveState(): void {
    if (this.registration) {
      this.store.set("registration", this.registration);
    }
    this.store.set("roomMappings", Object.fromEntries(this.roomMappings));
    this.store.set("lastMessageTimestamp", this.lastMessageTimestamp);
  }

  /**
   * Initialize the iMessage bridge
   */
  async initialize(config: IMessageBridgeConfig): Promise<void> {
    if (this.isInitialized) {
      console.log("iMessage bridge already initialized");
      return;
    }

    try {
      // Load native bindings
      await this.loadNativeBindings();

      // Initialize Matrix service if not already connected
      if (!this.matrixService.isConnected()) {
        await this.matrixService.initialize({
          homeserverUrl: config.matrixHomeserver,
          accessToken: config.matrixAccessToken,
          userId: config.matrixUserId,
        });
      }

      // Set up Matrix event handlers for outbound messages
      this.setupMatrixHandlers();

      // Generate or validate registration
      if (this.registration) {
        const isValid = await this.validateRegistration();
        if (!isValid) {
          console.log("Existing registration invalid, generating new one");
          await this.generateNewRegistration();
        }
      } else {
        await this.generateNewRegistration();
      }

      // Connect to iMessage
      if (this.registration && nativeBindings) {
        const connected = await nativeBindings.connect(this.registration);
        if (!connected) {
          throw new Error("Failed to connect to iMessage");
        }
      }

      // Start message polling
      this.startMessagePolling();

      this.isInitialized = true;
      this.emit("initialized");
      console.log("iMessage bridge initialized successfully");
    } catch (error) {
      console.error("Failed to initialize iMessage bridge:", error);
      this.emit("error", error);
      throw error;
    }
  }

  /**
   * Load native bindings dynamically
   */
  private async loadNativeBindings(): Promise<void> {
    try {
      // Try to load the native addon
      const bindingPath = require.resolve("../../imessage/native");
      nativeBindings = require(bindingPath) as NativeIMessageBindings;
      console.log("Native iMessage bindings loaded");
    } catch (error) {
      console.warn("Native iMessage bindings not available:", error);
      // Bridge will work in receive-only mode via database polling
      nativeBindings = null;
    }
  }

  /**
   * Generate new iMessage registration
   */
  private async generateNewRegistration(): Promise<void> {
    if (!nativeBindings) {
      throw new Error("Native bindings not available");
    }

    this.registration = await nativeBindings.generateRegistration();

    if (this.registration.error) {
      throw new Error(`Registration failed: ${this.registration.error}`);
    }

    this.saveState();
    this.emit("registration", this.registration);
  }

  /**
   * Validate existing registration
   */
  private async validateRegistration(): Promise<boolean> {
    if (!nativeBindings || !this.registration) {
      return false;
    }

    return nativeBindings.validateRegistration(this.registration);
  }

  /**
   * Set up handlers for Matrix events (outbound messages)
   */
  private setupMatrixHandlers(): void {
    // Listen for Matrix messages to forward to iMessage
    this.matrixService.on("message:new", async (message: MatrixMessage) => {
      await this.handleMatrixMessage(message);
    });
  }

  /**
   * Handle incoming Matrix message (forward to iMessage)
   */
  private async handleMatrixMessage(message: MatrixMessage): Promise<void> {
    // Check if this room is bridged to iMessage
    const imessageConversation = this.getImessageConversationForRoom(
      message.roomId,
    );
    if (!imessageConversation) {
      return; // Not a bridged room
    }

    // Don't forward our own messages back
    if (message.sender === this.matrixService.getUserId()) {
      return;
    }

    // Extract recipient from conversation mapping
    const recipient = imessageConversation; // In 1:1 chats, conversation = recipient

    try {
      await this.sendImessage(recipient, message.content.body);
      this.emit("message:forwarded", {
        matrixEventId: message.id,
        imessageRecipient: recipient,
        content: message.content.body,
      });
    } catch (error) {
      console.error("Failed to forward Matrix message to iMessage:", error);
      this.emit("error", error);
    }
  }

  /**
   * Get iMessage conversation for a Matrix room
   */
  private getImessageConversationForRoom(roomId: string): string | undefined {
    for (const [imessageId, matrixId] of this.roomMappings) {
      if (matrixId === roomId) {
        return imessageId;
      }
    }
    return undefined;
  }

  /**
   * Start polling for new iMessages
   */
  private startMessagePolling(): void {
    if (this.messagePollingInterval) {
      return;
    }

    // Poll every 2 seconds
    this.messagePollingInterval = setInterval(async () => {
      await this.pollMessages();
    }, 2000);

    // Initial poll
    this.pollMessages().catch(console.error);
  }

  /**
   * Stop message polling
   */
  private stopMessagePolling(): void {
    if (this.messagePollingInterval) {
      clearInterval(this.messagePollingInterval);
      this.messagePollingInterval = null;
    }
  }

  /**
   * Poll for new iMessages and forward to Matrix
   */
  private async pollMessages(): Promise<void> {
    if (!nativeBindings) {
      return;
    }

    try {
      const messages = await nativeBindings.getMessages();

      for (const msg of messages) {
        const timestamp = new Date(msg.timestamp).getTime();

        // Skip already processed messages
        if (timestamp <= this.lastMessageTimestamp) {
          continue;
        }

        // Forward to Matrix
        await this.forwardToMatrix(msg);

        this.lastMessageTimestamp = Math.max(
          this.lastMessageTimestamp,
          timestamp,
        );
      }

      this.saveState();
    } catch (error) {
      console.error("Error polling iMessages:", error);
    }
  }

  /**
   * Forward iMessage to Matrix
   */
  private async forwardToMatrix(
    message: Record<string, string>,
  ): Promise<void> {
    const conversationId = message.conversationId || message.from;

    // Get or create Matrix room for this conversation
    let roomId = this.roomMappings.get(conversationId);

    if (!roomId) {
      // Create new room for this conversation
      roomId = await this.createBridgedRoom(conversationId, message.from);
      this.roomMappings.set(conversationId, roomId);
      this.saveState();
    }

    // Send message to Matrix
    await this.matrixService.sendMessage(roomId, message.text, {
      formatted: message.text, // Could add HTML formatting here
    });

    const bridgedMessage: BridgedMessage = {
      id: `bridge_${Date.now()}`,
      imessageId: message.id,
      conversationId,
      matrixRoomId: roomId,
      sender: message.from,
      content: message.text,
      timestamp: new Date(message.timestamp),
      direction: message.isFromMe === "true" ? "outbound" : "inbound",
      status: "delivered",
    };

    this.emit("message:bridged", bridgedMessage);
  }

  /**
   * Create a Matrix room for an iMessage conversation
   */
  private async createBridgedRoom(
    conversationId: string,
    contactName: string,
  ): Promise<string> {
    const roomId = await this.matrixService.createRoom({
      name: `iMessage: ${contactName}`,
      topic: `Bridged iMessage conversation with ${contactName}`,
      isDirect: true,
    });

    this.emit("room:created", {
      matrixRoomId: roomId,
      imessageConversation: conversationId,
      contact: contactName,
    });

    return roomId;
  }

  /**
   * Send a message via iMessage
   */
  async sendImessage(recipient: string, text: string): Promise<BridgedMessage> {
    if (!nativeBindings) {
      throw new Error("Native bindings not available");
    }

    const result = await nativeBindings.sendMessage(recipient, text);

    if (result.success !== "true") {
      throw new Error(result.error || "Failed to send iMessage");
    }

    const bridgedMessage: BridgedMessage = {
      id: `bridge_${Date.now()}`,
      imessageId: result.messageId,
      conversationId: recipient,
      sender: "me",
      content: text,
      timestamp: new Date(),
      direction: "outbound",
      status: "sent",
    };

    // Also send to Matrix if room exists
    const roomId = this.roomMappings.get(recipient);
    if (roomId) {
      const matrixEventId = await this.matrixService.sendMessage(roomId, text);
      bridgedMessage.matrixEventId = matrixEventId;
      bridgedMessage.matrixRoomId = roomId;
    }

    this.emit("message:sent", bridgedMessage);
    return bridgedMessage;
  }

  /**
   * Get or create Matrix room for iMessage contact
   */
  async getOrCreateRoomForContact(contact: string): Promise<string> {
    let roomId = this.roomMappings.get(contact);

    if (!roomId) {
      roomId = await this.createBridgedRoom(contact, contact);
      this.roomMappings.set(contact, roomId);
      this.saveState();
    }

    return roomId;
  }

  /**
   * Get all bridged rooms
   */
  getBridgedRooms(): Array<{
    imessageConversation: string;
    matrixRoomId: string;
  }> {
    return Array.from(this.roomMappings.entries()).map(
      ([imessage, matrix]) => ({
        imessageConversation: imessage,
        matrixRoomId: matrix,
      }),
    );
  }

  /**
   * Check if bridge is connected
   */
  isConnected(): boolean {
    return this.isInitialized && this.matrixService.isConnected();
  }

  /**
   * Get bridge status
   */
  getStatus(): {
    initialized: boolean;
    matrixConnected: boolean;
    imessageConnected: boolean;
    bridgedRooms: number;
    pendingMessages: number;
  } {
    return {
      initialized: this.isInitialized,
      matrixConnected: this.matrixService.isConnected(),
      imessageConnected: nativeBindings !== null,
      bridgedRooms: this.roomMappings.size,
      pendingMessages: this.pendingMessages.size,
    };
  }

  /**
   * Stop the bridge
   */
  async stop(): Promise<void> {
    this.stopMessagePolling();

    if (nativeBindings) {
      await nativeBindings.disconnect();
    }

    await this.matrixService.stop();

    this.isInitialized = false;
    this.emit("stopped");
  }
}

// Singleton instance
let instance: IMessageBridge | null = null;

export function getIMessageBridge(): IMessageBridge {
  if (!instance) {
    instance = new IMessageBridge();
  }
  return instance;
}
