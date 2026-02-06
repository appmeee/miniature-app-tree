/**
 * Event Log
 *
 * Append-only event store for the world model. Events are the source of truth -
 * state is derived from replaying events. This module provides the persistence
 * layer for WorldEvents and supports both observation and inference events.
 *
 * Key properties:
 * - Append-only: Events can only be added, never modified or deleted
 * - Invalidation: Inference events can be invalidated by recording a new event
 * - Thread-scoped: Efficient queries for events within a specific thread
 * - Ordered: Events are returned in timestamp order
 */

import { prisma } from "@/lib/db/prisma";
import type { Prisma } from "@prisma/client";
import type {
  WorldEvent,
  ObservationEvent,
  InferenceProvenance,
  Timestamp,
} from "./types";

// Type for WorldEvent from Prisma with included relations
type PrismaWorldEventWithSources = Prisma.WorldEventGetPayload<{
  include: { asInferenceEvent: { select: { sourceEventId: true } } };
}>;

// =============================================================================
// CONFIGURATION
// =============================================================================

/**
 * Configuration options for the EventLog
 */
export interface EventLogConfig {
  /** Maximum number of events to return per query. Default: 1000 */
  maxEventsPerQuery: number;
}

const DEFAULT_CONFIG: EventLogConfig = {
  maxEventsPerQuery: 1000,
};

// =============================================================================
// RESULT TYPES
// =============================================================================

/**
 * Result returned when appending an event
 */
export interface AppendResult {
  /** Unique identifier of the created event */
  eventId: string;
  /** Timestamp when the event was recorded */
  timestamp: Timestamp;
}

/**
 * Options for querying events
 */
export interface QueryOptions {
  /** User ID to filter events by (required) */
  userId: string;
  /** Optional thread ID to filter events by */
  threadId?: string;
  /** Filter by event kind: observation or inference */
  kind?: "observation" | "inference";
  /** Filter by specific event types */
  eventTypes?: string[];
  /** Return events after this timestamp */
  since?: Timestamp;
  /** Return events before this timestamp */
  until?: Timestamp;
  /** Maximum number of events to return */
  limit?: number;
  /** Include invalidated inference events. Default: false */
  includeInvalidated?: boolean;
}

// =============================================================================
// EVENT LOG CLASS
// =============================================================================

/**
 * EventLog provides an append-only event store for the world model.
 *
 * Events are categorized into two kinds:
 * - Observations: Ground truth events (messages, user actions) that are immutable
 * - Inferences: Derived events (entity extraction, intent classification) that can be invalidated
 *
 * @example
 * ```typescript
 * const eventLog = new EventLog();
 *
 * // Append an observation
 * await eventLog.appendObservation(userId, {
 *   type: 'MESSAGE_RECEIVED',
 *   payload: { messageId: '123', content: 'Hello' },
 *   timestamp: Date.now(),
 * }, threadId);
 *
 * // Query events for a thread
 * const events = await eventLog.queryEvents({
 *   userId,
 *   threadId,
 *   since: lastSyncTimestamp,
 * });
 * ```
 */
export class EventLog {
  private config: EventLogConfig;

  constructor(config?: Partial<EventLogConfig>) {
    this.config = {
      ...DEFAULT_CONFIG,
      ...config,
    };
  }

  /**
   * Append an observation event to the log.
   *
   * Observation events represent ground truth that is immutable.
   * These are direct observations of user or system actions.
   *
   * @param userId - The user this event belongs to
   * @param event - The observation event to append
   * @param threadId - Optional thread ID this event is associated with
   * @returns The created event ID and timestamp
   */
  async appendObservation(
    userId: string,
    event: ObservationEvent,
    threadId?: string,
  ): Promise<AppendResult> {
    const created = await prisma.worldEvent.create({
      data: {
        userId,
        threadId: threadId ?? null,
        eventType: event.type,
        kind: "observation",
        payload: event.payload as unknown as Prisma.InputJsonValue,
        schemaVersion: 1,
        timestamp: new Date(event.timestamp),
        // Observation events do not have inference metadata
        modelVersion: null,
        confidence: null,
        invalidatedByEventId: null,
        invalidatedAt: null,
      },
      select: {
        id: true,
        timestamp: true,
      },
    });

    return {
      eventId: created.id,
      timestamp: created.timestamp.getTime(),
    };
  }

