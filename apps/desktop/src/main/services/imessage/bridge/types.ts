export interface BridgeMessage {
  id: string;
  conversationId: string;
  text: string;
  from: string;
  to: string;
  timestamp: Date;
  isFromMe: boolean;
  attachments?: Array<{
    type: string;
    url: string;
    size: number;
  }>;
  status?: "sending" | "sent" | "delivered" | "read" | "failed";
  metadata?: Record<string, any>;
}

export interface BridgeConversation {
  id: string;
  participants: string[];
  title?: string;
  lastMessage?: BridgeMessage;
  lastActivityAt?: Date;
  unreadCount: number;
  metadata?: Record<string, any>;
}

export enum BridgeConnectionState {
  DISCONNECTED = "disconnected",
  CONNECTING = "connecting",
  CONNECTED = "connected",
  RECONNECTING = "reconnecting",
  ERROR = "error",
}

export interface BridgeConnectionStatus {
  state: BridgeConnectionState;
  connectedAt?: Date;
  lastError?: string;
  registrationValid: boolean;
  messagesProcessed: number;
  uptime: number;
}

export interface BridgeEventHandlers {
  onMessage?: (message: BridgeMessage) => void;
  onMessageStatus?: (messageId: string, status: string) => void;
  onConversationUpdate?: (conversation: BridgeConversation) => void;
  onConnectionChange?: (status: BridgeConnectionStatus) => void;
  onError?: (error: Error) => void;
}
