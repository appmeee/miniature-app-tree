/**
 * Ghost Text Regeneration Controller
 *
 * Manages regeneration budget, spam limits, and rate limiting for ghost text
 * completions. This module extends the basic RegenerationController with
 * ghost-text specific features including:
 *
 * - Per-editor/thread rate limiting
 * - Sliding window dismissal tracking
 * - Exponential backoff on blocked responses
 * - Budget enforcement with configurable limits
 * - Telemetry events for monitoring
 *
 * @module autocomplete/regeneration-controller
 */

// =============================================================================
// TYPES AND INTERFACES
// =============================================================================

/**
 * Reasons why a completion may be dismissed.
 */
export type GhostTextDismissalReason =
  | "typing" // User continued typing, invalidating the suggestion
  | "escape" // User pressed Escape to dismiss
  | "accepted" // User accepted the completion (resets counters)
  | "timeout" // Completion timed out before display
  | "error" // Error occurred during generation
  | "blocked" // Content was blocked by policy/filter
  | "navigation"; // User navigated away from editor

/**
 * A dismissal event record for tracking history.
 */
export interface DismissalEvent {
  /** Reason for dismissal */
  reason: GhostTextDismissalReason;
  /** Timestamp of the dismissal */
  timestamp: number;
  /** Editor/thread ID where dismissal occurred */
  editorId: string;
  /** Duration the ghost text was displayed before dismissal (ms) */
  displayDurationMs?: number;
  /** Number of characters in the dismissed completion */
  completionLength?: number;
}

/**
 * Telemetry event types emitted by the controller.
 */
export type TelemetryEventType =
  | "regeneration_allowed"
  | "regeneration_blocked_rate_limit"
  | "regeneration_blocked_dismissal_limit"
  | "regeneration_blocked_backoff"
  | "backoff_increased"
  | "backoff_reset"
  | "budget_exhausted"
  | "budget_restored";

/**
 * Telemetry event payload.
 */
export interface TelemetryEvent {
  /** Event type */
  type: TelemetryEventType;
  /** Timestamp of the event */
  timestamp: number;
  /** Editor/thread ID */
  editorId: string;
  /** Additional context */
  context: Record<string, unknown>;
}

/**
 * Callback for telemetry event emission.
 */
export type TelemetryCallback = (event: TelemetryEvent) => void;

/**
 * Configuration for the GhostTextRegenerationController.
 */
export interface GhostTextRegenerationConfig {
  /**
   * Minimum interval between requests per editor in milliseconds.
   * Prevents spam from rapid typing. Default: 300ms
   */
  minRequestIntervalMs: number;

  /**
   * Maximum concurrent requests per thread.
   * Default: 1
   */
  maxConcurrentRequests: number;

  /**
   * Maximum consecutive dismissals before blocking regeneration.
   * When this limit is reached, regeneration is paused until user
   * takes an explicit action (accepting a completion or manual unblock).
   * Default: 3
   */
  consecutiveDismissalLimit: number;

  /**
   * Multiplier for exponential backoff on blocked responses.
   * Each block multiplies the backoff by this factor.
   * Default: 2
   */
  blockBackoffMultiplier: number;

  /**
   * Maximum backoff time in milliseconds.
   * Caps the exponential backoff growth.
   * Default: 5000ms
   */
  maxBlockBackoffMs: number;

  /**
   * Size of the sliding window for dismissal tracking.
   * Only dismissals within this window are counted.
   * Default: 10
   */
  dismissalWindowSize: number;

  /**
   * Time window for rate limiting in milliseconds.
   * Requests are counted within this sliding window.
   * Default: 60000ms (1 minute)
   */
  rateLimitWindowMs: number;

  /**
   * Maximum requests allowed within the rate limit window.
   * Default: 30
   */
  maxRequestsPerWindow: number;

  /**
   * Time in milliseconds after which dismissal history expires.
   * Older events are pruned from tracking.
   * Default: 300000ms (5 minutes)
   */
  dismissalExpiryMs: number;

