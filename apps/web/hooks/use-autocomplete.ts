"use client";

import { useState, useCallback, useEffect, useRef, useMemo } from "react";
import { useDebounce } from "./use-debounce";
import { useGhostText, type UseGhostTextConfig } from "./use-ghost-text";
import { useNudgeFatigue, type NudgeActionType } from "./use-nudge-fatigue";
import { useWorldModel } from "./use-world-model";
import type { WorldState } from "@/lib/world-model/types";
import type {
  ValidatedCandidate,
  ModeSelectorResult,
  NudgeMode,
  UIMode,
  TelemetryEvent,
  AutocompleteTelemetryEvent,
} from "@/lib/autocomplete";
import {
  autocompleteTelemetry,
  autocompleteAnalytics,
  learningEngine,
  createCompletionFeedback,
  computeModificationPercentage,
  determineModificationType,
} from "@/lib/autocomplete";
import type { ValidationResult } from "@/lib/autocomplete";

// =============================================================================
// TYPES
// =============================================================================

/**
 * Configuration options for the autocomplete hook.
 */
export interface UseAutocompleteOptions {
  /** Thread identifier for the current conversation */
  threadId: string;
  /** Channel/platform being used (e.g., 'email', 'slack') */
  channel: string;
  /** IDs of message recipients */
  recipientIds?: string[];
  /** Whether autocomplete is enabled */
  enabled?: boolean;
  /** Callback for telemetry events */
  onTelemetry?: (event: TelemetryEvent | AutocompleteTelemetryEvent) => void;
  /** User ID for personalized learning */
  userId?: string;
  /** Ghost text configuration overrides */
  ghostTextConfig?: Partial<UseGhostTextConfig>;
  /** Debounce delay for draft updates (ms) */
  debounceDelayMs?: number;
  /** Request timeout (ms) */
  requestTimeoutMs?: number;
}

/**
 * Outcome preview data for the pre-send confirmation.
 */
export interface OutcomePreviewData {
  /** Current world state */
  worldState: WorldState | null;
  /** Validation result */
  validationResult: ValidationResult | null;
  /** Best candidate for sending */
  candidate: ValidatedCandidate | null;
  /** Number of interactions with recipients */
  recipientInteractionCount: number;
}

/**
 * Complete return type for the autocomplete hook.
 */
export interface UseAutocompleteResult {
  // State
  /** Whether a request is in progress */
  isLoading: boolean;
  /** Whether autocomplete is currently enabled */
  isEnabled: boolean;
  /** Any error that occurred */
  error: string | null;

  // Ghost text
  /** Current ghost text to display (empty string if none) */
  ghostText: string | null;
  /** Current ghost text candidate with metadata */
  ghostTextCandidate: ValidatedCandidate | null;
  /** Accept the current ghost text completion */
  acceptGhostText: () => string | null;
  /** Dismiss the current ghost text */
  dismissGhostText: () => void;

  // Dropdown
  /** Whether to show the dropdown */
  showDropdown: boolean;
  /** Candidates to display in dropdown */
  dropdownCandidates: ValidatedCandidate[];
  /** Select a candidate from the dropdown */
  selectCandidate: (candidate: ValidatedCandidate) => void;
  /** Close the dropdown */
  closeDropdown: () => void;

  // Nudge
  /** Current nudge to display (null if none) */
  nudge: NudgeMode | null;
  /** Dismiss the current nudge */
  dismissNudge: () => void;
  /** Handle nudge action */
  handleNudgeAction: (action: NudgeActionType) => void;

  // Outcome preview
  /** Whether to show the outcome preview */
  showOutcomePreview: boolean;
  /** Data for the outcome preview */
  outcomePreviewData: OutcomePreviewData | null;
  /** Toggle the outcome preview visibility */
  toggleOutcomePreview: () => void;
  /** Close the outcome preview */
  closeOutcomePreview: () => void;

  // Input handling
  /** Update the draft text and trigger completion */
  updateDraft: (text: string, cursorPosition: number) => void;
  /** Handle keyboard events for autocomplete interactions */
  handleKeyDown: (event: KeyboardEvent) => boolean;

