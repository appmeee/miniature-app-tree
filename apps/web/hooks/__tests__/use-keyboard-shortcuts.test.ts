/**
 * Tests for useKeyboardShortcuts hook
 *
 * Covers keyboard event handling, shortcut registration, cleanup,
 * overlay detection, input context, and convenience hooks.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";
import {
  useKeyboardShortcuts,
  useShortcut,
  useModifierSymbols,
  useInputContext,
  useKeyboardShortcutsDialog,
  isOverlayOpen,
  invalidateOverlayCache,
} from "../use-keyboard-shortcuts";
import { shortcutRegistry } from "@/lib/keyboard/shortcuts";

// ═══════════════════════════════════════════════════════════════════════════
// TEST UTILITIES
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Creates a keyboard event with the specified options
 */
function createKeyboardEvent(
  key: string,
  options: {
    metaKey?: boolean;
    ctrlKey?: boolean;
    shiftKey?: boolean;
    altKey?: boolean;
  } = {},
): KeyboardEvent {
  return new KeyboardEvent("keydown", {
    key,
    bubbles: true,
    cancelable: true,
    metaKey: options.metaKey ?? false,
    ctrlKey: options.ctrlKey ?? false,
    shiftKey: options.shiftKey ?? false,
    altKey: options.altKey ?? false,
  });
}

/**
 * Simulates pressing a key on the document body (to ensure proper target)
 */
function pressKey(
  key: string,
  options: {
    metaKey?: boolean;
    ctrlKey?: boolean;
    shiftKey?: boolean;
    altKey?: boolean;
  } = {},
): void {
  const event = createKeyboardEvent(key, options);
  // Dispatch on document.body to ensure event.target is a proper DOM element
  // The event bubbles up to window where the hook listens
  document.body.dispatchEvent(event);
}

/**
 * Mock navigator.platform
 */
function mockPlatform(platform: string): void {
  Object.defineProperty(navigator, "platform", {
    value: platform,
    configurable: true,
  });
}

/**
 * Clears all child nodes from document.body safely
 */