  /**
   * Append an inference event to the log.
   *
   * Inference events are derived from observations and can be invalidated
   * when new information contradicts them.
   *
   * @param userId - The user this event belongs to
   * @param eventType - The type of inference event (e.g., 'ENTITY_EXTRACTED')
   * @param payload - The event payload data
   * @param provenance - Information about how this inference was made
   * @param threadId - Optional thread ID this event is associated with
   * @returns The created event ID and timestamp
   */
  async appendInference(
    userId: string,
    eventType: string,
    payload: unknown,
    provenance: InferenceProvenance,
    threadId?: string,
  ): Promise<AppendResult> {
    // Use a transaction to ensure both the event and source links are created atomically
    const result = await prisma.$transaction(async (tx) => {
      // Create the inference event
      const created = await tx.worldEvent.create({
        data: {
          userId,
          threadId: threadId ?? null,
          eventType,
          kind: "inference",
          payload: payload as Prisma.InputJsonValue,
          schemaVersion: 1,
          timestamp: new Date(),
          modelVersion: provenance.modelVersion,
          confidence: provenance.confidence,
          invalidatedByEventId: null,
          invalidatedAt: null,
        },
        select: {
          id: true,
          timestamp: true,
        },
      });

      // Create source event links if there are source events
      if (provenance.sourceEventIds.length > 0) {
        await tx.inferenceSourceEvent.createMany({
          data: provenance.sourceEventIds.map((sourceEventId) => ({
            inferenceEventId: created.id,
            sourceEventId,
          })),
        });
      }

      return created;
    });

    return {
      eventId: result.id,
      timestamp: result.timestamp.getTime(),
    };
  }

  /**
   * Invalidate an inference event.
   *
   * This records the invalidation without modifying the original event,
   * maintaining the append-only property of the log.
   *
   * @param eventId - The ID of the event to invalidate
   * @param invalidatedByEventId - The ID of the event that caused the invalidation
   * @throws Error if the event is not found or is not an inference event
   */
  async invalidateEvent(
    eventId: string,
    invalidatedByEventId: string,
  ): Promise<void> {
    const event = await prisma.worldEvent.findUnique({
      where: { id: eventId },
      select: { kind: true, invalidatedByEventId: true },
    });

    if (!event) {
      throw new Error(`Event not found: ${eventId}`);
    }

    if (event.kind !== "inference") {
      throw new Error(`Cannot invalidate observation event: ${eventId}`);
    }

    if (event.invalidatedByEventId !== null) {
      // Already invalidated - idempotent operation
      return;
    }

    await prisma.worldEvent.update({
      where: { id: eventId },
      data: {
        invalidatedByEventId,
        invalidatedAt: new Date(),
      },
    });
  }

  /**
   * Query events with filtering options.
   *
   * By default, invalidated events are excluded. Use includeInvalidated: true
   * to include them (useful for debugging or auditing).
   *
   * @param options - Query options for filtering events
   * @returns Array of WorldEvents matching the query
   */
  async queryEvents(options: QueryOptions): Promise<WorldEvent[]> {
    const {
      userId,
      threadId,
      kind,
      eventTypes,
      since,
      until,
      limit,
      includeInvalidated = false,
    } = options;

    const effectiveLimit = Math.min(
      limit ?? this.config.maxEventsPerQuery,
      this.config.maxEventsPerQuery,
    );

    const events = await prisma.worldEvent.findMany({
      where: {
        userId,
        ...(threadId !== undefined && { threadId }),
        ...(kind && { kind }),
        ...(eventTypes &&
          eventTypes.length > 0 && { eventType: { in: eventTypes } }),
        ...(since && { timestamp: { gte: new Date(since) } }),
        ...(until && { timestamp: { lte: new Date(until) } }),
        ...(!includeInvalidated && { invalidatedByEventId: null }),
      },
      orderBy: { timestamp: "asc" },
      take: effectiveLimit,
      include: {
        asInferenceEvent: {
          select: { sourceEventId: true },
        },
      },
    });

    return events.map((event: PrismaWorldEventWithSources) =>
      this.mapToWorldEvent(event),
    );
  }

