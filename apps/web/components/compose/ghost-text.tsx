'use client';

import * as React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import type { ValidatedCandidate } from '@/lib/autocomplete';

// =============================================================================
// TYPES
// =============================================================================

/**
 * Events emitted by the ghost text component for telemetry tracking.
 */
export type GhostTextEvent =
  | { type: 'shown'; candidateId: string; tokenCount: number }
  | { type: 'accepted'; candidateId: string; method: 'tab' | 'arrow_right' }
  | { type: 'dismissed'; candidateId: string; reason: 'escape' | 'typing' | 'timeout' | 'arrow_down' }
  | { type: 'dropdown_requested'; candidateId: string };

/**
 * Configuration options for ghost text behavior.
 */
export interface GhostTextConfig {
  /** Debounce delay before showing ghost text (default: 300ms) */
  debounceMs: number;
  /** Maximum tokens to display (default: 50) */
  maxTokens: number;
  /** Whether the component is enabled (default: true) */
  enabled: boolean;
  /** Auto-hide timeout in ms, 0 to disable (default: 0) */
  autoHideMs: number;
}

/**
 * Props for the GhostText component.
 */
export interface GhostTextProps {
  /**
   * The validated candidate to display as ghost text.
   * Pass null/undefined to hide the ghost text.
   */
  candidate: ValidatedCandidate | null | undefined;

  /**
   * The current text before the cursor position.
   * Used to verify the completion is still a valid continuation.
   */
  precedingText: string;

  /**
   * Whether the input is currently focused.
   * Ghost text should only show when input is focused.
   */
  isFocused: boolean;

  /**
   * Callback when the ghost text is accepted.
   * The parent should insert the completion text at cursor position.
   */
  onAccept: (completionText: string) => void;

  /**
   * Callback when the ghost text is dismissed.
   * The parent may want to track dismissals or trigger fallback UI.
   */
  onDismiss: (reason: 'escape' | 'typing' | 'arrow_down') => void;

  /**
   * Callback to show dropdown alternatives.
   * Triggered by pressing the down arrow key.
   */
  onShowDropdown?: () => void;

  /**
   * Callback for telemetry events.
   * Use this to track ghost text usage patterns.
   */
  onTelemetry?: (event: GhostTextEvent) => void;

  /**
   * Configuration options for ghost text behavior.
   */
  config?: Partial<GhostTextConfig>;

  /**
   * Additional CSS class name for the container.
   */
  className?: string;
}

// =============================================================================
// CONSTANTS
// =============================================================================

const DEFAULT_CONFIG: GhostTextConfig = {
  debounceMs: 300,
  maxTokens: 50,
  enabled: true,
  autoHideMs: 0,
};

// =============================================================================
// HELPERS
// =============================================================================

/**
 * Estimates the token count of a text string.
 * Uses word-based estimation (roughly 1.3 tokens per word).
 *
 * @param text - The text to estimate tokens for
 * @returns Estimated token count
 */
function estimateTokenCount(text: string): number {
  const words = text.split(/\s+/).filter((w) => w.length > 0);
  return Math.ceil(words.length * 1.3);
}

/**
 * Truncates text to a maximum token count.
 * Finds the last complete word boundary within the token limit.
 *
 * @param text - The text to truncate
 * @param maxTokens - Maximum token count
 * @returns Truncated text with ellipsis if truncated
 */
function truncateToTokenLimit(text: string, maxTokens: number): string {
  const words = text.split(/\s+/).filter((w) => w.length > 0);
  const estimatedTokensPerWord = 1.3;
  const maxWords = Math.floor(maxTokens / estimatedTokensPerWord);

  if (words.length <= maxWords) {
    return text;
  }

  // Find the last space before the max word count
  let truncated = words.slice(0, maxWords).join(' ');

  // Add ellipsis to indicate truncation
  truncated += '...';

  return truncated;
}

/**
 * Checks if the completion text is grammatically continuous from the preceding text.
 * This ensures we don't show ghost text that would create double spaces or other issues.
 *
 * @param precedingText - Text before cursor
 * @param completionText - Ghost text to display
 * @returns Whether the completion is valid
 */
