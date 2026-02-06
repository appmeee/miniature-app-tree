"use client";

import * as React from "react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useId,
  useMemo,
} from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/context";
import type {
  ValidatedCandidate,
  DropdownMode,
  AmbiguousEntity,
} from "@/lib/autocomplete";

// =============================================================================
// TYPES
// =============================================================================

/**
 * Telemetry event types for tracking dropdown interactions.
 */
export type CompletionDropdownTelemetryEvent =
  | {
      type: "dropdown_shown";
      variant: DropdownMode["variant"];
      candidateCount: number;
    }
  | {
      type: "candidate_selected";
      candidateId: string;
      index: number;
      method: "click" | "keyboard";
    }
  | { type: "disambiguation_selected"; entityId: string; surfaceForm: string }
  | { type: "dropdown_dismissed"; method: "escape" | "blur" | "external" }
  | { type: "keyboard_navigation"; direction: "up" | "down" };

/**
 * Callback for telemetry events.
 */
export type TelemetryCallback = (
  event: CompletionDropdownTelemetryEvent,
) => void;

/**
 * Tone indicator visual style.
 */
export type ToneIndicator =
  | "formal"
  | "casual"
  | "friendly"
  | "professional"
  | "neutral";

/**
 * Extended candidate with display metadata.
 */
export interface DisplayCandidate {
  candidate: ValidatedCandidate;
  intentLabel: string;
  toneIndicator?: ToneIndicator;
}

/**
 * Props for the options variant dropdown.
 */
interface OptionsVariantProps {
  variant: "options";
  candidates: DisplayCandidate[];
  ambiguousEntities?: never;
}

/**
 * Props for the disambiguation variant dropdown.
 */
interface DisambiguationVariantProps {
  variant: "disambiguation";
  candidates?: DisplayCandidate[];
  ambiguousEntities: AmbiguousEntity[];
}

/**
 * Common props for the completion dropdown.
 */
interface CompletionDropdownBaseProps {
  /** Whether the dropdown is open */
  isOpen: boolean;
  /** Callback when a candidate is selected */
  onSelect: (candidate: ValidatedCandidate, index: number) => void;
  /** Callback when a disambiguation option is selected */
  onDisambiguationSelect?: (entityId: string, surfaceForm: string) => void;
  /** Callback when the dropdown is closed */
  onClose: () => void;
  /** Maximum number of candidates to display (default: 3) */
  maxCandidates?: number;
  /** Position of the dropdown */
  position?: { top: number; left: number };
  /** Telemetry callback for tracking interactions */
  onTelemetry?: TelemetryCallback;
  /** Additional class names */
  className?: string;
  /** Anchor element for positioning */
  anchorRef?: React.RefObject<HTMLElement>;
}

export type CompletionDropdownProps = CompletionDropdownBaseProps &
  (OptionsVariantProps | DisambiguationVariantProps);

// =============================================================================
// HELPER COMPONENTS
// =============================================================================

/**
 * Confidence indicator bar.
 */
function ConfidenceIndicator({
  confidence,
  className,
}: {
  confidence: number;
  className?: string;
}) {
  const percentage = Math.round(confidence * 100);

  return (
    <div className={cn("flex items-center gap-1.5", className)}>
      <div className="w-12 h-1.5 rounded-full bg-muted overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${percentage}%` }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className={cn(
            "h-full rounded-full",
            percentage >= 75
              ? "bg-green-500"
              : percentage >= 50
                ? "bg-yellow-500"
                : "bg-orange-500",
          )}
        />
      </div>
      <span className="text-[10px] text-muted-foreground tabular-nums w-7">
        {percentage}%
      </span>
    </div>
  );
}

/**
 * Tone indicator badge.
 */