  // Feedback
  /** Report that a candidate was accepted */
  reportAccepted: (
    candidateId: string,
    modified: boolean,
    finalText?: string,
  ) => void;
  /** Report that a candidate was rejected */
  reportRejected: (candidateId: string, reason: string) => void;

  // Advanced
  /** Force regeneration of suggestions */
  regenerate: () => void;
  /** Reset all autocomplete state */
  reset: () => void;
  /** Get current world state */
  worldState: WorldState | null;
  /** Get current UI mode */
  uiMode: UIMode | null;
  /** Get current validation result */
  validationResult: ValidationResult | null;
}

/**
 * Internal state for tracking the autocomplete lifecycle.
 */
interface AutocompleteState {
  worldState: WorldState | null;
  validationResult: ValidationResult | null;
  uiMode: UIMode | null;
  modeSelectorResult: ModeSelectorResult | null;
  dropdownCandidates: ValidatedCandidate[];
  showDropdown: boolean;
  nudge: NudgeMode | null;
  showOutcomePreview: boolean;
  lastCandidateId: string | null;
  lastAcceptedText: string | null;
}

// =============================================================================
// DEFAULT CONFIGURATION
// =============================================================================

const DEFAULT_OPTIONS: Required<
  Omit<UseAutocompleteOptions, "onTelemetry" | "ghostTextConfig">
> & {
  onTelemetry: undefined;
  ghostTextConfig: undefined;
} = {
  threadId: "",
  channel: "",
  recipientIds: [],
  enabled: true,
  onTelemetry: undefined,
  userId: "default",
  ghostTextConfig: undefined,
  debounceDelayMs: 300,
  requestTimeoutMs: 5000,
};

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Create initial autocomplete state.
 */
function createInitialState(): AutocompleteState {
  return {
    worldState: null,
    validationResult: null,
    uiMode: null,
    modeSelectorResult: null,
    dropdownCandidates: [],
    showDropdown: false,
    nudge: null,
    showOutcomePreview: false,
    lastCandidateId: null,
    lastAcceptedText: null,
  };
}

// =============================================================================
// MAIN HOOK
// =============================================================================

/**
 * Main orchestration hook for the autocomplete system.
 *
 * Integrates:
 * - World model state access
 * - Ghost text display
 * - Dropdown display
 * - Nudge display with fatigue management
 * - Outcome preview
 * - Telemetry logging
 * - Analytics tracking
 * - Learning feedback
 *
 * @param options - Configuration options
 * @returns Complete autocomplete interface
 *
 * @example
 * ```tsx
 * const {
 *   ghostText,
 *   acceptGhostText,
 *   updateDraft,
 *   handleKeyDown,
 * } = useAutocomplete({
 *   threadId: conversation.id,
 *   channel: conversation.channel,
 *   recipientIds: conversation.recipientIds,
 * });
 *
 * // In your compose component:
 * <textarea
 *   value={draft}
 *   onChange={(e) => {
 *     setDraft(e.target.value);
 *     updateDraft(e.target.value, e.target.selectionStart ?? 0);
 *   }}
 *   onKeyDown={(e) => {
 *     if (handleKeyDown(e.nativeEvent)) {
 *       e.preventDefault();
 *     }
 *   }}
 * />
 * {ghostText && <GhostTextOverlay text={ghostText} />}
 * ```
 */
