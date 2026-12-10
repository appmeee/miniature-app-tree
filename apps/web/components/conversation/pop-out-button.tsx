"use client";

/**
 * Pop-Out Button Component
 *
 * Button to open the current conversation in a separate pop-out window.
 * This is a Business+ tier feature that requires the Electron desktop app.
 *
 * Features:
 * - Opens conversation in new window
 * - Shows loading state during window creation
 * - Indicates when window is already open
 * - Handles subscription tier checking
 * - Tooltip with feature availability info
 */

import { useState, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useMultiWindow, useCanPopOut } from "@/hooks/use-multi-window";
import { toast } from "sonner";
import { useTranslation } from "@/lib/i18n";

// Icon component for pop-out (external window)
function PopOutIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
      <polyline points="15 3 21 3 21 9" />
      <line x1="10" y1="14" x2="21" y2="3" />
    </svg>
  );
}

// Loading spinner icon
function LoadingIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("animate-spin", className)}
    >
      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </svg>
  );
}

// Check icon for when window is open
function CheckIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

interface PopOutButtonProps {
  /** The conversation ID to pop out */
  conversationId: string;
  /** Title for the pop-out window */
  conversationTitle: string;
  /** Whether the conversation window is currently open */
  isWindowOpen?: boolean;
  /** Optional size variant */
  size?: "sm" | "default" | "icon";
  /** Optional variant */
  variant?: "default" | "ghost" | "outline";
  /** Additional class names */
  className?: string;
  /** Callback when window is opened */
  onWindowOpened?: () => void;
  /** Callback when window is focused */
  onWindowFocused?: () => void;
}

/**
 * Button to pop out a conversation into a separate window.
 * Only visible in Electron app with Business+ subscription.
 *
 * @example
 * <PopOutButton
 *   conversationId="conv-123"
 *   conversationTitle="Chat with John"
 *   onWindowOpened={() => console.log('Window opened')}
 * />
 */