function ToneBadge({
  tone,
  className,
}: {
  tone: ToneIndicator;
  className?: string;
}) {
  const toneStyles: Record<ToneIndicator, string> = {
    formal: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
    casual: "bg-green-500/10 text-green-600 dark:text-green-400",
    friendly: "bg-pink-500/10 text-pink-600 dark:text-pink-400",
    professional: "bg-purple-500/10 text-purple-600 dark:text-purple-400",
    neutral: "bg-gray-500/10 text-gray-600 dark:text-gray-400",
  };

  const toneLabels: Record<ToneIndicator, string> = {
    formal: "Formal",
    casual: "Casual",
    friendly: "Friendly",
    professional: "Professional",
    neutral: "Neutral",
  };

  return (
    <span
      className={cn(
        "px-1.5 py-0.5 rounded text-[10px] font-medium",
        toneStyles[tone],
        className,
      )}
    >
      {toneLabels[tone]}
    </span>
  );
}

/**
 * Intent label badge.
 */
function IntentBadge({
  label,
  className,
}: {
  label: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "px-1.5 py-0.5 rounded text-[10px] font-medium",
        "bg-brand-500/10 text-brand-600 dark:text-brand-400",
        className,
      )}
    >
      {label}
    </span>
  );
}

/**
 * Keyboard hint badge.
 */
function KeyHint({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <kbd
      className={cn(
        "px-1 py-0.5 rounded text-[10px] font-mono",
        "bg-muted/50 text-muted-foreground border border-border/50",
        className,
      )}
    >
      {children}
    </kbd>
  );
}

// =============================================================================
// OPTIONS VARIANT
// =============================================================================

interface OptionItemProps {
  displayCandidate: DisplayCandidate;
  isSelected: boolean;
  onSelect: () => void;
  onHover: () => void;
  id: string;
}