  /**
   * Base backoff time in milliseconds for initial backoff calculations.
   * Default: 300ms
   */
  baseBackoffMs: number;
}

/**
 * Default configuration values.
 */
export const DEFAULT_GHOST_TEXT_REGENERATION_CONFIG: Readonly<GhostTextRegenerationConfig> =
  Object.freeze({
    minRequestIntervalMs: 300,
    maxConcurrentRequests: 1,
    consecutiveDismissalLimit: 3,
    blockBackoffMultiplier: 2,
    maxBlockBackoffMs: 5000,
    dismissalWindowSize: 10,
    rateLimitWindowMs: 60000,
    maxRequestsPerWindow: 30,
    dismissalExpiryMs: 300000,
    baseBackoffMs: 300,
  });

/**
 * State snapshot for an editor/thread.
 */
export interface EditorState {
  /** Editor/thread identifier */
  editorId: string;
  /** Timestamp of last request */
  lastRequestTime: number;
  /** Request timestamps within the current window */
  requestTimestamps: number[];
  /** Dismissal events within the sliding window */
  dismissalHistory: DismissalEvent[];
  /** Current consecutive dismissals (non-acceptance) */
  consecutiveDismissals: number;
  /** Whether regeneration is currently blocked */
  isBlocked: boolean;
  /** Number of times this editor has been blocked */
  blockCount: number;
  /** Current backoff time in milliseconds */
  currentBackoffMs: number;
  /** Number of currently pending requests */
  pendingRequests: number;
}

/**
 * Result of checking if regeneration is allowed.
 */
export interface RegenerationCheckResult {
  /** Whether regeneration is allowed */
  allowed: boolean;
  /** Reason for the decision */
  reason: string;
  /** Time to wait before retrying (ms), if applicable */
  waitMs?: number;
  /** Current backoff state */
  backoffMs: number;
  /** Consecutive dismissals count */
  consecutiveDismissals: number;
}

// =============================================================================
// GHOST TEXT REGENERATION CONTROLLER
// =============================================================================

/**
 * Advanced regeneration controller for ghost text completions.
 *
 * Provides sophisticated rate limiting, dismissal tracking, and budget
 * enforcement with per-editor/thread isolation.
 *
 * @example
 * ```typescript
 * const controller = new GhostTextRegenerationController();
 *
 * // Before making a request
 * const check = controller.canRequestNow('editor-1');
 * if (!check.allowed) {
 *   console.log(`Blocked: ${check.reason}, wait ${check.waitMs}ms`);
 *   return;
 * }
 *
 * // Track the dismissal when completion is dismissed
 * controller.trackDismissal('editor-1', 'typing');
 *
 * // Check if should regenerate
 * if (controller.shouldRegenerate('editor-1', 'typing')) {
 *   // Proceed with regeneration
 * }
 * ```
 */
export class GhostTextRegenerationController {
  /** Minimum interval between requests (exposed as readonly) */
  readonly minRequestIntervalMs: number;

  /** Maximum concurrent requests per thread (exposed as readonly) */
  readonly maxConcurrentRequests: number;

  /** Consecutive dismissal limit before blocking (exposed as readonly) */
  readonly consecutiveDismissalLimit: number;

  /** Backoff multiplier on blocked responses (exposed as readonly) */
  readonly blockBackoffMultiplier: number;

  /** Maximum backoff time in milliseconds (exposed as readonly) */
  readonly maxBlockBackoffMs: number;

  private config: GhostTextRegenerationConfig;
  private editorStates: Map<string, EditorState> = new Map();
  private telemetryCallback: TelemetryCallback | null = null;
  private cleanupIntervalId: ReturnType<typeof setInterval> | null = null;

