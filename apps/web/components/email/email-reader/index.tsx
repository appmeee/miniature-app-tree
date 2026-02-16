"use client";

/**
 * Email Reader Concept
 *
 * Design direction: Editorial/Magazine meets Superhuman speed
 *
 * Key principles:
 * 1. Content is king - minimal chrome, maximum reading space
 * 2. Speed obsessed - instant transitions, keyboard-first
 * 3. AI-enhanced - subtle intelligence, not intrusive
 * 4. Platform-aware - unified but respects origins
 *
 * Typography: IBM Plex Serif for reading, Space Grotesk for UI
 * Colors: Monochrome + single teal accent
 *
 * This is the main entry point that composes all modular components.
 */

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { isOverlayOpen } from "@/hooks/use-keyboard-shortcuts";

// Import modular components
import type { EmailReaderConceptProps } from "./types";
import { tokens } from "./tokens";
import { EmailList } from "./email-list";
import { EmailReader } from "./email-detail";
import { EmailReaderEmptyState } from "./empty-state";
import { KeyboardHints } from "./keyboard-hints";
import { CommandPalette } from "./command-palette";
import { ComposeEmailModal } from "./compose-modal";
import { LabelSelectorModal } from "./label-selector-modal";
import { DraftsList } from "../drafts-list";

// Draft type for editing
interface Draft {
  id: string;
  to: string;
  cc?: string;
  bcc?: string;
  subject: string;
  body: string;
  htmlBody?: string;
  createdAt: string;
  updatedAt: string;
}

// Re-export types for consumers
export type {
  EmailThread,
  EmailMessage,
  EmailLabel,
  SendReplyParams,
  SendNewEmailParams,
  EmailReaderConceptProps,
} from "./types";
export { demoEmails } from "./demo-data";

// ═══════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

