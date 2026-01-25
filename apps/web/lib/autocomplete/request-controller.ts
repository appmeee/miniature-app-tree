/**
 * Request Controller
 *
 * Handles request lifecycle management for the autocomplete system:
 * - Cancellation of pending requests
 * - Staleness detection to discard outdated responses
 * - Rate limiting to prevent API abuse
 * - Request queuing per thread
 *
 * @module autocomplete/request-controller
 */

import type { GenerationSpec } from './generation-spec';
import type { WorldState } from '../world-model/types';

// =============================================================================
// LLM RESPONSE TYPES
// =============================================================================

/**
 * Metadata attached to LLM responses for correlation and staleness detection.
 */
export interface LLMResponseMeta {
  /** Request ID this response corresponds to */
  requestId: string;
  /** Hash of the spec that generated this response */
  specHash: string;
  /** Timestamp when the request was made */
  requestedAt: number;
  /** Timestamp when the response was received */
  receivedAt: number;
  /** Model identifier used for generation */
  model: string;
  /** Thread ID if scoped to a thread */
  threadId?: string;
}

/**
 * A completion candidate from the LLM.
 */
export interface CompletionCandidate {
  /** The generated completion text */
  text: string;
  /** Confidence score (0-1) */
  confidence: number;
  /** Token count for the completion */
  tokenCount: number;
  /** Finish reason from the model */
  finishReason: 'stop' | 'length' | 'content_filter' | 'error';
}

/**
 * Response from the LLM generation layer.
 */
export interface LLMResponse {
  /** Request ID for correlation (top-level for convenience) */
  requestId: string;
  /** Response metadata for correlation */
  meta: LLMResponseMeta;
  /** Generated completion candidates */
  candidates: CompletionCandidate[];
  /** Whether the response was successful */
  success: boolean;
  /** Error message if unsuccessful */
  error?: string;
  /** Usage statistics */
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

// =============================================================================
// REQUEST CONTROLLER CONFIGURATION
// =============================================================================

/**
 * Configuration for the RequestController.
 */
export interface RequestControllerConfig {
  /** Minimum interval between requests in milliseconds. Default: 150ms */
  minRequestIntervalMs: number;
  /** Maximum concurrent requests per thread. Default: 1 */
  maxConcurrentRequests: number;
  /** Time after which a response is considered stale. Default: 5000ms */
  staleAfterMs: number;
}

const DEFAULT_CONFIG: RequestControllerConfig = {
  minRequestIntervalMs: 150,
  maxConcurrentRequests: 1,
  staleAfterMs: 5000,
};

// =============================================================================
// REQUEST HANDLE
// =============================================================================

/**
 * Handle for a pending request with lifecycle methods.
 */
export interface RequestHandle {
  /** Unique request identifier */
  requestId: string;
  /** AbortController for cancellation */
  abortController: AbortController;
  /** Timestamp when the request started */
  startedAt: number;
  /** The generation spec for this request */
  spec: GenerationSpec;
  /** Thread ID if scoped to a thread */
  threadId?: string;
  /** Captured draft text at request time for staleness detection */
  capturedDraft: string;

  /** Cancel this request */
  cancel(): void;
  /** Check if response would be stale given current world state */
  isStale(currentState: WorldState): boolean;
  /** Get elapsed time since request started */
  getElapsedMs(): number;
}

/**
 * Internal pending request state.
 */
interface PendingRequestInternal {
  handle: RequestHandle;
  resolve: (value: void) => void;
  reject: (reason: Error) => void;
}

// =============================================================================
// REQUEST CONTROLLER
// =============================================================================

/**
 * Manages the lifecycle of autocomplete requests.
 *
 * Responsibilities:
 * - Enforces rate limiting between requests
 * - Tracks and cancels pending requests
 * - Detects stale responses
 * - Manages concurrent request limits per thread
 */
export class RequestController {
  private config: RequestControllerConfig;
  private lastRequestTime: number = 0;
  private pendingRequests: Map<string, PendingRequestInternal> = new Map();
  private requestsByThread: Map<string, Set<string>> = new Map();

