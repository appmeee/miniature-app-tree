import WebSocket from 'ws';
import { EventEmitter } from 'events';
import { randomBytes } from 'crypto';

export interface JanusClientConfig {
  wsUrl: string;
  apiSecret?: string;
  reconnectInterval?: number;
  keepAliveInterval?: number;
}

export interface JanusSession {
  sessionId: bigint;
  handles: Map<bigint, JanusHandle>;
}

export interface JanusHandle {
  handleId: bigint;
  plugin: string;
}

export interface JanusMessage {
  janus: string;
  transaction?: string;
  session_id?: bigint;
  sender?: bigint;
  plugindata?: {
    plugin: string;
    data: Record<string, unknown>;
  };
  jsep?: {
    type: 'offer' | 'answer';
    sdp: string;
  };
  data?: {
    id?: number;
    [key: string]: unknown;
  };
  error?: {
    code?: number;
    reason?: string;
  };
  [key: string]: unknown;
}

export interface IceCandidate {
  candidate?: string;
  sdpMid?: string | null;
  sdpMLineIndex?: number | null;
  usernameFragment?: string | null;
  completed?: boolean;
}

type TransactionCallback = {
  resolve: (value: JanusMessage) => void;
  reject: (error: Error) => void;
  timeout: NodeJS.Timeout;
};

/**
 * JanusClient handles WebSocket communication with the Janus Gateway.
 * Manages sessions, plugin handles, and message transactions.
 */
export class JanusClient extends EventEmitter {
  private config: JanusClientConfig;
  private ws: WebSocket | null = null;
  private connected = false;
  private reconnecting = false;
  private sessions: Map<bigint, JanusSession> = new Map();
  private transactions: Map<string, TransactionCallback> = new Map();
  private keepAliveTimer: NodeJS.Timeout | null = null;

  constructor(config: JanusClientConfig) {
    super();
    this.config = {
      reconnectInterval: 5000,
      keepAliveInterval: 30000,
      ...config,
    };
  }

  /**
   * Generate a unique transaction ID
   */
  private generateTransaction(): string {
    return randomBytes(12).toString('hex');
  }

  /**
   * Connect to Janus Gateway
   */
  async connect(): Promise<void> {
    if (this.connected) return;

    return new Promise((resolve, reject) => {
      console.log(`[Janus] Connecting to ${this.config.wsUrl}...`);

      this.ws = new WebSocket(this.config.wsUrl, 'janus-protocol');

      const connectionTimeout = setTimeout(() => {
        reject(new Error('Janus connection timeout'));
        this.ws?.close();
      }, 10000);

      this.ws.on('open', () => {
        clearTimeout(connectionTimeout);
        this.connected = true;
        this.reconnecting = false;
        console.log('[Janus] Connected');
        this.startKeepAlive();
        this.emit('connected');
        resolve();
      });

      this.ws.on('message', (data) => {
        try {
          const message = JSON.parse(data.toString()) as JanusMessage;
          this.handleMessage(message);
        } catch (error) {
          console.error('[Janus] Failed to parse message:', error);
        }
      });

      this.ws.on('close', () => {
        this.connected = false;
        this.stopKeepAlive();
        console.log('[Janus] Disconnected');
        this.emit('disconnected');

        // Attempt reconnection
        if (!this.reconnecting) {
          this.scheduleReconnect();
        }
      });

      this.ws.on('error', (error) => {
        console.error('[Janus] WebSocket error:', error);
        this.emit('error', error);
        if (!this.connected) {
          clearTimeout(connectionTimeout);
          reject(error);
        }
      });
    });
  }

  /**
   * Disconnect from Janus Gateway
   */
  async disconnect(): Promise<void> {
    this.reconnecting = true; // Prevent auto-reconnect
    this.stopKeepAlive();

    // Destroy all sessions
    for (const [sessionId] of this.sessions) {
      await this.destroySession(sessionId).catch(() => {});
    }

    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }

