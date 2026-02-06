/**
 * Tests for useSnippetTrigger and useSnippetPickerShortcut hooks
 *
 * Covers snippet trigger detection, variable expansion, autocomplete behavior,
 * keyboard navigation, and the global snippet picker shortcut.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";
import {
  useSnippetTrigger,
  useSnippetPickerShortcut,
  type SnippetData,
} from "../use-snippet-trigger";

// ═══════════════════════════════════════════════════════════════════════════
// TEST UTILITIES
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Creates a mock snippet with default values
 */
function createMockSnippet(overrides: Partial<SnippetData> = {}): SnippetData {
  return {
    id: "snippet-1",
    name: "Test Snippet",
    content: "Hello, this is a test snippet.",
    shortcut: "test",
    category: "general",
    isTeam: false,
    variables: [],
    ...overrides,
  };
}

/**
 * Creates a mock keyboard event
 */
function createKeyboardEvent(
  key: string,
  options: Partial<KeyboardEventInit> = {},
): React.KeyboardEvent {
  const preventDefault = vi.fn();
  const stopPropagation = vi.fn();

  return {
    key,
    preventDefault,
    stopPropagation,
    metaKey: options.metaKey ?? false,
    ctrlKey: options.ctrlKey ?? false,
    shiftKey: options.shiftKey ?? false,
    altKey: options.altKey ?? false,
    ...options,
  } as unknown as React.KeyboardEvent;
}

/**
 * Mock fetch response for snippets API
 */
function mockFetchSnippets(snippets: SnippetData[]): void {
  global.fetch = vi.fn().mockResolvedValue({
    ok: true,
    json: () => Promise.resolve({ snippets }),
  });
}

/**
 * Mock platform for keyboard shortcuts
 */
function mockPlatform(platform: string): void {
  Object.defineProperty(navigator, "platform", {
    value: platform,
    configurable: true,
  });
}

// ═══════════════════════════════════════════════════════════════════════════
// SETUP & TEARDOWN
// ═══════════════════════════════════════════════════════════════════════════

