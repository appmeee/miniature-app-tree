/**
 * Message Observer
 *
 * Observes message events across all platforms and emits normalized events
 * to the world model event log. Acts as the bridge between platform-specific
 * message handlers and the unified world model.
 *
 * Responsibilities:
 * - Listen for incoming messages from any platform
 * - Normalize platform-specific messages to a common format
 * - Emit MESSAGE_RECEIVED and MESSAGE_SENT events to the event log
 * - Provide subscription mechanism for components to react to message events
 */

import { eventLog } from '../event-log';
import type {
  IncomingMessage,
  OutgoingMessage,
  ObservationEvent,
  CompositionContext,
  Timestamp,
} from '../types';

// =============================================================================
// NORMALIZED MESSAGE TYPE
// =============================================================================

/**
 * Normalized message structure that all platforms map to.
 * This is the common format used within the world model.
 */
export interface NormalizedMessage {
  /** Unique identifier for the message */
  messageId: string;

  /** Thread or conversation identifier */
  threadId: string | null;

  /** The channel/platform this message came from */
  channel: CompositionContext['channel'];

  /** Content of the message */
  content: string;

  /** Sender's contact ID (for incoming messages) */
  senderId?: string;

  /** Recipient contact IDs (for outgoing messages) */
  recipientIds?: string[];

  /** When the message was sent/received */
  timestamp: Timestamp;

  /** Platform-specific metadata */
  metadata?: Record<string, unknown>;
}

// =============================================================================
// NORMALIZER INTERFACE
// =============================================================================

/**
 * Normalizes a raw platform-specific message to NormalizedMessage format.
 * Each platform should implement this interface.
 */
export type MessageNormalizer = (
  channel: string,
  rawMessage: unknown
) => NormalizedMessage;

/**
 * Default normalizer that attempts to extract common fields from raw messages.
 * Used when no platform-specific normalizer is available.
 */
function defaultNormalizer(
  channel: string,
  rawMessage: unknown
): NormalizedMessage {
  const msg = rawMessage as Record<string, unknown>;

  return {
    messageId: (msg.messageId ?? msg.id ?? crypto.randomUUID()) as string,
    threadId: (msg.threadId ?? msg.conversationId ?? msg.channelId ?? null) as
      | string
      | null,
    channel: channel as CompositionContext['channel'],
    content: (msg.content ?? msg.text ?? msg.body ?? '') as string,
    senderId: (msg.senderId ?? msg.from ?? msg.sender) as string | undefined,
    recipientIds: (msg.recipientIds ?? msg.to ?? msg.recipients) as
      | string[]
      | undefined,
    timestamp: (msg.timestamp ?? Date.now()) as Timestamp,
    metadata: msg.metadata as Record<string, unknown> | undefined,
  };
}

// =============================================================================
// CONFIGURATION
// =============================================================================

/**
 * Configuration for the MessageObserver
 */
export interface MessageObserverConfig {
  /** User ID for the current session */
  userId: string;

  /** Set of enabled channel types to observe */
  enabledChannels: Set<string>;

  /** Debounce interval for rapid message events (in ms) */
  debounceMs?: number;
}

// =============================================================================
// CALLBACK TYPE
// =============================================================================

/**
 * Callback function type for message event subscriptions
 */
export type MessageCallback = (event: ObservationEvent) => void;

// =============================================================================
// SUBSCRIPTION MANAGER
// =============================================================================

interface Subscription {
  channel: string;
  callback: MessageCallback;
}

// =============================================================================
// MESSAGE OBSERVER CLASS
// =============================================================================

/**
 * MessageObserver monitors message events across all platforms and emits
 * normalized events to the world model event log.
 *
 * @example
 * ```typescript
 * import { messageObserver, initializeMessageObserver } from './message-observer';
 *
 * // Initialize with user ID
 * initializeMessageObserver('user_123');
 *
 * // Subscribe to message events
 * const unsubscribe = messageObserver.subscribe('email', (event) => {
 *   console.log('Email event:', event);
 * });
 *
 * // Process incoming message
 * await messageObserver.onMessageReceived('email', rawGmailMessage, 'thread_456');
 *
 * // Cleanup
 * unsubscribe();
 * messageObserver.dispose();
 * ```
 */
export class MessageObserver {
  private userId: string;
  private enabledChannels: Set<string>;
  private debounceMs: number;
  private subscriptionsByChannel: Map<string, Set<Subscription>> = new Map();
  private normalizers: Map<string, MessageNormalizer> = new Map();
  private debounceTimers: Map<string, NodeJS.Timeout> = new Map();
  private pendingEvents: Map<string, ObservationEvent> = new Map();

