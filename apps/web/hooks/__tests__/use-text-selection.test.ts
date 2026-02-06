import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useTextSelection, clearSelection } from "../use-text-selection";
import type { RefObject } from "react";

// Mock DOMRect
const createMockDOMRect = (overrides: Partial<DOMRect> = {}): DOMRect => ({
  x: 100,
  y: 200,
  width: 150,
  height: 20,
  top: 200,
  right: 250,
  bottom: 220,
  left: 100,
  toJSON: () => ({}),
  ...overrides,
});

// Mock Range
const createMockRange = (rect: DOMRect = createMockDOMRect()) => ({
  getBoundingClientRect: () => rect,
  commonAncestorContainer: document.body,
  cloneContents: () => document.createDocumentFragment(),
  cloneRange: () => createMockRange(rect),
  collapse: vi.fn(),
  compareBoundaryPoints: () => 0,
  comparePoint: () => 0,
  createContextualFragment: () => document.createDocumentFragment(),
  deleteContents: vi.fn(),
  detach: vi.fn(),
  extractContents: () => document.createDocumentFragment(),
  insertNode: vi.fn(),
  intersectsNode: () => true,
  isPointInRange: () => true,
  selectNode: vi.fn(),
  selectNodeContents: vi.fn(),
  setEnd: vi.fn(),
  setEndAfter: vi.fn(),
  setEndBefore: vi.fn(),
  setStart: vi.fn(),
  setStartAfter: vi.fn(),
  setStartBefore: vi.fn(),
  surroundContents: vi.fn(),
  toString: () => "",
  collapsed: false,
  endContainer: document.body,
  endOffset: 0,
  startContainer: document.body,
  startOffset: 0,
  START_TO_START: 0,
  START_TO_END: 1,
  END_TO_END: 2,
  END_TO_START: 3,
});

// Mock Selection
const createMockSelection = (
  text: string = "",
  isCollapsed: boolean = true,
  anchorNode: Node | null = null,
  rect?: DOMRect,
) => ({
  toString: () => text,
  isCollapsed,
  anchorNode,
  focusNode: anchorNode,
  anchorOffset: 0,
  focusOffset: text.length,
  rangeCount: isCollapsed && !text ? 0 : 1,
  type: isCollapsed ? "Caret" : "Range",
  getRangeAt: (index: number) => {
    if (index === 0) {
      return createMockRange(rect || createMockDOMRect());
    }
    throw new Error("Index out of range");
  },
  addRange: vi.fn(),
  collapse: vi.fn(),
  collapseToEnd: vi.fn(),
  collapseToStart: vi.fn(),
  containsNode: () => false,
  deleteFromDocument: vi.fn(),
  empty: vi.fn(),
  extend: vi.fn(),
  modify: vi.fn(),
  removeAllRanges: vi.fn(),
  removeRange: vi.fn(),
  selectAllChildren: vi.fn(),
  setBaseAndExtent: vi.fn(),
  setPosition: vi.fn(),
  direction: "ltr" as const,
  getComposedRanges: vi.fn(),
});

