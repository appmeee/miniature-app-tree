import { IMessageBridge } from "./imessage/bridge/bridge";
import { IMessageRegistrationProvider } from "./imessage/registration/provider";
import { MacAuthManager } from "./imessage/registration/mac-auth";
import { isNativeBindingAvailable } from "./imessage/native";
import { BridgeMessage, BridgeConnectionState } from "./imessage/bridge/types";
import { homedir } from "os";
import { join } from "path";

export interface Message {
  id: string;
  conversationId: string;
  text: string;
  date: Date;
  isFromMe: boolean;
  sender: string;
  recipient: string;
  attachments: string[];
  readReceipts: boolean;
  delivered: boolean;
}

export interface Conversation {
  id: string;
  participants: string[];
  lastMessage: string;
  lastMessageDate: Date;
  unreadCount: number;
  displayName?: string;
}

export class IMessageService {
  private bridge: IMessageBridge;
  private registrationProvider: IMessageRegistrationProvider;
  private authManager: MacAuthManager;
  private messageHandlers: ((message: Message) => void)[] = [];

  constructor() {
    // dbPath is used internally by the bridge for accessing chat.db
    const _dbPath = join(homedir(), "Library", "Messages", "chat.db");
    void _dbPath; // Mark as intentionally unused (bridge handles DB access)
    this.authManager = new MacAuthManager();
    this.registrationProvider = new IMessageRegistrationProvider();
    this.bridge = new IMessageBridge(this.registrationProvider, {
      autoConnect: true,
      autoReconnect: true,
    });

    // Set up bridge event handlers
    this.setupBridgeHandlers();
  }

  private setupBridgeHandlers(): void {
    // Handle incoming messages
    this.bridge.on("message", (bridgeMessage: BridgeMessage) => {
      const message: Message = {
        id: bridgeMessage.id,
        conversationId: bridgeMessage.conversationId || "",
        text: bridgeMessage.text,
        date: new Date(bridgeMessage.timestamp),
        isFromMe: bridgeMessage.isFromMe,
        sender: bridgeMessage.from,
        recipient: bridgeMessage.to,
        attachments: bridgeMessage.attachments?.map((a) => a.url) || [],
        readReceipts: bridgeMessage.status === "read",
        delivered:
          bridgeMessage.status === "delivered" ||
          bridgeMessage.status === "read",
      };

      // Notify all message handlers
      this.messageHandlers.forEach((handler) => handler(message));
    });

    this.bridge.on("connected", () => {
      console.log("iMessage bridge connected");
    });

    this.bridge.on("disconnected", () => {
      console.log("iMessage bridge disconnected");
    });

    this.bridge.on("error", (error) => {
      console.error("iMessage bridge error:", error);
    });
  }

  async initialize(): Promise<void> {
    if (!isNativeBindingAvailable()) {
      throw new Error(
        "iMessage native binding not available. Please build native modules.",
      );
    }

    await this.bridge.initialize();
  }

  async checkPermissions() {
    const authStatus = await this.authManager.checkPermissions();
    const systemInfo = await this.authManager.getSystemInfo();

    return {
      ...authStatus,
      ...systemInfo,
      nativeBindingAvailable: isNativeBindingAvailable(),
      isSupportedMacOS: this.authManager.isSupportedMacOSVersion(),
    };
  }

  isConnected(): boolean {
    const status = this.bridge.getStatus();
    return status.state === BridgeConnectionState.CONNECTED;
  }

  async connect() {
    await this.bridge.connect();
  }

  async disconnect() {
    await this.bridge.disconnect();
  }

  async getRecentMessages(_limit = 50): Promise<Message[]> {
    // TODO: Implement message history retrieval from native binding
    // For now, return empty array
    console.warn(
      "Message history retrieval not yet implemented in bridge mode",
    );
    return [];
  }

  async getNewMessages(): Promise<Message[]> {
    // Real-time messages are handled via the bridge event system
    return [];
  }

  async getConversations(_limit = 20): Promise<Conversation[]> {
    // TODO: Implement conversation retrieval from native binding
    console.warn("Conversation retrieval not yet implemented in bridge mode");
    return [];
  }

  async sendMessage(recipient: string, message: string): Promise<boolean> {
    try {
      const bridgeMessage = await this.bridge.sendMessage(recipient, message);
      return (
        bridgeMessage.status === "sent" || bridgeMessage.status === "delivered"
      );
    } catch (error) {
      console.error("Failed to send iMessage:", error);
      throw new Error(
        `Failed to send message: ${error instanceof Error ? error.message : "Unknown error"}`,
      );
    }
  }

  async markAsRead(messageId: string): Promise<void> {
    // TODO: Implement mark as read functionality
    console.log(`Mark as read not yet implemented for message ${messageId}`);
  }

  formatPhoneNumber(phone: string): string {
    const cleaned = phone.replace(/\D/g, "");

    if (cleaned.length === 10) {
      return `+1${cleaned}`;
    } else if (cleaned.length === 11 && cleaned.startsWith("1")) {
      return `+${cleaned}`;
    }

    return phone;
  }

  /**
   * Bridge-specific methods
   */

  getBridgeStatus() {
    return this.bridge.getStatus();
  }

  async generateRegistration() {
    return this.registrationProvider.generateRegistrationData();
  }

  async getStoredRegistration() {
    return this.registrationProvider.getStoredRegistration();
  }

  async refreshRegistration() {
    return this.registrationProvider.refreshRegistration();
  }

  onMessage(handler: (message: Message) => void) {
    this.messageHandlers.push(handler);
  }

  removeMessageHandler(handler: (message: Message) => void) {
    const index = this.messageHandlers.indexOf(handler);
    if (index > -1) {
      this.messageHandlers.splice(index, 1);
    }
  }

  getQueueStatus() {
    return this.bridge.getQueueStatus();
  }

  destroy() {
    this.bridge.destroy();
    this.messageHandlers = [];
  }
}
