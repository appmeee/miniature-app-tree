"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useDebounce } from "./use-debounce";

export interface TeamMember {
  id: string;
  name: string | null;
  email: string | null;
  image: string | null;
}

export interface MentionAutocompleteState {
  isOpen: boolean;
  query: string;
  results: TeamMember[];
  selectedIndex: number;
  isLoading: boolean;
  error: string | null;
}

export interface UseMentionAutocompleteOptions {
  /** Minimum characters to type after @ before searching */
  minQueryLength?: number;
  /** Maximum number of results to show */
  maxResults?: number;
  /** Debounce delay in ms */
  debounceMs?: number;
  /** Custom fetch function for team members */
  fetchTeamMembers?: (query: string) => Promise<TeamMember[]>;
}

export interface UseMentionAutocompleteReturn {
  state: MentionAutocompleteState;
  /** Call when input value changes to detect @ triggers */
  handleInputChange: (value: string, cursorPosition: number) => void;
  /** Select a team member from the results */
  selectMember: (member: TeamMember) => string;
  /** Move selection up in the list */
  moveSelectionUp: () => void;
  /** Move selection down in the list */
  moveSelectionDown: () => void;
  /** Get the currently selected member */
  getSelectedMember: () => TeamMember | null;
  /** Close the autocomplete dropdown */
  close: () => void;
  /** Check if a keyboard event should be handled by autocomplete */
  shouldHandleKey: (key: string) => boolean;
}

const DEFAULT_OPTIONS: Required<UseMentionAutocompleteOptions> = {
  minQueryLength: 0,
  maxResults: 5,
  debounceMs: 150,
  fetchTeamMembers: async () => [],
};

/**
 * Default API-based fetch function for team members
 */
async function defaultFetchTeamMembers(query: string): Promise<TeamMember[]> {
  try {
    const params = new URLSearchParams();
    if (query) {
      params.set("q", query);
    }
    params.set("limit", "10");

    const response = await fetch(`/api/team/members?${params.toString()}`);
    if (!response.ok) {
      throw new Error("Failed to fetch team members");
    }

    const data = await response.json();
    return data.members || [];
  } catch (error) {
    console.error("[useMentionAutocomplete] Fetch error:", error);
    return [];
  }
}

/**
 * Hook for @mention autocomplete functionality.
 *
 * Detects when a user types @ and provides autocomplete suggestions
 * for team members.
 *
 * @example
 * ```tsx
 * const { state, handleInputChange, selectMember, moveSelectionUp, moveSelectionDown } = useMentionAutocomplete();
 *
 * // In your input onChange:
 * handleInputChange(e.target.value, e.target.selectionStart || 0);
 *
 * // In your input onKeyDown:
 * if (state.isOpen && e.key === 'ArrowDown') {
 *   e.preventDefault();
 *   moveSelectionDown();
 * }
 *
 * // When user selects a member:
 * const newValue = selectMember(member);
 * ```
 */
