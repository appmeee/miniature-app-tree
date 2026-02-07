"use client";

import * as React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/context";
import {
  useSnippetTrigger,
  useSnippetPickerShortcut,
  type ContactContext,
  type SnippetData,
} from "@/hooks/use-snippet-trigger";

// Lightning icon for shortcuts
function LightningIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
    </svg>
  );
}

// Variable highlight component
function VariableHighlight({ content }: { content: string }) {
  const parts = content.split(/(\{[a-zA-Z_][a-zA-Z0-9_]*\})/g);

  return (
    <span>
      {parts.map((part, i) => {
        if (part.match(/^\{[a-zA-Z_][a-zA-Z0-9_]*\}$/)) {
          return (
            <span
              key={i}
              className="px-0.5 mx-0.5 rounded bg-brand-500/20 text-brand-400 font-mono text-[10px]"
            >
              {part}
            </span>
          );
        }
        return <span key={i}>{part}</span>;
      })}
    </span>
  );
}

/**
 * Props for the autocomplete dropdown
 */
interface SnippetAutocompleteDropdownProps {
  suggestions: SnippetData[];
  selectedIndex: number;
  isLoading: boolean;
  onSelect: (index: number) => void;
  onHover: (index: number) => void;
  position: { top: number; left: number } | null;
  triggerShortcut: string;
}

/**
 * Autocomplete dropdown showing matching snippets
 */
function SnippetAutocompleteDropdown({
  suggestions,
  selectedIndex,
  isLoading,
  onSelect,
  onHover,
  position,
  triggerShortcut,
}: SnippetAutocompleteDropdownProps) {
  const { t } = useTranslation();
  const listRef = useRef<HTMLDivElement>(null);

  // Scroll selected item into view
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;

    const selectedEl = list.children[selectedIndex] as HTMLElement | undefined;
    if (selectedEl) {
      selectedEl.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [selectedIndex]);

  if (!position) return null;

  return (
    <motion.div
      ref={listRef}
      initial={{ opacity: 0, y: -4, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -4, scale: 0.98 }}
      transition={{ duration: 0.15, ease: "easeOut" }}
      className={cn(
        "fixed z-[100] min-w-[280px] max-w-[400px] max-h-[240px]",
        "overflow-auto rounded-lg border border-border/50",
        "bg-popover/95 backdrop-blur-xl shadow-xl shadow-black/20",
      )}
      style={{
        top: position.top,
        left: position.left,
      }}
    >
      {/* Header */}
      <div className="sticky top-0 px-3 py-2 border-b border-border/50 bg-popover/90 backdrop-blur-sm">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <LightningIcon className="w-3 h-3 text-brand-500" />
          <span>
            {t("compose.snippetAutocomplete.snippetsMatching")}{" "}
            <code className="font-mono text-foreground">
              ;{triggerShortcut}
            </code>
          </span>
        </div>
      </div>

      {isLoading ? (
        <div className="px-3 py-4 flex items-center justify-center">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
            className="w-4 h-4 border-2 border-brand-500/30 border-t-brand-500 rounded-full"
          />
        </div>
      ) : suggestions.length === 0 ? (
        <div className="px-3 py-4 text-center text-sm text-muted-foreground">
          {t("compose.snippetAutocomplete.noSnippetsFound")}
        </div>
      ) : (
        <div className="py-1">
          {suggestions.map((snippet, index) => (
            <button
              key={snippet.id}
              type="button"
              onClick={() => onSelect(index)}
              onMouseEnter={() => onHover(index)}
              className={cn(
                "w-full px-3 py-2 text-left transition-colors",
                "flex items-start gap-3",
                index === selectedIndex
                  ? "bg-accent text-accent-foreground"
                  : "hover:bg-accent/50",
              )}
            >
              <div className="shrink-0 mt-0.5">
                <div
                  className={cn(
                    "px-1.5 py-0.5 rounded text-[10px] font-mono",
                    "bg-brand-500/10 text-brand-500",
                  )}
                >
                  ;{snippet.shortcut}
                </div>
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium truncate">
                  {snippet.name}
                </div>
                <div className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                  <VariableHighlight content={snippet.content} />
                </div>
              </div>
              {index === selectedIndex && (
                <div className="shrink-0 text-[10px] text-muted-foreground mt-0.5">
                  Enter
                </div>
              )}
            </button>
          ))}
        </div>
      )}

      {/* Footer hint */}
      <div className="sticky bottom-0 px-3 py-1.5 border-t border-border/50 bg-muted/50 text-[10px] text-muted-foreground">
        {t("compose.snippetAutocomplete.tabOrEnter")}
      </div>
    </motion.div>
  );
}

