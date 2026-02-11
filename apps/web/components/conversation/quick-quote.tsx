"use client";

/**
 * Quick Quote Component
 *
 * Provides a floating popover that appears when users select text in a message.
 * Allows users to quickly quote selected text in their reply.
 */

import * as React from "react";
import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/lib/i18n";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  CuteReplyIcon,
  CuteCopyIcon,
  CuteXIcon,
  CuteCheckIcon,
} from "@/components/icons";
import { useTextSelection, clearSelection } from "@/hooks/use-text-selection";
import {
  formatQuote,
  getQuotePreview,
  generateReplySubject,
  type PlatformType,
  type FormattedQuote,
} from "@/lib/utils/quote-formatter";

export interface QuoteContext {
  /**
   * The formatted quote ready for insertion
   */
  formattedQuote: FormattedQuote;
  /**
   * The original unformatted text
   */
  originalText: string;
  /**
   * Author of the quoted message
   */
  author?: string;
  /**
   * Message ID being quoted
   */
  messageId?: string;
  /**
   * Subject line for email replies
   */
  subject?: string;
  /**
   * Conversation ID
   */
  conversationId?: string;
}

export interface QuickQuoteProps {
  /**
   * Reference to the container element for text selection
   */
  containerRef: React.RefObject<HTMLElement>;
  /**
   * Platform type for quote formatting
   */
  platform: PlatformType;
  /**
   * Callback when user wants to quote and reply
   */
  onQuote: (context: QuoteContext) => void;
  /**
   * Author of the message being viewed (for attribution)
   */
  messageAuthor?: string;
  /**
   * ID of the message being viewed
   */
  messageId?: string;
  /**
   * Current conversation ID
   */
  conversationId?: string;
  /**
   * Original subject line (for email)
   */
  originalSubject?: string;
  /**
   * Whether the quick quote feature is enabled
   * @default true
   */
  enabled?: boolean;
  /**
   * Minimum selection length to show popover
   * @default 5
   */
  minSelectionLength?: number;
  /**
   * Custom class name for the popover
   */
  className?: string;
}