  constructor(config?: Partial<RequestControllerConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Check if a new request can be made now based on rate limiting.
   */
  canRequestNow(): boolean {
    const now = Date.now();
    return now - this.lastRequestTime >= this.config.minRequestIntervalMs;
  }

  /**
   * Get time in milliseconds until the next request is allowed.
   */
  getTimeUntilNextRequest(): number {
    const now = Date.now();
    const elapsed = now - this.lastRequestTime;
    const remaining = this.config.minRequestIntervalMs - elapsed;
    return Math.max(0, remaining);
  }

  /**
   * Start a new request.
   *
   * @param requestId - Unique identifier for this request
   * @param spec - The generation specification
   * @param threadId - Optional thread ID for scoped requests
   * @returns A handle to manage the request lifecycle
   * @throws Error if rate limit exceeded or max concurrent requests reached
   */
  startRequest(
    requestId: string,
    spec: GenerationSpec,
    threadId?: string
  ): RequestHandle {
    // Check rate limit
    if (!this.canRequestNow()) {
      throw new Error(
        `Rate limit exceeded. Wait ${this.getTimeUntilNextRequest()}ms before next request.`
      );
    }

    // Check concurrent request limit for this thread
    if (threadId) {
      const threadRequests = this.requestsByThread.get(threadId);
      if (threadRequests && threadRequests.size >= this.config.maxConcurrentRequests) {
        throw new Error(
          `Max concurrent requests (${this.config.maxConcurrentRequests}) reached for thread ${threadId}`
        );
      }
    }

    // Check global concurrent request limit (when no thread specified)
    if (!threadId && this.pendingRequests.size >= this.config.maxConcurrentRequests) {
      throw new Error(
        `Max concurrent requests (${this.config.maxConcurrentRequests}) reached globally`
      );
    }

    const abortController = new AbortController();
    const startedAt = Date.now();
    const capturedDraft = spec.draft.text;

    const handle: RequestHandle = {
      requestId,
      abortController,
      startedAt,
      spec,
      threadId,
      capturedDraft,

      cancel: () => {
        abortController.abort();
        this.cancelRequest(requestId);
      },

      isStale: (currentState: WorldState) => {
        return this.isResponseStaleInternal(
          requestId,
          spec.specHash,
          capturedDraft,
          currentState
        );
      },

      getElapsedMs: () => {
        return Date.now() - startedAt;
      },
    };

    // Create a promise that resolves when the request completes or is cancelled
    const pendingInternal: PendingRequestInternal = {
      handle,
      resolve: () => {},
      reject: () => {},
    };

    // Store in pending requests
    this.pendingRequests.set(requestId, pendingInternal);

    // Track by thread if applicable
    if (threadId) {
      let threadRequests = this.requestsByThread.get(threadId);
      if (!threadRequests) {
        threadRequests = new Set();
        this.requestsByThread.set(threadId, threadRequests);
      }
      threadRequests.add(requestId);
    }

    // Update last request time
    this.lastRequestTime = startedAt;

    return handle;
  }

  /**
   * Mark a request as completed and clean up.
   *
   * @param requestId - The request ID to complete
   */
  completeRequest(requestId: string): void {
    const pending = this.pendingRequests.get(requestId);
    if (!pending) {
      return;
    }

    const { handle } = pending;

    // Remove from thread tracking
    if (handle.threadId) {
      const threadRequests = this.requestsByThread.get(handle.threadId);
      if (threadRequests) {
        threadRequests.delete(requestId);
        if (threadRequests.size === 0) {
          this.requestsByThread.delete(handle.threadId);
        }
      }
    }

    // Remove from pending
    this.pendingRequests.delete(requestId);

    // Resolve the promise
    pending.resolve();
  }

  /**
   * Cancel a specific request.
   *
   * @param requestId - The request ID to cancel
   */
  cancelRequest(requestId: string): void {
    const pending = this.pendingRequests.get(requestId);
    if (!pending) {
      return;
    }

    const { handle } = pending;

    // Abort the request
    if (!handle.abortController.signal.aborted) {
      handle.abortController.abort();
    }

    // Remove from thread tracking
    if (handle.threadId) {
      const threadRequests = this.requestsByThread.get(handle.threadId);
      if (threadRequests) {
        threadRequests.delete(requestId);
        if (threadRequests.size === 0) {
          this.requestsByThread.delete(handle.threadId);
        }
      }
    }

    // Remove from pending
    this.pendingRequests.delete(requestId);

    // Reject with cancellation error
    pending.reject(new Error('Request cancelled'));
  }

  /**
   * Cancel all pending requests, optionally filtered by thread.
   *
   * @param threadId - If provided, only cancel requests for this thread
   */
  cancelPendingRequests(threadId?: string): void {
    if (threadId) {
      // Cancel only requests for the specified thread
      const threadRequests = this.requestsByThread.get(threadId);
      if (threadRequests) {
        const requestIds = Array.from(threadRequests);
        for (const requestId of requestIds) {
          this.cancelRequest(requestId);
        }
      }
    } else {
      // Cancel all pending requests
      const requestIds = Array.from(this.pendingRequests.keys());
      for (const requestId of requestIds) {
        this.cancelRequest(requestId);
      }
    }
  }

  /**
   * Check if an LLM response is stale given the current world state.
   *
   * A response is stale if:
   * - The request ID doesn't match any pending request
   * - The spec hash doesn't match the current state
   * - The draft text has changed since the request was made
   * - The response took longer than the stale threshold
   *
   * @param response - The LLM response to check
   * @param currentState - The current world state
   * @returns True if the response is stale and should be discarded
   */
  isResponseStale(response: LLMResponse, currentState: WorldState): boolean {
    const pending = this.pendingRequests.get(response.meta.requestId);
    if (!pending) {
      // Request not found - consider stale
      return true;
    }

    return this.isResponseStaleInternal(
      response.meta.requestId,
      response.meta.specHash,
      pending.handle.capturedDraft,
      currentState
    );
  }

  /**
   * Internal staleness check.
   */
  private isResponseStaleInternal(
    requestId: string,
    specHash: string,
    capturedDraft: string,
    currentState: WorldState
  ): boolean {
    const pending = this.pendingRequests.get(requestId);

    // Request not found or already completed
    if (!pending) {
      return true;
    }

    // Check if spec hash matches
    if (pending.handle.spec.specHash !== specHash) {
      return true;
    }

    // Check if draft text has changed
    if (currentState.activeComposition.draftText !== capturedDraft) {
      return true;
    }

    // Check if request has exceeded stale threshold
    const elapsed = Date.now() - pending.handle.startedAt;
    if (elapsed > this.config.staleAfterMs) {
      return true;
    }

    return false;
  }

  /**
   * Check if there are any pending requests, optionally filtered by thread.
   *
   * @param threadId - If provided, only check for this thread
   * @returns True if there are pending requests
   */
  hasPendingRequest(threadId?: string): boolean {
    if (threadId) {
      const threadRequests = this.requestsByThread.get(threadId);
      return threadRequests !== undefined && threadRequests.size > 0;
    }
    return this.pendingRequests.size > 0;
  }

  /**
   * Get all pending request IDs.
   *
   * @returns Array of pending request IDs
   */
  getPendingRequestIds(): string[] {
    return Array.from(this.pendingRequests.keys());
  }

  /**
   * Get a pending request handle by ID.
   *
   * @param requestId - The request ID to look up
   * @returns The request handle, or undefined if not found
   */
  getRequestHandle(requestId: string): RequestHandle | undefined {
    return this.pendingRequests.get(requestId)?.handle;
  }

  /**
   * Clean up stale requests that have exceeded the timeout.
   */
  cleanupStaleRequests(): void {
    const now = Date.now();
    const staleIds: string[] = [];

    for (const [requestId, pending] of this.pendingRequests) {
      const elapsed = now - pending.handle.startedAt;
      if (elapsed > this.config.staleAfterMs) {
        staleIds.push(requestId);
      }
    }

    for (const requestId of staleIds) {
      this.cancelRequest(requestId);
    }
  }

  /**
   * Reset the controller state. Useful for testing.
   */
  reset(): void {
    this.cancelPendingRequests();
    this.lastRequestTime = 0;
    this.pendingRequests.clear();
    this.requestsByThread.clear();
  }
}

// =============================================================================
// REGENERATION CONTROLLER
// =============================================================================

/**
 * Dismissal reason for tracking consecutive dismissals.
 */
export type DismissalReason = 'typing' | 'escape' | 'accepted' | 'timeout' | 'error';

/**
 * Controls regeneration behavior with spam/budget controls.
 *
 * Implements:
 * - Rate limiting between regeneration requests
 * - Consecutive dismissal tracking with limits
 * - Exponential backoff on repeated blocks
 * - Budget enforcement for regeneration
 */
export class RegenerationController {
  /** Minimum interval between requests in milliseconds */
  readonly minRequestIntervalMs: number = 300;
  /** Maximum concurrent requests */
  readonly maxConcurrentRequests: number = 1;
  /** Maximum consecutive dismissals before blocking */
  readonly consecutiveDismissalLimit: number = 3;
  /** Multiplier for backoff on repeated blocks */
  readonly blockBackoffMultiplier: number = 2;
  /** Maximum backoff time in milliseconds */
  readonly maxBlockBackoffMs: number = 5000;

