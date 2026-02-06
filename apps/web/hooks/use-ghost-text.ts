"use client";

import { useState, useCallback, useEffect, useRef, useMemo } from "react";
import { useDebounce } from "./use-debounce";
import type {
  ValidatedCandidate,
  UIMode,
  ModeSelectorResult,
} from "@/lib/autocomplete";
import type { WorldState } from "@/lib/world-model/types";

// =============================================================================
// TYPES
// =============================================================================

/**
 * Dismissal reasons for analytics tracking.
 */
export type GhostTextDismissalReason =
  | "typing" // User continued typing
  | "escape" // User pressed escape
  | "accepted" // User accepted the completion
  | "timeout" // Completion timed out
  | "error" // Request failed
  | "stale" // Response was stale
  | "manual"; // Programmatically dismissed

/**
 * Current state of ghost text display.
 */
export type GhostTextState = "hidden" | "loading" | "showing";

/**
 * Configuration options for the ghost text hook.
 */
export interface UseGhostTextConfig {
  /** Debounce delay in milliseconds before requesting completion. Default: 300 */
  debounceDelayMs: number;
  /** Maximum tokens for ghost text display. Default: 50 */
  maxTokens: number;
  /** Minimum confidence threshold for ghost text. Default: 0.75 */
  minConfidence: number;
  /** Request timeout in milliseconds. Default: 5000 */
  requestTimeoutMs: number;
  /** Maximum consecutive dismissals before blocking. Default: 3 */
  maxConsecutiveDismissals: number;
  /** Backoff multiplier for rate limiting. Default: 2 */
  backoffMultiplier: number;
  /** Maximum backoff time in milliseconds. Default: 5000 */
  maxBackoffMs: number;
  /** Whether ghost text is enabled. Default: true */
  enabled: boolean;
}

/**
 * Analytics data for ghost text interactions.
 */
export interface GhostTextAnalytics {
  /** Total number of completions shown */
  totalShown: number;
  /** Number of completions accepted */
  acceptances: number;
  /** Number of completions dismissed */
  dismissals: number;
  /** Dismissal counts by reason */
  dismissalsByReason: Record<GhostTextDismissalReason, number>;
  /** Average time to accept (ms) */
  avgTimeToAcceptMs: number;
  /** Current consecutive dismissals */
  consecutiveDismissals: number;
  /** Whether currently rate limited */
  isRateLimited: boolean;
}

/**
 * Internal state for tracking request lifecycle.
 */
interface RequestState {
  /** Unique request identifier */
  requestId: string;
  /** AbortController for cancellation */
  abortController: AbortController;
  /** Timestamp when request started */
  startedAt: number;
  /** Draft text at request time */
  capturedDraft: string;
}

/**
 * Return type for the ghost text hook.
 */
export interface UseGhostTextReturn {
  /** Current ghost text to display (empty string if none) */
  ghostText: string;
  /** Current display state */
  state: GhostTextState;
  /** Whether a completion is currently loading */
  isLoading: boolean;
  /** Current validated candidate if showing */
  candidate: ValidatedCandidate | null;
  /** Current UI mode from mode selector */
  uiMode: UIMode | null;
  /** Analytics data */
  analytics: GhostTextAnalytics;
  /** Error message if request failed */
  error: string | null;

  /** Accept the current ghost text completion */
  accept: () => string | null;
  /** Dismiss the current ghost text with a reason */
  dismiss: (reason: GhostTextDismissalReason) => void;
  /** Show the dropdown with alternative completions */
  showDropdown: () => void;
  /** Request a regeneration of the completion */
  regenerate: () => void;
  /** Reset the hook state */
  reset: () => void;
  /** Update the input text (triggers completion request after debounce) */
  updateInput: (text: string, cursorPosition: number) => void;
  /** Check if regeneration should be allowed */
  canRegenerate: () => boolean;
}

// =============================================================================
// DEFAULT CONFIGURATION
// =============================================================================

const DEFAULT_CONFIG: UseGhostTextConfig = {
  debounceDelayMs: 300,
  maxTokens: 50,
  minConfidence: 0.75,
  requestTimeoutMs: 5000,
  maxConsecutiveDismissals: 3,
  backoffMultiplier: 2,
  maxBackoffMs: 5000,
  enabled: true,
};

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Generate a unique request ID.
 */
