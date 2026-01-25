/**
 * Autocomplete Telemetry Module
 *
 * Provides privacy-preserving analytics for the autocomplete system.
 * CRITICAL: Never logs raw text - only derived metrics like lengths, counts, hashes.
 *
 * Features:
 * - Request/response lifecycle tracking
 * - Validation outcome logging
 * - Mode selection tracking
 * - Stale/cancelled request tracking
 * - Buffered batch sending to reduce API calls
 * - Configurable retention policies
 *
 * @module autocomplete/telemetry
 */

import type { GenerationSpec } from './generation-spec';
import type { ValidationResult } from './validator';
import type { LLMResponse } from './request-controller';
import type { UIMode, ModeSelectorDiagnostics } from './mode-selector';

// =============================================================================
// TELEMETRY EVENT TYPES
// =============================================================================

/**
 * Base telemetry event with common fields.
 * PRIVACY: No raw text, only derived metrics.
 */
export interface TelemetryEvent {
  /** Type of telemetry event */
  eventType: TelemetryEventType;
  /** Request ID for correlation */
  requestId: string;
  /** Hash of the generation spec for correlation and deduplication */
  specHash: string;
  /** Timestamp when the event occurred */
  timestamp: number;
  /** Session ID for cross-event correlation */
  sessionId: string;

  // Derived metrics only - never raw text
  /** Length of the draft text in characters */
  draftLength: number;
  /** Number of completion candidates */
  candidateCount: number;
  /** Validation status outcome */
  validationStatus: 'valid' | 'downgrade' | 'block' | 'pending';
  /** Selected UI mode */
  selectedMode: UIMode['mode'] | 'pending';
  /** Latency in milliseconds */
  latencyMs: number;
}

/**
 * Types of telemetry events.
 */
export type TelemetryEventType =
  | 'request_started'
  | 'request_completed'
  | 'request_cancelled'
  | 'request_error'
  | 'response_received'
  | 'response_discarded'
  | 'validation_completed'
  | 'mode_selected';

/**
 * Request started event with spec-derived metrics.
 */
export interface RequestStartedEvent extends TelemetryEvent {
  eventType: 'request_started';
  /** Generation mode from spec */
  generationMode: GenerationSpec['mode'];
  /** Number of candidates requested */
  nCandidatesRequested: number;
  /** Confidence threshold from spec */
  confidenceThreshold: number;
  /** Channel platform */
  platform: string;
  /** Number of required elements */
  requiredElementCount: number;
  /** Number of forbidden elements */
  forbiddenElementCount: number;
}

/**
 * Request completed event with response metrics.
 */
export interface RequestCompletedEvent extends TelemetryEvent {
  eventType: 'request_completed';
  /** Whether the request succeeded */
  success: boolean;
  /** Token usage if available */
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  /** Model used for generation */
  model: string;
}

/**
 * Request cancelled event.
 */
export interface RequestCancelledEvent extends TelemetryEvent {
  eventType: 'request_cancelled';
  /** Reason for cancellation */
  cancellationReason: string;
}

/**
 * Request error event.
 */
export interface RequestErrorEvent extends TelemetryEvent {
  eventType: 'request_error';
  /** Error code (not raw message for privacy) */
  errorCode: string;
}

/**
 * Response received event.
 */
export interface ResponseReceivedEvent extends TelemetryEvent {
  eventType: 'response_received';
  /** Number of candidates returned */
  candidatesReturned: number;
  /** Average confidence across candidates */
  avgConfidence: number;
  /** Average completion length in characters */
  avgCompletionLength: number;
}

/**
 * Response discarded event.
 */
export interface ResponseDiscardedEvent extends TelemetryEvent {
  eventType: 'response_discarded';
  /** Reason for discarding */
  discardReason: 'stale' | 'context_changed' | 'superseded';
}

/**
 * Validation completed event.
 */
export interface ValidationCompletedEvent extends TelemetryEvent {
  eventType: 'validation_completed';
  /** Final validation status */
  validationStatus: 'valid' | 'downgrade' | 'block';
  /** Number of validation errors */
  errorCount: number;
  /** Number of validation warnings */
  warningCount: number;
  /** Error codes present */
  errorCodes: string[];
  /** Number of candidates that passed validation */
  validCandidateCount: number;
}