  constructor(config?: Partial<GhostTextRegenerationConfig>) {
    this.config = { ...DEFAULT_GHOST_TEXT_REGENERATION_CONFIG, ...config };

    // Expose readonly interface values
    this.minRequestIntervalMs = this.config.minRequestIntervalMs;
    this.maxConcurrentRequests = this.config.maxConcurrentRequests;
    this.consecutiveDismissalLimit = this.config.consecutiveDismissalLimit;
    this.blockBackoffMultiplier = this.config.blockBackoffMultiplier;
    this.maxBlockBackoffMs = this.config.maxBlockBackoffMs;

    // Start periodic cleanup
    this.startCleanup();
  }

  /**
   * Set the telemetry callback for event emission.
   *
   * @param callback - Function to call with telemetry events
   */
  setTelemetryCallback(callback: TelemetryCallback | null): void {
    this.telemetryCallback = callback;
  }

  /**
   * Check if a request can be made now for the given editor.
   *
   * @param editorId - The editor/thread identifier
   * @returns Result indicating if request is allowed and why
   */
  canRequestNow(editorId: string = "default"): RegenerationCheckResult {
    const state = this.getOrCreateEditorState(editorId);
    const now = Date.now();

    // Check if currently blocked
    if (state.isBlocked) {
      const waitMs = this.getBlockWaitTime(state, now);
      if (waitMs > 0) {
        this.emitTelemetry("regeneration_blocked_backoff", editorId, {
          backoffMs: state.currentBackoffMs,
          waitMs,
          blockCount: state.blockCount,
        });
        return {
          allowed: false,
          reason: `Blocked due to repeated dismissals. Wait ${waitMs}ms.`,
          waitMs,
          backoffMs: state.currentBackoffMs,
          consecutiveDismissals: state.consecutiveDismissals,
        };
      }
      // Backoff period has passed, auto-unblock
      this.unblockEditor(editorId);
    }

    // Check rate limit interval
    const timeSinceLastRequest = now - state.lastRequestTime;
    if (timeSinceLastRequest < this.config.minRequestIntervalMs) {
      const waitMs = this.config.minRequestIntervalMs - timeSinceLastRequest;
      this.emitTelemetry("regeneration_blocked_rate_limit", editorId, {
        timeSinceLastRequest,
        minInterval: this.config.minRequestIntervalMs,
        waitMs,
      });
      return {
        allowed: false,
        reason: `Rate limited. Wait ${waitMs}ms between requests.`,
        waitMs,
        backoffMs: state.currentBackoffMs,
        consecutiveDismissals: state.consecutiveDismissals,
      };
    }

    // Check concurrent requests
    if (state.pendingRequests >= this.config.maxConcurrentRequests) {
      return {
        allowed: false,
        reason: `Max concurrent requests (${this.config.maxConcurrentRequests}) reached.`,
        backoffMs: state.currentBackoffMs,
        consecutiveDismissals: state.consecutiveDismissals,
      };
    }

    // Check rate limit window
    this.pruneRequestTimestamps(state, now);
    if (state.requestTimestamps.length >= this.config.maxRequestsPerWindow) {
      const oldestRequest = state.requestTimestamps[0];
      const waitMs = oldestRequest + this.config.rateLimitWindowMs - now;
      this.emitTelemetry("budget_exhausted", editorId, {
        requestCount: state.requestTimestamps.length,
        maxRequests: this.config.maxRequestsPerWindow,
        windowMs: this.config.rateLimitWindowMs,
      });
      return {
        allowed: false,
        reason: `Budget exhausted. Max ${this.config.maxRequestsPerWindow} requests per ${this.config.rateLimitWindowMs / 1000}s.`,
        waitMs: Math.max(0, waitMs),
        backoffMs: state.currentBackoffMs,
        consecutiveDismissals: state.consecutiveDismissals,
      };
    }

    // Check dismissal limit
    if (state.consecutiveDismissals >= this.config.consecutiveDismissalLimit) {
      this.emitTelemetry("regeneration_blocked_dismissal_limit", editorId, {
        consecutiveDismissals: state.consecutiveDismissals,
        limit: this.config.consecutiveDismissalLimit,
      });
      return {
        allowed: false,
        reason: `Blocked after ${state.consecutiveDismissals} consecutive dismissals.`,
        backoffMs: state.currentBackoffMs,
        consecutiveDismissals: state.consecutiveDismissals,
      };
    }

    this.emitTelemetry("regeneration_allowed", editorId, {
      consecutiveDismissals: state.consecutiveDismissals,
      pendingRequests: state.pendingRequests,
    });

    return {
      allowed: true,
      reason: "Request allowed",
      backoffMs: state.currentBackoffMs,
      consecutiveDismissals: state.consecutiveDismissals,
    };
  }