  private consecutiveDismissals: number = 0;
  private currentBackoffMs: number = 0;
  private lastDismissalTime: number = 0;
  private lastDismissalReason: DismissalReason | null = null;
  private isBlocked: boolean = false;
  private blockCount: number = 0;

  /**
   * Track a dismissal event.
   *
   * @param reason - Why the completion was dismissed
   */
  trackDismissal(reason: DismissalReason): void {
    this.lastDismissalTime = Date.now();
    this.lastDismissalReason = reason;

    // Accepted completions reset the dismissal counter
    if (reason === 'accepted') {
      this.consecutiveDismissals = 0;
      this.resetBackoff();
      return;
    }

    // Increment consecutive dismissals for non-acceptance
    this.consecutiveDismissals++;

    // Check if we should block
    if (this.consecutiveDismissals >= this.consecutiveDismissalLimit) {
      this.isBlocked = true;
      this.blockCount++;
      this.currentBackoffMs = Math.min(
        this.minRequestIntervalMs * Math.pow(this.blockBackoffMultiplier, this.blockCount),
        this.maxBlockBackoffMs
      );
    }
  }

  /**
   * Check if regeneration should be allowed based on the last dismissal reason.
   *
   * @param lastDismissalReason - The reason for the last dismissal
   * @returns True if regeneration should proceed
   */
  shouldRegenerate(lastDismissalReason: string): boolean {
    // If blocked, don't regenerate
    if (this.isBlocked) {
      return false;
    }

    // If we've had too many consecutive dismissals, don't regenerate
    if (this.consecutiveDismissals >= this.consecutiveDismissalLimit) {
      return false;
    }

    // Check if enough time has passed since last dismissal
    const timeSinceLastDismissal = Date.now() - this.lastDismissalTime;
    if (timeSinceLastDismissal < this.getBackoffMs()) {
      return false;
    }

    // If the user just accepted, always allow
    if (lastDismissalReason === 'accepted') {
      return true;
    }

    // If the user is actively typing, allow regeneration
    if (lastDismissalReason === 'typing') {
      return true;
    }

    // For escape key dismissals, be more conservative
    if (lastDismissalReason === 'escape') {
      // Only allow if we haven't had many consecutive dismissals
      return this.consecutiveDismissals < this.consecutiveDismissalLimit - 1;
    }

    return true;
  }

