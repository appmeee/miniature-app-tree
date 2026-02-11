"use client";

import { Focus, Lock } from "lucide-react";
import { useFocusMode } from "@/contexts/focus-mode-context";
import { useSubscription } from "@/hooks/use-subscription";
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
 * Focus Mode toggle button - Pro+ feature only.
 *
 * Displays a button to toggle focus mode with visual feedback.
 * Shows a lock icon for non-Pro users.
 *
 * Keyboard shortcut: Cmd/Ctrl + Shift + F
 */
export function FocusModeToggle({
  className,
  showLabel = false,
  size = "default",
}: FocusModeToggleProps) {
  const { isFocusMode, toggleFocusMode } = useFocusMode();
  const { isPro, isLoading } = useSubscription();

  const isAvailable = isPro;

  const handleClick = () => {
    if (!isAvailable) return;
    toggleFocusMode();
  };

  const iconSize = size === "sm" ? 16 : size === "lg" ? 24 : 20;

  const tooltipContent = !isAvailable
    ? "Focus Mode is a Pro+ feature"
    : isFocusMode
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
                isAvailable &&
                "bg-brand-500/20 text-brand-500 hover:bg-brand-500/30",
              !isAvailable && "opacity-50 cursor-not-allowed",
              className,
            )}
            onClick={handleClick}
            disabled={isLoading || !isAvailable}
            aria-label={tooltipContent}
            aria-pressed={isFocusMode}
          >
            {!isAvailable ? (
              <Lock size={iconSize} className="text-muted-foreground" />
            ) : (
              <Focus
                size={iconSize}
                className={cn(
                  "transition-colors",
                  isFocusMode ? "text-brand-500" : "text-muted-foreground",
                )}
              />
            )}
            {showLabel && (
              <span className="ml-2">
                {!isAvailable ? "Pro+" : isFocusMode ? "Exit Focus" : "Focus"}
              </span>
            )}
            {isFocusMode && isAvailable && (
              <span className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-brand-500 animate-pulse" />
            )}
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom" className="text-xs">
          <p>{tooltipContent}</p>
          {isAvailable && (
            <p className="text-muted-foreground mt-1">
              Hides sidebar for distraction-free work
            </p>
          )}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