  /**
   * Record that a request has started.
   *
   * @param editorId - The editor/thread identifier
   */
  recordRequestStart(editorId: string = "default"): void {
    const state = this.getOrCreateEditorState(editorId);
    const now = Date.now();

    state.lastRequestTime = now;
    state.requestTimestamps.push(now);
    state.pendingRequests++;
  }

  /**
   * Record that a request has completed.
   *
   * @param editorId - The editor/thread identifier
   */
  recordRequestComplete(editorId: string = "default"): void {
    const state = this.editorStates.get(editorId);
    if (state && state.pendingRequests > 0) {
      state.pendingRequests--;
    }
  }

  /**
   * Track a dismissal event.
   *
   * @param editorId - The editor/thread identifier
   * @param reason - Why the completion was dismissed
   * @param metadata - Optional additional metadata
   */
  trackDismissal(
    editorId: string = "default",
    reason: GhostTextDismissalReason,
    metadata?: { displayDurationMs?: number; completionLength?: number },
  ): void {
    const state = this.getOrCreateEditorState(editorId);
    const now = Date.now();

    const event: DismissalEvent = {
      reason,
      timestamp: now,
      editorId,
      displayDurationMs: metadata?.displayDurationMs,
      completionLength: metadata?.completionLength,
    };

    // Add to history
    state.dismissalHistory.push(event);

    // Prune old events
    this.pruneDismissalHistory(state, now);

    // Handle based on reason
    if (reason === "accepted") {
      // Acceptance resets the counters
      state.consecutiveDismissals = 0;
      this.resetBackoff(editorId);
      return;
    }

    // Increment consecutive dismissals
    state.consecutiveDismissals++;

    // Check if we should block
    if (state.consecutiveDismissals >= this.config.consecutiveDismissalLimit) {
      this.blockEditor(editorId);
    }

    // Additional handling for blocked content
    if (reason === "blocked") {
      this.increaseBackoff(editorId);
    }
  }

  /**
   * Check if regeneration should proceed based on the last dismissal.
   *
   * @param editorId - The editor/thread identifier
   * @param lastDismissalReason - The reason for the last dismissal
   * @returns True if regeneration should proceed
   */
  shouldRegenerate(
    editorId: string = "default",
    lastDismissalReason: GhostTextDismissalReason | string,
  ): boolean {
    const state = this.getOrCreateEditorState(editorId);
    const now = Date.now();

    // If blocked, don't regenerate
    if (state.isBlocked) {
      const waitMs = this.getBlockWaitTime(state, now);
      if (waitMs > 0) {
        return false;
      }
      // Backoff period has passed
      this.unblockEditor(editorId);
    }

    // If we've hit the dismissal limit, don't regenerate
    if (state.consecutiveDismissals >= this.config.consecutiveDismissalLimit) {
      return false;
    }

    // Check backoff timing
    const lastDismissal = this.getLastDismissal(editorId);
    if (lastDismissal) {
      const timeSinceDismissal = now - lastDismissal.timestamp;
      if (timeSinceDismissal < this.getEffectiveBackoff(state)) {
        return false;
      }
    }

    // If the user just accepted, always allow
    if (lastDismissalReason === "accepted") {
      return true;
    }

    // If actively typing, allow regeneration (this is the normal flow)
    if (lastDismissalReason === "typing") {
      return true;
    }

    // For escape dismissals, be more conservative
    if (lastDismissalReason === "escape") {
      // Only allow if we haven't had many consecutive dismissals
      return (
        state.consecutiveDismissals < this.config.consecutiveDismissalLimit - 1
      );
    }

    // For navigation, allow if they come back
    if (lastDismissalReason === "navigation") {
      return true;
    }

    // For errors and timeouts, allow retry
    if (lastDismissalReason === "error" || lastDismissalReason === "timeout") {
      return true;
    }

    // For blocked content, be very conservative
    if (lastDismissalReason === "blocked") {
      return state.consecutiveDismissals === 0;
    }

    return true;
  }

