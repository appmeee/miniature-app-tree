"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useDebounce } from "./use-debounce";

/**
 * Contact context for variable expansion in snippets.
 * Variables like {first_name}, {company} get replaced with contact data.
 */
export interface ContactContext {
  firstName?: string;
  lastName?: string;
  email?: string;
  company?: string;
  senderName?: string;
}

/**
 * Snippet data returned from the API
 */
export interface SnippetData {
  id: string;
  name: string;
  content: string;
  shortcut: string | null;
  category: string | null;
  isTeam: boolean;
  variables: string[];
}

/**
 * Expanded snippet result with original and expanded content
 */
interface ExpandedSnippetResult {
  expanded: string;
  originalContent: string;
  missingVariables?: string[];
}

/**
 * Trigger match found in the input text
 */
interface TriggerMatch {
  shortcut: string;
  startIndex: number;
  endIndex: number;
}

/**
 * Hook options
 */
interface UseSnippetTriggerOptions {
  /** Contact context for auto-filling variables */
  contactContext?: ContactContext;
  /** Trigger character (default: ';') */
  triggerChar?: string;
  /** Debounce delay for autocomplete suggestions (ms) */
  debounceMs?: number;
  /** Callback when snippet is expanded and inserted */
  onExpand?: (expanded: string, snippet: SnippetData) => void;
  /** Whether the hook is enabled */
  enabled?: boolean;
}

/**
 * Hook return type
 */
interface UseSnippetTriggerReturn {
  /** Current trigger match being typed (for autocomplete) */
  triggerMatch: TriggerMatch | null;
  /** List of matching snippets for autocomplete */
  suggestions: SnippetData[];
  /** Loading state for fetching suggestions */
  isLoadingSuggestions: boolean;
  /** Currently selected suggestion index (for keyboard nav) */
  selectedIndex: number;
  /** Whether autocomplete dropdown is open */
  isOpen: boolean;
  /** Handle key down events (for arrow keys, enter, escape) */
  handleKeyDown: (e: React.KeyboardEvent) => boolean;
  /** Select a suggestion by index */
  selectSuggestion: (index: number) => Promise<void>;
  /** Close the autocomplete dropdown */
  close: () => void;
  /** Manually check for trigger (call on input change) */
  checkForTrigger: (value: string, cursorPos: number) => void;
  /** Expand snippet with contact context and replace in text */
  expandAndReplace: (
    snippet: SnippetData,
    currentValue: string,
    cursorPos: number,
  ) => Promise<{ newValue: string; newCursorPos: number } | null>;
}

/**
 * Map contact context to variable values for expansion
 */
function mapContactToVariables(
  context: ContactContext,
): Record<string, string> {
  const vars: Record<string, string> = {};

  if (context.firstName) {
    vars.first_name = context.firstName;
    vars.firstName = context.firstName;
  }
  if (context.lastName) {
    vars.last_name = context.lastName;
    vars.lastName = context.lastName;
  }
  if (context.email) {
    vars.email = context.email;
  }
  if (context.company) {
    vars.company = context.company;
  }
  if (context.senderName) {
    vars.sender_name = context.senderName;
    vars.senderName = context.senderName;
  }
  // Full name combinations
  if (context.firstName || context.lastName) {
    vars.name = [context.firstName, context.lastName].filter(Boolean).join(" ");
    vars.full_name = vars.name;
    vars.fullName = vars.name;
  }

  return vars;
}

/**
 * Hook for snippet keyboard shortcuts.
 *
 * Detects when user types `;shortcut` in a text input and provides:
 * - Autocomplete suggestions as they type
 * - Variable expansion with contact context
 * - Keyboard navigation for autocomplete
 *
 * Usage:
 * ```tsx
 * const {
 *   triggerMatch,
 *   suggestions,
 *   isOpen,
 *   handleKeyDown,
 *   selectSuggestion,
 *   checkForTrigger,
 * } = useSnippetTrigger({
 *   contactContext: { firstName: 'John', company: 'Acme' },
 *   onExpand: (expanded) => setMessage(expanded),
 * })
 *
 * <textarea
 *   value={message}
 *   onChange={(e) => {
 *     setMessage(e.target.value)
 *     checkForTrigger(e.target.value, e.target.selectionStart)
 *   }}
 *   onKeyDown={(e) => {
 *     if (handleKeyDown(e)) return
 *     // ... other key handlers
 *   }}
 * />
 * ```
 */
