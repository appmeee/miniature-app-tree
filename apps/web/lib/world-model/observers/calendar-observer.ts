/**
 * Calendar Observer
 *
 * Observes calendar data and emits CALENDAR_SYNC events to the world model.
 * Provides availability tracking for scheduling suggestions.
 *
 * Features:
 * - Syncs calendar events from Google Calendar (via CalendarClient)
 * - Emits CALENDAR_SYNC observation events on changes
 * - Tracks availability windows for scheduling
 * - Supports webhook notifications for real-time updates
 * - Auto-sync at configurable intervals
 */

import { eventLog } from "../event-log";
import type {
  CalendarEvent as WorldCalendarEvent,
  CalendarUpdate,
  Timestamp,
} from "../types";
import {
  CalendarClient,
  CalendarEvent as ClientCalendarEvent,
} from "@/lib/integrations/calendar/client";

// =============================================================================
// TYPES
// =============================================================================

/**
 * Configuration for the CalendarObserver
 */
export interface CalendarObserverConfig {
  /** User ID to observe calendar for */
  userId: string;
  /** Sync interval in milliseconds. Default: 5 minutes */
  syncIntervalMs?: number;
  /** Number of days to look ahead for events. Default: 14 days */
  lookAheadDays?: number;
}

/**
 * Result of a calendar sync operation
 */
export interface CalendarSyncResult {
  /** Unique event ID in the world model event log */
  eventId: string;
  /** Number of events added since last sync */
  eventsAdded: number;
  /** Number of events updated since last sync */
  eventsUpdated: number;
  /** Number of events removed since last sync */
  eventsRemoved: number;
}

/**
 * Availability window representing a time slot
 */
export interface AvailabilityWindow {
  /** Start of the availability window */
  start: Date;
  /** End of the availability window */
  end: Date;
  /** Type of availability */
  type: "free" | "busy" | "tentative";
}

/**
 * Webhook payload from Google Calendar push notifications
 */
export interface GoogleCalendarWebhookPayload {
  /** Resource state: sync, exists, or not_exists */
  resourceState?: string;
  /** Channel ID from watch setup */
  channelId?: string;
  /** Resource ID being watched */
  resourceId?: string;
  /** Expiration time of the watch */
  expiration?: string;
}

// =============================================================================
// INTERNAL TYPES
// =============================================================================

interface StoredCalendarEvent {
  eventId: string;
  title: string;
  startTime: Timestamp;
  endTime: Timestamp;
  isAllDay: boolean;
  location?: string;
  attendees: string[];
  status: "confirmed" | "tentative" | "cancelled";
  lastModified: Timestamp;
}

// =============================================================================
// CALENDAR OBSERVER CLASS
// =============================================================================

/**
 * CalendarObserver syncs calendar data and tracks availability.
 *
 * @example
 * ```typescript
 * import { calendarObserver, initializeCalendarObserver } from '@/lib/world-model/observers/calendar-observer';
 *
 * // Initialize for a user
 * initializeCalendarObserver('user-123');
 *
 * // Start auto-sync
 * calendarObserver.startAutoSync();
 *
 * // Check availability
 * const windows = calendarObserver.getAvailabilityWindows(
 *   new Date(),
 *   new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
 * );
 *
 * // Manual sync
 * const result = await calendarObserver.sync();
 * console.log(`Added ${result.eventsAdded}, updated ${result.eventsUpdated}, removed ${result.eventsRemoved}`);
 * ```
 */
export class CalendarObserver {
  private userId: string;
  private syncIntervalMs: number;
  private lookAheadDays: number;
  private autoSyncInterval: ReturnType<typeof setInterval> | null = null;
  private calendarClient: CalendarClient | null = null;
  private isInitialized = false;

  /** In-memory store of synced calendar events */
  private eventStore: Map<string, StoredCalendarEvent> = new Map();

  /** Timestamp of last successful sync */
  private lastSyncTimestamp: Timestamp | null = null;

  /** Default sync interval: 5 minutes */
  private static readonly DEFAULT_SYNC_INTERVAL_MS = 5 * 60 * 1000;

  /** Default look-ahead: 14 days */
  private static readonly DEFAULT_LOOK_AHEAD_DAYS = 14;

  constructor(config: CalendarObserverConfig) {
    this.userId = config.userId;
    this.syncIntervalMs =
      config.syncIntervalMs ?? CalendarObserver.DEFAULT_SYNC_INTERVAL_MS;
    this.lookAheadDays =
      config.lookAheadDays ?? CalendarObserver.DEFAULT_LOOK_AHEAD_DAYS;
  }

  /**
   * Initialize the calendar client.
   * Called lazily on first sync or can be called explicitly.
   */
  private async ensureInitialized(): Promise<void> {
    if (this.isInitialized && this.calendarClient) {
      return;
    }

    if (!this.userId) {
      throw new Error(
        "CalendarObserver: userId not set. Call initializeCalendarObserver first.",
      );
    }

    this.calendarClient = new CalendarClient(this.userId);
    await this.calendarClient.initialize();
    this.isInitialized = true;
  }