  /**
   * Get the current backoff time in milliseconds.
   *
   * @returns Backoff time in milliseconds
   */
  getBackoffMs(): number {
    if (this.isBlocked) {
      return this.currentBackoffMs;
    }
    return this.minRequestIntervalMs;
  }

  /**
   * Reset the backoff state.
   */
  resetBackoff(): void {
    this.isBlocked = false;
    this.currentBackoffMs = 0;
    // Don't reset blockCount - it's used for exponential backoff across blocks
  }

  /**
   * Full reset of the controller state.
   */
  reset(): void {
    this.consecutiveDismissals = 0;
    this.currentBackoffMs = 0;
    this.lastDismissalTime = 0;
    this.lastDismissalReason = null;
    this.isBlocked = false;
    this.blockCount = 0;
  }

  /**
   * Get the number of consecutive dismissals.
   */
  getConsecutiveDismissals(): number {
    return this.consecutiveDismissals;
  }

  /**
   * Get the last dismissal reason, if any.
   */
  getLastDismissalReason(): DismissalReason | null {
    return this.lastDismissalReason;
  }

  /**
   * Check if the controller is currently blocking regeneration.
   */
  isCurrentlyBlocked(): boolean {
    return this.isBlocked;
  }

  /**
   * Manually unblock the controller (e.g., after user takes explicit action).
   */
  unblock(): void {
    this.isBlocked = false;
    this.consecutiveDismissals = 0;
  }
}

// =============================================================================
// REQUEST QUEUE
// =============================================================================

/**
 * A pending request in the queue.
 */
export interface PendingRequest {
  /** Unique request identifier */
  requestId: string;
  /** The generation specification */
  spec: GenerationSpec;
  /** Thread ID if scoped to a thread */
  threadId?: string;
  /** Priority for ordering (higher = more urgent) */
  priority: number;
  /** Timestamp when the request was enqueued */
  enqueuedAt: number;
  /** Callback to invoke when the request can proceed */
  onReady?: () => void;
  /** Callback to invoke if the request is cancelled */
  onCancelled?: () => void;
}

/**
 * Queue for managing concurrent requests per thread.
 *
 * Implements a priority queue that respects maximum concurrent request limits.
 */
export class RequestQueue {
  private maxConcurrent: number;
  private queue: PendingRequest[] = [];
  private processing: Set<string> = new Set();
  private processing: Map<string, PendingRequest> = new Map();