export function useAutocomplete(
  options: UseAutocompleteOptions,
): UseAutocompleteResult {
  // Merge options with defaults
  const opts = useMemo(
    () => ({
      ...DEFAULT_OPTIONS,
      ...options,
    }),
    [options],
  );

  // ==========================================================================
  // STATE
  // ==========================================================================

  const [state, setState] = useState<AutocompleteState>(createInitialState);
  // Note: We keep setDraftText for potential local state needs, but the primary
  // draft state is managed by worldModel. Using underscore prefix to indicate
  // the read side is intentionally unused.
  const [_draftText, setDraftText] = useState("");
  const [, setCursorPosition] = useState(0);
  const [error, setError] = useState<string | null>(null);

  // The debounce is handled internally by useGhostText, no need for an additional
  // debounce here that discards its value.

  // Refs for tracking
  const abortControllerRef = useRef<AbortController | null>(null);
  const shownTimestampRef = useRef<number>(0);
  const lastModeSelectorResultRef = useRef<ModeSelectorResult | null>(null);

  // ==========================================================================
  // NUDGE FATIGUE HOOK
  // ==========================================================================

  const nudgeFatigue = useNudgeFatigue();

  // ==========================================================================
  // WORLD MODEL HOOK
  // ==========================================================================

  // Get worldState from the world model hook - this ensures ghost text and
  // other features have access to the current composition context
  const worldModel = useWorldModel({
    userId: opts.userId,
    threadId: opts.threadId,
    channel: opts.channel as
      | "email"
      | "slack"
      | "discord"
      | "whatsapp"
      | "imessage"
      | "matrix"
      | undefined,
  });

  // Sync worldState with local state for components that need it
  useEffect(() => {
    if (worldModel.worldState) {
      setState((prev) => ({
        ...prev,
        worldState: worldModel.worldState,
      }));
    }
  }, [worldModel.worldState]);

  // Use the worldModel's worldState for ghost text and other features
  const currentWorldState = worldModel.worldState ?? state.worldState;

  // ==========================================================================
  // COMPLETION FETCHER
  // ==========================================================================

  /**
   * Fetch completion from the backend.
   * This is a placeholder - actual implementation would call your API.
   */
  const fetchCompletion = useCallback(
    async (
      worldState: WorldState,
      signal: AbortSignal,
    ): Promise<ModeSelectorResult | null> => {
      try {
        // In production, this would call your autocomplete API
        // For now, return a mock result or integrate with your existing endpoint
        const response = await fetch("/api/autocomplete/complete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            worldState,
            threadId: opts.threadId,
            channel: opts.channel,
            recipientIds: opts.recipientIds,
          }),
          signal,
        });

        if (!response.ok) {
          if (response.status === 429) {
            throw new Error("Rate limited");
          }
          throw new Error("Completion request failed");
        }

        const data = await response.json();
        return data.result as ModeSelectorResult;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          return null;
        }
        throw err;
      }
    },
    [opts.threadId, opts.channel, opts.recipientIds],
  );

  // ==========================================================================
  // GHOST TEXT HOOK
  // ==========================================================================

  const ghostTextHook = useGhostText(currentWorldState, fetchCompletion, {
    enabled: opts.enabled,
    debounceDelayMs: opts.debounceDelayMs,
    requestTimeoutMs: opts.requestTimeoutMs,
    ...opts.ghostTextConfig,
  });

  // ==========================================================================
  // TELEMETRY
  // ==========================================================================

  /**
   * Log telemetry event to external callback.
   */
  useEffect(() => {
    // Set up telemetry forwarding if callback provided
    if (opts.onTelemetry) {
      // This is used implicitly by the analytics and telemetry modules
      // when they emit events that need to be forwarded externally
    }
  }, [opts.onTelemetry]);

  // ==========================================================================
  // MODE SELECTION RESULT HANDLING
  // ==========================================================================

  /**
   * Process mode selector result from the API response.
   * This is called when the fetchCompletion returns a result.
   */
  useEffect(() => {
    const result = lastModeSelectorResultRef.current;
    if (!result) return;

    // Log telemetry for mode selection
    autocompleteTelemetry.logModeSelectionWithDiagnostics(
      result.mode,
      result.diagnostics,
    );

    // Update state based on mode
    setState((prev) => {
      const newState: AutocompleteState = {
        ...prev,
        uiMode: result.mode,
        modeSelectorResult: result,
      };

      switch (result.mode.mode) {
        case "ghost_text":
          newState.showDropdown = false;
          newState.dropdownCandidates = [];
          newState.nudge = null;
          newState.lastCandidateId = result.mode.candidate.candidateId;
          break;

        case "dropdown":
          newState.showDropdown = true;
          newState.dropdownCandidates = result.mode.candidates;
          newState.nudge = null;
          if (result.mode.candidates.length > 0) {
            newState.lastCandidateId = result.mode.candidates[0].candidateId;
          }
          break;

        case "nudge": {
          const canShow = nudgeFatigue.canShowNudge(
            opts.threadId,
            result.mode.variant,
          );
          if (canShow) {
            newState.nudge = result.mode;
            nudgeFatigue.trackNudgeShown(opts.threadId, result.mode.variant);
          } else {
            newState.nudge = null;
          }
          newState.showDropdown = false;
          newState.dropdownCandidates = [];
          break;
        }

        case "none":
          newState.showDropdown = false;
          newState.dropdownCandidates = [];
          newState.nudge = null;
          break;
      }

      return newState;
    });

    // Track shown event for analytics
    if (result.mode.mode === "ghost_text" || result.mode.mode === "dropdown") {
      const candidate =
        result.mode.mode === "ghost_text"
          ? result.mode.candidate
          : result.mode.candidates[0];

      if (candidate) {
        shownTimestampRef.current = Date.now();
        autocompleteAnalytics.recordSuggestionShown(
          candidate,
          result.mode,
          opts.channel.toUpperCase() as Parameters<
            typeof autocompleteAnalytics.recordSuggestionShown
          >[2],
          autocompleteTelemetry.getSessionId(),
        );
      }
    }
  }, [nudgeFatigue, opts.threadId, opts.channel]);

  // ==========================================================================
  // DRAFT UPDATE HANDLING
  // ==========================================================================

  /**
   * Update draft text and trigger completion request.
   */
  const updateDraft = useCallback(
    (text: string, cursor: number) => {
      // Keep local state in sync for any components that need it
      setDraftText(text);
      setCursorPosition(cursor);

      // Update world model's composition context (triggers state updates)
      worldModel.setDraftText(text, cursor);

      // Update ghost text hook
      ghostTextHook.updateInput(text, cursor);
    },
    [ghostTextHook, worldModel],
  );

  // ==========================================================================
  // KEYBOARD HANDLING
  // ==========================================================================

  /**
   * Handle keyboard events for autocomplete interactions.
   * Returns true if the event was handled and should be prevented.
   */
  const handleKeyDown = useCallback(
    (event: KeyboardEvent): boolean => {
      // Handle Tab to accept ghost text
      if (event.key === "Tab" && ghostTextHook.ghostText) {
        const result = ghostTextHook.accept();
        if (result) {
          // Track acceptance
          if (state.lastCandidateId && ghostTextHook.candidate) {
            autocompleteAnalytics.recordSuggestionAccepted(
              state.lastCandidateId,
              ghostTextHook.candidate.candidateHash,
              false,
            );

            // Send feedback to learning engine
            learningEngine.processFeedback(
              createCompletionFeedback({
                candidateId: state.lastCandidateId,
                accepted: true,
                mode: "ghost_text",
                channel: opts.channel,
                recipientId: opts.recipientIds?.[0],
                completionConfidence:
                  ghostTextHook.candidate._validated.confidence,
                completionLength: ghostTextHook.ghostText.length,
                displayDurationMs: Date.now() - shownTimestampRef.current,
                userId: opts.userId,
              }),
            );
          }
          return true;
        }
      }

      // Handle Escape to dismiss
      if (event.key === "Escape") {
        if (ghostTextHook.ghostText) {
          ghostTextHook.dismiss("escape");
          if (state.lastCandidateId && ghostTextHook.candidate) {
            autocompleteAnalytics.recordSuggestionRejected(
              state.lastCandidateId,
              ghostTextHook.candidate.candidateHash,
              "escaped",
            );
          }
          return true;
        }
        if (state.showDropdown) {
          setState((prev) => ({ ...prev, showDropdown: false }));
          return true;
        }
        if (state.nudge) {
          nudgeFatigue.trackNudgeDismissed(
            opts.threadId,
            state.nudge.variant,
            "user_dismissed",
          );
          setState((prev) => ({ ...prev, nudge: null }));
          return true;
        }
      }

      // Handle arrow keys for dropdown navigation
      if (
        state.showDropdown &&
        (event.key === "ArrowDown" || event.key === "ArrowUp")
      ) {
        // Dropdown navigation would be handled by the dropdown component
        return true;
      }

      // Handle Enter to select dropdown item
      if (state.showDropdown && event.key === "Enter" && !event.shiftKey) {
        // Dropdown selection would be handled by the dropdown component
        return false;
      }

      return false;
    },
    [
      ghostTextHook,
      state.showDropdown,
      state.nudge,
      state.lastCandidateId,
      nudgeFatigue,
      opts.threadId,
      opts.channel,
      opts.recipientIds,
      opts.userId,
    ],
  );

  // ==========================================================================
  // GHOST TEXT ACTIONS
  // ==========================================================================

  const acceptGhostText = useCallback((): string | null => {
    const result = ghostTextHook.accept();
    if (result && state.lastCandidateId && ghostTextHook.candidate) {
      // Track acceptance
      autocompleteAnalytics.recordSuggestionAccepted(
        state.lastCandidateId,
        ghostTextHook.candidate.candidateHash,
        false,
      );

      // Update state with accepted text for modification tracking
      setState((prev) => ({
        ...prev,
        lastAcceptedText: ghostTextHook.ghostText,
      }));

      // Send feedback to learning engine
      learningEngine.processFeedback(
        createCompletionFeedback({
          candidateId: state.lastCandidateId,
          accepted: true,
          mode: "ghost_text",
          channel: opts.channel,
          recipientId: opts.recipientIds?.[0],
          completionConfidence: ghostTextHook.candidate._validated.confidence,
          completionLength: ghostTextHook.ghostText.length,
          displayDurationMs: Date.now() - shownTimestampRef.current,
          userId: opts.userId,
        }),
      );
    }
    return result;
  }, [
    ghostTextHook,
    state.lastCandidateId,
    opts.channel,
    opts.recipientIds,
    opts.userId,
  ]);

  const dismissGhostText = useCallback(() => {
    ghostTextHook.dismiss("manual");
    if (state.lastCandidateId && ghostTextHook.candidate) {
      autocompleteAnalytics.recordSuggestionRejected(
        state.lastCandidateId,
        ghostTextHook.candidate.candidateHash,
        "explicit_dismiss",
      );

      learningEngine.processFeedback(
        createCompletionFeedback({
          candidateId: state.lastCandidateId,
          accepted: false,
          mode: "ghost_text",
          channel: opts.channel,
          recipientId: opts.recipientIds?.[0],
          completionConfidence: ghostTextHook.candidate._validated.confidence,
          displayDurationMs: Date.now() - shownTimestampRef.current,
          userId: opts.userId,
        }),
      );
    }
  }, [
    ghostTextHook,
    state.lastCandidateId,
    opts.channel,
    opts.recipientIds,
    opts.userId,
  ]);

  // ==========================================================================
  // DROPDOWN ACTIONS
  // ==========================================================================

  const selectCandidate = useCallback(
    (candidate: ValidatedCandidate) => {
      // Track acceptance
      autocompleteAnalytics.recordSuggestionAccepted(
        candidate.candidateId,
        candidate.candidateHash,
        false,
      );

      // Close dropdown
      setState((prev) => ({
        ...prev,
        showDropdown: false,
        lastAcceptedText: candidate.original.text,
      }));

      // Send feedback to learning engine
      learningEngine.processFeedback(
        createCompletionFeedback({
          candidateId: candidate.candidateId,
          accepted: true,
          mode: "dropdown",
          channel: opts.channel,
          recipientId: opts.recipientIds?.[0],
          completionConfidence: candidate._validated.confidence,
          completionLength: candidate.original.text.length,
          displayDurationMs: Date.now() - shownTimestampRef.current,
          userId: opts.userId,
        }),
      );
    },
    [opts.channel, opts.recipientIds, opts.userId],
  );

  const closeDropdown = useCallback(() => {
    setState((prev) => ({ ...prev, showDropdown: false }));

    // Track rejection for first candidate
    if (state.dropdownCandidates.length > 0) {
      const firstCandidate = state.dropdownCandidates[0];
      autocompleteAnalytics.recordSuggestionRejected(
        firstCandidate.candidateId,
        firstCandidate.candidateHash,
        "explicit_dismiss",
      );
    }
  }, [state.dropdownCandidates]);

  // ==========================================================================
  // CANDIDATE MAP FOR O(1) LOOKUPS
  // ==========================================================================

  /**
   * Map of candidate ID to candidate for O(1) lookups in feedback reporting.
   * Avoids O(n) Array.find() operations on each feedback call.
   */
  const candidateMap = useMemo(() => {
    const map = new Map<string, ValidatedCandidate>();
    for (const candidate of state.dropdownCandidates) {
      map.set(candidate.candidateId, candidate);
    }
    return map;
  }, [state.dropdownCandidates]);

  // ==========================================================================
  // NUDGE ACTIONS
  // ==========================================================================

  const dismissNudge = useCallback(() => {
    if (state.nudge) {
      nudgeFatigue.trackNudgeDismissed(
        opts.threadId,
        state.nudge.variant,
        "user_dismissed",
      );
      setState((prev) => ({ ...prev, nudge: null }));
    }
  }, [state.nudge, nudgeFatigue, opts.threadId]);

  const handleNudgeAction = useCallback(
    (action: NudgeActionType) => {
      if (state.nudge) {
        nudgeFatigue.trackNudgeActioned(
          opts.threadId,
          state.nudge.variant,
          action,
        );
        setState((prev) => ({ ...prev, nudge: null }));
      }
    },
    [state.nudge, nudgeFatigue, opts.threadId],
  );

  // ==========================================================================
  // OUTCOME PREVIEW
  // ==========================================================================

  const toggleOutcomePreview = useCallback(() => {
    setState((prev) => ({
      ...prev,
      showOutcomePreview: !prev.showOutcomePreview,
    }));
  }, []);

  const closeOutcomePreview = useCallback(() => {
    setState((prev) => ({ ...prev, showOutcomePreview: false }));
  }, []);

  const outcomePreviewData = useMemo((): OutcomePreviewData | null => {
    if (!state.showOutcomePreview || !state.worldState) {
      return null;
    }

    const candidate = state.validationResult?.validatedCandidates[0] ?? null;

    // Calculate recipient interaction count from world state
    let recipientInteractionCount = 0;
    if (state.worldState.recipients) {
      for (const recipient of state.worldState.recipients.values()) {
        if (recipient.relationship.familiarity !== "new") {
          recipientInteractionCount += 1;
        }
      }
    }

    return {
      worldState: state.worldState,
      validationResult: state.validationResult,
      candidate,
      recipientInteractionCount,
    };
  }, [state.showOutcomePreview, state.worldState, state.validationResult]);

  // ==========================================================================
  // FEEDBACK REPORTING
  // ==========================================================================

  const reportAccepted = useCallback(
    (candidateId: string, modified: boolean, finalText?: string) => {
      // O(1) lookup using candidateMap instead of O(n) Array.find()
      const candidate =
        candidateMap.get(candidateId) || ghostTextHook.candidate;

      if (!candidate) return;

      // Track modification if applicable
      if (modified && finalText && state.lastAcceptedText) {
        const modificationPercentage = computeModificationPercentage(
          state.lastAcceptedText,
          finalText,
        );
        const modificationType = determineModificationType(
          state.lastAcceptedText,
          finalText,
        );

        autocompleteAnalytics.recordSuggestionModified(
          candidateId,
          candidate.candidateHash,
          modificationPercentage,
          modificationType,
        );
      }

      learningEngine.processFeedback(
        createCompletionFeedback({
          candidateId,
          accepted: true,
          modifiedAfterAccept: modified,
          finalText,
          mode: state.uiMode?.mode === "ghost_text" ? "ghost_text" : "dropdown",
          channel: opts.channel,
          recipientId: opts.recipientIds?.[0],
          completionConfidence: candidate._validated.confidence,
          completionLength: candidate.original.text.length,
          userId: opts.userId,
        }),
      );
    },
    [
      candidateMap,
      state.lastAcceptedText,
      state.uiMode,
      ghostTextHook.candidate,
      opts.channel,
      opts.recipientIds,
      opts.userId,
    ],
  );

  const reportRejected = useCallback(
    (candidateId: string, reason: string) => {
      // O(1) lookup using candidateMap instead of O(n) Array.find()
      const candidate =
        candidateMap.get(candidateId) || ghostTextHook.candidate;

      if (!candidate) return;

      autocompleteAnalytics.recordSuggestionRejected(
        candidateId,
        candidate.candidateHash,
        "explicit_dismiss",
      );

      learningEngine.processFeedback(
        createCompletionFeedback({
          candidateId,
          accepted: false,
          mode: state.uiMode?.mode === "ghost_text" ? "ghost_text" : "dropdown",
          channel: opts.channel,
          recipientId: opts.recipientIds?.[0],
          completionConfidence: candidate._validated.confidence,
          userId: opts.userId,
        }),
      );
    },
    [
      candidateMap,
      state.uiMode,
      ghostTextHook.candidate,
      opts.channel,
      opts.recipientIds,
      opts.userId,
    ],
  );

  // ==========================================================================
  // REGENERATION AND RESET
  // ==========================================================================

  const regenerate = useCallback(() => {
    ghostTextHook.regenerate();
  }, [ghostTextHook]);

  const reset = useCallback(() => {
    ghostTextHook.reset();
    setState(createInitialState());
    setDraftText("");
    setCursorPosition(0);
    setError(null);
    shownTimestampRef.current = 0;
    lastModeSelectorResultRef.current = null;
  }, [ghostTextHook]);

  // ==========================================================================
  // EFFECT: SYNC GHOST TEXT STATE
  // ==========================================================================

  useEffect(() => {
    // When ghost text hook updates, sync with our state
    if (ghostTextHook.uiMode) {
      setState((prev) => ({
        ...prev,
        uiMode: ghostTextHook.uiMode,
      }));
    }

    // Sync error state
    if (ghostTextHook.error) {
      setError(ghostTextHook.error);
    }
  }, [ghostTextHook.uiMode, ghostTextHook.error]);

  // ==========================================================================
  // EFFECT: CLEANUP ON UNMOUNT
  // ==========================================================================

  useEffect(() => {
    return () => {
      // Cancel any pending requests
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  // ==========================================================================
  // RETURN
  // ==========================================================================

  return {
    // State
    isLoading: ghostTextHook.isLoading,
    isEnabled: opts.enabled,
    error,

    // Ghost text
    ghostText: ghostTextHook.ghostText || null,
    ghostTextCandidate: ghostTextHook.candidate,
    acceptGhostText,
    dismissGhostText,

    // Dropdown
    showDropdown: state.showDropdown,
    dropdownCandidates: state.dropdownCandidates,
    selectCandidate,
    closeDropdown,

    // Nudge
    nudge: state.nudge,
    dismissNudge,
    handleNudgeAction,

    // Outcome preview
    showOutcomePreview: state.showOutcomePreview,
    outcomePreviewData,
    toggleOutcomePreview,
    closeOutcomePreview,

    // Input handling
    updateDraft,
    handleKeyDown,

    // Feedback
    reportAccepted,
    reportRejected,

    // Advanced
    regenerate,
    reset,
    worldState: state.worldState,
    uiMode: state.uiMode,
    validationResult: state.validationResult,
  };
}

// =============================================================================
// SIMPLIFIED HOOK FOR BASIC USE CASES
// =============================================================================

/**
 * Simplified autocomplete hook for basic use cases.
 * Provides only ghost text functionality without the full orchestration.
 */
export function useSimpleAutocomplete(options: {
  enabled?: boolean;
  debounceDelayMs?: number;
}) {
  const [inputText, setInputText] = useState("");
  const [ghostText, setGhostText] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const debouncedInput = useDebounce(inputText, options.debounceDelayMs ?? 300);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!options.enabled || !debouncedInput) {
      setGhostText("");
      setIsLoading(false);
      return;
    }

    // Cancel previous request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsLoading(true);

    fetch("/api/autocomplete/simple", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: debouncedInput }),
      signal: controller.signal,
    })
      .then((res) => res.json())
      .then((data) => {
        if (!controller.signal.aborted) {
          setGhostText(data.completion ?? "");
          setIsLoading(false);
        }
      })
      .catch((err) => {
        if (err.name !== "AbortError") {
          setIsLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [debouncedInput, options.enabled]);

  const accept = useCallback((): string | null => {
    if (!ghostText) return null;
    const result = inputText + ghostText;
    setGhostText("");
    return result;
  }, [ghostText, inputText]);

  const dismiss = useCallback(() => {
    setGhostText("");
  }, []);

  const updateInput = useCallback((text: string) => {
    setInputText(text);
    setGhostText("");
  }, []);

  return {
    ghostText,
    isLoading,
    accept,
    dismiss,
    updateInput,
  };
}

export default useAutocomplete;