  constructor(config: MessageObserverConfig) {
    this.userId = config.userId;
    this.enabledChannels = config.enabledChannels;
    this.debounceMs = config.debounceMs ?? 0;
  }

  /**
   * Set the user ID for this observer.
   * Used during initialization when userId is not known at construction time.
   */
  setUserId(userId: string): void {
    this.userId = userId;
  }

  /**
   * Register a custom normalizer for a specific channel.
   * If not registered, the default normalizer will be used.
   */
  registerNormalizer(channel: string, normalizer: MessageNormalizer): void {
    this.normalizers.set(channel, normalizer);
  }

  /**
   * Enable or disable observation for a specific channel.
   */
  setChannelEnabled(channel: string, enabled: boolean): void {
    if (enabled) {
      this.enabledChannels.add(channel);
    } else {
      this.enabledChannels.delete(channel);
    }
  }

  /**
   * Check if a channel is enabled for observation.
   */
  isChannelEnabled(channel: string): boolean {
    return this.enabledChannels.has(channel);
  }

  /**
   * Process an incoming message from any platform.
   * Normalizes the message and emits a MESSAGE_RECEIVED event.
   *
   * @param channel - The platform channel (e.g., 'email', 'slack')
   * @param rawMessage - The raw platform-specific message object
   * @param threadId - Optional thread ID override
   * @returns The event ID of the created event
   */
  async onMessageReceived(
    channel: string,
    rawMessage: unknown,
    threadId?: string
  ): Promise<string> {
    if (!this.userId) {
      console.warn('[MessageObserver] No userId set, skipping message');
      return '';
    }

    if (!this.isChannelEnabled(channel)) {
      console.debug(
        `[MessageObserver] Channel ${channel} is not enabled, skipping message`
      );
      return '';
    }

    try {
      // Normalize the message
      const normalized = this.normalizeMessage(channel, rawMessage);

      // Use provided threadId or the one from normalized message
      const effectiveThreadId = threadId ?? normalized.threadId ?? undefined;

      // Build the incoming message payload
      const payload: IncomingMessage = {
        messageId: normalized.messageId,
        threadId: effectiveThreadId ?? null,
        channel: normalized.channel,
        senderId: normalized.senderId ?? 'unknown',
        content: normalized.content,
        timestamp: normalized.timestamp,
        metadata: normalized.metadata,
      };

      // Create the observation event
      const event: ObservationEvent = {
        type: 'MESSAGE_RECEIVED',
        payload,
        timestamp: Date.now(),
      };

      // Handle debouncing if configured
      if (this.debounceMs > 0) {
        return this.debounceEvent(
          `received:${channel}:${effectiveThreadId ?? 'global'}`,
          event,
          effectiveThreadId
        );
      }

      // Emit immediately
      return this.emitEvent(event, effectiveThreadId);
    } catch (error) {
      console.error(
        '[MessageObserver] Error processing incoming message:',
        error
      );
      return '';
    }
  }

  /**
   * Process an outgoing message.
   * Emits a MESSAGE_SENT event to the event log.
   *
   * @param channel - The platform channel (e.g., 'email', 'slack')
   * @param message - The outgoing message object
   * @param threadId - Optional thread ID override
   * @returns The event ID of the created event
   */
  async onMessageSent(
    channel: string,
    message: OutgoingMessage,
    threadId?: string
  ): Promise<string> {
    if (!this.userId) {
      console.warn('[MessageObserver] No userId set, skipping message');
      return '';
    }

    if (!this.isChannelEnabled(channel)) {
      console.debug(
        `[MessageObserver] Channel ${channel} is not enabled, skipping message`
      );
      return '';
    }

    try {
      // Use provided threadId or the one from message
      const effectiveThreadId = threadId ?? message.threadId ?? undefined;

      // Ensure channel matches
      const payload: OutgoingMessage = {
        ...message,
        channel: channel as CompositionContext['channel'],
        threadId: effectiveThreadId ?? null,
      };

      // Create the observation event
      const event: ObservationEvent = {
        type: 'MESSAGE_SENT',
        payload,
        timestamp: Date.now(),
      };

      // Handle debouncing if configured
      if (this.debounceMs > 0) {
        return this.debounceEvent(
          `sent:${channel}:${effectiveThreadId ?? 'global'}`,
          event,
          effectiveThreadId
        );
      }

      // Emit immediately
      return this.emitEvent(event, effectiveThreadId);
    } catch (error) {
      console.error(
        '[MessageObserver] Error processing outgoing message:',
        error
      );
      return '';
    }
  }