    this.connected = false;
    this.sessions.clear();
    this.transactions.clear();
  }

  /**
   * Handle incoming Janus message
   */
  private handleMessage(message: JanusMessage): void {
    // Handle transaction responses
    if (message.transaction) {
      const callback = this.transactions.get(message.transaction);
      if (callback) {
        clearTimeout(callback.timeout);
        this.transactions.delete(message.transaction);

        if (message.janus === 'error') {
          callback.reject(new Error(String(message.error?.reason ?? 'Unknown Janus error')));
        } else {
          callback.resolve(message);
        }
        return;
      }
    }

    // Handle async events
    switch (message.janus) {
      case 'event':
        this.emit('event', message);
        break;
      case 'webrtcup':
        this.emit('webrtcup', message);
        break;
      case 'media':
        this.emit('media', message);
        break;
      case 'hangup':
        this.emit('hangup', message);
        break;
      case 'detached':
        this.emit('detached', message);
        break;
      case 'slowlink':
        this.emit('slowlink', message);
        break;
      default:
        console.log(`[Janus] Unhandled message type: ${message.janus}`);
    }
  }

  /**
   * Send a message to Janus and wait for response
   */
  async sendMessage(message: Partial<JanusMessage>, timeout = 10000): Promise<JanusMessage> {
    if (!this.ws || !this.connected) {
      throw new Error('Not connected to Janus');
    }

    const transaction = this.generateTransaction();
    const fullMessage: Record<string, unknown> = {
      ...message,
      transaction,
    };

    // Add API secret if configured
    if (this.config.apiSecret) {
      fullMessage.apisecret = this.config.apiSecret;
    }

    return new Promise((resolve, reject) => {
      const timeoutHandle = setTimeout(() => {
        this.transactions.delete(transaction);
        reject(new Error(`Janus request timeout: ${message.janus}`));
      }, timeout);

      this.transactions.set(transaction, {
        resolve,
        reject,
        timeout: timeoutHandle,
      });

      this.ws!.send(JSON.stringify(fullMessage));
    });
  }

  /**
   * Create a new Janus session
   */
  async createSession(): Promise<bigint> {
    const response = await this.sendMessage({ janus: 'create' });

    if (response.janus !== 'success' || !response.data?.id) {
      throw new Error('Failed to create Janus session');
    }

    const sessionId = BigInt(response.data.id as number);
    this.sessions.set(sessionId, {
      sessionId,
      handles: new Map(),
    });

    console.log(`[Janus] Created session: ${sessionId}`);
    return sessionId;
  }

  /**
   * Destroy a Janus session
   */
  async destroySession(sessionId: bigint): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (!session) return;

    // Detach all handles first
    for (const [handleId] of session.handles) {
      await this.detachHandle(sessionId, handleId).catch(() => {});
    }

    await this.sendMessage({
      janus: 'destroy',
      session_id: sessionId,
    });

    this.sessions.delete(sessionId);
    console.log(`[Janus] Destroyed session: ${sessionId}`);
  }

  /**
   * Attach to a Janus plugin
   */
  async attachPlugin(sessionId: bigint, plugin: string): Promise<bigint> {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(`Session ${sessionId} not found`);
    }

    const response = await this.sendMessage({
      janus: 'attach',
      session_id: sessionId,
      plugin,
    });

    if (response.janus !== 'success' || !response.data?.id) {
      throw new Error(`Failed to attach to plugin: ${plugin}`);
    }

    const handleId = BigInt(response.data.id as number);
    session.handles.set(handleId, { handleId, plugin });

    console.log(`[Janus] Attached to ${plugin}: handle ${handleId}`);
    return handleId;
  }

  /**
   * Detach from a plugin handle
   */
  async detachHandle(sessionId: bigint, handleId: bigint): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (!session) return;

    await this.sendMessage({
      janus: 'detach',
      session_id: sessionId,
      handle_id: handleId,
    });

    session.handles.delete(handleId);
    console.log(`[Janus] Detached handle: ${handleId}`);
  }

  /**
   * Send a message to a plugin handle
   */
  async sendPluginMessage(
    sessionId: bigint,
    handleId: bigint,
    body: Record<string, unknown>,
    jsep?: { type: 'offer' | 'answer'; sdp: string }
  ): Promise<JanusMessage> {
    const message: Partial<JanusMessage> = {
      janus: 'message',
      session_id: sessionId,
      handle_id: handleId,
      body,
    };

    if (jsep) {
      message.jsep = jsep;
    }

    return this.sendMessage(message);
  }

  /**
   * Send a trickle candidate
   */
  async trickle(
    sessionId: bigint,
    handleId: bigint,
    candidate: IceCandidate | null
  ): Promise<void> {
    await this.sendMessage({
      janus: 'trickle',
      session_id: sessionId,
      handle_id: handleId,
      candidate: candidate ?? { completed: true },
    });
  }

  /**
   * Keep-alive mechanism
   */
  private startKeepAlive(): void {
    this.keepAliveTimer = setInterval(async () => {
      for (const [sessionId] of this.sessions) {
        try {
          await this.sendMessage({
            janus: 'keepalive',
            session_id: sessionId,
          });
        } catch (error) {
          console.error(`[Janus] Keep-alive failed for session ${sessionId}:`, error);
        }
      }
    }, this.config.keepAliveInterval);
  }

  private stopKeepAlive(): void {
    if (this.keepAliveTimer) {
      clearInterval(this.keepAliveTimer);
      this.keepAliveTimer = null;
    }
  }

  /**
   * Schedule reconnection
   */
  private scheduleReconnect(): void {
    this.reconnecting = true;
    console.log(`[Janus] Reconnecting in ${this.config.reconnectInterval}ms...`);

    setTimeout(async () => {
      try {
        await this.connect();
      } catch {
        this.scheduleReconnect();
      }
    }, this.config.reconnectInterval);
  }

  /**
   * Check if connected
   */
  isConnected(): boolean {
    return this.connected;
  }

  /**
   * Get a session by ID
   */
  getSession(sessionId: bigint): JanusSession | undefined {
    return this.sessions.get(sessionId);
  }
}
