import { useState, useEffect, useCallback, useRef } from "react";

export interface TextSelectionState {
  text: string;
  rect: DOMRect | null;
  isSelecting: boolean;
}

export interface UseTextSelectionOptions {
  /**
   * Container element to listen for selections within
   * If not provided, listens on the entire document
   */
  containerRef?: React.RefObject<HTMLElement>;
  /**
   * Minimum number of characters required for a valid selection
   * @default 3
   */
  minLength?: number;
  /**
   * Debounce delay in milliseconds for selection changes
   * @default 100
   */
  debounceMs?: number;
  /**
   * Whether to enable the selection listener
   * @default true
   */
  enabled?: boolean;
}

/**
 * Hook to detect and track text selections in the DOM
 * Returns the selected text, its position, and selection state
 */
export function useTextSelection(
  options: UseTextSelectionOptions = {},
): TextSelectionState {
  const {
    containerRef,
    minLength = 3,
    debounceMs = 100,
    enabled = true,
  } = options;

  const [selection, setSelection] = useState<TextSelectionState>({
    text: "",
    rect: null,
    isSelecting: false,
  });

  const debounceRef = useRef<NodeJS.Timeout | null>(null);
  const isMouseDownRef = useRef(false);

  const getSelectionData = useCallback((): TextSelectionState => {
    if (typeof window === "undefined") {
      return { text: "", rect: null, isSelecting: false };
    }

    const windowSelection = window.getSelection();
    if (!windowSelection || windowSelection.isCollapsed) {
      return { text: "", rect: null, isSelecting: false };
    }

    const text = windowSelection.toString().trim();
    if (text.length < minLength) {
      return { text: "", rect: null, isSelecting: false };
    }

    // Check if selection is within container (if specified)
    if (containerRef?.current) {
      const anchorNode = windowSelection.anchorNode;
      if (anchorNode && !containerRef.current.contains(anchorNode)) {
        return { text: "", rect: null, isSelecting: false };
      }
    }

    // Get the bounding rect of the selection
    const range = windowSelection.getRangeAt(0);
    const rect = range.getBoundingClientRect();

    // Ensure the rect is valid (not zero-sized)
    if (rect.width === 0 && rect.height === 0) {
      return { text: "", rect: null, isSelecting: false };
    }

    return {
      text,
      rect,
      isSelecting: false,
    };
  }, [containerRef, minLength]);

  const handleSelectionChange = useCallback(() => {
    if (!enabled) return;

    // Clear any pending debounce
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    // Debounce the selection update
    debounceRef.current = setTimeout(() => {
      // Don't update while mouse is still down (user is still selecting)
      if (isMouseDownRef.current) {
        setSelection((prev) => ({ ...prev, isSelecting: true }));
        return;
      }

      const newSelection = getSelectionData();
      setSelection(newSelection);
    }, debounceMs);
  }, [enabled, debounceMs, getSelectionData]);

  const handleMouseDown = useCallback(() => {
    isMouseDownRef.current = true;
    setSelection({ text: "", rect: null, isSelecting: true });
  }, []);

  const handleMouseUp = useCallback(() => {
    isMouseDownRef.current = false;

    // Small delay to ensure selection is finalized
    setTimeout(() => {
      const newSelection = getSelectionData();
      setSelection(newSelection);
    }, 10);
  }, [getSelectionData]);

  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;

    const target = containerRef?.current || document;

    // Listen for selection changes
    document.addEventListener("selectionchange", handleSelectionChange);
    target.addEventListener("mousedown", handleMouseDown);
    target.addEventListener("mouseup", handleMouseUp);

    // Also listen for touch events on mobile
    target.addEventListener("touchstart", handleMouseDown);
    target.addEventListener("touchend", handleMouseUp);

    return () => {
      document.removeEventListener("selectionchange", handleSelectionChange);
      target.removeEventListener("mousedown", handleMouseDown);
      target.removeEventListener("mouseup", handleMouseUp);
      target.removeEventListener("touchstart", handleMouseDown);
      target.removeEventListener("touchend", handleMouseUp);

      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, [
    enabled,
    containerRef,
    handleSelectionChange,
    handleMouseDown,
    handleMouseUp,
  ]);

  return selection;
}

/**
 * Clears the current text selection
 */
export function clearSelection(): void {
  if (typeof window === "undefined") return;

  const selection = window.getSelection();
  if (selection) {
    selection.removeAllRanges();
  }
}