  /**
   * Get the time until the next request is allowed.
   *
   * @param editorId - The editor/thread identifier
   * @returns Time in milliseconds, 0 if immediate request is allowed
   */
  getTimeUntilNextRequest(editorId: string = "default"): number {
    const check = this.canRequestNow(editorId);
    return check.waitMs ?? 0;
  }

  /**
   * Get the current backoff time for an editor.
   *
   * @param editorId - The editor/thread identifier
   * @returns Current backoff in milliseconds
   */
  getBackoffMs(editorId: string = "default"): number {
    const state = this.editorStates.get(editorId);
    return state?.currentBackoffMs ?? 0;
  }

  /**
   * Get the consecutive dismissal count for an editor.
   *
   * @param editorId - The editor/thread identifier
   * @returns Number of consecutive dismissals
   */
  getConsecutiveDismissals(editorId: string = "default"): number {
    const state = this.editorStates.get(editorId);
    return state?.consecutiveDismissals ?? 0;
  }

  /**
   * Get the last dismissal event for an editor.
   *
   * @param editorId - The editor/thread identifier
   * @returns The last dismissal event, or undefined
   */
  getLastDismissal(editorId: string = "default"): DismissalEvent | undefined {
    const state = this.editorStates.get(editorId);
    if (!state || state.dismissalHistory.length === 0) {
      return undefined;
    }
    return state.dismissalHistory[state.dismissalHistory.length - 1];
  }

  /**
   * Check if an editor is currently blocked.
   *
   * @param editorId - The editor/thread identifier
   * @returns True if blocked
   */
  isCurrentlyBlocked(editorId: string = "default"): boolean {
    const state = this.editorStates.get(editorId);
    if (!state) {
      return false;
    }
    if (!state.isBlocked) {
      return false;
    }
    // Check if backoff has expired
    const waitMs = this.getBlockWaitTime(state, Date.now());
    return waitMs > 0;
  }

  /**
   * Manually unblock an editor (e.g., after user takes explicit action).
   *
   * @param editorId - The editor/thread identifier
   */
  unblock(editorId: string = "default"): void {
    this.unblockEditor(editorId);
  }

  /**
   * Reset the backoff for an editor.
   *
   * @param editorId - The editor/thread identifier
   */
  resetBackoff(editorId: string = "default"): void {
    const state = this.editorStates.get(editorId);
    if (state) {
      state.currentBackoffMs = 0;
      state.isBlocked = false;
      this.emitTelemetry("backoff_reset", editorId, {
        previousBackoff: state.currentBackoffMs,
      });
    }
  }

  /**
   * Get a snapshot of the current state for an editor.
   *
   * @param editorId - The editor/thread identifier
   * @returns State snapshot, or undefined if no state exists
   */
  getEditorState(editorId: string = "default"): EditorState | undefined {
    const state = this.editorStates.get(editorId);
    if (!state) {
      return undefined;
    }
    // Return a copy to prevent external mutation
    return {
      ...state,
      requestTimestamps: [...state.requestTimestamps],
      dismissalHistory: [...state.dismissalHistory],
    };
  }

  /**
   * Get all active editor IDs.
   *
   * @returns Array of editor IDs with state
   */
  getActiveEditorIds(): string[] {
    return Array.from(this.editorStates.keys());
  }

  /**
   * Reset state for a specific editor.
   *
   * @param editorId - The editor/thread identifier
   */
  resetEditor(editorId: string = "default"): void {
    this.editorStates.delete(editorId);
  }

  /**
   * Reset all state (useful for testing).
   */
  reset(): void {
    this.editorStates.clear();
  }