export function PopOutButton({
  conversationId,
  conversationTitle,
  isWindowOpen: externalIsWindowOpen,
  size = "icon",
  variant = "ghost",
  className,
  onWindowOpened,
  onWindowFocused,
}: PopOutButtonProps) {
  const { t } = useTranslation();
  const { canPopOut, isLoading: subscriptionLoading, reason } = useCanPopOut();
  const {
    openConversationWindow,
    focusConversationWindow,
    isConversationWindowOpen,
  } = useMultiWindow();

  const [isOpening, setIsOpening] = useState(false);
  const [isWindowOpenInternal, setIsWindowOpenInternal] = useState(false);

  // Use external state if provided, otherwise use internal state
  const isOpen = externalIsWindowOpen ?? isWindowOpenInternal;

  // Handle click - either open new window or focus existing
  const handleClick = useCallback(async () => {
    if (!canPopOut) return;

    setIsOpening(true);

    try {
      // Check if window is already open
      const alreadyOpen = await isConversationWindowOpen(conversationId);

      if (alreadyOpen) {
        // Focus the existing window
        const result = await focusConversationWindow(conversationId);
        if (result.success) {
          onWindowFocused?.();
          toast.success(t("conversation.popOut.focused") || "Window focused");
        } else {
          toast.error(
            result.error ||
              t("conversation.popOut.focusFailed") ||
              "Failed to focus window",
          );
        }
      } else {
        // Open a new window
        const result = await openConversationWindow(
          conversationId,
          conversationTitle,
        );
        if (result.success) {
          setIsWindowOpenInternal(true);
          onWindowOpened?.();
          toast.success(
            t("conversation.popOut.opened") ||
              "Conversation opened in new window",
          );
        } else {
          toast.error(
            result.error ||
              t("conversation.popOut.openFailed") ||
              "Failed to open window",
          );
        }
      }
    } catch (error) {
      console.error("[PopOutButton] Error:", error);
      toast.error(t("conversation.popOut.error") || "An error occurred");
    } finally {
      setIsOpening(false);
    }
  }, [
    canPopOut,
    conversationId,
    conversationTitle,
    isConversationWindowOpen,
    focusConversationWindow,
    openConversationWindow,
    onWindowOpened,
    onWindowFocused,
    t,
  ]);

  // Don't render if feature is not available (not in Electron or no subscription)
  if (!canPopOut && !subscriptionLoading) {
    return null;
  }

  // Show loading skeleton while checking subscription
  if (subscriptionLoading) {
    return (
      <div
        className={cn("h-8 w-8 rounded-md bg-muted animate-pulse", className)}
      />
    );
  }

  const tooltipContent = isOpen
    ? t("conversation.popOut.focusWindow") || "Focus window"
    : reason ||
      t("conversation.popOut.openInNewWindow") ||
      "Open in new window";

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant={variant}
            size={size}
            className={cn("relative", isOpen && "text-primary", className)}
            onClick={handleClick}
            disabled={isOpening || !canPopOut}
            aria-label={
              isOpen ? "Focus conversation window" : "Pop out conversation"
            }
          >
            {isOpening ? (
              <LoadingIcon className="h-4 w-4" />
            ) : isOpen ? (
              <CheckIcon className="h-4 w-4" />
            ) : (
              <PopOutIcon className="h-4 w-4" />
            )}
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">
          <p>{tooltipContent}</p>
          {!canPopOut && reason && (
            <p className="text-xs text-muted-foreground mt-1">{reason}</p>
          )}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

/**
 * Compact pop-out indicator that shows when a conversation is open in another window.
 * Can be clicked to focus that window.
 */
interface PopOutIndicatorProps {
  conversationId: string;
  className?: string;
}

export function PopOutIndicator({
  conversationId,
  className,
}: PopOutIndicatorProps) {
  const { t } = useTranslation();
  const { canPopOut } = useCanPopOut();
  const { focusConversationWindow, isConversationWindowOpen } =
    useMultiWindow();
  const [isOpen, setIsOpen] = useState(false);

  // Check if window is open on mount and periodically
  useState(() => {
    if (!canPopOut) return;

    const checkWindow = async () => {
      const open = await isConversationWindowOpen(conversationId);
      setIsOpen(open);
    };

    checkWindow();
    const interval = setInterval(checkWindow, 3000);

    return () => clearInterval(interval);
  });

  if (!canPopOut || !isOpen) {
    return null;
  }

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            onClick={() => focusConversationWindow(conversationId)}
            className={cn(
              "inline-flex items-center gap-1 px-2 py-0.5 rounded-full",
              "bg-primary/10 text-primary",
              "text-xs font-medium",
              "hover:bg-primary/20 transition-colors",
              className,
            )}
          >
            <PopOutIcon className="h-3 w-3" />
            <span>{t("conversation.popOut.inWindow") || "In window"}</span>
          </button>
        </TooltipTrigger>
        <TooltipContent>
          <p>
            {t("conversation.popOut.clickToFocus") || "Click to focus window"}
          </p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

/**
 * Badge showing count of open conversation windows.
 * Useful in the header or sidebar.
 */
interface WindowCountBadgeProps {
  className?: string;
  onClick?: () => void;
}

export function WindowCountBadge({
  className,
  onClick,
}: WindowCountBadgeProps) {
  const { t } = useTranslation();
  const { canPopOut } = useCanPopOut();
  const { windowCount, openWindows } = useMultiWindow();

  if (!canPopOut || windowCount === 0) {
    return null;
  }

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            onClick={onClick}
            className={cn(
              "inline-flex items-center gap-1 px-2 py-1 rounded-md",
              "bg-muted text-muted-foreground",
              "text-xs font-medium",
              "hover:bg-muted/80 transition-colors",
              className,
            )}
          >
            <PopOutIcon className="h-3 w-3" />
            <span>{windowCount}</span>
          </button>
        </TooltipTrigger>
        <TooltipContent>
          <p>
            {windowCount === 1
              ? t("conversation.popOut.oneWindowOpen") ||
                "1 conversation window open"
              : (
                  t("conversation.popOut.windowsOpen") ||
                  "{count} conversation windows open"
                ).replace("{count}", String(windowCount))}
          </p>
          <ul className="text-xs text-muted-foreground mt-1">
            {openWindows.slice(0, 5).map((w) => (
              <li key={w.conversationId}>{w.title}</li>
            ))}
            {openWindows.length > 5 && (
              <li>... and {openWindows.length - 5} more</li>
            )}
          </ul>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
