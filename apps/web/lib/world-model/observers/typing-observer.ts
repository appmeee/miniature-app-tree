/**
 * Typing Observer
 *
 * Tracks user typing in compose areas across all platforms.
 * Debounces rapid keystrokes and emits USER_TYPING events to the event log
 * with partial composition state.
 *
 * @module world-model/observers/typing-observer
 */

import { eventLog } from "../event-log";
import type {
  PartialComposition,
  CompositionContext,
  Timestamp,
} from "../types";

// =============================================================================
// TYPES
// =============================================================================

/**
 * Configuration options for the TypingObserver
 */
export interface TypingObserverConfig {
  /** User ID for event attribution */
  userId: string;
  /** Debounce delay in milliseconds. Default: 300 */
  debounceMs?: number;
  /** Minimum character change threshold to emit event. Default: 3 */
  minChangeThreshold?: number;
}

/**
 * Internal tracking state for an active composition
 */
interface ActiveComposition {
  channel: CompositionContext["channel"];
  threadId: string | null;
  text: string;
  cursorPosition: number;
  selectionRange?: { start: number; end: number };
  startedAt: Timestamp;
  lastEventAt: Timestamp;
  previousText: string;
}

/**
 * Reason why a composition ended
 */
type CompositionEndReason = "sent" | "cancelled" | "blur";

// =============================================================================
// CONSTANTS
// =============================================================================

const DEFAULT_DEBOUNCE_MS = 300;
const DEFAULT_MIN_CHANGE_THRESHOLD = 3;
const COMPOSITION_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes
const CLEANUP_INTERVAL_MS = 60 * 1000; // 1 minute

// =============================================================================
// TYPING OBSERVER CLASS
// =============================================================================

/**
 * TypingObserver tracks user typing in compose areas and emits USER_TYPING events.
 *
 * Key features:
 * - Debounces rapid keystrokes to avoid event flooding
 * - Tracks active compositions per channel/thread
 * - Cleans up stale compositions after timeout
 * - Emits events only when meaningful changes occur
 *
 * @example
 * ```typescript
 * import { typingObserver, initializeTypingObserver } from './typing-observer';
 *
 * // Initialize with user ID
 * initializeTypingObserver(userId);
 *
 * // Track typing
 * typingObserver.onCompositionStart('slack', 'thread-123');
 * typingObserver.onTyping('slack', 'thread-123', 'Hello world', 11);
 * typingObserver.onCompositionEnd('slack', 'thread-123', 'Hello world', 'sent');
 * ```
 */
export class TypingObserver {
  private userId: string;
  private debounceMs: number;
  private minChangeThreshold: number;
  private compositions: Map<string, ActiveComposition> = new Map();
  private debounceTimers: Map<string, ReturnType<typeof setTimeout>> =
    new Map();
  private pendingEvents: Map<string, PartialComposition> = new Map();
  private cleanupTimer: ReturnType<typeof setInterval> | null = null;
  private disposed = false;

  constructor(config: TypingObserverConfig) {
    this.userId = config.userId;
    this.debounceMs = config.debounceMs ?? DEFAULT_DEBOUNCE_MS;
    this.minChangeThreshold =
      config.minChangeThreshold ?? DEFAULT_MIN_CHANGE_THRESHOLD;

    // Start cleanup timer if userId is set
    if (this.userId) {
      this.startCleanupTimer();
    }
  }

  /**
   * Generate a unique key for a composition based on channel and thread
   */
  private getCompositionKey(channel: string, threadId: string | null): string {
    return `${channel}:${threadId ?? "new"}`;
  }

  /**
   * Start the periodic cleanup timer for stale compositions
   */
  private startCleanupTimer(): void {
    if (this.cleanupTimer !== null) {
      return;
    }

    this.cleanupTimer = setInterval(() => {
      this.cleanupStaleCompositions();
    }, CLEANUP_INTERVAL_MS);
  }

  /**
   * Clean up compositions that have been inactive for too long
   */
  private cleanupStaleCompositions(): void {
    const now = Date.now();
    const staleKeys: string[] = [];

    for (const [key, composition] of this.compositions) {
      if (now - composition.lastEventAt > COMPOSITION_TIMEOUT_MS) {
        staleKeys.push(key);
      }
    }

    for (const key of staleKeys) {
      this.compositions.delete(key);
      this.clearDebounceTimer(key);
      this.pendingEvents.delete(key);
    }
  }