  /**
   * Clean up resources (call when disposing the controller).
   */
  dispose(): void {
    if (this.cleanupIntervalId !== null) {
      clearInterval(this.cleanupIntervalId);
      this.cleanupIntervalId = null;
    }
    this.editorStates.clear();
    this.telemetryCallback = null;
  }

  // ==========================================================================
  // PRIVATE METHODS
  // ==========================================================================

  /**
   * Get or create editor state.
   */
  private getOrCreateEditorState(editorId: string): EditorState {
    let state = this.editorStates.get(editorId);
    if (!state) {
      state = {
        editorId,
        lastRequestTime: 0,
        requestTimestamps: [],
        dismissalHistory: [],
        consecutiveDismissals: 0,
        isBlocked: false,
        blockCount: 0,
        currentBackoffMs: 0,
        pendingRequests: 0,
      };
      this.editorStates.set(editorId, state);
    }
    return state;
  }

  /**
   * Block an editor from regeneration.
   */
  private blockEditor(editorId: string): void {
    const state = this.getOrCreateEditorState(editorId);
    state.isBlocked = true;
    state.blockCount++;
    state.currentBackoffMs = Math.min(
      this.config.baseBackoffMs *
        Math.pow(this.config.blockBackoffMultiplier, state.blockCount),
      this.config.maxBlockBackoffMs,
    );

    this.emitTelemetry("backoff_increased", editorId, {
      backoffMs: state.currentBackoffMs,
      blockCount: state.blockCount,
      consecutiveDismissals: state.consecutiveDismissals,
    });
  }

  /**
   * Unblock an editor.
   */
  private unblockEditor(editorId: string): void {
    const state = this.editorStates.get(editorId);
    if (state) {
      state.isBlocked = false;
      state.consecutiveDismissals = 0;
      // Don't reset blockCount - used for exponential backoff across blocks
      // Don't reset currentBackoffMs - maintains backoff level until explicit reset
    }
  }

  /**
   * Increase the backoff for an editor (called on blocked content).
   */
  private increaseBackoff(editorId: string): void {
    const state = this.getOrCreateEditorState(editorId);
    const previousBackoff = state.currentBackoffMs;
    state.currentBackoffMs = Math.min(
      Math.max(state.currentBackoffMs, this.config.baseBackoffMs) *
        this.config.blockBackoffMultiplier,
      this.config.maxBlockBackoffMs,
    );

    if (state.currentBackoffMs !== previousBackoff) {
      this.emitTelemetry("backoff_increased", editorId, {
        previousBackoff,
        newBackoff: state.currentBackoffMs,
        reason: "blocked_content",
      });
    }
  }

  /**
   * Get the effective backoff time for an editor.
   */
  private getEffectiveBackoff(state: EditorState): number {
    if (state.isBlocked) {
      return state.currentBackoffMs;
    }
    return this.config.minRequestIntervalMs;
  }

  /**
   * Get the remaining wait time for a blocked editor.
   */
  private getBlockWaitTime(state: EditorState, now: number): number {
    if (!state.isBlocked) {
      return 0;
    }
    const lastDismissal =
      state.dismissalHistory.length > 0
        ? state.dismissalHistory[state.dismissalHistory.length - 1]
        : null;
    if (!lastDismissal) {
      return 0;
    }
    const elapsed = now - lastDismissal.timestamp;
    return Math.max(0, state.currentBackoffMs - elapsed);
  }

  /**
   * Prune old request timestamps from the sliding window.
   */
  private pruneRequestTimestamps(state: EditorState, now: number): void {
    const cutoff = now - this.config.rateLimitWindowMs;
    state.requestTimestamps = state.requestTimestamps.filter(
      (ts) => ts > cutoff,
    );
  }