/**
 * Props for SnippetAutocomplete wrapper component
 */
export interface SnippetAutocompleteProps {
  /** Current input value */
  value: string;
  /** Callback when value changes (after snippet expansion) */
  onChange: (value: string) => void;
  /** Contact context for variable expansion */
  contactContext?: ContactContext;
  /** Callback to open the full snippet picker panel */
  onOpenPicker?: () => void;
  /** Whether the component is enabled */
  enabled?: boolean;
  /** Children (the input element) */
  children: React.ReactElement<{
    value?: string;
    onChange?: (
      e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>,
    ) => void;
    onKeyDown?: (
      e: React.KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>,
    ) => void;
    ref?: React.Ref<HTMLTextAreaElement | HTMLInputElement>;
  }>;
}

/**
 * Wrapper component that adds snippet autocomplete to an input/textarea.
 *
 * Usage:
 * ```tsx
 * <SnippetAutocomplete
 *   value={message}
 *   onChange={setMessage}
 *   contactContext={{ firstName: 'John' }}
 * >
 *   <Textarea
 *     value={message}
 *     onChange={(e) => setMessage(e.target.value)}
 *     placeholder="Type ; to insert a snippet..."
 *   />
 * </SnippetAutocomplete>
 * ```
 */
export function SnippetAutocomplete({
  value,
  onChange,
  contactContext,
  onOpenPicker,
  enabled = true,
  children,
}: SnippetAutocompleteProps) {
  const inputRef = useRef<HTMLTextAreaElement | HTMLInputElement>(null);
  const [dropdownPosition, setDropdownPosition] = useState<{
    top: number;
    left: number;
  } | null>(null);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const {
    triggerMatch,
    suggestions,
    isLoadingSuggestions,
    selectedIndex: keyboardIndex,
    isOpen,
    handleKeyDown: handleSnippetKeyDown,
    close,
    checkForTrigger,
    expandAndReplace,
  } = useSnippetTrigger({
    contactContext,
    enabled,
    onExpand: (expanded, snippet) => {
      console.debug("[SnippetAutocomplete] Expanded snippet:", snippet.name);
    },
  });

  // Use keyboard index unless hovering
  const selectedIndex = hoveredIndex ?? keyboardIndex;

  // Register global shortcut for snippet picker
  useSnippetPickerShortcut(() => {
    onOpenPicker?.();
  }, enabled && !!onOpenPicker);

  /**
   * Calculate dropdown position based on caret position
   */
  const updateDropdownPosition = useCallback(() => {
    const input = inputRef.current;
    if (!input || !triggerMatch) {
      setDropdownPosition(null);
      return;
    }

    // Get input element's bounding rect
    const rect = input.getBoundingClientRect();

    // For textareas, try to get caret position
    // This is a simplified approach - for more accurate positioning,
    // you'd need a library like textarea-caret-position
    const lineHeight = parseInt(getComputedStyle(input).lineHeight) || 20;
    const paddingTop = parseInt(getComputedStyle(input).paddingTop) || 0;
    const paddingLeft = parseInt(getComputedStyle(input).paddingLeft) || 0;

    // Estimate caret position based on text before cursor
    const textBeforeCaret = value.slice(0, triggerMatch.startIndex);
    const lines = textBeforeCaret.split("\n");
    const currentLine = lines.length - 1;
    const currentLineText = lines[currentLine] || "";

    // Approximate character width (varies by font)
    const charWidth = 8;

    setDropdownPosition({
      top: rect.top + paddingTop + (currentLine + 1) * lineHeight + 4,
      left: Math.min(
        rect.left + paddingLeft + currentLineText.length * charWidth,
        rect.right - 300, // Keep dropdown within input bounds
      ),
    });
  }, [triggerMatch, value]);

  // Update dropdown position when trigger match changes
  useEffect(() => {
    if (isOpen && triggerMatch) {
      updateDropdownPosition();
    } else {
      setDropdownPosition(null);
    }
  }, [isOpen, triggerMatch, updateDropdownPosition]);

  // Reset hovered index when suggestions change
  useEffect(() => {
    setHoveredIndex(null);
  }, [suggestions]);

  /**
   * Handle selecting a snippet
   */
  const handleSelectSnippet = useCallback(
    async (index: number) => {
      const snippet = suggestions[index];
      if (!snippet) return;

      const cursorPos = inputRef.current?.selectionStart ?? value.length;
      const result = await expandAndReplace(snippet, value, cursorPos);

      if (result) {
        onChange(result.newValue);

        // Set cursor position after insertion
        requestAnimationFrame(() => {
          if (inputRef.current) {
            inputRef.current.selectionStart = result.newCursorPos;
            inputRef.current.selectionEnd = result.newCursorPos;
            inputRef.current.focus();
          }
        });
      }

      close();
    },
    [suggestions, value, expandAndReplace, onChange, close],
  );

  /**
   * Handle input change
   */
  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>) => {
      const newValue = e.target.value;
      const cursorPos = e.target.selectionStart ?? newValue.length;

      // Check for snippet trigger
      checkForTrigger(newValue, cursorPos);
    },
    [checkForTrigger],
  );

  /**
   * Handle key down on input
   */
  const handleInputKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>) => {
      // Handle snippet autocomplete keys first
      if (handleSnippetKeyDown(e)) {
        // If Enter or Tab was pressed on a selection, handle it
        if (e.key === "Enter" || e.key === "Tab") {
          handleSelectSnippet(selectedIndex);
        }
        return;
      }
    },
    [handleSnippetKeyDown, handleSelectSnippet, selectedIndex],
  );

  // Merge refs so SnippetAutocomplete's internal ref and the parent's ref both work
  const mergedRef = useCallback(
    (node: HTMLTextAreaElement | HTMLInputElement | null) => {
      (inputRef as React.MutableRefObject<typeof node>).current = node;
      const childRef = children.props.ref;
      if (typeof childRef === "function") {
        childRef(node);
      } else if (childRef && typeof childRef === "object") {
        (childRef as React.MutableRefObject<typeof node>).current = node;
      }
    },
    [children.props.ref],
  );

  // Clone the child element with enhanced props
  const enhancedChild = React.cloneElement(children, {
    ref: mergedRef,
    onChange: (
      e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>,
    ) => {
      // Call the original onChange if it exists
      children.props.onChange?.(e);
      // Then check for triggers
      handleInputChange(e);
    },
    onKeyDown: (
      e: React.KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>,
    ) => {
      // Handle snippet keys first
      handleInputKeyDown(e);
      // Call original onKeyDown if event wasn't handled
      if (!e.defaultPrevented) {
        children.props.onKeyDown?.(e);
      }
    },
  });

  return (
    <div className="relative">
      {enhancedChild}

      <AnimatePresence>
        {isOpen && (
          <SnippetAutocompleteDropdown
            suggestions={suggestions}
            selectedIndex={selectedIndex}
            isLoading={isLoadingSuggestions}
            onSelect={handleSelectSnippet}
            onHover={setHoveredIndex}
            position={dropdownPosition}
            triggerShortcut={triggerMatch?.shortcut || ""}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * Standalone hook for integrating snippet triggers with any input.
 * Use this when you need more control than the SnippetAutocomplete wrapper provides.
 *
 * Re-exported from the hook file for convenience.
 */
export {
  useSnippetTrigger,
  useSnippetPickerShortcut,
} from "@/hooks/use-snippet-trigger";
export type { ContactContext, SnippetData } from "@/hooks/use-snippet-trigger";