function isGrammaticallyContinuous(precedingText: string, completionText: string): boolean {
  if (!completionText) return false;

  const lastChar = precedingText.slice(-1);
  const firstCompletionChar = completionText.charAt(0);

  // If preceding ends with space, completion shouldn't start with space
  if (lastChar === ' ' && firstCompletionChar === ' ') {
    return false;
  }

  // If preceding ends mid-word, completion should start with letter, space, or punctuation
  if (/[a-zA-Z]/.test(lastChar)) {
    if (!/[a-zA-Z\s,.'!?;:\-]/.test(firstCompletionChar)) {
      return false;
    }
  }

  return true;
}

// =============================================================================
// COMPONENT
// =============================================================================

/**
 * GhostText Component
 *
 * Displays inline ghost text autocomplete suggestions that appear after a pause
 * in typing. The ghost text is shown as grayed-out text that users can accept
 * with Tab or right arrow, dismiss with Escape or by continuing to type, or
 * see more options with the down arrow.
 *
 * @example
 * ```tsx
 * <div className="relative">
 *   <textarea
 *     value={text}
 *     onChange={(e) => setText(e.target.value)}
 *     ref={textareaRef}
 *   />
 *   <GhostText
 *     candidate={currentCandidate}
 *     precedingText={text}
 *     isFocused={isFocused}
 *     onAccept={(completion) => {
 *       setText(text + completion);
 *     }}
 *     onDismiss={(reason) => {
 *       console.log('Dismissed:', reason);
 *     }}
 *     onShowDropdown={() => setShowDropdown(true)}
 *   />
 * </div>
 * ```
 */
export function GhostText({
  candidate,
  precedingText,
  isFocused,
  onAccept,
  onDismiss,
  onShowDropdown,
  onTelemetry,
  config: configOverrides,
  className,
}: GhostTextProps) {
  const config = { ...DEFAULT_CONFIG, ...configOverrides };

  // State for debounced visibility
  const [isVisible, setIsVisible] = useState(false);
  const [displayedText, setDisplayedText] = useState<string>('');

  // Refs for cleanup and tracking
  const debounceTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoHideTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastCandidateIdRef = useRef<string | null>(null);
  const hasShownTelemetryRef = useRef(false);
  const lastPrecedingTextRef = useRef<string>(precedingText);
  const lastIsFocusedRef = useRef<boolean>(isFocused);

  // Extract completion text from candidate
  const completionText = candidate?.original.text ?? '';
  const candidateId = candidate?.candidateId ?? '';
  const isContinuation = candidate?._validated.isContinuation ?? false;

  /**
   * Emit telemetry event
   */
  const emitTelemetry = useCallback(
    (event: GhostTextEvent) => {
      onTelemetry?.(event);
    },
    [onTelemetry]
  );

  /**
   * Handle accepting the ghost text
   */
  const handleAccept = useCallback(
    (method: 'tab' | 'arrow_right') => {
      if (!displayedText || !candidateId) return;

      emitTelemetry({
        type: 'accepted',
        candidateId,
        method,
      });

      onAccept(displayedText);
      setIsVisible(false);
      setDisplayedText('');
    },
    [displayedText, candidateId, onAccept, emitTelemetry]
  );

  /**
   * Handle dismissing the ghost text
   */
  const handleDismiss = useCallback(
    (reason: 'escape' | 'typing' | 'arrow_down') => {
      if (!candidateId) return;

      emitTelemetry({
        type: 'dismissed',
        candidateId,
        reason,
      });

      if (reason === 'arrow_down') {
        emitTelemetry({
          type: 'dropdown_requested',
          candidateId,
        });
        onShowDropdown?.();
      }

      onDismiss(reason);
      setIsVisible(false);
      setDisplayedText('');
    },
    [candidateId, onDismiss, onShowDropdown, emitTelemetry]
  );

  /**
   * Handle keyboard events for accept/dismiss
   */
  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (!isVisible || !displayedText) return;

      switch (event.key) {
        case 'Tab':
          event.preventDefault();
          event.stopPropagation();
          handleAccept('tab');
          break;

        case 'ArrowRight': {
          // Only accept if cursor is at end of text
          const activeElement = document.activeElement;
          if (
            activeElement instanceof HTMLTextAreaElement ||
            activeElement instanceof HTMLInputElement
          ) {
            const isAtEnd =
              activeElement.selectionStart === activeElement.value.length &&
              activeElement.selectionEnd === activeElement.value.length;
            if (!isAtEnd) {
              // Allow normal cursor movement if not at end
              return;
            }
          }
          event.preventDefault();
          event.stopPropagation();
          handleAccept('arrow_right');
          break;
        }

        case 'Escape':
          event.preventDefault();
          event.stopPropagation();
          handleDismiss('escape');
          break;

        case 'ArrowDown':
          if (onShowDropdown) {
            event.preventDefault();
            event.stopPropagation();
            handleDismiss('arrow_down');
          }
          break;
      }
    },
    [isVisible, displayedText, handleAccept, handleDismiss, onShowDropdown]
  );

  // Set up keyboard event listener
  useEffect(() => {
    if (!isVisible) return;

    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [isVisible, handleKeyDown]);

  // Handle debounced visibility based on candidate changes
  useEffect(() => {
    // Clear existing timeouts
    if (debounceTimeoutRef.current) {
      clearTimeout(debounceTimeoutRef.current);
      debounceTimeoutRef.current = null;
    }
    if (autoHideTimeoutRef.current) {
      clearTimeout(autoHideTimeoutRef.current);
      autoHideTimeoutRef.current = null;
    }

    // Check if we should show ghost text
    const shouldShow =
      config.enabled &&
      isFocused &&
      candidate !== null &&
      candidate !== undefined &&
      completionText.length > 0 &&
      isContinuation &&
      isGrammaticallyContinuous(precedingText, completionText);

    if (!shouldShow) {
      // If we were visible and now shouldn't be, emit dismissal
      if (isVisible && candidateId) {
        // Determine actual reason for dismissal based on what changed
        const textChanged = precedingText !== lastPrecedingTextRef.current;
        // Only emit 'typing' dismissal when the user actually typed
        // Don't emit for focus loss or other non-typing changes
        if (textChanged) {
          emitTelemetry({
            type: 'dismissed',
            candidateId,
            reason: 'typing',
          });
        }
        // Note: Focus loss and other dismissals don't trigger telemetry
        // since they're not user-initiated typing actions
      }
      setIsVisible(false);
      setDisplayedText('');
      hasShownTelemetryRef.current = false;
      // Update refs for next comparison
      lastPrecedingTextRef.current = precedingText;
      lastIsFocusedRef.current = isFocused;
      return;
    }

    // Check if this is a new candidate
    const isNewCandidate = candidateId !== lastCandidateIdRef.current;
    lastCandidateIdRef.current = candidateId;

    // Truncate text to token limit
    const truncatedText = truncateToTokenLimit(completionText, config.maxTokens);
    const tokenCount = estimateTokenCount(truncatedText);

    // Set up debounce for showing ghost text
    debounceTimeoutRef.current = setTimeout(() => {
      setDisplayedText(truncatedText);
      setIsVisible(true);

      // Emit shown telemetry (only once per candidate)
      if (!hasShownTelemetryRef.current) {
        emitTelemetry({
          type: 'shown',
          candidateId,
          tokenCount,
        });
        hasShownTelemetryRef.current = true;
      }

      // Set up auto-hide if configured
      if (config.autoHideMs > 0) {
        autoHideTimeoutRef.current = setTimeout(() => {
          emitTelemetry({
            type: 'dismissed',
            candidateId,
            reason: 'timeout',
          });
          setIsVisible(false);
          setDisplayedText('');
        }, config.autoHideMs);
      }
    }, isNewCandidate ? config.debounceMs : 0);

    // Update refs for next comparison
    lastPrecedingTextRef.current = precedingText;
    lastIsFocusedRef.current = isFocused;

    return () => {
      if (debounceTimeoutRef.current) {
        clearTimeout(debounceTimeoutRef.current);
      }
      if (autoHideTimeoutRef.current) {
        clearTimeout(autoHideTimeoutRef.current);
      }
    };
  }, [
    candidate,
    candidateId,
    completionText,
    isContinuation,
    precedingText,
    isFocused,
    config.enabled,
    config.debounceMs,
    config.maxTokens,
    config.autoHideMs,
    isVisible,
    emitTelemetry,
  ]);

  // Don't render if not visible or no text
  if (!isVisible || !displayedText) {
    return null;
  }

  return (
    <span
      className={cn(
        // Visual styling - grayed out to indicate suggestion
        'text-muted-foreground/50',
        'select-none',
        'pointer-events-none',
        className
      )}
      // Accessibility: Hide from screen readers as it's supplementary
      aria-hidden="true"
      // Data attributes for testing and styling
      data-ghost-text
      data-candidate-id={candidateId}
    >
      {displayedText}
    </span>
  );
}