function clearDocumentBody(): void {
  while (document.body.firstChild) {
    document.body.removeChild(document.body.firstChild);
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// SETUP & TEARDOWN
// ═══════════════════════════════════════════════════════════════════════════

describe("useKeyboardShortcuts", () => {
  const originalPlatform = navigator.platform;

  beforeEach(() => {
    vi.clearAllMocks();
    invalidateOverlayCache();
    // Reset platform to a known state
    mockPlatform("MacIntel");
  });

  afterEach(() => {
    mockPlatform(originalPlatform);
  });

  // ═════════════════════════════════════════════════════════════════════════
  // BASIC HOOK BEHAVIOR
  // ═════════════════════════════════════════════════════════════════════════

  describe("basic hook behavior", () => {
    it("should return shortcuts and utilities", () => {
      const handler = vi.fn();
      const { result } = renderHook(() =>
        useKeyboardShortcuts({
          shortcuts: [{ action: "email.compose", handler }],
        }),
      );

      expect(result.current.shortcuts).toBeDefined();
      expect(Array.isArray(result.current.shortcuts)).toBe(true);
      expect(result.current.shortcutsByCategory).toBeDefined();
      expect(result.current.isEnabled).toBe(true);
      expect(typeof result.current.disable).toBe("function");
      expect(typeof result.current.enable).toBe("function");
      expect(typeof result.current.formatShortcut).toBe("function");
    });

    it("should initialize with enabled state from options", () => {
      const handler = vi.fn();
      const { result } = renderHook(() =>
        useKeyboardShortcuts({
          shortcuts: [{ action: "email.compose", handler }],
          enabled: false,
        }),
      );

      expect(result.current.isEnabled).toBe(false);
    });

    it("should detect Mac platform after mount", async () => {
      mockPlatform("MacIntel");
      const handler = vi.fn();
      const { result } = renderHook(() =>
        useKeyboardShortcuts({
          shortcuts: [{ action: "email.compose", handler }],
        }),
      );

      await waitFor(() => {
        expect(result.current.isMac).toBe(true);
      });
    });

    it("should detect Windows/Linux platform", async () => {
      mockPlatform("Win32");
      const handler = vi.fn();
      const { result } = renderHook(() =>
        useKeyboardShortcuts({
          shortcuts: [{ action: "email.compose", handler }],
        }),
      );

      await waitFor(() => {
        expect(result.current.isMac).toBe(false);
      });
    });
  });

  // ═════════════════════════════════════════════════════════════════════════
  // SHORTCUT REGISTRATION
  // ═════════════════════════════════════════════════════════════════════════

  describe("shortcut registration", () => {
    it("should register shortcut handlers", () => {
      const handler = vi.fn();
      renderHook(() =>
        useKeyboardShortcuts({
          shortcuts: [{ action: "email.compose", handler }],
        }),
      );

      const registeredHandler = shortcutRegistry.getHandler("email.compose");
      expect(registeredHandler).toBeDefined();
    });

    it("should register multiple shortcuts", () => {
      const handler1 = vi.fn();
      const handler2 = vi.fn();
      renderHook(() =>
        useKeyboardShortcuts({
          shortcuts: [
            { action: "email.compose", handler: handler1 },
            { action: "email.reply", handler: handler2 },
          ],
        }),
      );

      expect(shortcutRegistry.getHandler("email.compose")).toBeDefined();
      expect(shortcutRegistry.getHandler("email.reply")).toBeDefined();
    });

    it("should not register disabled shortcuts", () => {
      const handler = vi.fn();
      renderHook(() =>
        useKeyboardShortcuts({
          shortcuts: [{ action: "test.disabled", handler, enabled: false }],
        }),
      );

      expect(shortcutRegistry.getHandler("test.disabled")).toBeUndefined();
    });

    it("should cleanup handlers on unmount", () => {
      const handler = vi.fn();
      const { unmount } = renderHook(() =>
        useKeyboardShortcuts({
          shortcuts: [{ action: "email.compose", handler }],
        }),
      );

      expect(shortcutRegistry.getHandler("email.compose")).toBeDefined();

      unmount();

      expect(shortcutRegistry.getHandler("email.compose")).toBeUndefined();
    });

    it("should re-register handlers when shortcuts config changes", () => {
      const handler1 = vi.fn();
      const handler2 = vi.fn();

      const { rerender } = renderHook(
        ({ shortcuts }) =>
          useKeyboardShortcuts({
            shortcuts,
          }),
        {
          initialProps: {
            shortcuts: [{ action: "email.compose", handler: handler1 }],
          },
        },
      );

      const firstHandler = shortcutRegistry.getHandler("email.compose");

      rerender({
        shortcuts: [{ action: "email.compose", handler: handler2 }],
      });

      const secondHandler = shortcutRegistry.getHandler("email.compose");

      // The handler should be different after rerender
      expect(firstHandler).not.toBe(secondHandler);
    });
  });

  // ═════════════════════════════════════════════════════════════════════════
  // KEYBOARD EVENT HANDLING
  // ═════════════════════════════════════════════════════════════════════════

  describe("keyboard event handling", () => {
    it("should trigger handler when shortcut key is pressed", async () => {
      const handler = vi.fn();
      renderHook(() =>
        useKeyboardShortcuts({
          shortcuts: [{ action: "email.compose", handler }],
        }),
      );

      // 'c' is the key for email.compose
      pressKey("c");

      await waitFor(() => {
        expect(handler).toHaveBeenCalledTimes(1);
      });
    });

    it("should handle Cmd modifier on Mac", async () => {
      mockPlatform("MacIntel");
      const handler = vi.fn();
      renderHook(() =>
        useKeyboardShortcuts({
          shortcuts: [{ action: "search.focus", handler }],
        }),
      );

      // search.focus requires cmd+k
      pressKey("k", { metaKey: true });

      await waitFor(() => {
        expect(handler).toHaveBeenCalledTimes(1);
      });
    });

    it("should handle Ctrl modifier on Windows", async () => {
      mockPlatform("Win32");
      const handler = vi.fn();
      renderHook(() =>
        useKeyboardShortcuts({
          shortcuts: [{ action: "search.focus", handler }],
        }),
      );

      // search.focus requires cmd+k (ctrl on windows)
      pressKey("k", { ctrlKey: true });

      await waitFor(() => {
        expect(handler).toHaveBeenCalledTimes(1);
      });
    });

    it("should handle Shift modifier", async () => {
      const handler = vi.fn();
      renderHook(() =>
        useKeyboardShortcuts({
          shortcuts: [{ action: "email.markRead", handler }],
        }),
      );

      // email.markRead requires shift+i
      pressKey("i", { shiftKey: true });

      await waitFor(() => {
        expect(handler).toHaveBeenCalledTimes(1);
      });
    });

    it("should handle combined modifiers", async () => {
      mockPlatform("MacIntel");
      const handler = vi.fn();
      renderHook(() =>
        useKeyboardShortcuts({
          shortcuts: [{ action: "compose.discard", handler }],
        }),
      );

      // compose.discard requires cmd+shift+d
      pressKey("d", { metaKey: true, shiftKey: true });

      await waitFor(() => {
        expect(handler).toHaveBeenCalledTimes(1);
      });
    });

    it("should not trigger when wrong modifiers are pressed", () => {
      const handler = vi.fn();
      renderHook(() =>
        useKeyboardShortcuts({
          shortcuts: [{ action: "email.compose", handler }],
        }),
      );

      // email.compose just requires 'c', but we're pressing cmd+c
      pressKey("c", { metaKey: true });

      expect(handler).not.toHaveBeenCalled();
    });

    it("should not trigger when shortcuts are disabled", () => {
      const handler = vi.fn();
      renderHook(() =>
        useKeyboardShortcuts({
          shortcuts: [{ action: "email.compose", handler }],
          enabled: false,
        }),
      );

      pressKey("c");

      expect(handler).not.toHaveBeenCalled();
    });

    it("should prevent default and stop propagation when handler is called", async () => {
      const handler = vi.fn();
      renderHook(() =>
        useKeyboardShortcuts({
          shortcuts: [{ action: "email.compose", handler }],
        }),
      );

      const event = createKeyboardEvent("c");
      const preventDefaultSpy = vi.spyOn(event, "preventDefault");
      const stopPropagationSpy = vi.spyOn(event, "stopPropagation");

      document.body.dispatchEvent(event);

      await waitFor(() => {
        expect(preventDefaultSpy).toHaveBeenCalled();
        expect(stopPropagationSpy).toHaveBeenCalled();
      });
    });
  });

  // ═════════════════════════════════════════════════════════════════════════
  // ENABLE/DISABLE CONTROLS
  // ═════════════════════════════════════════════════════════════════════════

  describe("enable/disable controls", () => {
    it("should disable shortcuts via disable function", async () => {
      const handler = vi.fn();
      const { result } = renderHook(() =>
        useKeyboardShortcuts({
          shortcuts: [{ action: "email.compose", handler }],
        }),
      );

      act(() => {
        result.current.disable();
      });

      expect(result.current.isEnabled).toBe(false);

      pressKey("c");

      // Handler should not be called since disabled
      expect(handler).not.toHaveBeenCalled();
    });

    it("should re-enable shortcuts via enable function", async () => {
      const handler = vi.fn();
      const { result } = renderHook(() =>
        useKeyboardShortcuts({
          shortcuts: [{ action: "email.compose", handler }],
          enabled: false,
        }),
      );

      expect(result.current.isEnabled).toBe(false);

      act(() => {
        result.current.enable();
      });

      expect(result.current.isEnabled).toBe(true);

      pressKey("c");

      await waitFor(() => {
        expect(handler).toHaveBeenCalledTimes(1);
      });
    });

    it("should update enabled state when global prop changes", async () => {
      const handler = vi.fn();
      const { result, rerender } = renderHook(
        ({ enabled }) =>
          useKeyboardShortcuts({
            shortcuts: [{ action: "email.compose", handler }],
            enabled,
          }),
        {
          initialProps: { enabled: true },
        },
      );

      expect(result.current.isEnabled).toBe(true);

      rerender({ enabled: false });

      await waitFor(() => {
        expect(result.current.isEnabled).toBe(false);
      });
    });
  });

  // ═════════════════════════════════════════════════════════════════════════
  // INPUT CONTEXT
  // ═════════════════════════════════════════════════════════════════════════

  describe("input context handling", () => {
    it("should not trigger shortcuts when typing in input", () => {
      const handler = vi.fn();
      renderHook(() =>
        useKeyboardShortcuts({
          shortcuts: [{ action: "email.compose", handler }],
        }),
      );

      const input = document.createElement("input");
      document.body.appendChild(input);
      input.focus();

      // Dispatch event directly on the input element (bubbles to window)
      const event = createKeyboardEvent("c");
      input.dispatchEvent(event);

      expect(handler).not.toHaveBeenCalled();

      document.body.removeChild(input);
    });

    it("should not trigger shortcuts when typing in textarea", () => {
      const handler = vi.fn();
      renderHook(() =>
        useKeyboardShortcuts({
          shortcuts: [{ action: "email.compose", handler }],
        }),
      );

      const textarea = document.createElement("textarea");
      document.body.appendChild(textarea);
      textarea.focus();

      // Dispatch event directly on the textarea element (bubbles to window)
      const event = createKeyboardEvent("c");
      textarea.dispatchEvent(event);

      expect(handler).not.toHaveBeenCalled();

      document.body.removeChild(textarea);
    });

    it("should not trigger shortcuts when in contenteditable", () => {
      const handler = vi.fn();
      renderHook(() =>
        useKeyboardShortcuts({
          shortcuts: [{ action: "email.compose", handler }],
        }),
      );

      const div = document.createElement("div");
      // Use setAttribute to ensure the attribute selector works in jsdom
      div.setAttribute("contenteditable", "true");
      document.body.appendChild(div);
      div.focus();

      // Dispatch event directly on the contenteditable element (bubbles to window)
      const event = createKeyboardEvent("c");
      div.dispatchEvent(event);

      expect(handler).not.toHaveBeenCalled();

      document.body.removeChild(div);
    });

    it("should trigger shortcuts in inputs when allowInInputs is true", async () => {
      const handler = vi.fn();
      renderHook(() =>
        useKeyboardShortcuts({
          shortcuts: [{ action: "email.compose", handler }],
          allowInInputs: true,
        }),
      );

      const input = document.createElement("input");
      document.body.appendChild(input);
      input.focus();

      // Dispatch event directly on the input element (bubbles to window)
      const event = createKeyboardEvent("c");
      input.dispatchEvent(event);

      await waitFor(() => {
        expect(handler).toHaveBeenCalledTimes(1);
      });

      document.body.removeChild(input);
    });
  });

  // ═════════════════════════════════════════════════════════════════════════
  // FORMAT SHORTCUT
  // ═════════════════════════════════════════════════════════════════════════

  describe("formatShortcut", () => {
    it("should format shortcut for Mac display", async () => {
      mockPlatform("MacIntel");
      const handler = vi.fn();
      const { result } = renderHook(() =>
        useKeyboardShortcuts({
          shortcuts: [{ action: "email.compose", handler }],
        }),
      );

      await waitFor(() => {
        expect(result.current.isMac).toBe(true);
      });

      const shortcut = result.current.shortcuts.find(
        (s) => s.action === "search.focus",
      );
      if (shortcut) {
        const formatted = result.current.formatShortcut(shortcut);
        expect(formatted).toContain("\u2318"); // Command symbol
        expect(formatted).toContain("K");
      }
    });

    it("should format shortcut for Windows display", async () => {
      mockPlatform("Win32");
      const handler = vi.fn();
      const { result } = renderHook(() =>
        useKeyboardShortcuts({
          shortcuts: [{ action: "email.compose", handler }],
        }),
      );

      await waitFor(() => {
        expect(result.current.isMac).toBe(false);
      });

      const shortcut = result.current.shortcuts.find(
        (s) => s.action === "search.focus",
      );
      if (shortcut) {
        const formatted = result.current.formatShortcut(shortcut);
        expect(formatted).toContain("Ctrl");
        expect(formatted).toContain("K");
      }
    });
  });

  // ═════════════════════════════════════════════════════════════════════════
  // SHORTCUTS BY CATEGORY
  // ═════════════════════════════════════════════════════════════════════════

  describe("shortcutsByCategory", () => {
    it("should group shortcuts by category", () => {
      const handler = vi.fn();
      const { result } = renderHook(() =>
        useKeyboardShortcuts({
          shortcuts: [{ action: "email.compose", handler }],
        }),
      );

      const categories = result.current.shortcutsByCategory;

      expect(categories.navigation).toBeDefined();
      expect(categories.email).toBeDefined();
      expect(categories.compose).toBeDefined();
      expect(categories.search).toBeDefined();
      expect(categories.view).toBeDefined();
      expect(categories.general).toBeDefined();

      // Check that email.compose is in email category
      const emailShortcuts = categories.email;
      const composeShortcut = emailShortcuts.find(
        (s) => s.action === "email.compose",
      );
      expect(composeShortcut).toBeDefined();
    });
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// OVERLAY DETECTION TESTS
// ═══════════════════════════════════════════════════════════════════════════

describe("isOverlayOpen", () => {
  beforeEach(() => {
    invalidateOverlayCache();
  });

  afterEach(() => {
    // Clean up any test elements
    clearDocumentBody();
    invalidateOverlayCache();
  });

  it("should return false when no overlays are open", () => {
    expect(isOverlayOpen()).toBe(false);
  });

  it("should detect Radix popper content", () => {
    const div = document.createElement("div");
    div.setAttribute("data-radix-popper-content-wrapper", "");
    document.body.appendChild(div);

    expect(isOverlayOpen()).toBe(true);
  });

  it("should detect open dialog with role", () => {
    const div = document.createElement("div");
    div.setAttribute("data-state", "open");
    div.setAttribute("role", "dialog");
    document.body.appendChild(div);

    expect(isOverlayOpen()).toBe(true);
  });

  it("should detect aria-modal dialogs", () => {
    const div = document.createElement("div");
    div.setAttribute("aria-modal", "true");
    document.body.appendChild(div);

    expect(isOverlayOpen()).toBe(true);
  });

  it("should detect visible dialogs", () => {
    const div = document.createElement("div");
    div.setAttribute("role", "dialog");
    div.style.display = "block";
    document.body.appendChild(div);

    expect(isOverlayOpen()).toBe(true);
  });

  it("should not detect hidden dialogs", () => {
    const div = document.createElement("div");
    div.setAttribute("role", "dialog");
    div.style.display = "none";
    document.body.appendChild(div);

    expect(isOverlayOpen()).toBe(false);
  });

  it("should cache overlay state", () => {
    // First call
    const result1 = isOverlayOpen();

    // Add overlay after first check
    const div = document.createElement("div");
    div.setAttribute("data-radix-popper-content-wrapper", "");
    document.body.appendChild(div);

    // Second call should return cached value
    const result2 = isOverlayOpen();

    // Cache TTL is 50ms, so this should still be cached
    expect(result2).toBe(result1);
  });

  it("should invalidate cache", () => {
    // First call - no overlays
    expect(isOverlayOpen()).toBe(false);

    // Add overlay
    const div = document.createElement("div");
    div.setAttribute("data-radix-popper-content-wrapper", "");
    document.body.appendChild(div);

    // Invalidate cache
    invalidateOverlayCache();

    // Should now detect the overlay
    expect(isOverlayOpen()).toBe(true);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// CONVENIENCE HOOKS TESTS
// ═══════════════════════════════════════════════════════════════════════════

describe("useShortcut", () => {
  afterEach(() => {
    // Clean up handlers
    shortcutRegistry.unregisterShortcut("email.compose");
  });

  it("should register a single shortcut", () => {
    const handler = vi.fn();
    renderHook(() => useShortcut("email.compose", handler));

    expect(shortcutRegistry.getHandler("email.compose")).toBeDefined();
  });

  it("should not register when disabled", () => {
    const handler = vi.fn();
    renderHook(() => useShortcut("email.compose", handler, false));

    expect(shortcutRegistry.getHandler("email.compose")).toBeUndefined();
  });

  it("should cleanup on unmount", () => {
    const handler = vi.fn();
    const { unmount } = renderHook(() => useShortcut("email.compose", handler));

    expect(shortcutRegistry.getHandler("email.compose")).toBeDefined();

    unmount();

    expect(shortcutRegistry.getHandler("email.compose")).toBeUndefined();
  });
});

describe("useModifierSymbols", () => {
  const originalPlatform = navigator.platform;

  afterEach(() => {
    mockPlatform(originalPlatform);
  });

  it("should return Mac symbols on Mac", async () => {
    mockPlatform("MacIntel");
    const { result } = renderHook(() => useModifierSymbols());

    await waitFor(() => {
      expect(result.current.cmd).toBe("\u2318");
      expect(result.current.alt).toBe("\u2325");
      expect(result.current.shift).toBe("\u21E7");
    });
  });

  it("should return text labels on Windows", async () => {
    mockPlatform("Win32");
    const { result } = renderHook(() => useModifierSymbols());

    await waitFor(() => {
      expect(result.current.cmd).toBe("Ctrl");
      expect(result.current.alt).toBe("Alt");
      expect(result.current.shift).toBe("Shift");
    });
  });
});

describe("useInputContext", () => {
  it("should return false when no input is focused", () => {
    const { result } = renderHook(() => useInputContext());
    expect(result.current).toBe(false);
  });

  it("should detect when input is focused", async () => {
    const { result } = renderHook(() => useInputContext());

    const input = document.createElement("input");
    document.body.appendChild(input);

    act(() => {
      input.focus();
      document.dispatchEvent(new Event("focusin", { bubbles: true }));
    });

    await waitFor(() => {
      expect(result.current).toBe(true);
    });

    document.body.removeChild(input);
  });

  it("should detect when textarea is focused", async () => {
    const { result } = renderHook(() => useInputContext());

    const textarea = document.createElement("textarea");
    document.body.appendChild(textarea);

    act(() => {
      textarea.focus();
      document.dispatchEvent(new Event("focusin", { bubbles: true }));
    });

    await waitFor(() => {
      expect(result.current).toBe(true);
    });

    document.body.removeChild(textarea);
  });

  it("should cleanup event listeners on unmount", () => {
    const removeEventListenerSpy = vi.spyOn(document, "removeEventListener");
    const { unmount } = renderHook(() => useInputContext());

    unmount();

    expect(removeEventListenerSpy).toHaveBeenCalledWith(
      "focusin",
      expect.any(Function),
    );
    expect(removeEventListenerSpy).toHaveBeenCalledWith(
      "focusout",
      expect.any(Function),
    );

    removeEventListenerSpy.mockRestore();
  });
});

describe("useKeyboardShortcutsDialog", () => {
  afterEach(() => {
    shortcutRegistry.unregisterShortcut("general.help");
    shortcutRegistry.unregisterShortcut("general.shortcuts");
  });

  it("should start with dialog closed", () => {
    const { result } = renderHook(() => useKeyboardShortcutsDialog());
    expect(result.current.isOpen).toBe(false);
  });

  it("should open dialog via open function", () => {
    const { result } = renderHook(() => useKeyboardShortcutsDialog());

    act(() => {
      result.current.open();
    });

    expect(result.current.isOpen).toBe(true);
  });

  it("should close dialog via close function", () => {
    const { result } = renderHook(() => useKeyboardShortcutsDialog());

    act(() => {
      result.current.open();
    });
    expect(result.current.isOpen).toBe(true);

    act(() => {
      result.current.close();
    });
    expect(result.current.isOpen).toBe(false);
  });

  it("should toggle dialog state", () => {
    const { result } = renderHook(() => useKeyboardShortcutsDialog());

    act(() => {
      result.current.toggle();
    });
    expect(result.current.isOpen).toBe(true);

    act(() => {
      result.current.toggle();
    });
    expect(result.current.isOpen).toBe(false);
  });

  it("should register help shortcut", () => {
    renderHook(() => useKeyboardShortcutsDialog());

    expect(shortcutRegistry.getHandler("general.help")).toBeDefined();
    expect(shortcutRegistry.getHandler("general.shortcuts")).toBeDefined();
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// MODAL CONTEXT TESTS
// ═══════════════════════════════════════════════════════════════════════════

describe("modal context handling", () => {
  beforeEach(() => {
    invalidateOverlayCache();
    clearDocumentBody();
  });

  afterEach(() => {
    clearDocumentBody();
    invalidateOverlayCache();
  });

  it("should not trigger shortcuts when modal is open", () => {
    const handler = vi.fn();
    renderHook(() =>
      useKeyboardShortcuts({
        shortcuts: [{ action: "email.compose", handler }],
      }),
    );

    // Add an open modal
    const modal = document.createElement("div");
    modal.setAttribute("aria-modal", "true");
    document.body.appendChild(modal);
    invalidateOverlayCache();

    pressKey("c");

    expect(handler).not.toHaveBeenCalled();
  });

  it("should trigger shortcuts when modal is closed", async () => {
    const handler = vi.fn();
    renderHook(() =>
      useKeyboardShortcuts({
        shortcuts: [{ action: "email.compose", handler }],
      }),
    );

    // No modal, shortcuts should work
    pressKey("c");

    await waitFor(() => {
      expect(handler).toHaveBeenCalledTimes(1);
    });
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// EDGE CASES
// ═══════════════════════════════════════════════════════════════════════════

describe("edge cases", () => {
  it("should handle empty shortcuts array", () => {
    const { result } = renderHook(() =>
      useKeyboardShortcuts({
        shortcuts: [],
      }),
    );

    expect(result.current.shortcuts).toBeDefined();
    expect(result.current.isEnabled).toBe(true);
  });

  it("should handle undefined event.key", () => {
    const handler = vi.fn();
    renderHook(() =>
      useKeyboardShortcuts({
        shortcuts: [{ action: "email.compose", handler }],
      }),
    );

    // Create event with undefined key
    const event = new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
    });
    Object.defineProperty(event, "key", { value: undefined });
    document.body.dispatchEvent(event);

    // Should not crash and handler should not be called
    expect(handler).not.toHaveBeenCalled();
  });

  it("should handle rapid enable/disable toggling", () => {
    const handler = vi.fn();
    const { result } = renderHook(() =>
      useKeyboardShortcuts({
        shortcuts: [{ action: "email.compose", handler }],
      }),
    );

    act(() => {
      result.current.disable();
      result.current.enable();
      result.current.disable();
      result.current.enable();
    });

    expect(result.current.isEnabled).toBe(true);
  });

  it("should handle shortcuts with same action being registered multiple times", () => {
    const handler1 = vi.fn();
    const handler2 = vi.fn();

    const { unmount: unmount1 } = renderHook(() =>
      useKeyboardShortcuts({
        shortcuts: [{ action: "email.compose", handler: handler1 }],
      }),
    );

    // Second registration should override first
    const { unmount: unmount2 } = renderHook(() =>
      useKeyboardShortcuts({
        shortcuts: [{ action: "email.compose", handler: handler2 }],
      }),
    );

    unmount1();
    unmount2();
  });
});