export function QuickQuote({
  containerRef,
  platform,
  onQuote,
  messageAuthor,
  messageId,
  conversationId,
  originalSubject,
  enabled = true,
  minSelectionLength = 5,
  className,
}: QuickQuoteProps) {
  const { t } = useTranslation();
  const [isMounted, setIsMounted] = useState(false);
  const [showPopover, setShowPopover] = useState(false);
  const [popoverPosition, setPopoverPosition] = useState({ x: 0, y: 0 });
  const [copied, setCopied] = useState(false);

  const selection = useTextSelection({
    containerRef,
    minLength: minSelectionLength,
    enabled,
    debounceMs: 150,
  });

  // Ensure we only render portal on client
  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Update popover position and visibility when selection changes
  useEffect(() => {
    if (selection.text && selection.rect && !selection.isSelecting) {
      // Calculate popover position (centered above selection)
      const { rect } = selection;
      const x = rect.left + rect.width / 2;
      const y = rect.top - 10; // 10px above selection

      setPopoverPosition({ x, y });
      setShowPopover(true);
      setCopied(false);
    } else if (!selection.text) {
      setShowPopover(false);
    }
  }, [selection]);

  const handleQuote = useCallback(() => {
    if (!selection.text) return;

    const formattedQuote = formatQuote(platform, {
      text: selection.text,
      author: messageAuthor,
      includeAttribution: true,
    });

    const context: QuoteContext = {
      formattedQuote,
      originalText: selection.text,
      author: messageAuthor,
      messageId,
      conversationId,
      subject: originalSubject
        ? generateReplySubject(originalSubject)
        : undefined,
    };

    onQuote(context);
    clearSelection();
    setShowPopover(false);
  }, [
    selection.text,
    platform,
    messageAuthor,
    messageId,
    conversationId,
    originalSubject,
    onQuote,
  ]);

  const handleCopy = useCallback(async () => {
    if (!selection.text) return;

    try {
      await navigator.clipboard.writeText(selection.text);
      setCopied(true);

      // Reset copied state after 2 seconds
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy text:", err);
    }
  }, [selection.text]);

  const handleDismiss = useCallback(() => {
    clearSelection();
    setShowPopover(false);
  }, []);

  // Handle keyboard shortcuts
  useEffect(() => {
    if (!showPopover || !selection.text) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Escape to dismiss
      if (e.key === "Escape") {
        handleDismiss();
        return;
      }

      // Cmd/Ctrl + Shift + Q to quote
      if (
        (e.metaKey || e.ctrlKey) &&
        e.shiftKey &&
        e.key.toLowerCase() === "q"
      ) {
        e.preventDefault();
        handleQuote();
        return;
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [showPopover, selection.text, handleDismiss, handleQuote]);

  if (!isMounted || !enabled) return null;

  const popoverContent = (
    <AnimatePresence>
      {showPopover && selection.text && (
        <motion.div
          initial={{ opacity: 0, y: 5, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 5, scale: 0.95 }}
          transition={{ duration: 0.15, ease: "easeOut" }}
          className={cn(
            "fixed z-[100] flex items-center gap-1 p-1",
            "bg-popover/95 backdrop-blur-sm",
            "border border-border rounded-lg shadow-lg",
            "supports-[backdrop-filter]:bg-popover/80",
            className,
          )}
          style={{
            left: `${popoverPosition.x}px`,
            top: `${popoverPosition.y}px`,
            transform: "translate(-50%, -100%)",
          }}
        >
          <TooltipProvider delayDuration={300}>
            {/* Quote & Reply Button */}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 px-3 gap-1.5 text-sm font-medium hover:bg-brand-500/10 hover:text-brand-600"
                  onClick={handleQuote}
                >
                  <CuteReplyIcon className="h-4 w-4" />
                  {t("conversation.quickQuote.quote")}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-xs">
                {t("conversation.quickQuote.quoteAndReply")}
                <kbd className="ml-2 px-1.5 py-0.5 rounded bg-muted text-[10px]">
                  {navigator.platform.includes("Mac") ? "Cmd" : "Ctrl"}+Shift+Q
                </kbd>
              </TooltipContent>
            </Tooltip>

            {/* Copy Button */}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className={cn(
                    "h-8 w-8",
                    copied && "text-green-600 hover:text-green-600",
                  )}
                  onClick={handleCopy}
                >
                  {copied ? (
                    <CuteCheckIcon className="h-4 w-4" />
                  ) : (
                    <CuteCopyIcon className="h-4 w-4" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-xs">
                {copied
                  ? t("conversation.quickQuote.copied")
                  : t("conversation.quickQuote.copyText")}
              </TooltipContent>
            </Tooltip>

            {/* Dismiss Button */}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-muted-foreground hover:text-foreground"
                  onClick={handleDismiss}
                >
                  <CuteXIcon className="h-3.5 w-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-xs">
                {t("conversation.quickQuote.dismiss")}
                <kbd className="ml-2 px-1.5 py-0.5 rounded bg-muted text-[10px]">
                  Esc
                </kbd>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>

          {/* Selection Preview */}
          <div className="hidden sm:block max-w-[200px] px-2 py-1 ml-1 border-l border-border/50">
            <p className="text-xs text-muted-foreground truncate">
              &ldquo;{getQuotePreview(selection.text, 50)}&rdquo;
            </p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  // Render in portal to avoid z-index issues
  return createPortal(popoverContent, document.body);
}

/**
 * Hook for managing quick quote state in a conversation
 */
export interface UseQuickQuoteOptions {
  platform: PlatformType;
  messageAuthor?: string;
  messageId?: string;
  conversationId?: string;
  originalSubject?: string;
  onQuoteReady?: (context: QuoteContext) => void;
}

export function useQuickQuote(options: UseQuickQuoteOptions) {
  const [quoteContext, setQuoteContext] = useState<QuoteContext | null>(null);

  const handleQuote = useCallback(
    (context: QuoteContext) => {
      setQuoteContext(context);
      options.onQuoteReady?.(context);
    },
    [options],
  );

  const clearQuote = useCallback(() => {
    setQuoteContext(null);
  }, []);

  return {
    quoteContext,
    handleQuote,
    clearQuote,
    hasQuote: quoteContext !== null,
  };
}

export default QuickQuote;