export function useSnippetTrigger(
  options: UseSnippetTriggerOptions = {},
): UseSnippetTriggerReturn {
  const {
    contactContext = {},
    triggerChar = ";",
    debounceMs = 150,
    onExpand,
    enabled = true,
  } = options;

  const [triggerMatch, setTriggerMatch] = useState<TriggerMatch | null>(null);
  const [suggestions, setSuggestions] = useState<SnippetData[]>([]);
  const [isLoadingSuggestions, setIsLoadingSuggestions] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isOpen, setIsOpen] = useState(false);

  // Track the current partial shortcut being typed
  const [partialShortcut, setPartialShortcut] = useState("");
  const debouncedPartial = useDebounce(partialShortcut, debounceMs);

  // Refs for cleanup and preventing stale closures
  const abortControllerRef = useRef<AbortController | null>(null);

  /**
   * Parse input text to find a trigger match at cursor position.
   * Returns the shortcut being typed if found.
   */
  const parseTriggerMatch = useCallback(
    (value: string, cursorPos: number): TriggerMatch | null => {
      if (!enabled || !value || cursorPos <= 0) return null;

      const beforeCursor = value.slice(0, cursorPos);

      // Look for ;shortcut pattern - must start with trigger char
      // and contain only valid shortcut characters (alphanumeric, _, -)
      const match = beforeCursor.match(
        new RegExp(`\\${triggerChar}([a-z0-9_-]*)$`, "i"),
      );

      if (match) {
        const startIndex = match.index!;
        return {
          shortcut: match[1], // May be empty if just typed ';'
          startIndex,
          endIndex: cursorPos,
        };
      }

      return null;
    },
    [triggerChar, enabled],
  );

  /**
   * Check for trigger match in the current input value
   */
  const checkForTrigger = useCallback(
    (value: string, cursorPos: number) => {
      const match = parseTriggerMatch(value, cursorPos);

      if (match) {
        setTriggerMatch(match);
        setPartialShortcut(match.shortcut);
        setIsOpen(true);
        setSelectedIndex(0);
      } else {
        setTriggerMatch(null);
        setPartialShortcut("");
        setIsOpen(false);
        setSuggestions([]);
      }
    },
    [parseTriggerMatch],
  );

  /**
   * Fetch matching snippets from the API
   */
  const fetchSuggestions = useCallback(async (search: string) => {
    // Cancel previous request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsLoadingSuggestions(true);

    try {
      const params = new URLSearchParams();
      if (search) {
        params.set("search", search);
      }

      const response = await fetch(`/api/snippets?${params}`, {
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error("Failed to fetch snippets");
      }

      const data = await response.json();

      // Filter to only snippets with shortcuts, sorted by relevance
      const withShortcuts = (data.snippets as SnippetData[]).filter(
        (s) => s.shortcut,
      );

      // If searching, sort by how well the shortcut matches
      if (search) {
        withShortcuts.sort((a, b) => {
          const aStarts = a.shortcut
            ?.toLowerCase()
            .startsWith(search.toLowerCase());
          const bStarts = b.shortcut
            ?.toLowerCase()
            .startsWith(search.toLowerCase());
          if (aStarts && !bStarts) return -1;
          if (!aStarts && bStarts) return 1;
          return (a.shortcut || "").localeCompare(b.shortcut || "");
        });
      }

      setSuggestions(withShortcuts.slice(0, 10)); // Limit to 10 suggestions
    } catch (error) {
      if ((error as Error).name !== "AbortError") {
        console.error("Error fetching snippet suggestions:", error);
        setSuggestions([]);
      }
    } finally {
      setIsLoadingSuggestions(false);
    }
  }, []);

  /**
   * Expand a snippet with the contact context and return the expanded content
   */
  const expandSnippet = useCallback(
    async (snippet: SnippetData): Promise<string> => {
      // If no variables, return content as-is
      if (snippet.variables.length === 0) {
        return snippet.content;
      }

      // Map contact context to variable values
      const variables = mapContactToVariables(contactContext);

      try {
        const response = await fetch(`/api/snippets/${snippet.id}/expand`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ variables }),
        });

        if (!response.ok) {
          // Fall back to raw content if expansion fails
          console.warn("Snippet expansion failed, using raw content");
          return snippet.content;
        }

        const result: ExpandedSnippetResult = await response.json();

        if (result.missingVariables && result.missingVariables.length > 0) {
          // Some variables weren't filled - still return what we have
          console.info(
            "Snippet has unfilled variables:",
            result.missingVariables,
          );
        }

        return result.expanded;
      } catch (error) {
        console.error("Error expanding snippet:", error);
        return snippet.content;
      }
    },
    [contactContext],
  );

  /**
   * Expand snippet and calculate new text value with replacement
   */
  const expandAndReplace = useCallback(
    async (
      snippet: SnippetData,
      currentValue: string,
      cursorPos: number,
    ): Promise<{ newValue: string; newCursorPos: number } | null> => {
      const match = parseTriggerMatch(currentValue, cursorPos);
      if (!match) return null;

      const expanded = await expandSnippet(snippet);

      // Replace the trigger text with the expanded snippet
      const before = currentValue.slice(0, match.startIndex);
      const after = currentValue.slice(match.endIndex);
      const newValue = before + expanded + after;
      const newCursorPos = before.length + expanded.length;

      onExpand?.(expanded, snippet);

      return { newValue, newCursorPos };
    },
    [parseTriggerMatch, expandSnippet, onExpand],
  );

  /**
   * Select a suggestion by index
   */
  const selectSuggestion = useCallback(
    async (index: number) => {
      const snippet = suggestions[index];
      if (!snippet) return;

      // The actual replacement is handled by the parent component
      // since we don't have direct access to the input element
      setIsOpen(false);
      setTriggerMatch(null);
      setSuggestions([]);
    },
    [suggestions],
  );

  /**
   * Handle keyboard navigation in autocomplete
   * Returns true if the event was handled
   */
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent): boolean => {
      if (!isOpen || suggestions.length === 0) return false;

      switch (e.key) {
        case "ArrowDown":
          e.preventDefault();
          setSelectedIndex((prev) =>
            prev < suggestions.length - 1 ? prev + 1 : 0,
          );
          return true;

        case "ArrowUp":
          e.preventDefault();
          setSelectedIndex((prev) =>
            prev > 0 ? prev - 1 : suggestions.length - 1,
          );
          return true;

        case "Enter":
        case "Tab":
          if (suggestions[selectedIndex]) {
            e.preventDefault();
            selectSuggestion(selectedIndex);
            return true;
          }
          return false;

        case "Escape":
          e.preventDefault();
          setIsOpen(false);
          setTriggerMatch(null);
          return true;

        default:
          return false;
      }
    },
    [isOpen, suggestions, selectedIndex, selectSuggestion],
  );

  /**
   * Close the autocomplete dropdown
   */
  const close = useCallback(() => {
    setIsOpen(false);
    setTriggerMatch(null);
    setSuggestions([]);
    setSelectedIndex(0);
  }, []);

  // Fetch suggestions when partial shortcut changes (debounced)
  useEffect(() => {
    if (isOpen && enabled) {
      fetchSuggestions(debouncedPartial);
    }
  }, [debouncedPartial, isOpen, enabled, fetchSuggestions]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  return {
    triggerMatch,
    suggestions,
    isLoadingSuggestions,
    selectedIndex,
    isOpen,
    handleKeyDown,
    selectSuggestion,
    close,
    checkForTrigger,
    expandAndReplace,
  };
}

/**
 * Hook for global snippet picker keyboard shortcut (Cmd+;)
 * Opens the snippet picker panel when pressed.
 */
export function useSnippetPickerShortcut(
  onOpen: () => void,
  enabled = true,
): void {
  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Check for Cmd+; (Mac) or Ctrl+; (Windows/Linux)
      const isMac = navigator.platform.toUpperCase().includes("MAC");
      const modifierPressed = isMac ? e.metaKey : e.ctrlKey;

      if (modifierPressed && e.key === ";") {
        e.preventDefault();
        onOpen();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onOpen, enabled]);
}