  /**
   * Subscribe to message events from a specific channel.
   * Returns an unsubscribe function.
   *
   * @param channel - The channel to subscribe to, or '*' for all channels
   * @param callback - Function called when an event occurs
   * @returns Unsubscribe function
   */
  subscribe(channel: string, callback: MessageCallback): () => void {
    const subscription: Subscription = { channel, callback };

    if (!this.subscriptionsByChannel.has(channel)) {
      this.subscriptionsByChannel.set(channel, new Set());
    }
    this.subscriptionsByChannel.get(channel)!.add(subscription);

    return () => {
      this.subscriptionsByChannel.get(channel)?.delete(subscription);
    };
  }

  /**
   * Unsubscribe all listeners and clean up resources.
   */
  dispose(): void {
    // Clear all subscriptions
    this.subscriptionsByChannel.clear();

    // Clear debounce timers
    this.debounceTimers.forEach((timer) => {
      clearTimeout(timer);
    });
    this.debounceTimers.clear();
    this.pendingEvents.clear();

    // Clear normalizers
    this.normalizers.clear();
  }

  /**
   * Normalize a raw message using the registered normalizer or default.
   */
  private normalizeMessage(
    channel: string,
    rawMessage: unknown
  ): NormalizedMessage {
    const normalizer = this.normalizers.get(channel) ?? defaultNormalizer;
    return normalizer(channel, rawMessage);
  }

  /**
   * Emit an event to the event log and notify subscribers.
   */
  private async emitEvent(
    event: ObservationEvent,
    threadId?: string
  ): Promise<string> {
    // Persist to event log
    const result = await eventLog.appendObservation(
      this.userId,
      event,
      threadId
    );

    // Notify subscribers
    this.notifySubscribers(event);

    return result.eventId;
  }

  /**
   * Debounce event emission to coalesce rapid events.
   */
  private debounceEvent(
    key: string,
    event: ObservationEvent,
    threadId?: string
  ): Promise<string> {
    return new Promise((resolve) => {
      // Store the latest event for this key
      this.pendingEvents.set(key, event);

      // Clear existing timer
      const existingTimer = this.debounceTimers.get(key);
      if (existingTimer) {
        clearTimeout(existingTimer);
      }

      // Set new timer
      const timer = setTimeout(async () => {
        const pendingEvent = this.pendingEvents.get(key);
        if (pendingEvent) {
          this.pendingEvents.delete(key);
          this.debounceTimers.delete(key);
          const eventId = await this.emitEvent(pendingEvent, threadId);
          resolve(eventId);
        } else {
          resolve('');
        }
      }, this.debounceMs);

      this.debounceTimers.set(key, timer);
    });
  }

  /**
   * Notify all relevant subscribers of an event.
   * Uses O(1) lookup by channel instead of linear scan.
   */
  private notifySubscribers(event: ObservationEvent): void {
    const channel = this.extractChannelFromEvent(event);
    const channelSubs = this.subscriptionsByChannel.get(channel);
    const wildcardSubs = this.subscriptionsByChannel.get('*');

    if (channelSubs) {
      channelSubs.forEach((sub) => {
        try {
          sub.callback(event);
        } catch (error) {
          console.error(
            '[MessageObserver] Error in subscription callback:',
            error
          );
        }
      });
    }

    if (wildcardSubs) {
      wildcardSubs.forEach((sub) => {
        try {
          sub.callback(event);
        } catch (error) {
          console.error(
            '[MessageObserver] Error in subscription callback:',
            error
          );
        }
      });
    }
  }

  /**
   * Extract the channel from an observation event.
   */
  private extractChannelFromEvent(event: ObservationEvent): string {
    if (event.type === 'MESSAGE_RECEIVED' || event.type === 'MESSAGE_SENT') {
      return event.payload.channel;
    }
    return '*';
  }
}

// =============================================================================
// SINGLETON INSTANCE
// =============================================================================

/**
 * Default singleton instance of MessageObserver.
 * Initialize with initializeMessageObserver() before use.
 */
export const messageObserver = new MessageObserver({
  userId: '',
  enabledChannels: new Set([
    'email',
    'slack',
    'discord',
    'imessage',
    'matrix',
  ]),
});

/**
 * Initialize the message observer singleton with a user ID.
 * Call this during application startup after authentication.
 *
 * @param userId - The authenticated user's ID
 */
export function initializeMessageObserver(userId: string): void {
  messageObserver.setUserId(userId);
}

// =============================================================================
// NORMALIZER REGISTRATION HELPERS
// =============================================================================

/**
 * Register platform-specific normalizers.
 * Call this during application startup to configure normalizers.
 */
export function registerNormalizers(
  normalizers: Record<string, MessageNormalizer>
): void {
  for (const [channel, normalizer] of Object.entries(normalizers)) {
    messageObserver.registerNormalizer(channel, normalizer);
  }
}