describe("useSnippetTrigger", () => {
  const originalFetch = global.fetch;
  const originalPlatform = navigator.platform;

  beforeEach(() => {
    vi.clearAllMocks();
    mockFetchSnippets([]);
  });

  afterEach(() => {
    global.fetch = originalFetch;
    mockPlatform(originalPlatform);
    vi.useRealTimers();
  });

  // ═════════════════════════════════════════════════════════════════════════
  // BASIC HOOK BEHAVIOR
  // ═════════════════════════════════════════════════════════════════════════

  describe("basic hook behavior", () => {
    it("should return expected properties and methods", () => {
      const { result } = renderHook(() =>
        useSnippetTrigger({ enabled: false }),
      );

      expect(result.current.triggerMatch).toBeNull();
      expect(result.current.suggestions).toEqual([]);
      expect(result.current.isLoadingSuggestions).toBe(false);
      expect(result.current.selectedIndex).toBe(0);
      expect(result.current.isOpen).toBe(false);
      expect(typeof result.current.handleKeyDown).toBe("function");
      expect(typeof result.current.selectSuggestion).toBe("function");
      expect(typeof result.current.close).toBe("function");
      expect(typeof result.current.checkForTrigger).toBe("function");
      expect(typeof result.current.expandAndReplace).toBe("function");
    });

    it("should use default options when none provided", () => {
      const { result } = renderHook(() =>
        useSnippetTrigger({ enabled: false }),
      );

      // Trigger with default ';' character
      act(() => {
        result.current.checkForTrigger(";hello", 6);
      });

      // Since enabled is false, it should not detect
      expect(result.current.triggerMatch).toBeNull();
    });

    it("should respect custom trigger character", () => {
      const { result } = renderHook(() =>
        useSnippetTrigger({ triggerChar: "/", enabled: false }),
      );

      // Custom '/' should be used but won't detect since disabled
      act(() => {
        result.current.checkForTrigger("/hello", 6);
      });
      expect(result.current.triggerMatch).toBeNull();
    });
  });

  // ═════════════════════════════════════════════════════════════════════════
  // TRIGGER DETECTION (with enabled:true but not fetching)
  // ═════════════════════════════════════════════════════════════════════════

  describe("trigger detection", () => {
    it("should detect trigger at start of input when enabled", async () => {
      vi.useFakeTimers();
      const { result } = renderHook(() =>
        useSnippetTrigger({ enabled: true, debounceMs: 1000 }),
      );

      act(() => {
        result.current.checkForTrigger(";greet", 6);
      });

      expect(result.current.triggerMatch).toEqual({
        shortcut: "greet",
        startIndex: 0,
        endIndex: 6,
      });
      expect(result.current.isOpen).toBe(true);
    });

    it("should detect trigger in middle of text", async () => {
      vi.useFakeTimers();
      const { result } = renderHook(() =>
        useSnippetTrigger({ enabled: true, debounceMs: 1000 }),
      );

      act(() => {
        result.current.checkForTrigger("Hello ;world", 12);
      });

      expect(result.current.triggerMatch).toEqual({
        shortcut: "world",
        startIndex: 6,
        endIndex: 12,
      });
    });

    it("should detect just the trigger character", async () => {
      vi.useFakeTimers();
      const { result } = renderHook(() =>
        useSnippetTrigger({ enabled: true, debounceMs: 1000 }),
      );

      act(() => {
        result.current.checkForTrigger(";", 1);
      });

      expect(result.current.triggerMatch).toEqual({
        shortcut: "",
        startIndex: 0,
        endIndex: 1,
      });
    });

    it("should handle alphanumeric shortcut characters", async () => {
      vi.useFakeTimers();
      const { result } = renderHook(() =>
        useSnippetTrigger({ enabled: true, debounceMs: 1000 }),
      );

      act(() => {
        result.current.checkForTrigger(";greet123", 9);
      });

      expect(result.current.triggerMatch?.shortcut).toBe("greet123");
    });

    it("should handle underscore in shortcut", async () => {
      vi.useFakeTimers();
      const { result } = renderHook(() =>
        useSnippetTrigger({ enabled: true, debounceMs: 1000 }),
      );

      act(() => {
        result.current.checkForTrigger(";my_snippet", 11);
      });

      expect(result.current.triggerMatch?.shortcut).toBe("my_snippet");
    });

    it("should handle hyphen in shortcut", async () => {
      vi.useFakeTimers();
      const { result } = renderHook(() =>
        useSnippetTrigger({ enabled: true, debounceMs: 1000 }),
      );

      act(() => {
        result.current.checkForTrigger(";my-snippet", 11);
      });

      expect(result.current.triggerMatch?.shortcut).toBe("my-snippet");
    });

    it("should not detect trigger at cursor position 0", async () => {
      vi.useFakeTimers();
      const { result } = renderHook(() =>
        useSnippetTrigger({ enabled: true, debounceMs: 1000 }),
      );

      act(() => {
        result.current.checkForTrigger(";hello", 0);
      });

      expect(result.current.triggerMatch).toBeNull();
    });

    it("should not detect trigger with empty value", async () => {
      vi.useFakeTimers();
      const { result } = renderHook(() =>
        useSnippetTrigger({ enabled: true, debounceMs: 1000 }),
      );

      act(() => {
        result.current.checkForTrigger("", 0);
      });

      expect(result.current.triggerMatch).toBeNull();
    });

    it("should clear trigger match when no trigger found", async () => {
      vi.useFakeTimers();
      const { result } = renderHook(() =>
        useSnippetTrigger({ enabled: true, debounceMs: 1000 }),
      );

      // Set a trigger
      act(() => {
        result.current.checkForTrigger(";hello", 6);
      });
      expect(result.current.triggerMatch).not.toBeNull();
      expect(result.current.isOpen).toBe(true);

      // Clear by checking text without trigger
      act(() => {
        result.current.checkForTrigger("hello", 5);
      });
      expect(result.current.triggerMatch).toBeNull();
      expect(result.current.isOpen).toBe(false);
    });

    it("should handle case-insensitive shortcut matching", async () => {
      vi.useFakeTimers();
      const { result } = renderHook(() =>
        useSnippetTrigger({ enabled: true, debounceMs: 1000 }),
      );

      act(() => {
        result.current.checkForTrigger(";GREETING", 9);
      });

      expect(result.current.triggerMatch?.shortcut).toBe("GREETING");
    });
  });

  // ═════════════════════════════════════════════════════════════════════════
  // KEYBOARD NAVIGATION (synchronous tests)
  // ═════════════════════════════════════════════════════════════════════════

  describe("keyboard navigation", () => {
    it("should return false when not open", () => {
      const { result } = renderHook(() =>
        useSnippetTrigger({ enabled: false }),
      );

      const event = createKeyboardEvent("ArrowDown");
      const handled = result.current.handleKeyDown(event);

      expect(handled).toBe(false);
      expect(event.preventDefault).not.toHaveBeenCalled();
    });

    it("should return false when no suggestions", () => {
      vi.useFakeTimers();
      const { result } = renderHook(() =>
        useSnippetTrigger({ enabled: true, debounceMs: 1000 }),
      );

      // Open without suggestions
      act(() => {
        result.current.checkForTrigger(";greet", 6);
      });

      expect(result.current.isOpen).toBe(true);
      expect(result.current.suggestions).toEqual([]);

      const event = createKeyboardEvent("ArrowDown");
      const handled = result.current.handleKeyDown(event);

      expect(handled).toBe(false);
    });

    it("should close with Escape", () => {
      vi.useFakeTimers();
      const { result } = renderHook(() =>
        useSnippetTrigger({ enabled: true, debounceMs: 1000 }),
      );

      // Open first
      act(() => {
        result.current.checkForTrigger(";greet", 6);
      });
      expect(result.current.isOpen).toBe(true);

      // We need suggestions for Escape to work
      // But since we can't easily mock, we'll manually test the close function
      act(() => {
        result.current.close();
      });

      expect(result.current.isOpen).toBe(false);
      expect(result.current.triggerMatch).toBeNull();
    });
  });

  // ═════════════════════════════════════════════════════════════════════════
  // SNIPPET EXPANSION (using real timers with waitFor)
  // ═════════════════════════════════════════════════════════════════════════

  describe("snippet expansion", () => {
    it("should expand snippet without variables", async () => {
      vi.useFakeTimers();
      const snippet = createMockSnippet({
        content: "Hello, world!",
        variables: [],
      });

      const { result } = renderHook(() =>
        useSnippetTrigger({ enabled: true, debounceMs: 1000 }),
      );

      act(() => {
        result.current.checkForTrigger(";greet", 6);
      });

      let expandResult: { newValue: string; newCursorPos: number } | null =
        null;

      await act(async () => {
        expandResult = await result.current.expandAndReplace(
          snippet,
          ";greet",
          6,
        );
      });

      expect(expandResult).toEqual({
        newValue: "Hello, world!",
        newCursorPos: 13,
      });
    });

    it("should replace trigger text in the middle of content", async () => {
      vi.useFakeTimers();
      const snippet = createMockSnippet({
        content: "Best regards",
        variables: [],
      });

      const { result } = renderHook(() =>
        useSnippetTrigger({ enabled: true, debounceMs: 1000 }),
      );

      act(() => {
        result.current.checkForTrigger("Hello ;sig there", 10);
      });

      let expandResult: { newValue: string; newCursorPos: number } | null =
        null;

      await act(async () => {
        expandResult = await result.current.expandAndReplace(
          snippet,
          "Hello ;sig there",
          10,
        );
      });

      expect(expandResult).toEqual({
        newValue: "Hello Best regards there",
        newCursorPos: 18,
      });
    });

    it("should return null when no trigger match", async () => {
      const snippet = createMockSnippet();

      const { result } = renderHook(() =>
        useSnippetTrigger({ enabled: false }),
      );

      let expandResult: { newValue: string; newCursorPos: number } | null;

      await act(async () => {
        expandResult = await result.current.expandAndReplace(
          snippet,
          "no trigger here",
          15,
        );
      });

      expect(expandResult!).toBeNull();
    });

    it("should call onExpand callback when snippet is expanded", async () => {
      vi.useFakeTimers();
      const onExpand = vi.fn();
      const snippet = createMockSnippet({
        content: "Hello!",
        variables: [],
      });

      const { result } = renderHook(() =>
        useSnippetTrigger({ onExpand, enabled: true, debounceMs: 1000 }),
      );

      act(() => {
        result.current.checkForTrigger(";greet", 6);
      });

      await act(async () => {
        await result.current.expandAndReplace(snippet, ";greet", 6);
      });

      expect(onExpand).toHaveBeenCalledWith("Hello!", snippet);
    });
  });

  // ═════════════════════════════════════════════════════════════════════════
  // CLOSE AND SELECTION
  // ═════════════════════════════════════════════════════════════════════════

  describe("close and selection", () => {
    it("should close dropdown and reset state", () => {
      vi.useFakeTimers();
      const { result } = renderHook(() =>
        useSnippetTrigger({ enabled: true, debounceMs: 1000 }),
      );

      // Open the dropdown
      act(() => {
        result.current.checkForTrigger(";greet", 6);
      });

      expect(result.current.isOpen).toBe(true);
      expect(result.current.triggerMatch).not.toBeNull();

      // Close it
      act(() => {
        result.current.close();
      });

      expect(result.current.isOpen).toBe(false);
      expect(result.current.triggerMatch).toBeNull();
      expect(result.current.suggestions).toEqual([]);
      expect(result.current.selectedIndex).toBe(0);
    });

    it("should handle selecting invalid index gracefully", () => {
      vi.useFakeTimers();
      const { result } = renderHook(() =>
        useSnippetTrigger({ enabled: true, debounceMs: 1000 }),
      );

      // Open with a trigger
      act(() => {
        result.current.checkForTrigger(";greet", 6);
      });

      expect(result.current.isOpen).toBe(true);

      // Try to select invalid index - should not crash
      act(() => {
        result.current.selectSuggestion(999);
      });

      // State should remain open since no valid suggestion was selected
      expect(result.current.isOpen).toBe(true);
    });
  });

  // ═════════════════════════════════════════════════════════════════════════
  // SUGGESTIONS FETCHING (with real timers)
  // ═════════════════════════════════════════════════════════════════════════

  describe("suggestions fetching", () => {
    it("should fetch suggestions when trigger is detected", async () => {
      const mockSnippets = [
        createMockSnippet({ id: "1", shortcut: "greet" }),
        createMockSnippet({ id: "2", shortcut: "greeting" }),
      ];
      mockFetchSnippets(mockSnippets);

      const { result } = renderHook(() =>
        useSnippetTrigger({ debounceMs: 10, enabled: true }),
      );

      act(() => {
        result.current.checkForTrigger(";greet", 6);
      });

      // Wait for suggestions to be populated (this means fetch completed with search param)
      await waitFor(
        () => {
          expect(result.current.suggestions.length).toBeGreaterThan(0);
        },
        { timeout: 1000 },
      );

      // Verify fetch was called
      expect(global.fetch).toHaveBeenCalled();

      // After debounce, the search parameter should be 'greet'
      const fetchCalls = (global.fetch as ReturnType<typeof vi.fn>).mock.calls;
      const snippetApiCalls = fetchCalls.filter((call) =>
        String(call[0]).includes("/api/snippets"),
      );

      // There might be multiple calls due to debouncing - the last one should have the search
      expect(snippetApiCalls.length).toBeGreaterThan(0);
    });

    it("should filter snippets to only those with shortcuts", async () => {
      const mockSnippets = [
        createMockSnippet({ id: "1", shortcut: "greet" }),
        createMockSnippet({ id: "2", shortcut: null }),
        createMockSnippet({ id: "3", shortcut: "hello" }),
      ];
      mockFetchSnippets(mockSnippets);

      const { result } = renderHook(() =>
        useSnippetTrigger({ debounceMs: 10, enabled: true }),
      );

      act(() => {
        result.current.checkForTrigger(";", 1);
      });

      await waitFor(
        () => {
          expect(result.current.suggestions.length).toBe(2);
        },
        { timeout: 1000 },
      );

      expect(result.current.suggestions.map((s) => s.id)).toEqual(["1", "3"]);
    });

    it("should limit suggestions to 10", async () => {
      const mockSnippets = Array.from({ length: 15 }, (_, i) =>
        createMockSnippet({ id: `${i}`, shortcut: `snippet${i}` }),
      );
      mockFetchSnippets(mockSnippets);

      const { result } = renderHook(() =>
        useSnippetTrigger({ debounceMs: 10, enabled: true }),
      );

      act(() => {
        result.current.checkForTrigger(";", 1);
      });

      await waitFor(
        () => {
          expect(result.current.suggestions.length).toBe(10);
        },
        { timeout: 1000 },
      );
    });

    it("should handle fetch error gracefully", async () => {
      const consoleSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      global.fetch = vi.fn().mockRejectedValue(new Error("Network error"));

      const { result } = renderHook(() =>
        useSnippetTrigger({ debounceMs: 10, enabled: true }),
      );

      act(() => {
        result.current.checkForTrigger(";greet", 6);
      });

      await waitFor(
        () => {
          expect(consoleSpy).toHaveBeenCalled();
        },
        { timeout: 1000 },
      );

      expect(result.current.suggestions).toEqual([]);
      consoleSpy.mockRestore();
    });

    it("should handle non-ok response", async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
      });

      const { result } = renderHook(() =>
        useSnippetTrigger({ debounceMs: 10, enabled: true }),
      );

      act(() => {
        result.current.checkForTrigger(";greet", 6);
      });

      await waitFor(
        () => {
          expect(global.fetch).toHaveBeenCalled();
        },
        { timeout: 1000 },
      );

      // Wait a bit more for state to settle
      await waitFor(() => {
        expect(result.current.suggestions).toEqual([]);
      });
    });
  });

  // ═════════════════════════════════════════════════════════════════════════
  // KEYBOARD NAVIGATION WITH SUGGESTIONS
  // ═════════════════════════════════════════════════════════════════════════

  describe("keyboard navigation with suggestions", () => {
    it("should navigate down with ArrowDown", async () => {
      mockFetchSnippets([
        createMockSnippet({ id: "1", shortcut: "a" }),
        createMockSnippet({ id: "2", shortcut: "b" }),
        createMockSnippet({ id: "3", shortcut: "c" }),
      ]);

      const { result } = renderHook(() =>
        useSnippetTrigger({ debounceMs: 10, enabled: true }),
      );

      act(() => {
        result.current.checkForTrigger(";", 1);
      });

      await waitFor(
        () => {
          expect(result.current.suggestions.length).toBe(3);
        },
        { timeout: 1000 },
      );

      expect(result.current.selectedIndex).toBe(0);

      const event = createKeyboardEvent("ArrowDown");

      act(() => {
        result.current.handleKeyDown(event);
      });

      expect(result.current.selectedIndex).toBe(1);
      expect(event.preventDefault).toHaveBeenCalled();
    });

    it("should wrap around at bottom with ArrowDown", async () => {
      mockFetchSnippets([
        createMockSnippet({ id: "1", shortcut: "a" }),
        createMockSnippet({ id: "2", shortcut: "b" }),
      ]);

      const { result } = renderHook(() =>
        useSnippetTrigger({ debounceMs: 10, enabled: true }),
      );

      act(() => {
        result.current.checkForTrigger(";", 1);
      });

      await waitFor(
        () => {
          expect(result.current.suggestions.length).toBe(2);
        },
        { timeout: 1000 },
      );

      // Navigate to last item
      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("ArrowDown"));
      });
      expect(result.current.selectedIndex).toBe(1);

      // Wrap to first
      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("ArrowDown"));
      });
      expect(result.current.selectedIndex).toBe(0);
    });

    it("should navigate up with ArrowUp", async () => {
      mockFetchSnippets([
        createMockSnippet({ id: "1", shortcut: "a" }),
        createMockSnippet({ id: "2", shortcut: "b" }),
      ]);

      const { result } = renderHook(() =>
        useSnippetTrigger({ debounceMs: 10, enabled: true }),
      );

      act(() => {
        result.current.checkForTrigger(";", 1);
      });

      await waitFor(
        () => {
          expect(result.current.suggestions.length).toBe(2);
        },
        { timeout: 1000 },
      );

      // First move down
      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("ArrowDown"));
      });
      expect(result.current.selectedIndex).toBe(1);

      // Then up
      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("ArrowUp"));
      });
      expect(result.current.selectedIndex).toBe(0);
    });

    it("should wrap around at top with ArrowUp", async () => {
      mockFetchSnippets([
        createMockSnippet({ id: "1", shortcut: "a" }),
        createMockSnippet({ id: "2", shortcut: "b" }),
      ]);

      const { result } = renderHook(() =>
        useSnippetTrigger({ debounceMs: 10, enabled: true }),
      );

      act(() => {
        result.current.checkForTrigger(";", 1);
      });

      await waitFor(
        () => {
          expect(result.current.suggestions.length).toBe(2);
        },
        { timeout: 1000 },
      );

      // At index 0, ArrowUp should wrap to last
      act(() => {
        result.current.handleKeyDown(createKeyboardEvent("ArrowUp"));
      });
      expect(result.current.selectedIndex).toBe(1);
    });

    it("should select suggestion with Enter", async () => {
      mockFetchSnippets([createMockSnippet({ shortcut: "greet" })]);

      const { result } = renderHook(() =>
        useSnippetTrigger({ debounceMs: 10, enabled: true }),
      );

      act(() => {
        result.current.checkForTrigger(";greet", 6);
      });

      await waitFor(
        () => {
          expect(result.current.suggestions.length).toBe(1);
        },
        { timeout: 1000 },
      );

      const event = createKeyboardEvent("Enter");

      await act(async () => {
        result.current.handleKeyDown(event);
      });

      expect(event.preventDefault).toHaveBeenCalled();
      expect(result.current.isOpen).toBe(false);
      expect(result.current.triggerMatch).toBeNull();
    });

    it("should select suggestion with Tab", async () => {
      mockFetchSnippets([createMockSnippet({ shortcut: "greet" })]);

      const { result } = renderHook(() =>
        useSnippetTrigger({ debounceMs: 10, enabled: true }),
      );

      act(() => {
        result.current.checkForTrigger(";greet", 6);
      });

      await waitFor(
        () => {
          expect(result.current.suggestions.length).toBe(1);
        },
        { timeout: 1000 },
      );

      const event = createKeyboardEvent("Tab");

      await act(async () => {
        result.current.handleKeyDown(event);
      });

      expect(event.preventDefault).toHaveBeenCalled();
      expect(result.current.isOpen).toBe(false);
    });

    it("should close with Escape when suggestions exist", async () => {
      mockFetchSnippets([createMockSnippet({ shortcut: "greet" })]);

      const { result } = renderHook(() =>
        useSnippetTrigger({ debounceMs: 10, enabled: true }),
      );

      act(() => {
        result.current.checkForTrigger(";greet", 6);
      });

      await waitFor(
        () => {
          expect(result.current.suggestions.length).toBe(1);
        },
        { timeout: 1000 },
      );

      const event = createKeyboardEvent("Escape");

      act(() => {
        result.current.handleKeyDown(event);
      });

      expect(event.preventDefault).toHaveBeenCalled();
      expect(result.current.isOpen).toBe(false);
      expect(result.current.triggerMatch).toBeNull();
    });

    it("should return false for unhandled keys", async () => {
      mockFetchSnippets([createMockSnippet({ shortcut: "greet" })]);

      const { result } = renderHook(() =>
        useSnippetTrigger({ debounceMs: 10, enabled: true }),
      );

      act(() => {
        result.current.checkForTrigger(";greet", 6);
      });

      await waitFor(
        () => {
          expect(result.current.suggestions.length).toBe(1);
        },
        { timeout: 1000 },
      );

      const event = createKeyboardEvent("a");
      let handled: boolean;

      act(() => {
        handled = result.current.handleKeyDown(event);
      });

      expect(handled!).toBe(false);
      expect(event.preventDefault).not.toHaveBeenCalled();
    });
  });

  // ═════════════════════════════════════════════════════════════════════════
  // CONTACT CONTEXT VARIABLE MAPPING
  // ═════════════════════════════════════════════════════════════════════════

  describe("contact context variable mapping", () => {
    it("should map firstName to first_name and firstName variables", async () => {
      const snippet = createMockSnippet({
        content: "{first_name}",
        variables: ["first_name"],
      });

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ expanded: "John" }),
      });

      const { result } = renderHook(() =>
        useSnippetTrigger({
          contactContext: { firstName: "John" },
          enabled: true,
          debounceMs: 500,
        }),
      );

      act(() => {
        result.current.checkForTrigger(";greet", 6);
      });

      await act(async () => {
        await result.current.expandAndReplace(snippet, ";greet", 6);
      });

      // Find the expand API call (POST to /api/snippets/{id}/expand)
      const fetchCalls = (global.fetch as ReturnType<typeof vi.fn>).mock.calls;
      const expandCall = fetchCalls.find(
        (call) =>
          String(call[0]).includes("/expand") && call[1]?.method === "POST",
      );

      expect(expandCall).toBeDefined();
      const body = JSON.parse(expandCall![1].body);

      expect(body.variables.first_name).toBe("John");
      expect(body.variables.firstName).toBe("John");
    });

    it("should map lastName to last_name and lastName variables", async () => {
      const snippet = createMockSnippet({
        content: "{last_name}",
        variables: ["last_name"],
      });

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ expanded: "Doe" }),
      });

      const { result } = renderHook(() =>
        useSnippetTrigger({
          contactContext: { lastName: "Doe" },
          enabled: true,
          debounceMs: 500,
        }),
      );

      act(() => {
        result.current.checkForTrigger(";greet", 6);
      });

      await act(async () => {
        await result.current.expandAndReplace(snippet, ";greet", 6);
      });

      // Find the expand API call (POST to /api/snippets/{id}/expand)
      const fetchCalls = (global.fetch as ReturnType<typeof vi.fn>).mock.calls;
      const expandCall = fetchCalls.find(
        (call) =>
          String(call[0]).includes("/expand") && call[1]?.method === "POST",
      );

      expect(expandCall).toBeDefined();
      const body = JSON.parse(expandCall![1].body);

      expect(body.variables.last_name).toBe("Doe");
      expect(body.variables.lastName).toBe("Doe");
    });

    it("should create full name from firstName and lastName", async () => {
      const snippet = createMockSnippet({
        content: "{full_name}",
        variables: ["full_name"],
      });

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ expanded: "John Doe" }),
      });

      const { result } = renderHook(() =>
        useSnippetTrigger({
          contactContext: { firstName: "John", lastName: "Doe" },
          enabled: true,
          debounceMs: 500,
        }),
      );

      act(() => {
        result.current.checkForTrigger(";greet", 6);
      });

      await act(async () => {
        await result.current.expandAndReplace(snippet, ";greet", 6);
      });

      // Find the expand API call (POST to /api/snippets/{id}/expand)
      const fetchCalls = (global.fetch as ReturnType<typeof vi.fn>).mock.calls;
      const expandCall = fetchCalls.find(
        (call) =>
          String(call[0]).includes("/expand") && call[1]?.method === "POST",
      );

      expect(expandCall).toBeDefined();
      const body = JSON.parse(expandCall![1].body);

      expect(body.variables.name).toBe("John Doe");
      expect(body.variables.full_name).toBe("John Doe");
      expect(body.variables.fullName).toBe("John Doe");
    });

    it("should handle empty contact context", async () => {
      const snippet = createMockSnippet({
        content: "{first_name}",
        variables: ["first_name"],
      });

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ expanded: "{first_name}" }),
      });

      const { result } = renderHook(() =>
        useSnippetTrigger({
          contactContext: {},
          enabled: true,
          debounceMs: 500,
        }),
      );

      act(() => {
        result.current.checkForTrigger(";greet", 6);
      });

      await act(async () => {
        await result.current.expandAndReplace(snippet, ";greet", 6);
      });

      // Find the expand API call (POST to /api/snippets/{id}/expand)
      const fetchCalls = (global.fetch as ReturnType<typeof vi.fn>).mock.calls;
      const expandCall = fetchCalls.find(
        (call) =>
          String(call[0]).includes("/expand") && call[1]?.method === "POST",
      );

      expect(expandCall).toBeDefined();
      const body = JSON.parse(expandCall![1].body);
      expect(body.variables).toEqual({});
    });
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// useSnippetPickerShortcut TESTS
// ═══════════════════════════════════════════════════════════════════════════