export function useMentionAutocomplete(
  options?: UseMentionAutocompleteOptions,
): UseMentionAutocompleteReturn {
  const opts = useMemo(
    () => ({
      ...DEFAULT_OPTIONS,
      ...options,
      fetchTeamMembers: options?.fetchTeamMembers || defaultFetchTeamMembers,
    }),
    [options],
  );

  const [state, setState] = useState<MentionAutocompleteState>({
    isOpen: false,
    query: "",
    results: [],
    selectedIndex: 0,
    isLoading: false,
    error: null,
  });

  const [currentInput, setCurrentInput] = useState("");
  const [cursorPos, setCursorPos] = useState(0);
  const debouncedQuery = useDebounce(state.query, opts.debounceMs);

  // Find the @ trigger position in the input
  const getMentionContext = useCallback(
    (
      value: string,
      cursor: number,
    ): { isMentioning: boolean; query: string; startPos: number } => {
      // Look backwards from cursor to find @
      let startPos = cursor - 1;
      while (startPos >= 0) {
        const char = value[startPos];
        // Stop at whitespace or another @
        if (char === " " || char === "\n" || char === "\t") {
          return { isMentioning: false, query: "", startPos: -1 };
        }
        if (char === "@") {
          // Found @, extract the query
          const query = value.slice(startPos + 1, cursor);
          // Make sure there's no whitespace in the query (indicating completed mention)
          if (!/\s/.test(query)) {
            return { isMentioning: true, query, startPos };
          }
          return { isMentioning: false, query: "", startPos: -1 };
        }
        startPos--;
      }
      return { isMentioning: false, query: "", startPos: -1 };
    },
    [],
  );

  // Handle input changes
  const handleInputChange = useCallback(
    (value: string, cursorPosition: number) => {
      setCurrentInput(value);
      setCursorPos(cursorPosition);

      const context = getMentionContext(value, cursorPosition);

      if (context.isMentioning && context.query.length >= opts.minQueryLength) {
        setState((prev) => ({
          ...prev,
          isOpen: true,
          query: context.query,
          selectedIndex: 0,
        }));
      } else {
        setState((prev) => ({
          ...prev,
          isOpen: false,
          query: "",
          results: [],
          selectedIndex: 0,
        }));
      }
    },
    [getMentionContext, opts.minQueryLength],
  );

  // Fetch results when debounced query changes
  useEffect(() => {
    if (!state.isOpen) return;

    let cancelled = false;

    const fetchResults = async () => {
      setState((prev) => ({ ...prev, isLoading: true, error: null }));

      try {
        const results = await opts.fetchTeamMembers(debouncedQuery);
        if (!cancelled) {
          setState((prev) => ({
            ...prev,
            results: results.slice(0, opts.maxResults),
            isLoading: false,
          }));
        }
      } catch (error) {
        if (!cancelled) {
          setState((prev) => ({
            ...prev,
            error: error instanceof Error ? error.message : "Failed to fetch",
            isLoading: false,
          }));
        }
      }
    };

    fetchResults();

    return () => {
      cancelled = true;
    };
  }, [debouncedQuery, state.isOpen, opts]);

  // Select a member and return the new input value
  const selectMember = useCallback(
    (member: TeamMember): string => {
      const context = getMentionContext(currentInput, cursorPos);
      if (!context.isMentioning) return currentInput;

      const displayName = member.name || member.email || "Unknown";
      const mention = `@[${displayName}](${member.id})`;

      // Replace @query with the mention
      const before = currentInput.slice(0, context.startPos);
      const after = currentInput.slice(cursorPos);
      const newValue = `${before}${mention} ${after}`;

      setState((prev) => ({
        ...prev,
        isOpen: false,
        query: "",
        results: [],
        selectedIndex: 0,
      }));

      return newValue;
    },
    [currentInput, cursorPos, getMentionContext],
  );

  // Navigation functions
  const moveSelectionUp = useCallback(() => {
    setState((prev) => ({
      ...prev,
      selectedIndex: Math.max(0, prev.selectedIndex - 1),
    }));
  }, []);

  const moveSelectionDown = useCallback(() => {
    setState((prev) => ({
      ...prev,
      selectedIndex: Math.min(prev.results.length - 1, prev.selectedIndex + 1),
    }));
  }, []);

  const getSelectedMember = useCallback((): TeamMember | null => {
    if (!state.isOpen || state.results.length === 0) return null;
    return state.results[state.selectedIndex] || null;
  }, [state.isOpen, state.results, state.selectedIndex]);

  const close = useCallback(() => {
    setState((prev) => ({
      ...prev,
      isOpen: false,
      query: "",
      results: [],
      selectedIndex: 0,
    }));
  }, []);

  const shouldHandleKey = useCallback(
    (key: string): boolean => {
      if (!state.isOpen) return false;
      return ["ArrowUp", "ArrowDown", "Enter", "Tab", "Escape"].includes(key);
    },
    [state.isOpen],
  );

  return {
    state,
    handleInputChange,
    selectMember,
    moveSelectionUp,
    moveSelectionDown,
    getSelectedMember,
    close,
    shouldHandleKey,
  };
}