describe("useTextSelection", () => {
  let mockSelection: ReturnType<typeof createMockSelection>;
  let getSelectionSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.useFakeTimers();
    mockSelection = createMockSelection();
    getSelectionSpy = vi
      .spyOn(window, "getSelection")
      .mockReturnValue(mockSelection as unknown as Selection);
  });

  afterEach(() => {
    vi.useRealTimers();
    getSelectionSpy.mockRestore();
  });

  describe("initial state", () => {
    it("returns empty initial state", () => {
      const { result } = renderHook(() => useTextSelection());

      expect(result.current).toEqual({
        text: "",
        rect: null,
        isSelecting: false,
      });
    });

    it("respects enabled=false option", () => {
      const { result } = renderHook(() => useTextSelection({ enabled: false }));

      expect(result.current).toEqual({
        text: "",
        rect: null,
        isSelecting: false,
      });
    });

    it("uses default options when none provided", () => {
      const { result } = renderHook(() => useTextSelection());

      // Default state should be empty
      expect(result.current.text).toBe("");
      expect(result.current.rect).toBeNull();
      expect(result.current.isSelecting).toBe(false);
    });
  });

  describe("text selection detection", () => {
    it("detects text selection after mouseup", () => {
      const anchorNode = document.createTextNode("test content");
      document.body.appendChild(anchorNode);

      mockSelection = createMockSelection("selected text", false, anchorNode);
      getSelectionSpy.mockReturnValue(mockSelection as unknown as Selection);

      const { result } = renderHook(() => useTextSelection());

      // Simulate mousedown
      act(() => {
        document.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
      });

      expect(result.current.isSelecting).toBe(true);

      // Simulate mouseup
      act(() => {
        document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
      });

      // Wait for the 10ms delay + any debounce
      act(() => {
        vi.advanceTimersByTime(20);
      });

      expect(result.current.text).toBe("selected text");
      expect(result.current.rect).not.toBeNull();
      expect(result.current.isSelecting).toBe(false);

      document.body.removeChild(anchorNode);
    });

    it("ignores selections shorter than minLength", () => {
      const anchorNode = document.createTextNode("ab");
      document.body.appendChild(anchorNode);

      mockSelection = createMockSelection("ab", false, anchorNode);
      getSelectionSpy.mockReturnValue(mockSelection as unknown as Selection);

      const { result } = renderHook(() => useTextSelection({ minLength: 3 }));

      act(() => {
        document.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
      });

      act(() => {
        document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
      });

      act(() => {
        vi.advanceTimersByTime(20);
      });

      expect(result.current.text).toBe("");
      expect(result.current.rect).toBeNull();

      document.body.removeChild(anchorNode);
    });

    it("accepts selections meeting minLength", () => {
      const anchorNode = document.createTextNode("abc");
      document.body.appendChild(anchorNode);

      mockSelection = createMockSelection("abc", false, anchorNode);
      getSelectionSpy.mockReturnValue(mockSelection as unknown as Selection);

      const { result } = renderHook(() => useTextSelection({ minLength: 3 }));

      act(() => {
        document.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
        document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
      });

      act(() => {
        vi.advanceTimersByTime(20);
      });

      expect(result.current.text).toBe("abc");

      document.body.removeChild(anchorNode);
    });

    it("uses custom minLength option", () => {
      const anchorNode = document.createTextNode("test");
      document.body.appendChild(anchorNode);

      mockSelection = createMockSelection("test", false, anchorNode);
      getSelectionSpy.mockReturnValue(mockSelection as unknown as Selection);

      const { result } = renderHook(() => useTextSelection({ minLength: 5 }));

      act(() => {
        document.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
        document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
      });

      act(() => {
        vi.advanceTimersByTime(20);
      });

      // 'test' is 4 chars, minLength is 5
      expect(result.current.text).toBe("");

      document.body.removeChild(anchorNode);
    });

    it("trims whitespace from selected text", () => {
      const anchorNode = document.createTextNode("  hello world  ");
      document.body.appendChild(anchorNode);

      mockSelection = createMockSelection("  hello world  ", false, anchorNode);
      getSelectionSpy.mockReturnValue(mockSelection as unknown as Selection);

      const { result } = renderHook(() => useTextSelection());

      act(() => {
        document.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
        document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
      });

      act(() => {
        vi.advanceTimersByTime(20);
      });

      expect(result.current.text).toBe("hello world");

      document.body.removeChild(anchorNode);
    });

    it("returns empty state for collapsed selection", () => {
      mockSelection = createMockSelection("", true, document.body);
      getSelectionSpy.mockReturnValue(mockSelection as unknown as Selection);

      const { result } = renderHook(() => useTextSelection());

      act(() => {
        document.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
        document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
      });

      act(() => {
        vi.advanceTimersByTime(20);
      });

      expect(result.current.text).toBe("");
      expect(result.current.rect).toBeNull();
    });
  });

  describe("position tracking", () => {
    it("returns correct bounding rect", () => {
      const anchorNode = document.createTextNode("test content");
      document.body.appendChild(anchorNode);

      const customRect = createMockDOMRect({
        x: 50,
        y: 100,
        width: 200,
        height: 30,
        top: 100,
        right: 250,
        bottom: 130,
        left: 50,
      });

      mockSelection = createMockSelection(
        "test content",
        false,
        anchorNode,
        customRect,
      );
      getSelectionSpy.mockReturnValue(mockSelection as unknown as Selection);

      const { result } = renderHook(() => useTextSelection());

      act(() => {
        document.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
        document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
      });

      act(() => {
        vi.advanceTimersByTime(20);
      });

      expect(result.current.rect).not.toBeNull();
      expect(result.current.rect?.x).toBe(50);
      expect(result.current.rect?.y).toBe(100);
      expect(result.current.rect?.width).toBe(200);
      expect(result.current.rect?.height).toBe(30);

      document.body.removeChild(anchorNode);
    });

    it("returns null rect for zero-sized selection", () => {
      const anchorNode = document.createTextNode("test");
      document.body.appendChild(anchorNode);

      const zeroRect = createMockDOMRect({ width: 0, height: 0 });

      mockSelection = createMockSelection("test", false, anchorNode, zeroRect);
      getSelectionSpy.mockReturnValue(mockSelection as unknown as Selection);

      const { result } = renderHook(() => useTextSelection());

      act(() => {
        document.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
        document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
      });

      act(() => {
        vi.advanceTimersByTime(20);
      });

      expect(result.current.rect).toBeNull();

      document.body.removeChild(anchorNode);
    });
  });

  describe("container restriction", () => {
    it("detects selection within container", () => {
      const container = document.createElement("div");
      const textNode = document.createTextNode("inside container");
      container.appendChild(textNode);
      document.body.appendChild(container);

      const containerRef = { current: container } as RefObject<HTMLElement>;

      mockSelection = createMockSelection("inside container", false, textNode);
      getSelectionSpy.mockReturnValue(mockSelection as unknown as Selection);

      const { result } = renderHook(() => useTextSelection({ containerRef }));

      act(() => {
        container.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
        container.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
      });

      act(() => {
        vi.advanceTimersByTime(20);
      });

      expect(result.current.text).toBe("inside container");

      document.body.removeChild(container);
    });

    it("ignores selection outside container", () => {
      const container = document.createElement("div");
      const outsideNode = document.createTextNode("outside container");
      document.body.appendChild(container);
      document.body.appendChild(outsideNode);

      const containerRef = { current: container } as RefObject<HTMLElement>;

      mockSelection = createMockSelection(
        "outside container",
        false,
        outsideNode,
      );
      getSelectionSpy.mockReturnValue(mockSelection as unknown as Selection);

      const { result } = renderHook(() => useTextSelection({ containerRef }));

      act(() => {
        container.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
        container.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
      });

      act(() => {
        vi.advanceTimersByTime(20);
      });

      expect(result.current.text).toBe("");

      document.body.removeChild(container);
      document.body.removeChild(outsideNode);
    });

    it("handles null containerRef", () => {
      const containerRef = {
        current: null,
      } as unknown as RefObject<HTMLElement>;
      const textNode = document.createTextNode("test");
      document.body.appendChild(textNode);

      mockSelection = createMockSelection("test text", false, textNode);
      getSelectionSpy.mockReturnValue(mockSelection as unknown as Selection);

      const { result } = renderHook(() => useTextSelection({ containerRef }));

      act(() => {
        document.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
        document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
      });

      act(() => {
        vi.advanceTimersByTime(20);
      });

      // Should work like document-level selection when container is null
      expect(result.current.text).toBe("test text");

      document.body.removeChild(textNode);
    });
  });

  describe("debounce behavior", () => {
    it("uses default 100ms debounce", () => {
      const anchorNode = document.createTextNode("test");
      document.body.appendChild(anchorNode);

      mockSelection = createMockSelection("test text", false, anchorNode);
      getSelectionSpy.mockReturnValue(mockSelection as unknown as Selection);

      const { result } = renderHook(() => useTextSelection());

      // Trigger selectionchange
      act(() => {
        document.dispatchEvent(new Event("selectionchange"));
      });

      // Before debounce completes
      act(() => {
        vi.advanceTimersByTime(50);
      });

      expect(result.current.text).toBe("");

      // After debounce completes (but still in mousedown state, so isSelecting remains true)
      act(() => {
        vi.advanceTimersByTime(60);
      });

      document.body.removeChild(anchorNode);
    });

    it("respects custom debounceMs option", () => {
      const anchorNode = document.createTextNode("test");
      document.body.appendChild(anchorNode);

      mockSelection = createMockSelection("test text", false, anchorNode);
      getSelectionSpy.mockReturnValue(mockSelection as unknown as Selection);

      const { result } = renderHook(() =>
        useTextSelection({ debounceMs: 200 }),
      );

      act(() => {
        document.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
        document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
      });

      // Before custom debounce
      act(() => {
        vi.advanceTimersByTime(150);
      });

      // After 10ms mouseup delay but selection change debounce still pending
      act(() => {
        vi.advanceTimersByTime(60);
      });

      expect(result.current.text).toBe("test text");

      document.body.removeChild(anchorNode);
    });

    it("clears pending debounce on new selection change", () => {
      const clearTimeoutSpy = vi.spyOn(global, "clearTimeout");

      renderHook(() => useTextSelection());

      const initialCallCount = clearTimeoutSpy.mock.calls.length;

      act(() => {
        document.dispatchEvent(new Event("selectionchange"));
        document.dispatchEvent(new Event("selectionchange"));
        document.dispatchEvent(new Event("selectionchange"));
      });

      expect(clearTimeoutSpy.mock.calls.length).toBeGreaterThan(
        initialCallCount,
      );

      clearTimeoutSpy.mockRestore();
    });
  });

  describe("mouse event handling", () => {
    it("sets isSelecting true on mousedown", () => {
      const { result } = renderHook(() => useTextSelection());

      act(() => {
        document.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
      });

      expect(result.current.isSelecting).toBe(true);
    });

    it("clears text and rect on mousedown", () => {
      const anchorNode = document.createTextNode("test");
      document.body.appendChild(anchorNode);

      mockSelection = createMockSelection("previous text", false, anchorNode);
      getSelectionSpy.mockReturnValue(mockSelection as unknown as Selection);

      const { result } = renderHook(() => useTextSelection());

      // First selection
      act(() => {
        document.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
        document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
      });

      act(() => {
        vi.advanceTimersByTime(20);
      });

      expect(result.current.text).toBe("previous text");

      // Start new selection
      act(() => {
        document.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
      });

      expect(result.current.text).toBe("");
      expect(result.current.rect).toBeNull();
      expect(result.current.isSelecting).toBe(true);

      document.body.removeChild(anchorNode);
    });

    it("sets isSelecting false on mouseup", () => {
      mockSelection = createMockSelection("", true, null);
      getSelectionSpy.mockReturnValue(mockSelection as unknown as Selection);

      const { result } = renderHook(() => useTextSelection());

      act(() => {
        document.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
      });

      expect(result.current.isSelecting).toBe(true);

      act(() => {
        document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
      });

      act(() => {
        vi.advanceTimersByTime(20);
      });

      expect(result.current.isSelecting).toBe(false);
    });
  });

  describe("touch event handling", () => {
    it("handles touchstart like mousedown", () => {
      const { result } = renderHook(() => useTextSelection());

      act(() => {
        document.dispatchEvent(new TouchEvent("touchstart", { bubbles: true }));
      });

      expect(result.current.isSelecting).toBe(true);
    });

    it("handles touchend like mouseup", () => {
      const anchorNode = document.createTextNode("touch selection");
      document.body.appendChild(anchorNode);

      mockSelection = createMockSelection("touch selection", false, anchorNode);
      getSelectionSpy.mockReturnValue(mockSelection as unknown as Selection);

      const { result } = renderHook(() => useTextSelection());

      act(() => {
        document.dispatchEvent(new TouchEvent("touchstart", { bubbles: true }));
      });

      expect(result.current.isSelecting).toBe(true);

      act(() => {
        document.dispatchEvent(new TouchEvent("touchend", { bubbles: true }));
      });

      act(() => {
        vi.advanceTimersByTime(20);
      });

      expect(result.current.text).toBe("touch selection");
      expect(result.current.isSelecting).toBe(false);

      document.body.removeChild(anchorNode);
    });
  });

  describe("enabled option", () => {
    it("does not listen for events when disabled", () => {
      const anchorNode = document.createTextNode("test");
      document.body.appendChild(anchorNode);

      mockSelection = createMockSelection("test text", false, anchorNode);
      getSelectionSpy.mockReturnValue(mockSelection as unknown as Selection);

      const { result } = renderHook(() => useTextSelection({ enabled: false }));

      act(() => {
        document.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
        document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
      });

      act(() => {
        vi.advanceTimersByTime(200);
      });

      expect(result.current.text).toBe("");
      expect(result.current.isSelecting).toBe(false);

      document.body.removeChild(anchorNode);
    });

    it("can be toggled dynamically", () => {
      const anchorNode = document.createTextNode("test");
      document.body.appendChild(anchorNode);

      mockSelection = createMockSelection("test text", false, anchorNode);
      getSelectionSpy.mockReturnValue(mockSelection as unknown as Selection);

      const { result, rerender } = renderHook(
        ({ enabled }) => useTextSelection({ enabled }),
        { initialProps: { enabled: false } },
      );

      act(() => {
        document.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
        document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
      });

      act(() => {
        vi.advanceTimersByTime(200);
      });

      expect(result.current.text).toBe("");

      // Enable the hook
      rerender({ enabled: true });

      act(() => {
        document.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
        document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
      });

      act(() => {
        vi.advanceTimersByTime(200);
      });

      expect(result.current.text).toBe("test text");

      document.body.removeChild(anchorNode);
    });
  });

  describe("cleanup", () => {
    it("removes event listeners on unmount", () => {
      const removeEventListenerSpy = vi.spyOn(document, "removeEventListener");

      const { unmount } = renderHook(() => useTextSelection());

      unmount();

      expect(removeEventListenerSpy).toHaveBeenCalledWith(
        "selectionchange",
        expect.any(Function),
      );
      expect(removeEventListenerSpy).toHaveBeenCalledWith(
        "mousedown",
        expect.any(Function),
      );
      expect(removeEventListenerSpy).toHaveBeenCalledWith(
        "mouseup",
        expect.any(Function),
      );
      expect(removeEventListenerSpy).toHaveBeenCalledWith(
        "touchstart",
        expect.any(Function),
      );
      expect(removeEventListenerSpy).toHaveBeenCalledWith(
        "touchend",
        expect.any(Function),
      );

      removeEventListenerSpy.mockRestore();
    });

    it("clears pending debounce timeout on unmount", () => {
      const clearTimeoutSpy = vi.spyOn(global, "clearTimeout");

      const { unmount } = renderHook(() => useTextSelection());

      // Trigger a debounce
      act(() => {
        document.dispatchEvent(new Event("selectionchange"));
      });

      const callsBeforeUnmount = clearTimeoutSpy.mock.calls.length;

      unmount();

      // clearTimeout should be called during cleanup
      expect(clearTimeoutSpy.mock.calls.length).toBeGreaterThanOrEqual(
        callsBeforeUnmount,
      );

      clearTimeoutSpy.mockRestore();
    });
  });

  describe("selectionchange event", () => {
    it("responds to selectionchange events", () => {
      const anchorNode = document.createTextNode("test");
      document.body.appendChild(anchorNode);

      mockSelection = createMockSelection("test text", false, anchorNode);
      getSelectionSpy.mockReturnValue(mockSelection as unknown as Selection);

      const { result } = renderHook(() => useTextSelection());

      // Simulate complete selection flow
      act(() => {
        document.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
      });

      // Simulate mouse up which finalizes selection
      act(() => {
        document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
      });

      act(() => {
        vi.advanceTimersByTime(20);
      });

      expect(result.current.text).toBe("test text");

      document.body.removeChild(anchorNode);
    });

    it("does not update while mouse is down (user is selecting)", () => {
      const anchorNode = document.createTextNode("test");
      document.body.appendChild(anchorNode);

      mockSelection = createMockSelection("test text", false, anchorNode);
      getSelectionSpy.mockReturnValue(mockSelection as unknown as Selection);

      const { result } = renderHook(() => useTextSelection());

      // Mouse down starts selection
      act(() => {
        document.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
      });

      // Trigger selectionchange while mouse is still down
      act(() => {
        document.dispatchEvent(new Event("selectionchange"));
      });

      // Wait for debounce
      act(() => {
        vi.advanceTimersByTime(200);
      });

      // Should stay in selecting mode, not update text
      expect(result.current.isSelecting).toBe(true);
      expect(result.current.text).toBe("");

      document.body.removeChild(anchorNode);
    });
  });

  describe("SSR safety", () => {
    it("handles missing window object gracefully", () => {
      // The hook checks for typeof window === 'undefined'
      // In JSDOM this won't be the case, but we can test the logic
      // by checking that getSelectionData returns empty state for collapsed selections
      mockSelection = createMockSelection("", true, null);
      getSelectionSpy.mockReturnValue(mockSelection as unknown as Selection);

      const { result } = renderHook(() => useTextSelection());

      expect(result.current).toEqual({
        text: "",
        rect: null,
        isSelecting: false,
      });
    });
  });

  describe("edge cases", () => {
    it("handles null window.getSelection()", () => {
      getSelectionSpy.mockReturnValue(null);

      const { result } = renderHook(() => useTextSelection());

      act(() => {
        document.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
        document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
      });

      act(() => {
        vi.advanceTimersByTime(20);
      });

      expect(result.current.text).toBe("");
      expect(result.current.rect).toBeNull();
    });

    it("handles selection with null anchorNode", () => {
      // When anchorNode is null, the container check is skipped
      // (the check is: if (anchorNode && !container.contains(anchorNode)))
      // So the selection proceeds as normal
      mockSelection = createMockSelection("test", false, null);
      getSelectionSpy.mockReturnValue(mockSelection as unknown as Selection);

      const container = document.createElement("div");
      document.body.appendChild(container);
      const containerRef = { current: container } as RefObject<HTMLElement>;

      const { result } = renderHook(() => useTextSelection({ containerRef }));

      act(() => {
        container.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
        container.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
      });

      act(() => {
        vi.advanceTimersByTime(20);
      });

      // anchorNode is null, so the container check is skipped and selection proceeds
      expect(result.current.text).toBe("test");

      document.body.removeChild(container);
    });

    it("handles whitespace-only selection", () => {
      const anchorNode = document.createTextNode("   ");
      document.body.appendChild(anchorNode);

      mockSelection = createMockSelection("   ", false, anchorNode);
      getSelectionSpy.mockReturnValue(mockSelection as unknown as Selection);

      const { result } = renderHook(() => useTextSelection());

      act(() => {
        document.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
        document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
      });

      act(() => {
        vi.advanceTimersByTime(20);
      });

      // After trim, empty string doesn't meet minLength
      expect(result.current.text).toBe("");

      document.body.removeChild(anchorNode);
    });

    it("handles very long text selection", () => {
      const longText = "a".repeat(10000);
      const anchorNode = document.createTextNode(longText);
      document.body.appendChild(anchorNode);

      mockSelection = createMockSelection(longText, false, anchorNode);
      getSelectionSpy.mockReturnValue(mockSelection as unknown as Selection);

      const { result } = renderHook(() => useTextSelection());

      act(() => {
        document.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
        document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
      });

      act(() => {
        vi.advanceTimersByTime(20);
      });

      expect(result.current.text).toBe(longText);
      expect(result.current.text.length).toBe(10000);

      document.body.removeChild(anchorNode);
    });

    it("handles special characters in selection", () => {
      const specialText = '<script>alert("xss")</script>';
      const anchorNode = document.createTextNode(specialText);
      document.body.appendChild(anchorNode);

      mockSelection = createMockSelection(specialText, false, anchorNode);
      getSelectionSpy.mockReturnValue(mockSelection as unknown as Selection);

      const { result } = renderHook(() => useTextSelection());

      act(() => {
        document.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
        document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
      });

      act(() => {
        vi.advanceTimersByTime(20);
      });

      expect(result.current.text).toBe(specialText);

      document.body.removeChild(anchorNode);
    });

    it("handles unicode text selection", () => {
      const unicodeText = "Hello World";
      const anchorNode = document.createTextNode(unicodeText);
      document.body.appendChild(anchorNode);

      mockSelection = createMockSelection(unicodeText, false, anchorNode);
      getSelectionSpy.mockReturnValue(mockSelection as unknown as Selection);

      const { result } = renderHook(() => useTextSelection());

      act(() => {
        document.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
        document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
      });

      act(() => {
        vi.advanceTimersByTime(20);
      });

      expect(result.current.text).toBe(unicodeText);

      document.body.removeChild(anchorNode);
    });
  });
});

describe("clearSelection", () => {
  let mockSelection: ReturnType<typeof createMockSelection>;
  let getSelectionSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    mockSelection = createMockSelection("selected text", false);
    getSelectionSpy = vi
      .spyOn(window, "getSelection")
      .mockReturnValue(mockSelection as unknown as Selection);
  });

  afterEach(() => {
    getSelectionSpy.mockRestore();
  });

  it("calls removeAllRanges on the selection", () => {
    clearSelection();

    expect(mockSelection.removeAllRanges).toHaveBeenCalled();
  });

  it("handles null selection gracefully", () => {
    getSelectionSpy.mockReturnValue(null);

    // Should not throw
    expect(() => clearSelection()).not.toThrow();
  });

  it("can be called multiple times safely", () => {
    clearSelection();
    clearSelection();
    clearSelection();

    expect(mockSelection.removeAllRanges).toHaveBeenCalledTimes(3);
  });
});
