import { EventEmitter } from 'events';
import { getIMessageNative } from '../native';
import { BridgeMessage } from './types';
import { v4 as uuidv4 } from 'uuid';

export interface MessageHandlerOptions {
  messageQueueSize?: number;
  processingInterval?: number;
  retryAttempts?: number;
  retryDelay?: number;
}

interface QueuedMessage {
  message: Partial<BridgeMessage>;
  attempts: number;
  callback?: (error?: Error, result?: any) => void;
}

export class MessageHandler extends EventEmitter {
  private native: ReturnType<typeof getIMessageNative> | null = null;
  private messageQueue: QueuedMessage[] = [];
  private processingTimer?: NodeJS.Timeout;
  private isProcessing = false;

  private options: Required<MessageHandlerOptions> = {
    messageQueueSize: 1000,
    processingInterval: 100,
    retryAttempts: 3,
    retryDelay: 1000,
  };

  constructor(options?: MessageHandlerOptions) {
    super();
    this.options = { ...this.options, ...options };
  }

  async initialize(): Promise<void> {
    try {
      this.native = getIMessageNative();
      this.startProcessing();
    } catch (error) {
      throw new Error('Failed to initialize native binding');
    }
  }

  /**
   * Send a message through iMessage
   */
  async sendMessage(
    recipient: string,
    text: string,
    metadata?: Record<string, any>
  ): Promise<BridgeMessage> {
    if (!this.native) {
      throw new Error('Message handler not initialized');
    }

    const message: Partial<BridgeMessage> = {
      id: uuidv4(),
      to: recipient,
      text,
      from: 'Me',
      timestamp: new Date(),
      isFromMe: true,
      status: 'sending',
      metadata,
    };

    return new Promise((resolve, reject) => {
      this.queueMessage(message, (error, result) => {
        if (error) {
          reject(error);
        } else {
          resolve(result as BridgeMessage);
        }
      });
    });
  }

  /**
   * Queue a message for sending
   */
  private queueMessage(
    message: Partial<BridgeMessage>,
    callback?: (error?: Error, result?: any) => void
  ): void {
    if (this.messageQueue.length >= this.options.messageQueueSize) {
      const error = new Error('Message queue full');
      if (callback) callback(error);
      this.emit('queue:full', error);
      return;
    }

    this.messageQueue.push({
      message,
      attempts: 0,
      callback,
    });

    this.emit('message:queued', message);
  }

  /**
   * Process queued messages
   */
  private startProcessing(): void {
    if (this.processingTimer) {
      return;
    }

    this.processingTimer = setInterval(() => {
      if (!this.isProcessing && this.messageQueue.length > 0) {
        this.processNextMessage();
      }
    }, this.options.processingInterval);
  }

  /**
   * Process the next message in queue
   */
  private async processNextMessage(): Promise<void> {
    if (this.isProcessing || !this.native) {
      return;
    }

    const queued = this.messageQueue.shift();
    if (!queued) {
      return;
    }

    this.isProcessing = true;

    try {
      const { message } = queued;

      // Send via native binding
      const result = await this.native.sendMessage(
        message.to!,
        message.text!
      );

      // Update message with result
      const sentMessage: BridgeMessage = {
        ...message,
        id: result.messageId,
        status: 'sent',
        timestamp: new Date(),
      } as BridgeMessage;

      // Emit success
      this.emit('message:sent', sentMessage);

      // Call callback if provided
      if (queued.callback) {
        queued.callback(undefined, sentMessage);
      }
    } catch (error: any) {
      queued.attempts++;

      if (queued.attempts < this.options.retryAttempts) {
        // Retry the message
        setTimeout(() => {
          this.messageQueue.unshift(queued);
        }, this.options.retryDelay * queued.attempts);

        this.emit('message:retry', {
          message: queued.message,
          attempt: queued.attempts,
          error: error.message,
        });
      } else {
        // Failed after all retries
        const failedMessage = {
          ...queued.message,
          status: 'failed',
          error: error.message,
        };

        this.emit('message:failed', failedMessage);

        if (queued.callback) {
          queued.callback(error);
        }
      }
    } finally {
      this.isProcessing = false;
    }
  }

  /**
   * Handle incoming message
   */
  handleIncomingMessage(rawMessage: any): void {
    try {
      const message: BridgeMessage = {
        id: rawMessage.id || uuidv4(),
        conversationId: rawMessage.conversationId || rawMessage.chatId,
        text: rawMessage.text || rawMessage.content,
        from: rawMessage.from || rawMessage.sender,
        to: rawMessage.to || 'Me',
        timestamp: new Date(rawMessage.timestamp || rawMessage.date),
        isFromMe: false,
        attachments: rawMessage.attachments,
        metadata: rawMessage.metadata,
      };

      this.emit('message:received', message);
    } catch (error) {
      console.error('Failed to process incoming message:', error);
      this.emit('error', error);
    }
  }

  /**
   * Update message status
   */
  updateMessageStatus(messageId: string, status: string): void {
    this.emit('message:status', { messageId, status });
  }

  /**
   * Get message queue status
   */
  getQueueStatus(): {
    size: number;
    processing: boolean;
    maxSize: number;
  } {
    return {
      size: this.messageQueue.length,
      processing: this.isProcessing,
      maxSize: this.options.messageQueueSize,
    };
  }

  /**
   * Clear message queue
   */
  clearQueue(): void {
    const cleared = this.messageQueue.length;
    this.messageQueue = [];
    this.emit('queue:cleared', cleared);
  }

  /**
   * Stop processing
   */
  stop(): void {
    if (this.processingTimer) {
      clearInterval(this.processingTimer);
      this.processingTimer = undefined;
    }
  }

  destroy(): void {
    this.stop();
    this.clearQueue();
    this.removeAllListeners();
  }
}