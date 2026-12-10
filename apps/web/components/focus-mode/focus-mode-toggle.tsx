"use client";

import { Focus } from "lucide-react";
import { useFocusMode } from "@/contexts/focus-mode-context";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

interface FocusModeToggleProps {
  /** Additional CSS classes */
  className?: string;
  /** Show label text alongside icon */
  showLabel?: boolean;
  /** Size variant */
  size?: "sm" | "default" | "lg";
}

/**
 * Focus Mode toggle button.
 *
 * Displays a button to toggle focus mode with visual feedback.
 *
 * Keyboard shortcut: Cmd/Ctrl + Shift + F
 */
export function FocusModeToggle({
  className,
  showLabel = false,
  size = "default",
}: FocusModeToggleProps) {
  const { isFocusMode, toggleFocusMode } = useFocusMode();

  const iconSize = size === "sm" ? 16 : size === "lg" ? 24 : 20;

  const tooltipContent = isFocusMode
    ? "Exit Focus Mode (Cmd+Shift+F)"
    : "Enter Focus Mode (Cmd+Shift+F)";

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant={isFocusMode ? "secondary" : "ghost"}
            size={size === "lg" ? "default" : size}
            className={cn(
              "relative transition-all duration-200",
              isFocusMode &&
                "bg-brand-500/20 text-brand-500 hover:bg-brand-500/30",
              className,
            )}
            onClick={toggleFocusMode}
            aria-label={tooltipContent}
            aria-pressed={isFocusMode}
          >
            <Focus
              size={iconSize}
              className={cn(
                "transition-colors",
                isFocusMode ? "text-brand-500" : "text-muted-foreground",
              )}
            />
            {showLabel && (
              <span className="ml-2">
                {isFocusMode ? "Exit Focus" : "Focus"}
              </span>
            )}
            {isFocusMode && (
              <span className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-brand-500 animate-pulse" />
            )}
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom" className="text-xs">
          <p>{tooltipContent}</p>
          <p className="text-muted-foreground mt-1">
            Hides sidebar for distraction-free work
          </p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