  constructor(maxConcurrent: number = 1) {
    this.maxConcurrent = maxConcurrent;
  }

  /**
   * Add a request to the queue.
   *
   * @param request - The request to enqueue
   */
  enqueue(request: PendingRequest): void {
    // Insert in priority order (higher priority first)
    const insertIndex = this.queue.findIndex((r) => r.priority < request.priority);
    if (insertIndex === -1) {
      this.queue.push(request);
    } else {
      this.queue.splice(insertIndex, 0, request);
    }
  }

  /**
   * Get the next request that can be processed.
   *
   * @returns The next pending request, or undefined if none available
   */
  dequeue(): PendingRequest | undefined {
    // Check if we can process more requests
    if (this.processing.size >= this.maxConcurrent) {
      return undefined;
    }

    const request = this.queue.shift();
    if (request) {
      this.processing.add(request.requestId);
      this.processing.set(request.requestId, request);
    }
    return request;
  }

  /**
   * Mark a request as completed.
   *
   * @param requestId - The request ID that completed
   */
  complete(requestId: string): void {
    this.processing.delete(requestId);
  }

  /**
   * Cancel all pending and processing requests.
   */
  cancelAll(): void {
    // Notify all queued requests of cancellation
    for (const request of this.queue) {
      request.onCancelled?.();
    }
    // Notify all processing requests of cancellation
    for (const request of this.processing.values()) {
      request.onCancelled?.();
    }
    this.queue = [];
    this.processing.clear();
  }