function OptionItem({
  displayCandidate,
  isSelected,
  onSelect,
  onHover,
  id,
}: OptionItemProps) {
  const { candidate, intentLabel, toneIndicator } = displayCandidate;
  const confidence = candidate._validated.confidence;
  const text = candidate.original.text;

  // Truncate text for display
  const displayText = text.length > 80 ? text.slice(0, 80) + "..." : text;

  return (
    <div
      id={id}
      role="option"
      aria-selected={isSelected}
      tabIndex={-1}
      onClick={onSelect}
      onMouseEnter={onHover}
      className={cn(
        "px-3 py-2.5 cursor-pointer transition-colors",
        "focus:outline-none",
        isSelected ? "bg-accent text-accent-foreground" : "hover:bg-accent/50",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          {/* Intent and tone badges */}
          <div className="flex items-center gap-1.5 mb-1">
            <IntentBadge label={intentLabel} />
            {toneIndicator && <ToneBadge tone={toneIndicator} />}
          </div>

          {/* Completion text preview */}
          <p className="text-sm leading-snug line-clamp-2">{displayText}</p>
        </div>

        {/* Right side: confidence and keyboard hint */}
        <div className="shrink-0 flex flex-col items-end gap-1">
          <ConfidenceIndicator confidence={confidence} />
          {isSelected && (
            <span className="text-[10px] text-muted-foreground">Enter</span>
          )}
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// DISAMBIGUATION VARIANT
// =============================================================================

interface DisambiguationItemProps {
  entity: AmbiguousEntity;
  candidateOption: AmbiguousEntity["candidates"][number];
  isSelected: boolean;
  onSelect: () => void;
  onHover: () => void;
  id: string;
}

function DisambiguationItem({
  entity,
  candidateOption,
  isSelected,
  onSelect,
  onHover,
  id,
}: DisambiguationItemProps) {
  const scorePercentage = Math.round(candidateOption.score * 100);

  return (
    <div
      id={id}
      role="option"
      aria-selected={isSelected}
      tabIndex={-1}
      onClick={onSelect}
      onMouseEnter={onHover}
      className={cn(
        "px-3 py-2 cursor-pointer transition-colors",
        "focus:outline-none",
        isSelected ? "bg-accent text-accent-foreground" : "hover:bg-accent/50",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium truncate">
            {candidateOption.label}
          </div>
          <div className="text-xs text-muted-foreground truncate mt-0.5">
            {entity.entityType}
          </div>
        </div>
        <div className="shrink-0 flex items-center gap-2">
          <span className="text-xs text-muted-foreground tabular-nums">
            {scorePercentage}%
          </span>
          {isSelected && (
            <span className="text-[10px] text-muted-foreground">Enter</span>
          )}
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

/**
 * CompletionDropdown - Shows completion options or disambiguation choices.
 *
 * Features:
 * - Two variants: "options" for multiple completions, "disambiguation" for ambiguous references
 * - Keyboard navigation with arrow keys
 * - Shows intent labels, tone indicators, and confidence levels
 * - Full ARIA support with role="listbox"
 * - Telemetry events for interaction tracking
 *
 * @example
 * ```tsx
 * // Options variant
 * <CompletionDropdown
 *   variant="options"
 *   isOpen={true}
 *   candidates={displayCandidates}
 *   onSelect={(candidate, index) => handleSelect(candidate)}
 *   onClose={() => setOpen(false)}
 * />
 *
 * // Disambiguation variant
 * <CompletionDropdown
 *   variant="disambiguation"
 *   isOpen={true}
 *   ambiguousEntities={[{
 *     surfaceForm: "tomorrow",
 *     entityType: "datetime",
 *     candidates: [
 *       { id: "1", label: "Tomorrow morning (9 AM)", score: 0.8 },
 *       { id: "2", label: "Tomorrow afternoon (2 PM)", score: 0.6 },
 *     ]
 *   }]}
 *   onDisambiguationSelect={(id, surface) => handleDisambiguation(id)}
 *   onClose={() => setOpen(false)}
 * />
 * ```
 */
export function CompletionDropdown({
  variant,
  isOpen,
  candidates,
  ambiguousEntities,
  onSelect,
  onDisambiguationSelect,
  onClose,
  maxCandidates = 3,
  position,
  onTelemetry,
  className,
  anchorRef,
}: CompletionDropdownProps) {
  const { t } = useTranslation();
  const listboxId = useId();
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  // Calculate displayed items based on variant (memoized to prevent useEffect dependency changes)
  const displayedCandidates = useMemo(
    () =>
      variant === "options" ? (candidates?.slice(0, maxCandidates) ?? []) : [],
    [variant, candidates, maxCandidates],
  );

  const disambiguationOptions = useMemo(
    () =>
      variant === "disambiguation"
        ? (ambiguousEntities ?? []).flatMap((entity) =>
            entity.candidates.map((c) => ({ entity, candidate: c })),
          )
        : [],
    [variant, ambiguousEntities],
  );

  const totalItems =
    variant === "options"
      ? displayedCandidates.length
      : disambiguationOptions.length;

  // Effective selected index (keyboard or hover)
  const effectiveIndex = hoveredIndex ?? selectedIndex;

  // Generate option IDs
  const getOptionId = useCallback(
    (index: number) => `${listboxId}-option-${index}`,
    [listboxId],
  );

  // Reset selection when dropdown opens
  useEffect(() => {
    if (isOpen) {
      setSelectedIndex(0);
      setHoveredIndex(null);

      // Emit telemetry
      onTelemetry?.({
        type: "dropdown_shown",
        variant,
        candidateCount: totalItems,
      });
    }
  }, [isOpen, variant, totalItems, onTelemetry]);

  // Handle keyboard navigation
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.key) {
        case "ArrowDown":
          e.preventDefault();
          setSelectedIndex((prev) => {
            const next = Math.min(prev + 1, totalItems - 1);
            setHoveredIndex(null);
            onTelemetry?.({ type: "keyboard_navigation", direction: "down" });
            return next;
          });
          break;

        case "ArrowUp":
          e.preventDefault();
          setSelectedIndex((prev) => {
            const next = Math.max(prev - 1, 0);
            setHoveredIndex(null);
            onTelemetry?.({ type: "keyboard_navigation", direction: "up" });
            return next;
          });
          break;

        case "Enter":
          e.preventDefault();
          if (variant === "options" && displayedCandidates[effectiveIndex]) {
            const displayCandidate = displayedCandidates[effectiveIndex];
            onTelemetry?.({
              type: "candidate_selected",
              candidateId: displayCandidate.candidate.candidateId,
              index: effectiveIndex,
              method: "keyboard",
            });
            onSelect(displayCandidate.candidate, effectiveIndex);
          } else if (
            variant === "disambiguation" &&
            disambiguationOptions[effectiveIndex]
          ) {
            const option = disambiguationOptions[effectiveIndex];
            onTelemetry?.({
              type: "disambiguation_selected",
              entityId: option.candidate.id,
              surfaceForm: option.entity.surfaceForm,
            });
            onDisambiguationSelect?.(
              option.candidate.id,
              option.entity.surfaceForm,
            );
          }
          break;

        case "Escape":
          e.preventDefault();
          onTelemetry?.({ type: "dropdown_dismissed", method: "escape" });
          onClose();
          break;
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [
    isOpen,
    effectiveIndex,
    totalItems,
    variant,
    displayedCandidates,
    disambiguationOptions,
    onSelect,
    onDisambiguationSelect,
    onClose,
    onTelemetry,
  ]);

  // Scroll selected item into view
  useEffect(() => {
    if (!isOpen || !dropdownRef.current) return;

    const selectedEl = dropdownRef.current.querySelector(
      `[id="${getOptionId(effectiveIndex)}"]`,
    ) as HTMLElement | null;

    if (selectedEl) {
      selectedEl.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [isOpen, effectiveIndex, getOptionId]);

  // Handle click outside
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node) &&
        anchorRef?.current &&
        !anchorRef.current.contains(e.target as Node)
      ) {
        onTelemetry?.({ type: "dropdown_dismissed", method: "blur" });
        onClose();
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen, onClose, onTelemetry, anchorRef]);

  // Handle option click (options variant)
  const handleOptionSelect = useCallback(
    (displayCandidate: DisplayCandidate, index: number) => {
      onTelemetry?.({
        type: "candidate_selected",
        candidateId: displayCandidate.candidate.candidateId,
        index,
        method: "click",
      });
      onSelect(displayCandidate.candidate, index);
    },
    [onSelect, onTelemetry],
  );

  // Handle disambiguation select
  const handleDisambiguationOptionSelect = useCallback(
    (option: (typeof disambiguationOptions)[number]) => {
      onTelemetry?.({
        type: "disambiguation_selected",
        entityId: option.candidate.id,
        surfaceForm: option.entity.surfaceForm,
      });
      onDisambiguationSelect?.(option.candidate.id, option.entity.surfaceForm);
    },
    [onDisambiguationSelect, onTelemetry],
  );

  if (!isOpen || totalItems === 0) {
    return null;
  }

  const headerText =
    variant === "options"
      ? t("compose.completionDropdown.selectCompletion")
      : t("compose.completionDropdown.disambiguate");

  const headerSubtext =
    variant === "disambiguation" && ambiguousEntities?.[0]
      ? `"${ambiguousEntities[0].surfaceForm}" could mean...`
      : undefined;

  return (
    <AnimatePresence>
      <motion.div
        ref={dropdownRef}
        initial={{ opacity: 0, y: -4, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -4, scale: 0.98 }}
        transition={{ duration: 0.15, ease: "easeOut" }}
        role="listbox"
        id={listboxId}
        aria-label={headerText}
        aria-activedescendant={getOptionId(effectiveIndex)}
        tabIndex={0}
        className={cn(
          "fixed z-[100] min-w-[320px] max-w-[450px] max-h-[300px]",
          "overflow-hidden rounded-xl border border-border/50",
          "bg-popover/95 backdrop-blur-xl shadow-xl shadow-black/20",
          "focus:outline-none",
          className,
        )}
        style={
          position ? { top: position.top, left: position.left } : undefined
        }
      >
        {/* Header */}
        <div className="sticky top-0 px-3 py-2 border-b border-border/50 bg-popover/90 backdrop-blur-sm">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-foreground">
                {headerText}
              </div>
              {headerSubtext && (
                <div className="text-[10px] text-muted-foreground mt-0.5">
                  {headerSubtext}
                </div>
              )}
            </div>
            <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
              <KeyHint>Esc</KeyHint>
              <span>to close</span>
            </div>
          </div>
        </div>

        {/* Options list */}
        <div className="overflow-y-auto max-h-[200px]">
          {variant === "options" &&
            displayedCandidates.map((displayCandidate, index) => (
              <OptionItem
                key={displayCandidate.candidate.candidateId}
                displayCandidate={displayCandidate}
                isSelected={effectiveIndex === index}
                onSelect={() => handleOptionSelect(displayCandidate, index)}
                onHover={() => setHoveredIndex(index)}
                id={getOptionId(index)}
              />
            ))}

          {variant === "disambiguation" &&
            disambiguationOptions.map((option, index) => (
              <DisambiguationItem
                key={`${option.entity.surfaceForm}-${option.candidate.id}`}
                entity={option.entity}
                candidateOption={option.candidate}
                isSelected={effectiveIndex === index}
                onSelect={() => handleDisambiguationOptionSelect(option)}
                onHover={() => setHoveredIndex(index)}
                id={getOptionId(index)}
              />
            ))}
        </div>

        {/* Footer with keyboard hints */}
        <div className="sticky bottom-0 px-3 py-1.5 border-t border-border/50 bg-muted/50">
          <div className="flex items-center justify-between text-[10px] text-muted-foreground">
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1">
                <KeyHint>Up</KeyHint>
                <KeyHint>Down</KeyHint>
                <span>navigate</span>
              </span>
            </div>
            <span className="flex items-center gap-1">
              <KeyHint>Enter</KeyHint>
              <span>select</span>
            </span>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

// =============================================================================
// UTILITY HOOKS
// =============================================================================

/**
 * Hook to create display candidates from validated candidates.
 * Adds intent labels and tone indicators based on candidate metadata.
 */
export function useDisplayCandidates(
  candidates: ValidatedCandidate[],
  options?: {
    defaultIntent?: string;
    detectTone?: boolean;
  },
): DisplayCandidate[] {
  return React.useMemo(() => {
    const { defaultIntent = "Reply", detectTone = true } = options ?? {};

    return candidates.map((candidate) => {
      // Extract intent from candidate metadata if available
      const intentLabel =
        (candidate.original as { intent?: string }).intent ?? defaultIntent;

      // Detect tone from text content
      let toneIndicator: ToneIndicator | undefined;
      if (detectTone) {
        const text = candidate.original.text.toLowerCase();
        if (
          text.includes("dear") ||
          text.includes("sincerely") ||
          text.includes("regards")
        ) {
          toneIndicator = "formal";
        } else if (
          text.includes("hey") ||
          text.includes("!") ||
          text.includes("awesome")
        ) {
          toneIndicator = "casual";
        } else if (text.includes("thank") || text.includes("appreciate")) {
          toneIndicator = "friendly";
        } else if (text.includes("please") || text.includes("would be")) {
          toneIndicator = "professional";
        }
      }

      return {
        candidate,
        intentLabel,
        toneIndicator,
      };
    });
  }, [candidates, options]);
}

/**
 * Hook to manage completion dropdown state.
 */
export function useCompletionDropdown(options?: {
  onTelemetry?: TelemetryCallback;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [position, setPosition] = useState<
    { top: number; left: number } | undefined
  >();
  const { onTelemetry } = options ?? {};

  const open = useCallback((pos?: { top: number; left: number }) => {
    setPosition(pos);
    setIsOpen(true);
  }, []);

  const close = useCallback(() => {
    setIsOpen(false);
    onTelemetry?.({ type: "dropdown_dismissed", method: "external" });
  }, [onTelemetry]);

  return {
    isOpen,
    position,
    open,
    close,
    setPosition,
  };
}

export default CompletionDropdown;