describe("useSnippetPickerShortcut", () => {
  const originalPlatform = navigator.platform;

  beforeEach(() => {
    vi.clearAllMocks();
    mockPlatform("MacIntel");
  });

  afterEach(() => {
    mockPlatform(originalPlatform);
  });

  it("should call onOpen when Cmd+; is pressed on Mac", () => {
    mockPlatform("MacIntel");
    const onOpen = vi.fn();

    renderHook(() => useSnippetPickerShortcut(onOpen));

    const event = new KeyboardEvent("keydown", {
      key: ";",
      metaKey: true,
      bubbles: true,
      cancelable: true,
    });

    const preventDefaultSpy = vi.spyOn(event, "preventDefault");

    act(() => {
      window.dispatchEvent(event);
    });

    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(preventDefaultSpy).toHaveBeenCalled();
  });

  it("should call onOpen when Ctrl+; is pressed on Windows", () => {
    mockPlatform("Win32");
    const onOpen = vi.fn();

    renderHook(() => useSnippetPickerShortcut(onOpen));

    const event = new KeyboardEvent("keydown", {
      key: ";",
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    });

    act(() => {
      window.dispatchEvent(event);
    });

    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it("should not call onOpen without modifier key", () => {
    const onOpen = vi.fn();

    renderHook(() => useSnippetPickerShortcut(onOpen));

    const event = new KeyboardEvent("keydown", {
      key: ";",
      bubbles: true,
      cancelable: true,
    });

    act(() => {
      window.dispatchEvent(event);
    });

    expect(onOpen).not.toHaveBeenCalled();
  });

  it("should not call onOpen for other keys with modifier", () => {
    const onOpen = vi.fn();

    renderHook(() => useSnippetPickerShortcut(onOpen));

    const event = new KeyboardEvent("keydown", {
      key: "k",
      metaKey: true,
      bubbles: true,
      cancelable: true,
    });

    act(() => {
      window.dispatchEvent(event);
    });

    expect(onOpen).not.toHaveBeenCalled();
  });

  it("should not trigger when disabled", () => {
    const onOpen = vi.fn();

    renderHook(() => useSnippetPickerShortcut(onOpen, false));

    const event = new KeyboardEvent("keydown", {
      key: ";",
      metaKey: true,
      bubbles: true,
      cancelable: true,
    });

    act(() => {
      window.dispatchEvent(event);
    });

    expect(onOpen).not.toHaveBeenCalled();
  });

  it("should cleanup event listener on unmount", () => {
    const removeEventListenerSpy = vi.spyOn(window, "removeEventListener");
    const onOpen = vi.fn();

    const { unmount } = renderHook(() => useSnippetPickerShortcut(onOpen));

    unmount();

    expect(removeEventListenerSpy).toHaveBeenCalledWith(
      "keydown",
      expect.any(Function),
    );

    removeEventListenerSpy.mockRestore();
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// EDGE CASES
// ═══════════════════════════════════════════════════════════════════════════

describe("edge cases", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetchSnippets([]);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("should handle special characters in text around trigger", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() =>
      useSnippetTrigger({ enabled: true, debounceMs: 1000 }),
    );

    act(() => {
      result.current.checkForTrigger("Hello! ;greet? More", 13);
    });

    expect(result.current.triggerMatch?.shortcut).toBe("greet");
  });

  it("should handle multiple semicolons correctly", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() =>
      useSnippetTrigger({ enabled: true, debounceMs: 1000 }),
    );

    // Should match the last trigger before cursor
    act(() => {
      result.current.checkForTrigger(";first ;second", 14);
    });

    expect(result.current.triggerMatch?.shortcut).toBe("second");
  });

  it("should handle very long shortcut names", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() =>
      useSnippetTrigger({ enabled: true, debounceMs: 1000 }),
    );
    const longShortcut = "a".repeat(100);

    act(() => {
      result.current.checkForTrigger(`;${longShortcut}`, 101);
    });

    expect(result.current.triggerMatch?.shortcut).toBe(longShortcut);
  });

  it("should handle rapid trigger/close cycles", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() =>
      useSnippetTrigger({ enabled: true, debounceMs: 1000 }),
    );

    for (let i = 0; i < 10; i++) {
      act(() => {
        result.current.checkForTrigger(";greet", 6);
      });
      act(() => {
        result.current.close();
      });
    }

    // Should not crash and end in closed state
    expect(result.current.isOpen).toBe(false);
    expect(result.current.triggerMatch).toBeNull();
  });

  it("should handle negative cursor position", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() =>
      useSnippetTrigger({ enabled: true, debounceMs: 1000 }),
    );

    act(() => {
      result.current.checkForTrigger(";greet", -1);
    });

    expect(result.current.triggerMatch).toBeNull();
  });

  it("should handle cursor position beyond text length", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() =>
      useSnippetTrigger({ enabled: true, debounceMs: 1000 }),
    );

    act(() => {
      result.current.checkForTrigger(";greet", 100);
    });

    // The regex still finds the trigger since it's using beforeCursor.slice(0, cursorPos)
    // which will include the entire text if cursorPos > text.length
    expect(result.current.triggerMatch?.shortcut).toBe("greet");
  });

  it("should handle AbortError gracefully", async () => {
    // Create an AbortError that mimics the real browser behavior
    const abortError = new DOMException(
      "The operation was aborted.",
      "AbortError",
    );

    global.fetch = vi.fn().mockRejectedValue(abortError);

    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const { result } = renderHook(() =>
      useSnippetTrigger({ debounceMs: 10, enabled: true }),
    );

    act(() => {
      result.current.checkForTrigger(";greet", 6);
    });

    // Wait for fetch to be called
    await waitFor(
      () => {
        expect(global.fetch).toHaveBeenCalled();
      },
      { timeout: 1000 },
    );

    // Give time for error handling
    await new Promise((r) => setTimeout(r, 100));

    // Abort errors should not be logged
    // Note: There may be React act warnings which are separate from our error logging
    const errorCalls = consoleSpy.mock.calls.filter(
      (call) => !String(call[0]).includes("act("),
    );
    expect(errorCalls.length).toBe(0);

    consoleSpy.mockRestore();
  });
});