// =============================================================================
// HOOK
// =============================================================================

/**
 * Hook for managing ghost text state and keyboard handling.
 *
 * This hook provides a more integrated approach for components that need
 * fine-grained control over ghost text behavior, such as tracking whether
 * the cursor is at the end of the text for arrow right acceptance.
 *
 * @example
 * ```tsx
 * const {
 *   ghostText,
 *   isVisible,
 *   handleKeyDown,
 *   show,
 *   hide,
 *   accept,
 *   dismiss,
 * } = useGhostText({
 *   onAccept: (text) => insertText(text),
 *   onDismiss: (reason) => console.log('Dismissed:', reason),
 *   config: { debounceMs: 300, maxTokens: 50 },
 * });
 * ```
 */
export interface UseGhostTextOptions {
  /** Callback when ghost text is accepted */
  onAccept: (completionText: string) => void;
  /** Callback when ghost text is dismissed */
  onDismiss: (reason: 'escape' | 'typing' | 'arrow_down') => void;
  /** Callback to show dropdown alternatives */
  onShowDropdown?: () => void;
  /** Callback for telemetry events */
  onTelemetry?: (event: GhostTextEvent) => void;
  /** Configuration options */
  config?: Partial<GhostTextConfig>;
}

export interface UseGhostTextResult {
  /** The current ghost text to display (empty if not visible) */
  ghostText: string;
  /** Whether the ghost text is currently visible */
  isVisible: boolean;
  /** The current candidate ID (for telemetry) */
  candidateId: string | null;
  /** Handle keyboard events (attach to input onKeyDown) */
  handleKeyDown: (event: React.KeyboardEvent) => boolean;
  /** Show ghost text for a candidate */
  show: (candidate: ValidatedCandidate, precedingText: string) => void;
  /** Hide the ghost text */
  hide: () => void;
  /** Accept the current ghost text */
  accept: (method: 'tab' | 'arrow_right') => void;
  /** Dismiss the current ghost text */
  dismiss: (reason: 'escape' | 'typing' | 'arrow_down') => void;
}

