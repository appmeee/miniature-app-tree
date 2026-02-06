/**
 * Observers Module
 *
 * Observers connect real-world data sources to the world model event log.
 * They watch for changes and emit appropriate observation events.
 *
 * @module observers
 */

// Import for internal use
import {
  messageObserver as _messageObserver,
  initializeMessageObserver as _initializeMessageObserver,
} from "./message-observer";
import {
  calendarObserver as _calendarObserver,
  initializeCalendarObserver as _initializeCalendarObserver,
} from "./calendar-observer";
import {
  typingObserver as _typingObserver,
  initializeTypingObserver as _initializeTypingObserver,
} from "./typing-observer";

// Message observer - handles incoming/outgoing messages
export {
  MessageObserver,
  messageObserver,
  initializeMessageObserver,
} from "./message-observer";
export type { MessageObserverConfig } from "./message-observer";

// Calendar observer - syncs calendar data
export {
  CalendarObserver,
  calendarObserver,
  initializeCalendarObserver,
} from "./calendar-observer";
export type {
  CalendarObserverConfig,
  CalendarSyncResult,
  AvailabilityWindow,
} from "./calendar-observer";

// Typing observer - tracks user composition
export {
  TypingObserver,
  typingObserver,
  initializeTypingObserver,
} from "./typing-observer";
export type { TypingObserverConfig } from "./typing-observer";

/**
 * Initialize all observers with user ID
 * Call this after user authentication
 */
export function initializeAllObservers(userId: string): void {
  _initializeMessageObserver(userId);
  _initializeCalendarObserver(userId);
  _initializeTypingObserver(userId);
}

/**
 * Dispose all observers
 * Call this on logout or cleanup
 */
export function disposeAllObservers(): void {
  _messageObserver.dispose();
  _calendarObserver.dispose();
  _typingObserver.dispose();
}
