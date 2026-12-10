"use client";

/**
 * Email List Components
 *
 * Left panel showing the list of emails with selection highlighting.
 * Follows editorial/magazine aesthetic with clean typography.
 */

import { useRef, useEffect, useCallback, memo } from "react";
import { motion } from "framer-motion";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/context";
import { CutePencilIcon } from "@/components/icons/cute-icons-core";
import { FileText } from "lucide-react";
import type { EmailThread } from "./types";
import { stripHtmlForPreview } from "./utils";

interface EmailListProps {
  emails: EmailThread[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  onStar: (id: string) => void;
  isCompact: boolean;
  onCompose?: () => void;
  onShowDrafts?: () => void;
}

export function EmailList({
  emails,
  selectedIndex,
  onSelect,
  onStar,
  isCompact,
  onCompose,
  onShowDrafts,
}: EmailListProps) {
  const { t } = useTranslation();
  const listRef = useRef<HTMLDivElement>(null);

  // Scroll selected email into view when navigating with keyboard
  useEffect(() => {
    if (listRef.current) {
      const selectedElement = listRef.current.querySelector(
        `[data-email-index="${selectedIndex}"]`,
      ) as HTMLElement;
      if (selectedElement) {
        selectedElement.scrollIntoView({
          block: "nearest",
          behavior: "smooth",
        });
      }
    }
  }, [selectedIndex]);

  return (
    <div className="h-full flex flex-col bg-gray-50 dark:bg-transparent">
      {/* Header */}
      <div className="px-5 py-4 border-b border-gray-200 dark:border-white/5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold text-gray-900 dark:text-white tracking-tight">
              {t("email.list.inbox")}
            </h1>
            <p className="text-xs text-gray-500 dark:text-white/40 mt-1 font-mono">
              {t("email.list.unread", {
                count: emails.filter((e) => !e.isRead).length,
              })}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {onShowDrafts && (
              <button
                onClick={onShowDrafts}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 dark:bg-white/5 dark:hover:bg-white/10 text-gray-700 dark:text-white/70 text-sm font-medium transition-colors"
                title={t("email.compose.drafts")}
              >
                <FileText className="w-4 h-4" />
                <span className="hidden sm:inline">
                  {t("email.compose.drafts")}
                </span>
              </button>
            )}
            {onCompose && (
              <button
                onClick={onCompose}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-500 hover:bg-brand-600 text-white text-sm font-medium transition-colors"
                title={t("email.list.composeNewEmail")}
              >
                <CutePencilIcon className="w-4 h-4" />
                <span className="hidden sm:inline">
                  {t("email.list.compose")}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* List */}
      <div ref={listRef} className="flex-1 overflow-y-auto">
        {emails.map((email, index) => (
          <EmailRow
            key={email.id}
            email={email}
            index={index}
            isSelected={index === selectedIndex}
            isCompact={isCompact}
            onSelect={onSelect}
            onStar={onStar}
          />
        ))}
      </div>
    </div>
  );
}

interface EmailRowProps {
  email: EmailThread;
  index: number;
  isSelected: boolean;
  isCompact: boolean;
  onSelect: (index: number) => void;
  onStar: (id: string) => void;
}

const EmailRow = memo(function EmailRow({
  email,
  index,
  isSelected,
  isCompact,
  onSelect,
  onStar,
}: EmailRowProps) {
  const handleClick = useCallback(() => {
    onSelect(index);
  }, [onSelect, index]);

  const handleStar = useCallback(() => {
    onStar(email.id);
  }, [onStar, email.id]);

  // handleStar is available for future use (e.g., star button in the row)
  void handleStar;

  return (
    <motion.div
      layoutId={`email-row-${email.id}`}
      data-email-index={index}
      onClick={handleClick}
      className={cn(
        "relative cursor-pointer group",
        "transition-colors duration-150",
        // Selection indicator - bold left border
        "border-l-[3px]",
        isSelected
          ? "border-l-brand-400 bg-brand-50 dark:bg-brand-500/10"
          : "border-l-transparent hover:bg-gray-100 dark:hover:bg-white/[0.02]",
      )}
    >
      {/* Selection glow */}
      {isSelected && (
        <motion.div
          layoutId="selection-glow"
          className="absolute inset-0 bg-gradient-to-r from-brand-500/10 dark:from-brand-500/5 to-transparent pointer-events-none"
          transition={{ type: "spring", stiffness: 500, damping: 30 }}
        />
      )}

      <div className={cn("px-4 py-3 md:py-3", isCompact ? "space-y-1" : "space-y-1.5")}>
        {/* Top row: avatar + sender/subject + time */}
        <div className="flex items-start gap-3">
          {/* Avatar — larger on mobile for touch targets */}
          <div
            className={cn(
              "shrink-0 rounded-full flex items-center justify-center font-medium",
              isCompact ? "w-6 h-6 text-xs" : "w-10 h-10 md:w-8 md:h-8 text-sm md:text-xs",
              !email.isRead
                ? "bg-brand-100 text-brand-600 dark:bg-brand-500/20 dark:text-brand-400"
                : "bg-gray-100 text-gray-500 dark:bg-white/5 dark:text-white/40",
            )}
          >
            {email.from.name.charAt(0).toUpperCase()}
          </div>

          {/* Content block */}
          <div className="min-w-0 flex-1">
            {/* Sender + timestamp row */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={cn(
                    "truncate",
                    isCompact ? "text-sm" : "text-[15px]",
                    !email.isRead
                      ? "font-semibold text-gray-900 dark:text-white"
                      : "font-medium text-gray-600 dark:text-white/70",
                  )}
                >
                  {email.from.name}
                </span>
                {!email.isRead && (
                  <span className="w-1.5 h-1.5 rounded-full bg-brand-400 shrink-0" />
                )}
              </div>
              <span className="text-xs text-gray-400 dark:text-white/30 shrink-0 font-mono tabular-nums">
                {format(email.timestamp, "h:mm a")}
              </span>
            </div>

            {/* Subject + Labels */}
            <div className="flex items-center gap-2 min-w-0 mt-0.5">
              <p
                className={cn(
                  "truncate",
                  isCompact ? "text-xs" : "text-sm",
                  !email.isRead
                    ? "text-gray-800 dark:text-white/90"
                    : "text-gray-500 dark:text-white/50",
                )}
              >
                {email.subject}
              </p>
              {email.labels && email.labels.length > 0 && (
                <div className="flex items-center gap-1 shrink-0">
                  {email.labels.slice(0, 2).map((label) => (
                    <span
                      key={label.id}
                      className="px-1.5 py-0.5 rounded text-[9px] font-medium truncate max-w-[60px]"
                      style={{
                        backgroundColor: label.color
                          ? `${label.color}20`
                          : "#6b728020",
                        color: label.color || "#6b7280",
                      }}
                      title={label.name}
                    >
                      {label.name}
                    </span>
                  ))}
                  {email.labels.length > 2 && (
                    <span className="text-[9px] text-gray-400 dark:text-white/30">
                      +{email.labels.length - 2}
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Preview — always show on mobile list, hidden in compact (desktop reading mode) */}
            {!isCompact && (
              <p className="text-sm text-gray-500 dark:text-white/40 line-clamp-1 md:line-clamp-2 leading-relaxed mt-0.5">
                {stripHtmlForPreview(email.preview)}
              </p>
            )}
          </div>
        </div>

        {/* AI priority indicator */}
        {email.aiPriority && email.aiPriority !== "normal" && (
          <div className="flex items-center gap-1.5">
            <span
              className={cn(
                "text-[10px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded",
                email.aiPriority === "critical" && "bg-red-500/20 text-red-600 dark:text-red-400",
                email.aiPriority === "high" && "bg-amber-500/20 text-amber-600 dark:text-amber-400",
                email.aiPriority === "low" && "bg-muted text-muted-foreground",
              )}
            >
              {email.aiPriority}
            </span>
          </div>
        )}
      </div>
    </motion.div>
  );
});