export function useGhostText({
  onAccept,
  onDismiss,
  onShowDropdown,
  onTelemetry,
  config: configOverrides,
}: UseGhostTextOptions): UseGhostTextResult {
  const config = { ...DEFAULT_CONFIG, ...configOverrides };

  const [ghostText, setGhostText] = useState('');
  const [isVisible, setIsVisible] = useState(false);
  const [candidateId, setCandidateId] = useState<string | null>(null);

  const debounceTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasShownTelemetryRef = useRef(false);

  /**
   * Emit telemetry event
   */
  const emitTelemetry = useCallback(
    (event: GhostTextEvent) => {
      onTelemetry?.(event);
    },
    [onTelemetry]
  );

  /**
   * Show ghost text for a candidate
   */
  const show = useCallback(
    (candidate: ValidatedCandidate, precedingText: string) => {
      const completionText = candidate.original.text;
      const id = candidate.candidateId;
      const isContinuation = candidate._validated.isContinuation;

      // Validate continuation
      if (!isContinuation || !isGrammaticallyContinuous(precedingText, completionText)) {
        return;
      }

      // Clear existing debounce
      if (debounceTimeoutRef.current) {
        clearTimeout(debounceTimeoutRef.current);
      }

      // Check if this is a new candidate
      const isNewCandidate = id !== candidateId;
      if (isNewCandidate) {
        hasShownTelemetryRef.current = false;
      }

      // Truncate and show with debounce
      const truncatedText = truncateToTokenLimit(completionText, config.maxTokens);

      debounceTimeoutRef.current = setTimeout(() => {
        setCandidateId(id);
        setGhostText(truncatedText);
        setIsVisible(true);

        if (!hasShownTelemetryRef.current) {
          emitTelemetry({
            type: 'shown',
            candidateId: id,
            tokenCount: estimateTokenCount(truncatedText),
          });
          hasShownTelemetryRef.current = true;
        }
      }, isNewCandidate ? config.debounceMs : 0);
    },
    [candidateId, config.debounceMs, config.maxTokens, emitTelemetry]
  );

  /**
   * Hide the ghost text
   */
  const hide = useCallback(() => {
    if (debounceTimeoutRef.current) {
      clearTimeout(debounceTimeoutRef.current);
      debounceTimeoutRef.current = null;
    }
    setIsVisible(false);
    setGhostText('');
  }, []);

  /**
   * Accept the current ghost text
   */
  const accept = useCallback(
    (method: 'tab' | 'arrow_right') => {
      if (!isVisible || !ghostText || !candidateId) return;

      emitTelemetry({
        type: 'accepted',
        candidateId,
        method,
      });

      onAccept(ghostText);
      hide();
    },
    [isVisible, ghostText, candidateId, onAccept, hide, emitTelemetry]
  );

  /**
   * Dismiss the current ghost text
   */
  const dismiss = useCallback(
    (reason: 'escape' | 'typing' | 'arrow_down') => {
      if (!candidateId) return;

      emitTelemetry({
        type: 'dismissed',
        candidateId,
        reason,
      });

      if (reason === 'arrow_down') {
        emitTelemetry({
          type: 'dropdown_requested',
          candidateId,
        });
        onShowDropdown?.();
      }

      onDismiss(reason);
      hide();
    },
    [candidateId, onDismiss, onShowDropdown, hide, emitTelemetry]
  );

  /**
   * Handle keyboard events
   * Returns true if the event was handled
   */
  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent): boolean => {
      if (!isVisible || !ghostText) return false;

      switch (event.key) {
        case 'Tab':
          event.preventDefault();
          event.stopPropagation();
          accept('tab');
          return true;

        case 'ArrowRight':
          event.preventDefault();
          event.stopPropagation();
          accept('arrow_right');
          return true;

        case 'Escape':
          event.preventDefault();
          event.stopPropagation();
          dismiss('escape');
          return true;

        case 'ArrowDown':
          if (onShowDropdown) {
            event.preventDefault();
            event.stopPropagation();
            dismiss('arrow_down');
            return true;
          }
          return false;

        default:
          // Any other key dismisses the ghost text (typing)
          if (event.key.length === 1 || event.key === 'Backspace' || event.key === 'Delete') {
            dismiss('typing');
            return false; // Don't prevent the actual typing
          }
          return false;
      }
    },
    [isVisible, ghostText, accept, dismiss, onShowDropdown]
  );

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (debounceTimeoutRef.current) {
        clearTimeout(debounceTimeoutRef.current);
      }
    };
  }, []);

  return {
    ghostText,
    isVisible,
    candidateId,
    handleKeyDown,
    show,
    hide,
    accept,
    dismiss,
  };
}

// =============================================================================
// EXPORTS
// =============================================================================

export default GhostText;