function generateRequestId(): string {
  return `ghost-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Estimate token count for text (rough approximation: ~1.3 tokens per word).
 */
function estimateTokens(text: string): number {
  const words = text.split(/\s+/).filter((w) => w.length > 0);
  return Math.ceil(words.length * 1.3);
}

// =============================================================================
// HOOK IMPLEMENTATION
// =============================================================================

/**
 * React hook for managing ghost text autocomplete state.
 *
 * Provides debounced completion requests, request lifecycle management,
 * dismissal tracking, and rate limiting integration.
 *
 * @param worldState - Current world model state
 * @param fetchCompletion - Function to fetch completion from backend
 * @param config - Optional configuration overrides
 * @returns Ghost text state and control functions
 *
 * @example
 * ```tsx
 * const {
 *   ghostText,
 *   isLoading,
 *   accept,
 *   dismiss,
 *   updateInput,
 * } = useGhostText(worldState, fetchCompletion, { debounceDelayMs: 300 });
 *
 * // In your input handler:
 * const handleChange = (e) => {
 *   updateInput(e.target.value, e.target.selectionStart || 0);
 * };
 *
 * // Accept with Tab key:
 * const handleKeyDown = (e) => {
 *   if (e.key === 'Tab' && ghostText) {
 *     e.preventDefault();
 *     const completed = accept();
 *     if (completed) setValue(completed);
 *   }
 * };
 * ```
 */
export function useGhostText(
  worldState: WorldState | null,
  fetchCompletion: (
    state: WorldState,
    signal: AbortSignal,
  ) => Promise<ModeSelectorResult | null>,
  config?: Partial<UseGhostTextConfig>,
): UseGhostTextReturn {
  // Merge config with defaults
  const opts = useMemo(() => ({ ...DEFAULT_CONFIG, ...config }), [config]);

  // ==========================================================================
  // STATE
  // ==========================================================================

  // Ghost text display state
  const [ghostText, setGhostText] = useState("");
  const [displayState, setDisplayState] = useState<GhostTextState>("hidden");
  const [candidate, setCandidate] = useState<ValidatedCandidate | null>(null);
  const [uiMode, setUiMode] = useState<UIMode | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Input tracking
  const [inputText, setInputText] = useState("");
  const cursorPositionRef = useRef(0);
  const debouncedInputText = useDebounce(inputText, opts.debounceDelayMs);

  // Analytics state
  const [analytics, setAnalytics] = useState<GhostTextAnalytics>({
    totalShown: 0,
    acceptances: 0,
    dismissals: 0,
    dismissalsByReason: {
      typing: 0,
      escape: 0,
      accepted: 0,
      timeout: 0,
      error: 0,
      stale: 0,
      manual: 0,
    },
    avgTimeToAcceptMs: 0,
    consecutiveDismissals: 0,
    isRateLimited: false,
  });

  // Refs for mutable state
  const currentRequestRef = useRef<RequestState | null>(null);
  const showStartTimeRef = useRef<number>(0);
  const acceptTimesRef = useRef<number[]>([]);
  const lastDismissalTimeRef = useRef<number>(0);
  const currentBackoffMsRef = useRef<number>(0);
  const blockCountRef = useRef<number>(0);
  const dropdownCallbackRef = useRef<(() => void) | null>(null);

  // ==========================================================================
  // REQUEST LIFECYCLE MANAGEMENT
  // ==========================================================================

  /**
   * Cancel any in-flight request.
   */
  const cancelCurrentRequest = useCallback(() => {
    if (currentRequestRef.current) {
      currentRequestRef.current.abortController.abort();
      currentRequestRef.current = null;
    }
  }, []);

  /**
   * Check if a response is stale based on current input.
   */
  const isResponseStale = useCallback(
    (capturedDraft: string): boolean => {
      if (!worldState) return true;
      return worldState.activeComposition.draftText !== capturedDraft;
    },
    [worldState],
  );

  /**
   * Check if we should allow a new request based on rate limiting.
   */
  const shouldAllowRequest = useCallback((): boolean => {
    if (!opts.enabled) return false;

    // Check consecutive dismissal limit
    if (analytics.consecutiveDismissals >= opts.maxConsecutiveDismissals) {
      return false;
    }

    // Check backoff timing
    const timeSinceLastDismissal = Date.now() - lastDismissalTimeRef.current;
    if (timeSinceLastDismissal < currentBackoffMsRef.current) {
      return false;
    }

    return true;
  }, [
    opts.enabled,
    opts.maxConsecutiveDismissals,
    analytics.consecutiveDismissals,
  ]);

  // ==========================================================================
  // ANALYTICS TRACKING
  // ==========================================================================

  /**
   * Track a dismissal event and update analytics.
   */
  const trackDismissal = useCallback(
    (reason: GhostTextDismissalReason) => {
      setAnalytics((prev) => {
        const newDismissalsByReason = {
          ...prev.dismissalsByReason,
          [reason]: prev.dismissalsByReason[reason] + 1,
        };

        // Reset consecutive dismissals on acceptance
        let newConsecutiveDismissals = prev.consecutiveDismissals;
        let newIsRateLimited = prev.isRateLimited;

        if (reason === "accepted") {
          newConsecutiveDismissals = 0;
          newIsRateLimited = false;
          currentBackoffMsRef.current = 0;
        } else {
          newConsecutiveDismissals = prev.consecutiveDismissals + 1;

          // Check if we should activate rate limiting
          if (newConsecutiveDismissals >= opts.maxConsecutiveDismissals) {
            newIsRateLimited = true;
            blockCountRef.current += 1;
            currentBackoffMsRef.current = Math.min(
              opts.debounceDelayMs *
                Math.pow(opts.backoffMultiplier, blockCountRef.current),
              opts.maxBackoffMs,
            );
          }
        }

        lastDismissalTimeRef.current = Date.now();

        return {
          ...prev,
          dismissals: prev.dismissals + 1,
          dismissalsByReason: newDismissalsByReason,
          consecutiveDismissals: newConsecutiveDismissals,
          isRateLimited: newIsRateLimited,
        };
      });
    },
    [
      opts.maxConsecutiveDismissals,
      opts.debounceDelayMs,
      opts.backoffMultiplier,
      opts.maxBackoffMs,
    ],
  );

  /**
   * Track an acceptance and update average time.
   */
  const trackAcceptance = useCallback(() => {
    const timeToAccept = Date.now() - showStartTimeRef.current;
    acceptTimesRef.current.push(timeToAccept);

    // Keep only last 50 accept times for rolling average
    if (acceptTimesRef.current.length > 50) {
      acceptTimesRef.current = acceptTimesRef.current.slice(-50);
    }

    const avgTime =
      acceptTimesRef.current.reduce((a, b) => a + b, 0) /
      acceptTimesRef.current.length;

    setAnalytics((prev) => ({
      ...prev,
      acceptances: prev.acceptances + 1,
      avgTimeToAcceptMs: avgTime,
    }));
  }, []);

  // ==========================================================================
  // COMPLETION FETCHING
  // ==========================================================================

  /**
   * Fetch a completion for the current input.
   */
  const fetchCompletionInternal = useCallback(async () => {
    // Guard: no world state
    if (!worldState) {
      setDisplayState("hidden");
      return;
    }

    // Guard: rate limiting
    if (!shouldAllowRequest()) {
      return;
    }

    // Cancel any existing request
    cancelCurrentRequest();

    // Create new request state
    const requestId = generateRequestId();
    const abortController = new AbortController();
    const capturedDraft = worldState.activeComposition.draftText;

    currentRequestRef.current = {
      requestId,
      abortController,
      startedAt: Date.now(),
      capturedDraft,
    };

    setDisplayState("loading");
    setError(null);

    // Set up timeout
    const timeoutId = setTimeout(() => {
      if (currentRequestRef.current?.requestId === requestId) {
        abortController.abort();
        trackDismissal("timeout");
        setError("Request timed out");
        setDisplayState("hidden");
      }
    }, opts.requestTimeoutMs);

    try {
      const result = await fetchCompletion(worldState, abortController.signal);

      // Clear timeout
      clearTimeout(timeoutId);

      // Check if request was cancelled or response is stale
      if (
        currentRequestRef.current?.requestId !== requestId ||
        isResponseStale(capturedDraft)
      ) {
        trackDismissal("stale");
        return;
      }

      // Handle result
      if (!result || result.mode.mode === "none") {
        setGhostText("");
        setCandidate(null);
        setUiMode(result?.mode ?? null);
        setDisplayState("hidden");
        return;
      }

      setUiMode(result.mode);

      if (result.mode.mode === "ghost_text") {
        const ghostCandidate = result.mode.candidate;
        const text = ghostCandidate.original.text;

        // Validate against config
        const tokens = estimateTokens(text);
        const confidence = ghostCandidate._validated.confidence;

        if (tokens <= opts.maxTokens && confidence >= opts.minConfidence) {
          setGhostText(text);
          setCandidate(ghostCandidate);
          setDisplayState("showing");
          showStartTimeRef.current = Date.now();

          setAnalytics((prev) => ({
            ...prev,
            totalShown: prev.totalShown + 1,
          }));
        } else {
          setGhostText("");
          setCandidate(null);
          setDisplayState("hidden");
        }
      } else {
        // Mode is dropdown or nudge - store but don't show ghost text
        setGhostText("");
        setCandidate(null);
        setDisplayState("hidden");
      }
    } catch (err) {
      // Clear timeout
      clearTimeout(timeoutId);

      // Ignore abort errors
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }

      const errorMessage =
        err instanceof Error ? err.message : "Completion request failed";
      setError(errorMessage);
      setDisplayState("hidden");
      trackDismissal("error");
    } finally {
      // Clean up request ref if this is still the current request
      if (currentRequestRef.current?.requestId === requestId) {
        currentRequestRef.current = null;
      }
    }
  }, [
    worldState,
    shouldAllowRequest,
    cancelCurrentRequest,
    fetchCompletion,
    isResponseStale,
    opts.requestTimeoutMs,
    opts.maxTokens,
    opts.minConfidence,
    trackDismissal,
  ]);

  // ==========================================================================
  // EFFECT: TRIGGER FETCH ON DEBOUNCED INPUT CHANGE
  // ==========================================================================

  useEffect(() => {
    // Only fetch if enabled and input has changed
    if (opts.enabled && debouncedInputText.length > 0) {
      fetchCompletionInternal();
    } else {
      setGhostText("");
      setCandidate(null);
      setDisplayState("hidden");
    }

    // Cleanup on unmount or input change
    return () => {
      cancelCurrentRequest();
    };
  }, [
    debouncedInputText,
    opts.enabled,
    fetchCompletionInternal,
    cancelCurrentRequest,
  ]);

  // ==========================================================================
  // PUBLIC API
  // ==========================================================================

  /**
   * Accept the current ghost text completion.
   * Returns the full text (original + completion) or null if nothing to accept.
   */
  const accept = useCallback((): string | null => {
    if (!ghostText || displayState !== "showing") {
      return null;
    }

    // Get the original text and append ghost text
    const originalText = worldState?.activeComposition.draftText ?? "";
    const completedText = originalText + ghostText;

    // Track acceptance
    trackAcceptance();
    trackDismissal("accepted");

    // Reset display
    setGhostText("");
    setCandidate(null);
    setDisplayState("hidden");

    return completedText;
  }, [ghostText, displayState, worldState, trackAcceptance, trackDismissal]);

  /**
   * Dismiss the current ghost text with a reason.
   */
  const dismiss = useCallback(
    (reason: GhostTextDismissalReason) => {
      if (displayState === "hidden") return;

      cancelCurrentRequest();
      trackDismissal(reason);

      setGhostText("");
      setCandidate(null);
      setDisplayState("hidden");
    },
    [displayState, cancelCurrentRequest, trackDismissal],
  );

  /**
   * Show the dropdown with alternative completions.
   */
  const showDropdown = useCallback(() => {
    if (dropdownCallbackRef.current) {
      dropdownCallbackRef.current();
    }
    dismiss("manual");
  }, [dismiss]);

  /**
   * Request a regeneration of the completion.
   */
  const regenerate = useCallback(() => {
    if (!shouldAllowRequest()) {
      return;
    }

    cancelCurrentRequest();
    setGhostText("");
    setCandidate(null);

    // Trigger new fetch
    fetchCompletionInternal();
  }, [shouldAllowRequest, cancelCurrentRequest, fetchCompletionInternal]);

  /**
   * Reset the hook state completely.
   */
  const reset = useCallback(() => {
    cancelCurrentRequest();

    setGhostText("");
    setCandidate(null);
    setUiMode(null);
    setDisplayState("hidden");
    setError(null);

    // Reset rate limiting
    currentBackoffMsRef.current = 0;
    blockCountRef.current = 0;
    lastDismissalTimeRef.current = 0;

    setAnalytics({
      totalShown: 0,
      acceptances: 0,
      dismissals: 0,
      dismissalsByReason: {
        typing: 0,
        escape: 0,
        accepted: 0,
        timeout: 0,
        error: 0,
        stale: 0,
        manual: 0,
      },
      avgTimeToAcceptMs: 0,
      consecutiveDismissals: 0,
      isRateLimited: false,
    });
  }, [cancelCurrentRequest]);

  /**
   * Update the input text (triggers completion request after debounce).
   */
  const updateInput = useCallback(
    (text: string, cursor: number) => {
      // If user is typing while ghost text is showing, dismiss with 'typing' reason
      if (displayState === "showing" && text !== inputText) {
        trackDismissal("typing");
        cancelCurrentRequest();
        setGhostText("");
        setCandidate(null);
        setDisplayState("hidden");
      }

      setInputText(text);
      cursorPositionRef.current = cursor;
    },
    [displayState, inputText, trackDismissal, cancelCurrentRequest],
  );

  /**
   * Check if regeneration should be allowed.
   */
  const canRegenerate = useCallback((): boolean => {
    return shouldAllowRequest();
  }, [shouldAllowRequest]);

  // ==========================================================================
  // RETURN
  // ==========================================================================

  return {
    ghostText,
    state: displayState,
    isLoading: displayState === "loading",
    candidate,
    uiMode,
    analytics,
    error,

    accept,
    dismiss,
    showDropdown,
    regenerate,
    reset,
    updateInput,
    canRegenerate,
  };
}

/**
 * Lightweight version of the hook for simpler use cases.
 * Does not include world model integration or full analytics.
 */
export function useSimpleGhostText(
  fetchCompletion: (
    text: string,
    signal: AbortSignal,
  ) => Promise<string | null>,
  config?: Partial<Pick<UseGhostTextConfig, "debounceDelayMs" | "enabled">>,
): {
  ghostText: string;
  isLoading: boolean;
  accept: () => string | null;
  dismiss: () => void;
  updateInput: (text: string) => void;
} {
  const opts = useMemo(
    () => ({
      debounceDelayMs: config?.debounceDelayMs ?? 300,
      enabled: config?.enabled ?? true,
    }),
    [config],
  );

  const [ghostText, setGhostText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [inputText, setInputText] = useState("");
  const debouncedInput = useDebounce(inputText, opts.debounceDelayMs);

  const abortControllerRef = useRef<AbortController | null>(null);
  const capturedTextRef = useRef("");

  useEffect(() => {
    if (!opts.enabled || debouncedInput.length === 0) {
      setGhostText("");
      setIsLoading(false);
      return;
    }

    // Cancel previous request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    const abortController = new AbortController();
    abortControllerRef.current = abortController;
    capturedTextRef.current = debouncedInput;

    setIsLoading(true);

    fetchCompletion(debouncedInput, abortController.signal)
      .then((result) => {
        if (
          !abortController.signal.aborted &&
          capturedTextRef.current === debouncedInput
        ) {
          setGhostText(result ?? "");
          setIsLoading(false);
        }
      })
      .catch((err) => {
        if (err instanceof Error && err.name !== "AbortError") {
          setIsLoading(false);
        }
      });

    return () => {
      abortController.abort();
    };
  }, [debouncedInput, opts.enabled, fetchCompletion]);

  const accept = useCallback((): string | null => {
    if (!ghostText) return null;
    const result = inputText + ghostText;
    setGhostText("");
    return result;
  }, [ghostText, inputText]);

  const dismiss = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    setGhostText("");
    setIsLoading(false);
  }, []);

  const updateInput = useCallback((text: string) => {
    setInputText(text);
    if (text !== capturedTextRef.current) {
      setGhostText("");
    }
  }, []);

  return {
    ghostText,
    isLoading,
    accept,
    dismiss,
    updateInput,
  };
}