  /**
   * Clear the debounce timer for a composition
   */
  private clearDebounceTimer(key: string): void {
    const timer = this.debounceTimers.get(key);
    if (timer !== undefined) {
      clearTimeout(timer);
      this.debounceTimers.delete(key);
    }
  }

  /**
   * Calculate the number of changed characters between two strings
   */
  private calculateChangeDelta(
    previousText: string,
    currentText: string,
  ): number {
    // Simple heuristic: absolute difference in length + Levenshtein-like estimate
    const lengthDiff = Math.abs(currentText.length - previousText.length);

    // For short texts or large length changes, return the length diff
    if (lengthDiff >= this.minChangeThreshold) {
      return lengthDiff;
    }

    // For same-length texts, count character differences
    let differences = 0;
    const maxLen = Math.max(previousText.length, currentText.length);
    for (let i = 0; i < maxLen && differences < this.minChangeThreshold; i++) {
      if (previousText[i] !== currentText[i]) {
        differences++;
      }
    }

    return Math.max(lengthDiff, differences);
  }

  /**
   * Emit a USER_TYPING event to the event log
   */
  private async emitTypingEvent(
    channel: CompositionContext["channel"],
    threadId: string | null,
    composition: PartialComposition,
  ): Promise<void> {
    if (this.disposed || !this.userId) {
      return;
    }

    try {
      await eventLog.appendObservation(
        this.userId,
        {
          type: "USER_TYPING",
          payload: composition,
          timestamp: Date.now(),
        },
        threadId ?? undefined,
      );
    } catch (error) {
      // Log error but don't throw - typing events are non-critical
      console.error(
        "[TypingObserver] Failed to emit USER_TYPING event:",
        error,
      );
    }
  }

  /**
   * Called when user types in a compose area.
   * Debounces and emits USER_TYPING event.
   *
   * @param channel - The communication channel
   * @param threadId - Thread identifier, null for new conversations
   * @param text - Current text content
   * @param cursorPosition - Current cursor position
   * @param selectionRange - Optional selected text range
   */
  onTyping(
    channel: CompositionContext["channel"],
    threadId: string | null,
    text: string,
    cursorPosition: number,
    selectionRange?: { start: number; end: number },
  ): void {
    if (this.disposed) {
      return;
    }

    const key = this.getCompositionKey(channel, threadId);
    const now = Date.now();

    // Get or create composition
    let composition = this.compositions.get(key);
    if (!composition) {
      composition = {
        channel,
        threadId,
        text,
        cursorPosition,
        selectionRange,
        startedAt: now,
        lastEventAt: now,
        previousText: "",
      };
      this.compositions.set(key, composition);
    }

    // Update composition state
    const previousText = composition.previousText;
    composition.text = text;
    composition.cursorPosition = cursorPosition;
    composition.selectionRange = selectionRange;
    composition.lastEventAt = now;

    // Check if change meets threshold
    const changeDelta = this.calculateChangeDelta(previousText, text);
    if (changeDelta < this.minChangeThreshold) {
      return;
    }

    // Create pending event payload
    const partialComposition: PartialComposition = {
      draftText: text,
      cursorPosition,
      channel,
      threadId,
    };
    this.pendingEvents.set(key, partialComposition);

    // Clear existing debounce timer
    this.clearDebounceTimer(key);

    // Set new debounce timer
    const timer = setTimeout(() => {
      const pending = this.pendingEvents.get(key);
      if (pending) {
        this.pendingEvents.delete(key);
        // Update previousText after emitting
        const comp = this.compositions.get(key);
        if (comp) {
          comp.previousText = comp.text;
        }
        void this.emitTypingEvent(channel, threadId, pending);
      }
      this.debounceTimers.delete(key);
    }, this.debounceMs);

    this.debounceTimers.set(key, timer);
  }

  /**
   * Called when composition starts (focus on compose area).
   *
   * @param channel - The communication channel
   * @param threadId - Thread identifier, null for new conversations
   * @param initialText - Optional initial text content
   */
  onCompositionStart(
    channel: CompositionContext["channel"],
    threadId: string | null,
    initialText?: string,
  ): void {
    if (this.disposed) {
      return;
    }

    const key = this.getCompositionKey(channel, threadId);
    const now = Date.now();
    const text = initialText ?? "";

    // Create or reset composition
    this.compositions.set(key, {
      channel,
      threadId,
      text,
      cursorPosition: text.length,
      selectionRange: undefined,
      startedAt: now,
      lastEventAt: now,
      previousText: "",
    });
  }