export function EmailReaderConcept({
  emails,
  selectedEmailId,
  onSelectEmail,
  onStarEmail,
  onArchiveEmail,
  onDeleteEmail,
  onSendNewEmail,
  onMarkAsRead,
  onMarkUnread,
  onSendReply,
  onAISmartReply,
  className,
}: EmailReaderConceptProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isReading, setIsReading] = useState(true);
  const [showCommands, setShowCommands] = useState(false);
  const [isComposing, setIsComposing] = useState(false);
  const [replyContext, setReplyContext] = useState<{
    mode: "reply" | "reply-all" | "forward";
    threadId: string;
    messageId?: string;
    from: string;
    to?: string[];
    cc?: string[];
    subject: string;
    body: string;
  } | null>(null);
  const [showLabelSelector, setShowLabelSelector] = useState(false);
  const [showDrafts, setShowDrafts] = useState(false);
  const [editingDraft, setEditingDraft] = useState<Draft | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close drafts panel on Escape
  useEffect(() => {
    if (!showDrafts) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setShowDrafts(false);
      }
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [showDrafts]);

  const selectedEmail = emails[selectedIndex];

  // Calculate inbox statistics for empty state
  const unreadCount = emails.filter((e) => !e.isRead).length;
  const starredCount = emails.filter((e) => e.isStarred).length;

  // Handle external selection via selectedEmailId prop
  useEffect(() => {
    if (selectedEmailId) {
      const index = emails.findIndex(
        (e) => e.id === selectedEmailId || e.conversationId === selectedEmailId,
      );
      if (index !== -1) {
        setSelectedIndex(index);
        setIsReading(true); // Auto-open the email when navigating from search
      }
    }
  }, [selectedEmailId, emails]);

  // Auto-open first email when emails load (skip "Press Enter to read" state)
  useEffect(() => {
    if (emails.length > 0 && !selectedEmailId) {
      setIsReading(true);
      // Ensure selectedIndex is valid
      if (selectedIndex >= emails.length) {
        setSelectedIndex(0);
      }
    }
  }, [emails.length, selectedEmailId, selectedIndex]);

  // Notify parent when selected email changes (triggers on-demand content fetch)
  useEffect(() => {
    if (isReading && selectedEmail && onSelectEmail) {
      onSelectEmail(selectedEmail.conversationId || selectedEmail.id);
    }
  }, [isReading, selectedIndex, selectedEmail, onSelectEmail]);

  // Mark email as read when selected for reading
  useEffect(() => {
    if (isReading && selectedEmail && !selectedEmail.isRead && onMarkAsRead) {
      onMarkAsRead(selectedEmail.id);
    }
  }, [isReading, selectedEmail, onMarkAsRead]);

  // Keyboard navigation - Superhuman style
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Skip if typing in an input field or modal is open
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      )
        return;
      if (showLabelSelector) return;
      // Skip if any overlay (dialog, popover, menu) is open
      if (isOverlayOpen()) return;

      switch (e.key) {
        case "j":
        case "ArrowDown":
          if (!e.metaKey && !e.ctrlKey) {
            e.preventDefault();
            setSelectedIndex((i) => Math.min(i + 1, emails.length - 1));
          }
          break;
        case "k":
        case "ArrowUp":
          if (!e.metaKey && !e.ctrlKey) {
            e.preventDefault();
            setSelectedIndex((i) => Math.max(i - 1, 0));
          }
          break;
        case "Enter":
        case "o":
          // Only open email if not already reading and we have a selected email
          // Also handle when focus is on buttons/other elements
          if (!isReading && selectedEmail) {
            e.preventDefault();
            e.stopPropagation();
            setIsReading(true);
          }
          break;
        case "Escape":
          e.preventDefault();
          // Only exit reading mode if command palette is open
          // Otherwise, stay in reading mode to always show an email
          if (showCommands) {
            setShowCommands(false);
          }
          // Note: We no longer set isReading to false since user always wants to see an email
          break;
        case "/":
          if (!e.metaKey && !e.ctrlKey) {
            e.preventDefault();
            setShowCommands(true);
          }
          break;
        case "c":
          // Compose new email
          if (!e.metaKey && !e.ctrlKey && onSendNewEmail) {
            e.preventDefault();
            setIsComposing(true);
          }
          break;
        case "e":
          // Archive - works in both list and detail view
          if (!e.metaKey && !e.ctrlKey && selectedEmail) {
            e.preventDefault();
            onArchiveEmail(selectedEmail.id);
            if (isReading) setIsReading(false);
          }
          break;
        case "s":
          // Star - works in both list and detail view
          if (!e.metaKey && !e.ctrlKey && selectedEmail) {
            e.preventDefault();
            onStarEmail(selectedEmail.id);
          }
          break;
        case "#":
        case "d":
          // Delete - works in both list and detail view
          if (!e.metaKey && !e.ctrlKey && selectedEmail) {
            e.preventDefault();
            onDeleteEmail(selectedEmail.id);
            if (isReading) setIsReading(false);
          }
          break;
        case "m":
          // Mark unread - works in both list and detail view
          if (!e.metaKey && !e.ctrlKey && selectedEmail && onMarkUnread) {
            e.preventDefault();
            onMarkUnread(selectedEmail.id);
          }
          break;
        case "l":
          // Add label - works when email is selected
          if (!e.metaKey && !e.ctrlKey && selectedEmail?.conversationId) {
            e.preventDefault();
            setShowLabelSelector(true);
          }
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    emails.length,
    selectedEmail,
    isReading,
    showCommands,
    showLabelSelector,
    onArchiveEmail,
    onStarEmail,
    onDeleteEmail,
    onSendNewEmail,
    onMarkUnread,
  ]);

  return (
    <div
      ref={containerRef}
      className={cn(
        "relative h-full w-full overflow-hidden",
        // Theme-aware background
        "bg-white dark:bg-background",
        className,
      )}
    >
      {/* Ambient gradient background */}
      <div className="absolute inset-0 bg-gradient-to-br from-brand-100/30 via-transparent to-purple-100/20 dark:from-brand-950/20 dark:via-transparent dark:to-purple-950/10 pointer-events-none" />

      {/* Main content area */}
      <div className="relative h-full flex">
        {/* Email List Panel — full width on mobile, fixed width on desktop */}
        <div
          className={cn(
            "h-full md:border-r border-gray-200 dark:border-white/5",
            // Mobile: full width when showing list, hidden when reading
            isReading
              ? "hidden md:block md:w-[320px]"
              : "w-full md:w-[420px]",
            "md:shrink-0 md:transition-[width] md:duration-300 md:ease-out",
          )}
        >
          <EmailList
            emails={emails}
            selectedIndex={selectedIndex}
            onSelect={(i) => {
              setSelectedIndex(i);
              setIsReading(true);
              const email = emails[i];
              if (email && onSelectEmail) {
                onSelectEmail(email.conversationId || email.id);
              }
            }}
            onStar={onStarEmail}
            isCompact={isReading}
            onCompose={onSendNewEmail ? () => setIsComposing(true) : undefined}
            onShowDrafts={() => setShowDrafts(true)}
          />
        </div>

        {/* Reading Pane */}
        <AnimatePresence mode="wait">
          {isReading && selectedEmail ? (
            <motion.div
              key={selectedEmail.id}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{
                duration: tokens.timing.fast,
                ease: tokens.ease.out,
              }}
              className="flex-1 h-full overflow-hidden"
            >
              <EmailReader
                email={selectedEmail}
                onClose={() => setIsReading(false)}
                onStar={() => onStarEmail(selectedEmail.id)}
                onArchive={() => {
                  onArchiveEmail(selectedEmail.id);
                  setIsReading(false);
                }}
                onDelete={() => {
                  onDeleteEmail(selectedEmail.id);
                  setIsReading(false);
                }}
                onAISmartReply={onAISmartReply}
                onSendReply={onSendReply}
              />
            </motion.div>
          ) : emails.length > 0 ? (
            /* Priority briefing when emails exist but none selected — desktop only */
            <motion.div
              key="empty-state"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: tokens.timing.fast }}
              className="hidden md:block flex-1 h-full overflow-hidden"
            >
              <EmailReaderEmptyState
                unreadCount={unreadCount}
                starredCount={starredCount}
                emails={emails}
                onSelectEmail={(index) => {
                  setSelectedIndex(index);
                  setIsReading(true);
                }}
              />
            </motion.div>
          ) : null}
        </AnimatePresence>

        {/* No emails state - inbox is completely empty */}
        {emails.length === 0 && (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center space-y-4">
              <div className="text-6xl opacity-10">✨</div>
              <p className="text-gray-400 dark:text-white/30 text-sm font-mono tracking-wide">
                Your inbox is empty
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Keyboard hints bar — desktop only */}
      <div className="hidden md:block">
        <KeyboardHints isReading={isReading} />
      </div>

      {/* Command palette */}
      <AnimatePresence>
        {showCommands && (
          <CommandPalette
            onClose={() => setShowCommands(false)}
            onReply={selectedEmail ? () => {
              const lastMsg = selectedEmail.messages?.[selectedEmail.messages.length - 1];
              const fromStr = lastMsg?.from?.email || selectedEmail.from.email;
              setReplyContext({
                mode: "reply",
                threadId: selectedEmail.id,
                from: fromStr,
                subject: selectedEmail.subject,
                body: lastMsg?.content || selectedEmail.preview,
              });
              setIsComposing(true);
              setShowCommands(false);
            } : undefined}
            onReplyAll={selectedEmail ? () => {
              const lastMsg = selectedEmail.messages?.[selectedEmail.messages.length - 1];
              const fromStr = lastMsg?.from?.email || selectedEmail.from.email;
              setReplyContext({
                mode: "reply-all",
                threadId: selectedEmail.id,
                from: fromStr,
                to: selectedEmail.to,
                cc: selectedEmail.cc,
                subject: selectedEmail.subject,
                body: lastMsg?.content || selectedEmail.preview,
              });
              setIsComposing(true);
              setShowCommands(false);
            } : undefined}
            onForward={selectedEmail ? () => {
              const lastMsg = selectedEmail.messages?.[selectedEmail.messages.length - 1];
              const fromStr = lastMsg?.from?.email || selectedEmail.from.email;
              setReplyContext({
                mode: "forward",
                threadId: selectedEmail.id,
                from: fromStr,
                subject: selectedEmail.subject,
                body: lastMsg?.content || selectedEmail.preview,
              });
              setIsComposing(true);
              setShowCommands(false);
            } : undefined}
            onArchive={
              selectedEmail
                ? () => {
                    onArchiveEmail(selectedEmail.id);
                    setIsReading(false);
                  }
                : undefined
            }
            onStar={
              selectedEmail
                ? () => {
                    onStarEmail(selectedEmail.id);
                  }
                : undefined
            }
            onDelete={
              selectedEmail
                ? () => {
                    onDeleteEmail(selectedEmail.id);
                    setIsReading(false);
                  }
                : undefined
            }
            onMarkUnread={
              selectedEmail && onMarkUnread
                ? () => {
                    onMarkUnread(selectedEmail.id);
                    setShowCommands(false);
                  }
                : undefined
            }
            onAddLabel={
              selectedEmail?.conversationId
                ? () => {
                    setShowCommands(false);
                    setShowLabelSelector(true);
                  }
                : undefined
            }
          />
        )}
      </AnimatePresence>

      {/* Compose email modal */}
      <AnimatePresence>
        {isComposing && onSendNewEmail && (
          <ComposeEmailModal
            onClose={() => {
              setIsComposing(false);
              setEditingDraft(null);
              setReplyContext(null);
            }}
            onSend={onSendNewEmail}
            initialDraft={editingDraft}
            replyContext={replyContext}
          />
        )}
      </AnimatePresence>

      {/* Label selector modal */}
      <AnimatePresence>
        {showLabelSelector && selectedEmail?.conversationId && (
          <LabelSelectorModal
            conversationId={selectedEmail.conversationId}
            onClose={() => setShowLabelSelector(false)}
          />
        )}
      </AnimatePresence>

      {/* Drafts panel */}
      <AnimatePresence>
        {showDrafts && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 flex items-center justify-center bg-black/50"
            onClick={() => setShowDrafts(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ duration: 0.2 }}
              className="w-full max-w-md max-h-[70vh] bg-white dark:bg-card rounded-xl shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <DraftsList
                onEditDraft={(draft) => {
                  setEditingDraft(draft);
                  setShowDrafts(false);
                  setIsComposing(true);
                }}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Default export for convenience
export default EmailReaderConcept;