/**
 * Mode selected event.
 */
export interface ModeSelectedEvent extends TelemetryEvent {
  eventType: 'mode_selected';
  /** Selected UI mode */
  selectedMode: UIMode['mode'];
  /** Reasons for selection */
  selectionReasons: string[];
  /** Number of conditions checked */
  conditionsCheckedCount: number;
  /** Number of conditions that passed */
  conditionsPassedCount: number;
  /** Mode selection time in milliseconds */
  selectionTimeMs: number;
}

/**
 * Union of all event types.
 */
export type AutocompleteTelemetryEvent =
  | RequestStartedEvent
  | RequestCompletedEvent
  | RequestCancelledEvent
  | RequestErrorEvent
  | ResponseReceivedEvent
  | ResponseDiscardedEvent
  | ValidationCompletedEvent
  | ModeSelectedEvent;

// =============================================================================
// TELEMETRY SINK INTERFACE
// =============================================================================

/**
 * Interface for telemetry data sinks.
 */
export interface TelemetrySink {
  /** Name of the sink for identification */
  name: string;
  /** Send a batch of events to the sink */
  send(events: AutocompleteTelemetryEvent[]): Promise<void>;
  /** Whether this sink is enabled */
  isEnabled(): boolean;
}

/**
 * Console sink for development.
 */
export class ConsoleTelemetrySink implements TelemetrySink {
  readonly name = 'console';
  private enabled: boolean;
  private verbose: boolean;

  constructor(options: { enabled?: boolean; verbose?: boolean } = {}) {
    this.enabled = options.enabled ?? process.env.NODE_ENV === 'development';
    this.verbose = options.verbose ?? false;
  }

  async send(events: AutocompleteTelemetryEvent[]): Promise<void> {
    if (!this.enabled) return;

    for (const event of events) {
      const summary = this.formatEventSummary(event);
      if (this.verbose) {
        console.log('[Telemetry]', event.eventType, summary, event);
      } else {
        console.log('[Telemetry]', event.eventType, summary);
      }
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  private formatEventSummary(event: AutocompleteTelemetryEvent): string {
    const parts: string[] = [
      `req=${event.requestId.slice(0, 8)}`,
      `lat=${event.latencyMs}ms`,
    ];

    switch (event.eventType) {
      case 'request_started':
        parts.push(`mode=${event.generationMode}`);
        parts.push(`draft=${event.draftLength}ch`);
        break;
      case 'response_received':
        parts.push(`candidates=${event.candidatesReturned}`);
        parts.push(`avgConf=${(event.avgConfidence * 100).toFixed(0)}%`);
        break;
      case 'validation_completed':
        parts.push(`status=${event.validationStatus}`);
        parts.push(`errors=${event.errorCount}`);
        break;
      case 'mode_selected':
        parts.push(`mode=${event.selectedMode}`);
        break;
      case 'request_cancelled':
        parts.push(`reason=${event.cancellationReason}`);
        break;
      case 'response_discarded':
        parts.push(`reason=${event.discardReason}`);
        break;
    }

    return parts.join(' ');
  }
}

/**
 * API sink for production telemetry.
 */
export class ApiTelemetrySink implements TelemetrySink {
  readonly name = 'api';
  private endpoint: string;
  private enabled: boolean;
  private headers: Record<string, string>;

  constructor(options: {
    endpoint: string;
    enabled?: boolean;
    headers?: Record<string, string>;
  }) {
    this.endpoint = options.endpoint;
    this.enabled = options.enabled ?? process.env.NODE_ENV === 'production';
    this.headers = options.headers ?? {};
  }

  async send(events: AutocompleteTelemetryEvent[]): Promise<void> {
    if (!this.enabled || events.length === 0) return;

    try {
      const response = await fetch(this.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...this.headers,
        },
        body: JSON.stringify({ events }),
      });

      if (!response.ok) {
        console.error('[Telemetry] API send failed:', response.status);
      }
    } catch (error) {
      // Silent fail - telemetry should never break the app
      console.error('[Telemetry] API send error:', error);
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }
}

/**
 * No-op sink for disabling telemetry.
 */
export class NoopTelemetrySink implements TelemetrySink {
  readonly name = 'noop';