  /**
   * Called when composition ends (blur, send, or cancel).
   *
   * @param channel - The communication channel
   * @param threadId - Thread identifier, null for new conversations
   * @param finalText - Final text content
   * @param reason - Why the composition ended
   */
  onCompositionEnd(
    channel: CompositionContext["channel"],
    threadId: string | null,
    finalText: string,
    reason: CompositionEndReason,
  ): void {
    if (this.disposed) {
      return;
    }

    const key = this.getCompositionKey(channel, threadId);

    // Flush any pending event before ending
    const pending = this.pendingEvents.get(key);
    if (pending) {
      this.clearDebounceTimer(key);
      this.pendingEvents.delete(key);
      void this.emitTypingEvent(channel, threadId, pending);
    }

    // If sent, emit final state
    if (reason === "sent") {
      const composition = this.compositions.get(key);
      if (composition && finalText !== composition.previousText) {
        const partialComposition: PartialComposition = {
          draftText: finalText,
          cursorPosition: finalText.length,
          channel,
          threadId,
        };
        void this.emitTypingEvent(channel, threadId, partialComposition);
      }
    }

    // Clean up
    this.compositions.delete(key);
    this.clearDebounceTimer(key);
    this.pendingEvents.delete(key);
  }

  /**
   * Get current composition state for a thread.
   *
   * @param channel - The communication channel
   * @param threadId - Thread identifier, null for new conversations
   * @returns The current partial composition state, or null if not composing
   */
  getCurrentComposition(
    channel: CompositionContext["channel"],
    threadId: string | null,
  ): PartialComposition | null {
    const key = this.getCompositionKey(channel, threadId);
    const composition = this.compositions.get(key);

    if (!composition) {
      return null;
    }

    return {
      draftText: composition.text,
      cursorPosition: composition.cursorPosition,
      channel: composition.channel,
      threadId: composition.threadId,
    };
  }

  /**
   * Force flush all pending events.
   * Useful for testing or cleanup before disposal.
   */
  async flush(): Promise<void> {
    const promises: Promise<void>[] = [];

    for (const [key, pending] of this.pendingEvents) {
      this.clearDebounceTimer(key);
      const composition = this.compositions.get(key);
      if (composition) {
        composition.previousText = composition.text;
        promises.push(
          this.emitTypingEvent(
            composition.channel,
            composition.threadId,
            pending,
          ),
        );
      }
    }

    this.pendingEvents.clear();

    await Promise.all(promises);
  }

  /**
   * Dispose resources and stop all timers.
   */
  dispose(): void {
    this.disposed = true;

    // Clear cleanup timer
    if (this.cleanupTimer !== null) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }

    // Clear all debounce timers
    for (const timer of this.debounceTimers.values()) {
      clearTimeout(timer);
    }
    this.debounceTimers.clear();

    // Clear state
    this.compositions.clear();
    this.pendingEvents.clear();
  }

  /**
   * Update the user ID.
   * Clears all current compositions as they belong to the previous user.
   *
   * @param userId - The new user ID
   */
  setUserId(userId: string): void {
    this.userId = userId;
    this.compositions.clear();
    this.pendingEvents.clear();

    // Start cleanup timer if not already running
    if (userId) {
      this.startCleanupTimer();
    }
  }
}

// =============================================================================
// SINGLETON INSTANCE
// =============================================================================

/**
 * Default singleton instance of TypingObserver.
 * Must be initialized with a user ID before use via initializeTypingObserver().
 *
 * @example
 * ```typescript
 * import { typingObserver, initializeTypingObserver } from '@/lib/world-model/observers/typing-observer';
 *
 * // Initialize once at app start
 * initializeTypingObserver(currentUser.id);
 *
 * // Use throughout the app
 * typingObserver.onTyping('slack', threadId, text, cursorPos);
 * ```
 */
export const typingObserver = new TypingObserver({
  userId: "",
  debounceMs: DEFAULT_DEBOUNCE_MS,
  minChangeThreshold: DEFAULT_MIN_CHANGE_THRESHOLD,
});

/**
 * Initialize the singleton typing observer with a user ID.
 * Should be called once when the user logs in or the app initializes.
 *
 * @param userId - The authenticated user's ID
 */
export function initializeTypingObserver(userId: string): void {
  typingObserver.setUserId(userId);
}