  /**
   * Update the user ID for the observer.
   * Resets the calendar client so it will be reinitialized on next sync.
   */
  setUserId(userId: string): void {
    if (this.userId !== userId) {
      this.userId = userId;
      this.calendarClient = null;
      this.isInitialized = false;
      this.eventStore.clear();
      this.lastSyncTimestamp = null;
    }
  }

  /**
   * Perform a full calendar sync.
   * Fetches events and emits a CALENDAR_SYNC observation event.
   *
   * @returns Sync result with counts of added, updated, and removed events
   */
  async sync(): Promise<CalendarSyncResult> {
    await this.ensureInitialized();

    if (!this.calendarClient) {
      throw new Error("CalendarObserver: Calendar client not initialized");
    }

    const now = new Date();
    const timeMax = new Date(
      now.getTime() + this.lookAheadDays * 24 * 60 * 60 * 1000,
    );

    // Fetch events from Google Calendar
    const fetchedEvents = await this.calendarClient.listEvents("primary", {
      timeMin: now,
      timeMax: timeMax,
      singleEvents: true,
      orderBy: "startTime",
      maxResults: 500,
    });

    // Convert to stored format and detect changes
    const { added, updated, removed, currentEvents } =
      this.computeEventDiff(fetchedEvents);

    // Update the event store
    this.eventStore = currentEvents;
    this.lastSyncTimestamp = Date.now();

    // Convert to world model CalendarEvent format
    const worldEvents = this.convertToWorldEvents(
      Array.from(currentEvents.values()),
    );

    // Create the CalendarUpdate payload
    // Note: The CalendarUpdate type includes events and syncedAt.
    // Removed events are tracked in the sync result but not in the event payload.
    const calendarUpdate: CalendarUpdate = {
      events: worldEvents,
      syncedAt: this.lastSyncTimestamp,
    };

    // Emit CALENDAR_SYNC observation event
    const appendResult = await eventLog.appendObservation(
      this.userId,
      {
        type: "CALENDAR_SYNC",
        payload: calendarUpdate,
        timestamp: this.lastSyncTimestamp,
      },
      // Calendar events are global (not thread-specific)
      undefined,
    );

    return {
      eventId: appendResult.eventId,
      eventsAdded: added.length,
      eventsUpdated: updated.length,
      eventsRemoved: removed.length,
    };
  }

  /**
   * Process a Google Calendar webhook notification.
   * Triggers a sync if the notification indicates changes.
   *
   * @param payload - Webhook notification payload
   */
  async onWebhookNotification(payload: unknown): Promise<void> {
    const webhookData = payload as GoogleCalendarWebhookPayload;

    // Only sync on actual changes (exists or not_exists states)
    // Ignore 'sync' state which is just the initial confirmation
    if (webhookData.resourceState === "sync") {
      return;
    }

    // Trigger a full sync to get the latest changes
    await this.sync();
  }

  /**
   * Get availability windows for a date range.
   * Based on the last synced calendar data.
   *
   * @param startDate - Start of the date range
   * @param endDate - End of the date range
   * @returns Array of availability windows
   */
  getAvailabilityWindows(startDate: Date, endDate: Date): AvailabilityWindow[] {
    const windows: AvailabilityWindow[] = [];
    const events = this.getEventsInRange(startDate, endDate);

    // Sort events by start time
    events.sort((a, b) => a.startTime - b.startTime);

    let currentTime = startDate.getTime();
    const endTime = endDate.getTime();

    for (const event of events) {
      // Skip cancelled events
      if (event.status === "cancelled") {
        continue;
      }

      // Add free window before this event if there's a gap
      if (event.startTime > currentTime) {
        windows.push({
          start: new Date(currentTime),
          end: new Date(event.startTime),
          type: "free",
        });
      }

      // Add the busy/tentative window for this event
      if (event.endTime > currentTime) {
        windows.push({
          start: new Date(Math.max(event.startTime, currentTime)),
          end: new Date(event.endTime),
          type: event.status === "tentative" ? "tentative" : "busy",
        });
        currentTime = Math.max(currentTime, event.endTime);
      }
    }

    // Add final free window if there's time remaining
    if (currentTime < endTime) {
      windows.push({
        start: new Date(currentTime),
        end: new Date(endTime),
        type: "free",
      });
    }

    return windows;
  }

  /**
   * Check if a specific time slot is available.
   *
   * @param start - Start of the time slot
   * @param end - End of the time slot
   * @returns true if the slot is available (no conflicting events)
   */
  isTimeSlotAvailable(start: Date, end: Date): boolean {
    const startTime = start.getTime();
    const endTime = end.getTime();

    for (const event of this.eventStore.values()) {
      // Skip cancelled events
      if (event.status === "cancelled") {
        continue;
      }

      // Check for overlap
      if (event.startTime < endTime && event.endTime > startTime) {
        return false;
      }
    }

    return true;
  }

