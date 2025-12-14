import { EventEmitter } from 'events';
import { getIMessageNative, RegistrationData } from '../native';
import { BridgeConnectionState, BridgeConnectionStatus } from './types';

export interface ConnectionManagerOptions {
  autoReconnect?: boolean;
  reconnectInterval?: number;
  maxReconnectAttempts?: number;
  heartbeatInterval?: number;
}

export class ConnectionManager extends EventEmitter {
  private native: ReturnType<typeof getIMessageNative> | null = null;
  private state: BridgeConnectionState = BridgeConnectionState.DISCONNECTED;
  private connectedAt?: Date;
  private reconnectAttempts = 0;
  private reconnectTimer?: NodeJS.Timeout;
  private heartbeatTimer?: NodeJS.Timeout;
  private messagesProcessed = 0;
  private lastError?: string;
  private registration?: RegistrationData;

  private options: Required<ConnectionManagerOptions> = {
    autoReconnect: true,
    reconnectInterval: 5000,
    maxReconnectAttempts: 10,
    heartbeatInterval: 30000,
  };

  constructor(options?: ConnectionManagerOptions) {
    super();
    this.options = { ...this.options, ...options };
  }

  async initialize(): Promise<void> {
    try {
      this.native = getIMessageNative();
    } catch (error) {
      throw new Error('Failed to initialize native binding');
    }
  }

  async connect(registration: RegistrationData): Promise<void> {
    if (this.state === BridgeConnectionState.CONNECTED) {
      return;
    }

    this.registration = registration;
    this.setState(BridgeConnectionState.CONNECTING);

    try {
      if (!this.native) {
        await this.initialize();
      }

      const connected = await this.native!.connect(registration);

      if (connected) {
        this.connectedAt = new Date();
        this.reconnectAttempts = 0;
        this.setState(BridgeConnectionState.CONNECTED);
        this.startHeartbeat();
        this.emit('connected');
      } else {
        throw new Error('Connection failed');
      }
    } catch (error: any) {
      this.lastError = error.message;
      this.setState(BridgeConnectionState.ERROR);
      this.emit('error', error);

      if (this.options.autoReconnect) {
        this.scheduleReconnect();
      }
    }
  }

  async disconnect(): Promise<void> {
    this.stopHeartbeat();
    this.stopReconnect();

    if (this.native && this.state === BridgeConnectionState.CONNECTED) {
      try {
        await this.native.disconnect();
      } catch (error) {
        console.error('Error during disconnect:', error);
      }
    }

    this.setState(BridgeConnectionState.DISCONNECTED);
    this.emit('disconnected');
  }

  isConnected(): boolean {
    if (!this.native || this.state !== BridgeConnectionState.CONNECTED) {
      return false;
    }

    try {
      return this.native.isConnected();
    } catch {
      return false;
    }
  }

  getStatus(): BridgeConnectionStatus {
    const uptime = this.connectedAt
      ? Date.now() - this.connectedAt.getTime()
      : 0;

    return {
      state: this.state,
      connectedAt: this.connectedAt,
      lastError: this.lastError,
      registrationValid: !!this.registration && new Date(this.registration.expiresAt) > new Date(),
      messagesProcessed: this.messagesProcessed,
      uptime,
    };
  }

  incrementMessageCount(): void {
    this.messagesProcessed++;
  }

  private setState(state: BridgeConnectionState): void {
    if (this.state !== state) {
      this.state = state;
      this.emit('stateChange', state);
    }
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();

    this.heartbeatTimer = setInterval(() => {
      if (!this.isConnected()) {
        this.emit('connection:lost');
        if (this.options.autoReconnect) {
          this.scheduleReconnect();
        }
      }
    }, this.options.heartbeatInterval);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = undefined;
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer || !this.registration) {
      return;
    }

    if (this.reconnectAttempts >= this.options.maxReconnectAttempts) {
      this.emit('reconnect:failed', 'Max reconnect attempts reached');
      return;
    }

    this.reconnectAttempts++;
    this.setState(BridgeConnectionState.RECONNECTING);

    const delay = this.options.reconnectInterval * Math.min(this.reconnectAttempts, 5);

    this.reconnectTimer = setTimeout(async () => {
      this.reconnectTimer = undefined;

      try {
        await this.connect(this.registration!);
      } catch (error) {
        // Connection will schedule another reconnect if needed
      }
    }, delay);

    this.emit('reconnect:scheduled', { attempt: this.reconnectAttempts, delay });
  }

  private stopReconnect(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = undefined;
    }
    this.reconnectAttempts = 0;
  }

  destroy(): void {
    this.stopHeartbeat();
    this.stopReconnect();
    this.disconnect();
    this.removeAllListeners();
  }
}