  /**
   * Get events for a specific thread since a given event.
   *
   * Used for incremental state updates - fetches only events that occurred
   * after the specified event ID.
   *
   * @param userId - The user ID
   * @param threadId - The thread ID
   * @param sinceEventId - The event ID to start after
   * @returns Array of WorldEvents since the specified event
   */
  async getEventsSince(
    userId: string,
    threadId: string,
    sinceEventId: string,
  ): Promise<WorldEvent[]> {
    // First, get the timestamp of the reference event
    const referenceEvent = await prisma.worldEvent.findUnique({
      where: { id: sinceEventId },
      select: { timestamp: true },
    });

    if (!referenceEvent) {
      throw new Error(`Reference event not found: ${sinceEventId}`);
    }

    const events = await prisma.worldEvent.findMany({
      where: {
        userId,
        threadId,
        timestamp: { gt: referenceEvent.timestamp },
        invalidatedByEventId: null,
      },
      orderBy: { timestamp: "asc" },
      take: this.config.maxEventsPerQuery,
      include: {
        asInferenceEvent: {
          select: { sourceEventId: true },
        },
      },
    });

    return events.map((event: PrismaWorldEventWithSources) =>
      this.mapToWorldEvent(event),
    );
  }

  /**
   * Get the latest event for a thread.
   *
   * @param userId - The user ID
   * @param threadId - The thread ID
   * @returns The latest WorldEvent for the thread, or null if none exist
   */
  async getLatestEvent(
    userId: string,
    threadId: string,
  ): Promise<WorldEvent | null> {
    const event = await prisma.worldEvent.findFirst({
      where: {
        userId,
        threadId,
        invalidatedByEventId: null,
      },
      orderBy: { timestamp: "desc" },
      include: {
        asInferenceEvent: {
          select: { sourceEventId: true },
        },
      },
    });

    if (!event) {
      return null;
    }

    return this.mapToWorldEvent(event);
  }

  /**
   * Replay all events for a thread in order.
   *
   * Used for rebuilding state from scratch. Events are streamed to the callback
   * function in timestamp order.
   *
   * @param userId - The user ID
   * @param threadId - The thread ID
   * @param callback - Function called for each event
   * @returns The number of events processed
   */
  async replayEvents(
    userId: string,
    threadId: string,
    callback: (event: WorldEvent) => void,
  ): Promise<number> {
    let count = 0;
    let cursor: string | undefined;

    // Process events in batches to avoid memory issues with large event logs
    const batchSize = 100;

    while (true) {
      const events = await prisma.worldEvent.findMany({
        where: {
          userId,
          threadId,
          invalidatedByEventId: null,
        },
        orderBy: { timestamp: "asc" },
        take: batchSize,
        ...(cursor && {
          skip: 1,
          cursor: { id: cursor },
        }),
        include: {
          asInferenceEvent: {
            select: { sourceEventId: true },
          },
        },
      });

      if (events.length === 0) {
        break;
      }

      for (const event of events) {
        callback(this.mapToWorldEvent(event));
        count++;
      }

      cursor = events[events.length - 1].id;

      // If we got fewer events than the batch size, we've reached the end
      if (events.length < batchSize) {
        break;
      }
    }

    return count;
  }

  /**
   * Map a Prisma WorldEvent record to the WorldEvent type.
   */
  private mapToWorldEvent(event: PrismaWorldEventWithSources): WorldEvent {
    return {
      id: event.id,
      userId: event.userId,
      threadId: event.threadId,
      eventType: event.eventType,
      kind: event.kind as "observation" | "inference",
      payload: event.payload,
      schemaVersion: event.schemaVersion,
      timestamp: event.timestamp.getTime(),
      modelVersion: event.modelVersion,
      confidence: event.confidence,
      sourceEventIds: event.asInferenceEvent.map(
        (s: { sourceEventId: string }) => s.sourceEventId,
      ),
      invalidatedByEventId: event.invalidatedByEventId,
      invalidatedAt: event.invalidatedAt?.getTime() ?? null,
    };
  }
}

// =============================================================================
// SINGLETON INSTANCE
// =============================================================================

/**
 * Default singleton instance of EventLog with default configuration.
 *
 * @example
 * ```typescript
 * import { eventLog } from '@/lib/world-model/event-log';
 *
 * await eventLog.appendObservation(userId, event, threadId);
 * ```
 */
export const eventLog = new EventLog();