  /**
   * Prune old dismissal events from history.
   */
  private pruneDismissalHistory(state: EditorState, now: number): void {
    const cutoff = now - this.config.dismissalExpiryMs;
    state.dismissalHistory = state.dismissalHistory.filter(
      (event) => event.timestamp > cutoff,
    );

    // Also limit to window size
    if (state.dismissalHistory.length > this.config.dismissalWindowSize) {
      state.dismissalHistory = state.dismissalHistory.slice(
        -this.config.dismissalWindowSize,
      );
    }
  }

  /**
   * Emit a telemetry event.
   */
  private emitTelemetry(
    type: TelemetryEventType,
    editorId: string,
    context: Record<string, unknown>,
  ): void {
    if (this.telemetryCallback) {
      this.telemetryCallback({
        type,
        timestamp: Date.now(),
        editorId,
        context,
      });
    }
  }

  /**
   * Start periodic cleanup of stale state.
   */
  private startCleanup(): void {
    // Run cleanup every minute
    this.cleanupIntervalId = setInterval(() => {
      const now = Date.now();
      const entries = Array.from(this.editorStates.entries());
      for (const [editorId, state] of entries) {
        // Prune old data
        this.pruneRequestTimestamps(state, now);
        this.pruneDismissalHistory(state, now);

        // Remove completely idle editors (no activity in 5 minutes)
        const lastActivity = Math.max(
          state.lastRequestTime,
          state.dismissalHistory.length > 0
            ? state.dismissalHistory[state.dismissalHistory.length - 1]
                .timestamp
            : 0,
        );
        if (
          now - lastActivity > this.config.dismissalExpiryMs &&
          !state.isBlocked
        ) {
          this.editorStates.delete(editorId);
        }
      }
    }, 60000);
  }
}

// =============================================================================
// SINGLETON AND FACTORY
// =============================================================================

/**
 * Default singleton instance of the GhostTextRegenerationController.
 */
export const ghostTextRegenerationController =
  new GhostTextRegenerationController();

/**
 * Create a new GhostTextRegenerationController instance with custom configuration.
 *
 * @param config - Partial configuration to override defaults
 * @returns A new GhostTextRegenerationController instance
 */
export function createGhostTextRegenerationController(
  config?: Partial<GhostTextRegenerationConfig>,
): GhostTextRegenerationController {
  return new GhostTextRegenerationController(config);
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Type guard to check if a dismissal reason indicates user rejection.
 *
 * @param reason - The dismissal reason to check
 * @returns True if the dismissal was a user rejection
 */
export function isUserRejection(reason: GhostTextDismissalReason): boolean {
  return reason === "escape" || reason === "typing";
}

/**
 * Type guard to check if a dismissal reason indicates success.
 *
 * @param reason - The dismissal reason to check
 * @returns True if the dismissal was successful (acceptance)
 */
export function isSuccessfulCompletion(
  reason: GhostTextDismissalReason,
): boolean {
  return reason === "accepted";
}

/**
 * Type guard to check if a dismissal reason indicates an error.
 *
 * @param reason - The dismissal reason to check
 * @returns True if the dismissal was due to an error
 */
export function isErrorDismissal(reason: GhostTextDismissalReason): boolean {
  return reason === "error" || reason === "timeout" || reason === "blocked";
}

/**
 * Calculate the acceptance rate from a dismissal history.
 *
 * @param history - Array of dismissal events
 * @returns Acceptance rate as a number between 0 and 1
 */
export function calculateAcceptanceRate(history: DismissalEvent[]): number {
  if (history.length === 0) {
    return 0;
  }

  const acceptances = history.filter((e) => e.reason === "accepted").length;
  return acceptances / history.length;
}

/**
 * Get a summary of dismissal reasons from history.
 *
 * @param history - Array of dismissal events
 * @returns Record of reason counts
 */
export function summarizeDismissals(
  history: DismissalEvent[],
): Record<GhostTextDismissalReason, number> {
  const summary: Record<GhostTextDismissalReason, number> = {
    typing: 0,
    escape: 0,
    accepted: 0,
    timeout: 0,
    error: 0,
    blocked: 0,
    navigation: 0,
  };

  for (const event of history) {
    summary[event.reason]++;
  }

  return summary;
}