  async send(_events: AutocompleteTelemetryEvent[]): Promise<void> {
    // Do nothing
  }

  isEnabled(): boolean {
    return false;
  }
}

// =============================================================================
// TELEMETRY CONFIGURATION
// =============================================================================

/**
 * Configuration for the telemetry service.
 */
export interface TelemetryConfig {
  /** Session ID for correlation */
  sessionId: string;
  /** Sinks to send events to */
  sinks: TelemetrySink[];
  /** Maximum events to buffer before flushing */
  bufferSize: number;
  /** Flush interval in milliseconds */
  flushIntervalMs: number;
  /** Retention policy: drop events older than this (ms) */
  retentionMs: number;
  /** Whether telemetry is enabled globally */
  enabled: boolean;
}

/**
 * Default telemetry configuration.
 */
export const DEFAULT_TELEMETRY_CONFIG: TelemetryConfig = {
  sessionId: generateSessionId(),
  sinks: [new ConsoleTelemetrySink()],
  bufferSize: 50,
  flushIntervalMs: 5000,
  retentionMs: 24 * 60 * 60 * 1000, // 24 hours
  enabled: true,
};

/**
 * Generate a unique session ID.
 */
function generateSessionId(): string {
  return `session-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

// =============================================================================
// EARLY TELEMETRY INTERFACE
// =============================================================================

/**
 * Minimal telemetry interface for early development phases.
 * Provides essential logging without full analytics infrastructure.
 */
export interface EarlyTelemetry {
  // Request/response logging
  /** Log when a request is started */
  logRequest(spec: GenerationSpec): void;
  /** Log when a response is received */
  logResponse(response: LLMResponse, latencyMs: number): void;

  // Validation outcomes
  /** Log validation result */
  logValidation(result: ValidationResult): void;

  // Mode selection
  /** Log mode selection decision */
  logModeSelection(mode: UIMode, reasons: string[]): void;

  // Stale/cancelled requests
  /** Log when a request is cancelled */
  logRequestCancelled(requestId: string, reason: string): void;
  /** Log when a response is discarded */
  logResponseDiscarded(requestId: string, reason: 'stale' | 'context_changed'): void;
}

// =============================================================================
// AUTOCOMPLETE TELEMETRY SERVICE
// =============================================================================

/**
 * Autocomplete telemetry service.
 *
 * Provides privacy-preserving telemetry for the autocomplete system.
 * CRITICAL: Never logs raw text - only derived metrics.
 */
export class AutocompleteTelemetry implements EarlyTelemetry {
  private config: TelemetryConfig;
  private buffer: AutocompleteTelemetryEvent[] = [];
  private flushTimer: ReturnType<typeof setInterval> | null = null;
  private requestStartTimes: Map<string, number> = new Map();

  constructor(config: Partial<TelemetryConfig> = {}) {
    this.config = {
      ...DEFAULT_TELEMETRY_CONFIG,
      ...config,
      // Deep copy the sinks array to avoid shared mutable state between instances
      sinks: config.sinks ?? [...DEFAULT_TELEMETRY_CONFIG.sinks],
    };

    // Start flush timer if we have sinks
    if (this.config.enabled && this.config.sinks.length > 0) {
      this.startFlushTimer();
    }
  }

  // -------------------------------------------------------------------------
  // EarlyTelemetry Implementation
  // -------------------------------------------------------------------------

  /**
   * Log when a generation request is started.
   * PRIVACY: Only logs derived metrics, not raw text.
   */
  logRequest(spec: GenerationSpec): void {
    if (!this.config.enabled) return;

    const now = Date.now();
    this.requestStartTimes.set(spec.requestId, now);

    const event: RequestStartedEvent = {
      eventType: 'request_started',
      requestId: spec.requestId,
      specHash: spec.specHash,
      timestamp: now,
      sessionId: this.config.sessionId,
      draftLength: spec.draft.text.length,
      candidateCount: 0,
      validationStatus: 'pending',
      selectedMode: 'pending',
      latencyMs: 0,
      generationMode: spec.mode,
      nCandidatesRequested: spec.nCandidatesRequested,
      confidenceThreshold: spec.confidenceThreshold,
      platform: spec.channel.platform,
      requiredElementCount: spec.requiredElements.length,
      forbiddenElementCount: spec.forbiddenElements.length,
    };

    this.addEvent(event);
  }

  /**
   * Log when an LLM response is received.
   * PRIVACY: Only logs metrics like counts and averages, not completion text.
   */
  logResponse(response: LLMResponse, latencyMs: number): void {
    if (!this.config.enabled) return;

    const startTime = this.requestStartTimes.get(response.requestId);
    const actualLatency = startTime ? Date.now() - startTime : latencyMs;

    // Compute derived metrics from candidates
    const candidates = response.candidates;
    const avgConfidence =
      candidates.length > 0
        ? candidates.reduce((sum, c) => sum + c.confidence, 0) / candidates.length
        : 0;
    const avgCompletionLength =
      candidates.length > 0
        ? candidates.reduce((sum, c) => sum + c.text.length, 0) / candidates.length
        : 0;

    const event: ResponseReceivedEvent = {
      eventType: 'response_received',
      requestId: response.requestId,
      specHash: response.meta.specHash,
      timestamp: Date.now(),
      sessionId: this.config.sessionId,
      draftLength: 0, // Not available at response time
      candidateCount: candidates.length,
      validationStatus: 'pending',
      selectedMode: 'pending',
      latencyMs: actualLatency,
      candidatesReturned: candidates.length,
      avgConfidence,
      avgCompletionLength,
    };

    this.addEvent(event);

    // Also log completion event
    const completionEvent: RequestCompletedEvent = {
      eventType: 'request_completed',
      requestId: response.requestId,
      specHash: response.meta.specHash,
      timestamp: Date.now(),
      sessionId: this.config.sessionId,
      draftLength: 0,
      candidateCount: candidates.length,
      validationStatus: 'pending',
      selectedMode: 'pending',
      latencyMs: actualLatency,
      success: response.success,
      usage: response.usage,
      model: response.meta.model,
    };

    this.addEvent(completionEvent);

    // Clean up start time tracking
    this.requestStartTimes.delete(response.requestId);
  }

  /**
   * Log validation result.
   * PRIVACY: Only logs status and counts, not text content.
   */
  logValidation(result: ValidationResult): void {
    if (!this.config.enabled) return;

    const requestId =
      result.validatedCandidates.length > 0
        ? result.validatedCandidates[0].candidateId.split('-')[0]
        : generateRequestId();

    const event: ValidationCompletedEvent = {
      eventType: 'validation_completed',
      requestId,
      specHash: '',
      timestamp: Date.now(),
      sessionId: this.config.sessionId,
      draftLength: 0,
      candidateCount: result.validatedCandidates.length,
      validationStatus: result.status,
      selectedMode: 'pending',
      latencyMs: 0,
      errorCount: result.errors.length,
      warningCount: result.warnings.length,
      errorCodes: result.errors.map((e) => e.code),
      validCandidateCount: result.validatedCandidates.length,
    };

    this.addEvent(event);
  }

  /**
   * Log mode selection decision.
   * PRIVACY: Only logs mode and reasons, not completion content.
   */
  logModeSelection(mode: UIMode, reasons: string[]): void {
    if (!this.config.enabled) return;

    const event: ModeSelectedEvent = {
      eventType: 'mode_selected',
      requestId: this.extractRequestId(mode),
      specHash: '',
      timestamp: Date.now(),
      sessionId: this.config.sessionId,
      draftLength: 0,
      candidateCount: this.extractCandidateCount(mode),
      validationStatus: 'valid',
      selectedMode: mode.mode,
      latencyMs: 0,
      selectionReasons: reasons,
      conditionsCheckedCount: 0,
      conditionsPassedCount: 0,
      selectionTimeMs: 0,
    };

    this.addEvent(event);
  }

  /**
   * Log when a request is cancelled.
   */
  logRequestCancelled(requestId: string, reason: string): void {
    if (!this.config.enabled) return;

    const startTime = this.requestStartTimes.get(requestId);
    const latencyMs = startTime ? Date.now() - startTime : 0;

    const event: RequestCancelledEvent = {
      eventType: 'request_cancelled',
      requestId,
      specHash: '',
      timestamp: Date.now(),
      sessionId: this.config.sessionId,
      draftLength: 0,
      candidateCount: 0,
      validationStatus: 'pending',
      selectedMode: 'none',
      latencyMs,
      cancellationReason: reason,
    };

    this.addEvent(event);

    // Clean up start time tracking
    this.requestStartTimes.delete(requestId);
  }

  /**
   * Log when a response is discarded.
   */
  logResponseDiscarded(
    requestId: string,
    reason: 'stale' | 'context_changed'
  ): void {
    if (!this.config.enabled) return;

    const startTime = this.requestStartTimes.get(requestId);
    const latencyMs = startTime ? Date.now() - startTime : 0;

    const event: ResponseDiscardedEvent = {
      eventType: 'response_discarded',
      requestId,
      specHash: '',
      timestamp: Date.now(),
      sessionId: this.config.sessionId,
      draftLength: 0,
      candidateCount: 0,
      validationStatus: 'pending',
      selectedMode: 'none',
      latencyMs,
      discardReason: reason,
    };

    this.addEvent(event);
  }

  // -------------------------------------------------------------------------
  // Extended Logging Methods
  // -------------------------------------------------------------------------

  /**
   * Log mode selection with full diagnostics.
   */
  logModeSelectionWithDiagnostics(
    mode: UIMode,
    diagnostics: ModeSelectorDiagnostics
  ): void {
    if (!this.config.enabled) return;

    const event: ModeSelectedEvent = {
      eventType: 'mode_selected',
      requestId: this.extractRequestId(mode),
      specHash: '',
      timestamp: Date.now(),
      sessionId: this.config.sessionId,
      draftLength: 0,
      candidateCount: this.extractCandidateCount(mode),
      validationStatus: 'valid',
      selectedMode: mode.mode,
      latencyMs: 0,
      selectionReasons: [diagnostics.selectionReason],
      conditionsCheckedCount: diagnostics.conditionsChecked.length,
      conditionsPassedCount: diagnostics.conditionsChecked.filter((c) => c.passed).length,
      selectionTimeMs: diagnostics.selectionTimeMs,
    };

    this.addEvent(event);
  }

  /**
   * Log a request error.
   */
  logRequestError(requestId: string, errorCode: string): void {
    if (!this.config.enabled) return;

    const startTime = this.requestStartTimes.get(requestId);
    const latencyMs = startTime ? Date.now() - startTime : 0;

    const event: RequestErrorEvent = {
      eventType: 'request_error',
      requestId,
      specHash: '',
      timestamp: Date.now(),
      sessionId: this.config.sessionId,
      draftLength: 0,
      candidateCount: 0,
      validationStatus: 'pending',
      selectedMode: 'none',
      latencyMs,
      errorCode,
    };

    this.addEvent(event);

    // Clean up start time tracking
    this.requestStartTimes.delete(requestId);
  }

  // -------------------------------------------------------------------------
  // Buffer Management
  // -------------------------------------------------------------------------

  /**
   * Add an event to the buffer.
   */
  private addEvent(event: AutocompleteTelemetryEvent): void {
    // Apply retention policy
    const cutoff = Date.now() - this.config.retentionMs;
    if (event.timestamp < cutoff) {
      return;
    }

    this.buffer.push(event);

    // Flush if buffer is full
    if (this.buffer.length >= this.config.bufferSize) {
      this.flush().catch((err) => {
        console.error('[Telemetry] Flush error on buffer full:', err);
      });
    }
  }

  /**
   * Flush buffered events to all sinks.
   */
  async flush(): Promise<void> {
    if (this.buffer.length === 0) return;

    // Apply retention policy before flushing
    const cutoff = Date.now() - this.config.retentionMs;
    const eventsToSend = this.buffer.filter((e) => e.timestamp >= cutoff);
    this.buffer = [];

    if (eventsToSend.length === 0) return;

    // Send to all enabled sinks
    const sendPromises = this.config.sinks
      .filter((sink) => sink.isEnabled())
      .map((sink) => sink.send(eventsToSend).catch((err) => {
        console.error(`[Telemetry] Sink ${sink.name} error:`, err);
      }));

    await Promise.all(sendPromises);
  }

  /**
   * Start the automatic flush timer.
   */
  private startFlushTimer(): void {
    if (this.flushTimer) return;

    this.flushTimer = setInterval(() => {
      this.flush().catch((err) => {
        console.error('[Telemetry] Flush error on interval:', err);
      });
    }, this.config.flushIntervalMs);
  }

  /**
   * Stop the automatic flush timer.
   */
  private stopFlushTimer(): void {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
  }

  // -------------------------------------------------------------------------
  // Configuration
  // -------------------------------------------------------------------------

  /**
   * Update configuration.
   */
  updateConfig(config: Partial<TelemetryConfig>): void {
    const wasEnabled = this.config.enabled;
    this.config = { ...this.config, ...config };

    // Handle enabled state changes
    if (!wasEnabled && this.config.enabled) {
      this.startFlushTimer();
    } else if (wasEnabled && !this.config.enabled) {
      this.stopFlushTimer();
    }
  }

  /**
   * Get current configuration.
   */
  getConfig(): TelemetryConfig {
    return { ...this.config };
  }

  /**
   * Add a telemetry sink.
   */
  addSink(sink: TelemetrySink): void {
    this.config.sinks.push(sink);
  }

  /**
   * Remove a telemetry sink by name.
   */
  removeSink(name: string): void {
    this.config.sinks = this.config.sinks.filter((s) => s.name !== name);
  }

  /**
   * Get the current session ID.
   */
  getSessionId(): string {
    return this.config.sessionId;
  }

  /**
   * Set a new session ID.
   */
  setSessionId(sessionId: string): void {
    this.config.sessionId = sessionId;
  }

  // -------------------------------------------------------------------------
  // Lifecycle
  // -------------------------------------------------------------------------

  /**
   * Dispose of the telemetry service.
   */
  async dispose(): Promise<void> {
    this.stopFlushTimer();
    await this.flush();
    this.buffer = [];
    this.requestStartTimes.clear();
  }

  /**
   * Reset the telemetry service.
   */
  reset(): void {
    this.buffer = [];
    this.requestStartTimes.clear();
    this.config.sessionId = generateSessionId();
  }

  // -------------------------------------------------------------------------
  // Helpers
  // -------------------------------------------------------------------------

  /**
   * Extract request ID from a UIMode.
   */
  private extractRequestId(mode: UIMode): string {
    switch (mode.mode) {
      case 'ghost_text':
        return mode.candidate.candidateId.split('-')[0];
      case 'dropdown':
        return mode.candidates.length > 0
          ? mode.candidates[0].candidateId.split('-')[0]
          : generateRequestId();
      case 'nudge':
        return mode.candidate?.candidateId.split('-')[0] ?? generateRequestId();
      case 'none':
        return generateRequestId();
    }
  }

  /**
   * Extract candidate count from a UIMode.
   */
  private extractCandidateCount(mode: UIMode): number {
    switch (mode.mode) {
      case 'ghost_text':
        return 1;
      case 'dropdown':
        return mode.candidates.length;
      case 'nudge':
        return mode.candidate ? 1 : 0;
      case 'none':
        return 0;
    }
  }
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Generate a unique request ID.
 * Uses crypto.randomUUID if available, falls back to timestamp + random for non-standard environments.
 */
function generateRequestId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // Fallback for environments without crypto.randomUUID
  return `req-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

// =============================================================================
// STATISTICS AND AGGREGATION
// =============================================================================

/**
 * Statistics aggregated from telemetry events.
 */
export interface TelemetryStatistics {
  /** Total requests in the period */
  totalRequests: number;
  /** Number of successful requests */
  successfulRequests: number;
  /** Number of cancelled requests */
  cancelledRequests: number;
  /** Number of discarded responses */
  discardedResponses: number;
  /** Average latency in milliseconds */
  avgLatencyMs: number;
  /** 95th percentile latency */
  p95LatencyMs: number;
  /** Mode selection breakdown */
  modeBreakdown: Record<UIMode['mode'], number>;
  /** Validation status breakdown */
  validationBreakdown: Record<ValidationResult['status'], number>;
  /** Average candidates per request */
  avgCandidatesPerRequest: number;
}

/**
 * Aggregate statistics from a list of events.
 */
export function aggregateStatistics(
  events: AutocompleteTelemetryEvent[]
): TelemetryStatistics {
  const stats: TelemetryStatistics = {
    totalRequests: 0,
    successfulRequests: 0,
    cancelledRequests: 0,
    discardedResponses: 0,
    avgLatencyMs: 0,
    p95LatencyMs: 0,
    modeBreakdown: {
      ghost_text: 0,
      dropdown: 0,
      nudge: 0,
      none: 0,
    },
    validationBreakdown: {
      valid: 0,
      downgrade: 0,
      block: 0,
    },
    avgCandidatesPerRequest: 0,
  };

  const latencies: number[] = [];
  let totalCandidates = 0;
  let requestsWithCandidates = 0;

  for (const event of events) {
    switch (event.eventType) {
      case 'request_started':
        stats.totalRequests++;
        break;
      case 'request_completed':
        if ((event as RequestCompletedEvent).success) {
          stats.successfulRequests++;
        }
        latencies.push(event.latencyMs);
        break;
      case 'request_cancelled':
        stats.cancelledRequests++;
        break;
      case 'response_discarded':
        stats.discardedResponses++;
        break;
      case 'mode_selected': {
        const modeEvent = event as ModeSelectedEvent;
        stats.modeBreakdown[modeEvent.selectedMode]++;
        break;
      }
      case 'validation_completed': {
        const validationEvent = event as ValidationCompletedEvent;
        stats.validationBreakdown[validationEvent.validationStatus]++;
        break;
      }
      case 'response_received': {
        const responseEvent = event as ResponseReceivedEvent;
        totalCandidates += responseEvent.candidatesReturned;
        requestsWithCandidates++;
        break;
      }
    }
  }

  // Calculate averages
  if (latencies.length > 0) {
    stats.avgLatencyMs =
      latencies.reduce((sum, l) => sum + l, 0) / latencies.length;

    // Calculate p95
    const sorted = [...latencies].sort((a, b) => a - b);
    const p95Index = Math.floor(sorted.length * 0.95);
    stats.p95LatencyMs = sorted[p95Index] ?? sorted[sorted.length - 1] ?? 0;
  }

  if (requestsWithCandidates > 0) {
    stats.avgCandidatesPerRequest = totalCandidates / requestsWithCandidates;
  }

  return stats;
}

// =============================================================================
// SINGLETON AND FACTORY
// =============================================================================

/**
 * Default singleton instance of the telemetry service.
 */
export const autocompleteTelemetry = new AutocompleteTelemetry();

/**
 * Create a new telemetry service with custom configuration.
 *
 * @param config - Partial configuration to override defaults
 * @returns A new AutocompleteTelemetry instance
 */
export function createAutocompleteTelemetry(
  config?: Partial<TelemetryConfig>
): AutocompleteTelemetry {
  return new AutocompleteTelemetry(config);
}

/**
 * Create a telemetry service with API sink for production.
 *
 * @param endpoint - API endpoint for telemetry
 * @param options - Additional options
 * @returns A configured AutocompleteTelemetry instance
 */
export function createProductionTelemetry(
  endpoint: string,
  options: {
    headers?: Record<string, string>;
    bufferSize?: number;
    flushIntervalMs?: number;
  } = {}
): AutocompleteTelemetry {
  const apiSink = new ApiTelemetrySink({
    endpoint,
    enabled: true,
    headers: options.headers,
  });

  return new AutocompleteTelemetry({
    sinks: [apiSink],
    bufferSize: options.bufferSize ?? 100,
    flushIntervalMs: options.flushIntervalMs ?? 10000,
    enabled: true,
  });
}

/**
 * Create a no-op telemetry service for testing.
 *
 * @returns A disabled AutocompleteTelemetry instance
 */
export function createNoopTelemetry(): AutocompleteTelemetry {
  return new AutocompleteTelemetry({
    sinks: [new NoopTelemetrySink()],
    enabled: false,
  });
}
