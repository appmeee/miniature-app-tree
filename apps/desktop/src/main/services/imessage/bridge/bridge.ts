import { EventEmitter } from "events";
import { ConnectionManager } from "./connection-manager";
import { MessageHandler } from "./message-handler";
import { IMessageRegistrationProvider } from "../registration/provider";
import { RegistrationData } from "../native";
import {
  BridgeMessage,
  BridgeConversation,
  BridgeConnectionStatus,
  BridgeEventHandlers,
} from "./types";

export interface IMessageBridgeOptions {
  autoConnect?: boolean;
  autoReconnect?: boolean;
  messageQueueSize?: number;
  heartbeatInterval?: number;
}

export class IMessageBridge extends EventEmitter {
  private connectionManager: ConnectionManager;
  private messageHandler: MessageHandler;
  private registrationProvider: IMessageRegistrationProvider;
  private externalHandlers: BridgeEventHandlers = {};
  private isInitialized = false;

  private options: Required<IMessageBridgeOptions> = {
    autoConnect: true,
    autoReconnect: true,
    messageQueueSize: 1000,
    heartbeatInterval: 30000,
  };

  constructor(
    registrationProvider: IMessageRegistrationProvider,
    options?: IMessageBridgeOptions,
  ) {
    super();
    this.registrationProvider = registrationProvider;
    this.options = { ...this.options, ...options };

    // Initialize components
    this.connectionManager = new ConnectionManager({
      autoReconnect: this.options.autoReconnect,
      heartbeatInterval: this.options.heartbeatInterval,
    });

    this.messageHandler = new MessageHandler({
      messageQueueSize: this.options.messageQueueSize,
    });

    this.setupEventHandlers();
  }

  /**
   * Initialize the bridge
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) {
      return;
    }

    try {
      // Initialize components
      await this.connectionManager.initialize();
      await this.messageHandler.initialize();
      await this.registrationProvider.initialize();

      this.isInitialized = true;

      // Auto-connect if enabled
      if (this.options.autoConnect) {
        const registration =
          await this.registrationProvider.getStoredRegistration();
        if (registration) {
          await this.connect(registration);
        }
      }
    } catch (error) {
      this.emit("error", error);
      throw error;
    }
  }

  /**
   * Connect with registration data
   */
  async connect(registration?: RegistrationData): Promise<void> {
    if (!this.isInitialized) {
      await this.initialize();
    }

    // Get registration if not provided
    const reg =
      registration || (await this.registrationProvider.getStoredRegistration());
    if (!reg) {
      throw new Error("No registration data available");
    }

    // Validate registration
    const isValid = await this.registrationProvider.validateRegistration(reg);
    if (!isValid) {
      throw new Error("Invalid or expired registration");
    }

    // Connect
    await this.connectionManager.connect(reg);
  }

  /**
   * Disconnect from iMessage
   */
  async disconnect(): Promise<void> {
    await this.connectionManager.disconnect();
  }

  /**
   * Send a message
   */
  async sendMessage(
    recipient: string,
    text: string,
    metadata?: Record<string, any>,
  ): Promise<BridgeMessage> {
    if (!this.connectionManager.isConnected()) {
      throw new Error("Not connected to iMessage");
    }

    const message = await this.messageHandler.sendMessage(
      recipient,
      text,
      metadata,
    );
    this.connectionManager.incrementMessageCount();
    return message;
  }

  /**
   * Get connection status
   */
  getStatus(): BridgeConnectionStatus {
    return this.connectionManager.getStatus();
  }

  /**
   * Register event handlers
   */
  on(event: "message", handler: (message: BridgeMessage) => void): this;
  on(event: "message:sent", handler: (message: BridgeMessage) => void): this;
  on(event: "message:failed", handler: (message: any) => void): this;
  on(event: "status", handler: (status: BridgeConnectionStatus) => void): this;
  on(event: "connected", handler: () => void): this;
  on(event: "disconnected", handler: () => void): this;
  on(event: "error", handler: (error: Error) => void): this;
  on(event: string, handler: (...args: any[]) => void): this {
    return super.on(event, handler);
  }

  /**
   * Set up internal event handlers
   */
  private setupEventHandlers(): void {
    // Connection events
    this.connectionManager.on("connected", () => {
      this.emit("connected");
      this.notifyConnectionChange();
    });

    this.connectionManager.on("disconnected", () => {
      this.emit("disconnected");
      this.notifyConnectionChange();
    });

    this.connectionManager.on("stateChange", (_state) => {
      this.emit("status", this.getStatus());
      this.notifyConnectionChange();
    });

    this.connectionManager.on("error", (error) => {
      this.emit("error", error);
      this.externalHandlers.onError?.(error);
    });

    // Handle incoming messages from polling
    this.connectionManager.on("message:received", (rawMessage: any) => {
      this.messageHandler.handleIncomingMessage(rawMessage);
    });

    // Message events
    this.messageHandler.on("message:sent", (message: BridgeMessage) => {
      this.emit("message:sent", message);
      this.externalHandlers.onMessage?.(message);
      this.externalHandlers.onMessageStatus?.(
        message.id,
        message.status || "sent",
      );
    });

    this.messageHandler.on("message:received", (message: BridgeMessage) => {
      this.emit("message", message);
      this.externalHandlers.onMessage?.(message);
    });

    this.messageHandler.on(
      "message:failed",
      (message: { id: string; error: string }) => {
        this.emit("message:failed", message);
        this.externalHandlers.onMessageStatus?.(message.id, "failed");
      },
    );

    this.messageHandler.on("error", (error) => {
      this.emit("error", error);
      this.externalHandlers.onError?.(error);
    });

    // Registration events
    this.registrationProvider.on("registration:expired", async () => {
      try {
        await this.disconnect();
        const newRegistration =
          await this.registrationProvider.refreshRegistration();
        await this.connect(newRegistration);
      } catch (error) {
        this.emit("error", error);
        if (error instanceof Error) {
          this.externalHandlers.onError?.(error);
        }
      }
    });

    this.registrationProvider.on("error", (error) => {
      this.emit("error", error);
      this.externalHandlers.onError?.(error);
    });
  }

  /**
   * Notify external handlers of connection changes
   */
  private notifyConnectionChange(): void {
    this.externalHandlers.onConnectionChange?.(this.getStatus());
  }

  /**
   * Notify external handlers of conversation updates
   */
  notifyConversationUpdate(conversation: BridgeConversation): void {
    this.externalHandlers.onConversationUpdate?.(conversation);
  }

  /**
   * Register external event handlers
   * These handlers are called in addition to EventEmitter events
   */
  registerHandlers(handlers: BridgeEventHandlers): void {
    this.externalHandlers = { ...this.externalHandlers, ...handlers };
  }

  /**
   * Unregister external event handlers
   */
  unregisterHandlers(): void {
    this.externalHandlers = {};
  }

  /**
   * Get registered handlers (for debugging/testing)
   */
  getRegisteredHandlers(): BridgeEventHandlers {
    return { ...this.externalHandlers };
  }

  /**
   * Get message queue status
   */
  getQueueStatus() {
    return this.messageHandler.getQueueStatus();
  }

  /**
   * Clear message queue
   */
  clearQueue(): void {
    this.messageHandler.clearQueue();
  }

  /**
   * Destroy the bridge
   */
  destroy(): void {
    this.connectionManager.destroy();
    this.messageHandler.destroy();
    this.registrationProvider.destroy();
    this.removeAllListeners();
    this.isInitialized = false;
  }
}