  /**
   * Start automatic sync at the configured interval.
   */
  startAutoSync(): void {
    if (this.autoSyncInterval) {
      return; // Already running
    }

    // Perform an initial sync
    this.sync().catch((error) => {
      console.error("CalendarObserver: Initial sync failed:", error);
    });

    // Set up the interval
    this.autoSyncInterval = setInterval(() => {
      this.sync().catch((error) => {
        console.error("CalendarObserver: Auto-sync failed:", error);
      });
    }, this.syncIntervalMs);
  }

  /**
   * Stop automatic sync.
   */
  stopAutoSync(): void {
    if (this.autoSyncInterval) {
      clearInterval(this.autoSyncInterval);
      this.autoSyncInterval = null;
    }
  }

  /**
   * Dispose resources and stop auto-sync.
   */
  dispose(): void {
    this.stopAutoSync();
    this.eventStore.clear();
    this.calendarClient = null;
    this.isInitialized = false;
    this.lastSyncTimestamp = null;
  }

  /**
   * Get the timestamp of the last successful sync.
   */
  getLastSyncTimestamp(): Timestamp | null {
    return this.lastSyncTimestamp;
  }

  /**
   * Get all events in a date range from the local store.
   */
  private getEventsInRange(
    startDate: Date,
    endDate: Date,
  ): StoredCalendarEvent[] {
    const startTime = startDate.getTime();
    const endTime = endDate.getTime();
    const events: StoredCalendarEvent[] = [];

    for (const event of this.eventStore.values()) {
      // Include events that overlap with the range
      if (event.startTime < endTime && event.endTime > startTime) {
        events.push(event);
      }
    }

    return events;
  }

  /**
   * Compute the diff between fetched events and stored events.
   */
  private computeEventDiff(fetchedEvents: ClientCalendarEvent[]): {
    added: StoredCalendarEvent[];
    updated: StoredCalendarEvent[];
    removed: StoredCalendarEvent[];
    currentEvents: Map<string, StoredCalendarEvent>;
  } {
    const added: StoredCalendarEvent[] = [];
    const updated: StoredCalendarEvent[] = [];
    const removed: StoredCalendarEvent[] = [];
    const currentEvents = new Map<string, StoredCalendarEvent>();
    const fetchedIds = new Set<string>();

    for (const event of fetchedEvents) {
      const storedEvent = this.convertToStoredEvent(event);
      fetchedIds.add(storedEvent.eventId);
      currentEvents.set(storedEvent.eventId, storedEvent);

      const existingEvent = this.eventStore.get(storedEvent.eventId);
      if (!existingEvent) {
        added.push(storedEvent);
      } else if (this.hasEventChanged(existingEvent, storedEvent)) {
        updated.push(storedEvent);
      }
    }

    // Find removed events
    for (const [eventId, event] of this.eventStore) {
      if (!fetchedIds.has(eventId)) {
        removed.push(event);
      }
    }

    return { added, updated, removed, currentEvents };
  }

  /**
   * Check if an event has changed.
   */
  private hasEventChanged(
    existing: StoredCalendarEvent,
    updated: StoredCalendarEvent,
  ): boolean {
    return (
      existing.title !== updated.title ||
      existing.startTime !== updated.startTime ||
      existing.endTime !== updated.endTime ||
      existing.isAllDay !== updated.isAllDay ||
      existing.location !== updated.location ||
      existing.status !== updated.status ||
      existing.attendees.length !== updated.attendees.length ||
      !existing.attendees.every((a, i) => a === updated.attendees[i])
    );
  }

  /**
   * Convert a calendar client event to stored format.
   */
  private convertToStoredEvent(
    event: ClientCalendarEvent,
  ): StoredCalendarEvent {
    return {
      eventId: event.id,
      title: event.title,
      startTime: event.start.getTime(),
      endTime: event.end.getTime(),
      isAllDay: event.allDay,
      location: event.location,
      attendees: event.attendees?.map((a) => a.email) ?? [],
      status: event.status,
      lastModified: Date.now(),
    };
  }

  /**
   * Convert stored events to world model CalendarEvent format.
   */
  private convertToWorldEvents(
    events: StoredCalendarEvent[],
  ): WorldCalendarEvent[] {
    return events.map((event) => ({
      eventId: event.eventId,
      title: event.title,
      startTime: event.startTime,
      endTime: event.endTime,
      attendees: event.attendees,
      location: event.location,
      isAllDay: event.isAllDay,
    }));
  }
}

// =============================================================================
// SINGLETON INSTANCE
// =============================================================================

/**
 * Default singleton instance of CalendarObserver.
 * Must be initialized with initializeCalendarObserver before use.
 *
 * @example
 * ```typescript
 * import { calendarObserver, initializeCalendarObserver } from '@/lib/world-model/observers/calendar-observer';
 *
 * initializeCalendarObserver(userId);
 * const result = await calendarObserver.sync();
 * ```
 */
export const calendarObserver = new CalendarObserver({
  userId: "",
  syncIntervalMs: 5 * 60 * 1000,
  lookAheadDays: 14,
});

/**
 * Initialize the singleton calendar observer for a specific user.
 *
 * @param userId - The user ID to observe calendar for
 */
export function initializeCalendarObserver(userId: string): void {
  calendarObserver.setUserId(userId);
}
