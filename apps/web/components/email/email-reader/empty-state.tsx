"use client";

/**
 * Email Reader Empty State - Priority Briefing
 *
 * An intelligent landing view that surfaces your most important
 * unread emails. Designed with editorial aesthetics - each email
 * card is a "story" waiting to be read.
 */

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { format } from "date-fns";
import { useSession } from "next-auth/react";
import { useTranslation } from "@/lib/i18n/context";
import type { EmailThread } from "./types";
import { stripHtmlForPreview } from "./utils";

export interface EmptyStateProps {
  unreadCount?: number;
  starredCount?: number;
  emails?: EmailThread[];
  onSelectEmail?: (index: number) => void;
}

export function EmailReaderEmptyState({
  unreadCount = 0,
  starredCount = 0,
  emails = [],
  onSelectEmail,
}: EmptyStateProps) {
  const { t } = useTranslation();
  const { data: session } = useSession();
  const [time, setTime] = useState<string>("");
  const [greeting, setGreeting] = useState<string>("");

  // Extract first name from session (use name, not email)
  const firstName = session?.user?.name?.split(" ")[0] || "";

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const hours = now.getHours();

      if (hours < 12) setGreeting(t("email.emptyState.goodMorning"));
      else if (hours < 17) setGreeting(t("email.emptyState.goodAfternoon"));
      else setGreeting(t("email.emptyState.goodEvening"));

      setTime(
        now
          .toLocaleTimeString("en-US", {
            hour: "numeric",
            minute: "2-digit",
            hour12: true,
          })
          .toLowerCase(),
      );
    };

    updateTime();
    const interval = setInterval(updateTime, 60000);
    return () => clearInterval(interval);
  }, []);

  // Get priority emails: unread first, then starred, sorted by recency
  const priorityEmails = emails
    .map((email, index) => ({ email, originalIndex: index }))
    .filter(({ email }) => !email.isRead || email.isStarred)
    .sort((a, b) => {
      // Unread first
      if (!a.email.isRead && b.email.isRead) return -1;
      if (a.email.isRead && !b.email.isRead) return 1;
      // Then starred
      if (a.email.isStarred && !b.email.isStarred) return -1;
      if (!a.email.isStarred && b.email.isStarred) return 1;
      // Then by date
      return (
        new Date(b.email.timestamp).getTime() -
        new Date(a.email.timestamp).getTime()
      );
    })
    .slice(0, 3);

  const hasActivity = unreadCount > 0 || starredCount > 0;
  const hasPriorityEmails = priorityEmails.length > 0;

  return (
    <div className="relative flex-1 h-full overflow-hidden">
      {/* Theme-aware background */}
      <div className="absolute inset-0 bg-gradient-to-br from-gray-50 via-white to-gray-100/50 dark:from-zinc-950 dark:via-zinc-900 dark:to-zinc-950" />

      {/* Accent glow - teal for light, subtle teal for dark */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-brand-100/40 via-transparent to-transparent dark:from-brand-950/20 dark:via-transparent dark:to-transparent" />

      {/* Content */}
      <div className="relative h-full overflow-y-auto">
        <div className="max-w-2xl mx-auto px-8 py-12">
          {/* Header */}
          <motion.header
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="mb-10 header-content"
          >
            {/* Time badge */}
            <motion.div
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-gray-100 dark:bg-white/5 mb-6"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.2, duration: 0.4 }}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
              <span className="font-mono text-[11px] tracking-wide text-gray-500 dark:text-white/40">
                {time}
              </span>
            </motion.div>

            {/* Greeting */}
            <h1
              className="text-4xl md:text-5xl font-light text-gray-900 dark:text-white tracking-tight mb-4"
              style={{ fontFamily: "IBM Plex Serif, Georgia, serif" }}
            >
              {greeting}
              {firstName && `, ${firstName}`}
            </h1>

            {/* Status line */}
            {hasActivity && (
              <motion.p
                className="text-gray-500 dark:text-white/40 text-lg"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.3, duration: 0.5 }}
              >
                {unreadCount > 0 && (
                  <span className="font-medium text-gray-700 dark:text-white/70">
                    {t("email.emptyState.unread", { count: unreadCount })}
                  </span>
                )}
                {unreadCount > 0 && starredCount > 0 && " · "}
                {starredCount > 0 && (
                  <span>
                    {t("email.emptyState.starred", { count: starredCount })}
                  </span>
                )}
              </motion.p>
            )}
          </motion.header>

          {/* Priority Emails Section */}
          {hasPriorityEmails && (
            <motion.section
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                delay: 0.2,
                duration: 0.6,
                ease: [0.16, 1, 0.3, 1],
              }}
            >
              {/* Section header */}
              <div className="flex items-center gap-3 mb-5">
                <div className="h-px flex-1 bg-gradient-to-r from-gray-200 dark:from-white/10 to-transparent" />
                <span className="text-[10px] font-mono tracking-[0.2em] uppercase text-gray-400 dark:text-white/30">
                  {t("email.emptyState.needsAttention")}
                </span>
                <div className="h-px flex-1 bg-gradient-to-l from-gray-200 dark:from-white/10 to-transparent" />
              </div>

              {/* Email cards */}
              <div className="space-y-3">
                {priorityEmails.map(({ email, originalIndex }, i) => (
                  <motion.button
                    key={email.id}
                    onClick={() => onSelectEmail?.(originalIndex)}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{
                      delay: 0.3 + i * 0.1,
                      duration: 0.5,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="w-full text-left group"
                  >
                    <div className="relative p-4 rounded-xl border border-gray-200/80 dark:border-white/5 bg-white/60 dark:bg-white/[0.02] backdrop-blur-sm hover:bg-white dark:hover:bg-white/[0.04] hover:border-amber-200 dark:hover:border-amber-500/20 transition-all duration-200 hover:shadow-lg hover:shadow-amber-500/5">
                      {/* Priority indicator */}
                      <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-8 rounded-r-full bg-gradient-to-b from-amber-400 to-amber-600 opacity-0 group-hover:opacity-100 transition-opacity" />

                      {/* Header row */}
                      <div className="flex items-start justify-between gap-4 mb-2">
                        <div className="flex items-center gap-3 min-w-0">
                          {/* Avatar */}
                          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-amber-400 to-amber-600 dark:from-amber-500 dark:to-amber-700 flex items-center justify-center text-white text-sm font-medium shrink-0">
                            {email.from.name.charAt(0).toUpperCase()}
                          </div>
                          {/* Sender */}
                          <div className="min-w-0">
                            <p className="font-medium text-gray-900 dark:text-white truncate">
                              {email.from.name}
                            </p>
                            <p className="text-xs text-gray-400 dark:text-white/30 truncate">
                              {email.from.email}
                            </p>
                          </div>
                        </div>

                        {/* Badges + time */}
                        <div className="flex items-center gap-2 shrink-0">
                          {!email.isRead && (
                            <span className="w-2 h-2 rounded-full bg-amber-500" />
                          )}
                          {email.isStarred && (
                            <span className="text-amber-500 text-sm">★</span>
                          )}
                          <span className="text-xs text-gray-400 dark:text-white/30 font-mono">
                            {format(new Date(email.timestamp), "h:mm a")}
                          </span>
                        </div>
                      </div>

                      {/* Subject */}
                      <p className="font-medium text-gray-800 dark:text-white/90 mb-1 line-clamp-1 group-hover:text-brand-600 dark:group-hover:text-brand-400 transition-colors">
                        {email.subject}
                      </p>

                      {/* Preview */}
                      <p className="text-sm text-gray-500 dark:text-white/40 line-clamp-2 leading-relaxed">
                        {stripHtmlForPreview(email.preview)}
                      </p>

                      {/* Labels */}
                      {email.labels && email.labels.length > 0 && (
                        <div className="flex items-center gap-1.5 mt-2">
                          {email.labels.slice(0, 2).map((label) => (
                            <span
                              key={label.id}
                              className="px-1.5 py-0.5 rounded text-[10px] font-medium"
                              style={{
                                backgroundColor: label.color
                                  ? `${label.color}15`
                                  : "#6b728015",
                                color: label.color || "#6b7280",
                              }}
                            >
                              {label.name}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </motion.button>
                ))}
              </div>

              {/* View all hint */}
              {emails.filter((e) => !e.isRead).length > 3 && (
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.6, duration: 0.4 }}
                  className="text-center text-xs text-gray-400 dark:text-white/30 mt-4"
                >
                  {t("email.emptyState.moreUnread", {
                    count: emails.filter((e) => !e.isRead).length - 3,
                  })}
                </motion.p>
              )}
            </motion.section>
          )}

          {/* Inbox zero state */}
          {!hasPriorityEmails && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.3, duration: 0.5 }}
              className="text-center py-12"
            >
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-brand-50 dark:bg-brand-500/10 mb-4">
                <span className="text-3xl">✨</span>
              </div>
              <p className="text-gray-500 dark:text-white/40 text-lg">
                {t("email.emptyState.allCaughtUp")}
              </p>
              <p className="text-gray-400 dark:text-white/20 text-sm mt-1">
                {t("email.emptyState.noUnreadOrStarred")}
              </p>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}

export default EmailReaderEmptyState;