  /**
   * Cancel a specific request.
   *
   * @param requestId - The request ID to cancel
   * @returns True if the request was found and cancelled
   */
  cancel(requestId: string): boolean {
    // Check if it's in the queue
    const queueIndex = this.queue.findIndex((r) => r.requestId === requestId);
    if (queueIndex !== -1) {
      const request = this.queue[queueIndex];
      this.queue.splice(queueIndex, 1);
      request.onCancelled?.();
      return true;
    }

    // Check if it's being processed
    if (this.processing.has(requestId)) {
      this.processing.delete(requestId);
    const processingRequest = this.processing.get(requestId);
    if (processingRequest) {
      this.processing.delete(requestId);
      processingRequest.onCancelled?.();
      return true;
    }

    return false;
  }

  /**
   * Get the number of requests in the queue (not including processing).
   */
  getQueueLength(): number {
    return this.queue.length;
  }

  /**
   * Get all pending requests (in queue and processing).
   */
  getPending(): PendingRequest[] {
    return [...this.queue];
    return [...this.queue, ...this.processing.values()];
  }

  /**
   * Get the number of currently processing requests.
   */
  getProcessingCount(): number {
    return this.processing.size;
  }

  /**
   * Check if a specific request is in the queue or processing.
   *
   * @param requestId - The request ID to check
   */
  has(requestId: string): boolean {
    return (
      this.processing.has(requestId) ||
      this.queue.some((r) => r.requestId === requestId)
    );
  }

  /**
   * Clear the queue without notifying.
   */
  clear(): void {
    this.queue = [];
    this.processing.clear();
  }
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Check if an LLM response is stale given captured draft text.
 *
 * This is a standalone utility for checking staleness without a controller.
 *
 * @param response - The LLM response
 * @param state - Current world state
 * @param capturedDraft - Draft text captured when request was made
 * @returns True if the response is stale
 */
export function isResponseStale(
  response: LLMResponse,
  state: WorldState,
  capturedDraft: string
): boolean {
  return (
    state.activeComposition.draftText !== capturedDraft
  );
}

/**
 * Compute a quick hash for spec comparison.
 * This is a synchronous alternative to the async crypto hash.
 *
 * @param state - World state to hash
 * @returns A string hash for comparison
 */
export function computeQuickSpecHash(state: WorldState): string {
  const parts = [
    state.activeComposition.draftText,
    state.activeComposition.cursorPosition.toString(),
    state.activeComposition.channel,
    state.activeComposition.threadId ?? '',
    state.intent.detectedGoal,
    Array.from(state.recipients.keys()).sort().join(','),
  ];

  // Simple hash function for quick comparison
  let hash = 0;
  const str = parts.join('|');
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  return `quick-${hash.toString(16)}`;
}

// =============================================================================
// SINGLETON AND FACTORY
// =============================================================================

/**
 * Default singleton instance of the RequestController.
 */
export const requestController = new RequestController();

/**
 * Create a new RequestController instance with custom configuration.
 *
 * @param config - Partial configuration to override defaults
 * @returns A new RequestController instance
 */
export function createRequestController(
  config?: Partial<RequestControllerConfig>
): RequestController {
  return new RequestController(config);
}

/**
 * Create a new RegenerationController instance.
 *
 * @returns A new RegenerationController instance
 */
export function createRegenerationController(): RegenerationController {
  return new RegenerationController();
}

/**
 * Create a new RequestQueue instance.
 *
 * @param maxConcurrent - Maximum concurrent requests
 * @returns A new RequestQueue instance
 */
export function createRequestQueue(maxConcurrent: number = 1): RequestQueue {
  return new RequestQueue(maxConcurrent);
}
