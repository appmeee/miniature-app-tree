"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  CuteSparklesIcon,
  CuteChevronDownIcon,
  CuteAlertIcon,
  CuteCheckIcon,
} from "@/components/icons/cute-icons";
import type { UnifiedMessage } from "@/stores/inbox-store";
import type { BriefingItem, BriefingResponse } from "@/app/api/ai/briefing/route";
import type { AIConnectionFailure } from "@/lib/ai/connection-errors";
import {
  aiConnectionFailureFrom,
  useAIConnectionNotice,
} from "@/hooks/use-ai-connection-notice";

const BRIEFING_DISMISSED_KEY = "appmeee-briefing-dismissed";

interface MissedItemsBriefingProps {
  unreadMessages: UnifiedMessage[];
  onScrollToMessage?: (messageId: string) => void;
}

const priorityStyles: Record<BriefingItem["priority"], { dot: string; label: string }> = {
  action_required: { dot: "bg-red-500", label: "Action needed" },
  important: { dot: "bg-amber-500", label: "Important" },
  fyi: { dot: "bg-blue-400", label: "FYI" },
};

export function MissedItemsBriefing({
  unreadMessages,
  onScrollToMessage,
}: MissedItemsBriefingProps) {
  const [briefing, setBriefing] = useState<BriefingResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [dismissed, setDismissed] = useState(true);
  const [collapsed, setCollapsed] = useState(false);
  const [error, setError] = useState(false);
  const [connectionFailure, setConnectionFailure] =
    useState<AIConnectionFailure | null>(null);
  const aiConnectionNotice = useAIConnectionNotice();

  // Check session storage on mount
  useEffect(() => {
    try {
      const wasDismissed = sessionStorage.getItem(BRIEFING_DISMISSED_KEY);
      setDismissed(wasDismissed === "true");
    } catch {
      setDismissed(false);
    }
  }, []);

  const fetchBriefing = useCallback(async () => {
    if (unreadMessages.length === 0) return;

    setLoading(true);
    setError(false);
    setConnectionFailure(null);
    try {
      const payload = unreadMessages.slice(0, 50).map((m) => ({
        id: m.id,
        platform: m.platform,
        from: m.from.name,
        subject: m.subject,
        preview: (m.content || "").substring(0, 300),
        timestamp: new Date(m.timestamp).toISOString(),
      }));

      const res = await fetch("/api/ai/briefing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: payload }),
      });

      if (!res.ok) {
        setConnectionFailure(await aiConnectionFailureFrom(res));
        throw new Error("Briefing request failed");
      }

      const data: BriefingResponse = await res.json();
      setBriefing(data);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [unreadMessages]);

  // Fetch briefing when there are unread messages and not dismissed
  useEffect(() => {
    if (!dismissed && unreadMessages.length >= 3 && !briefing && !loading && !error) {
      fetchBriefing();
    }
  }, [dismissed, unreadMessages.length, briefing, loading, error, fetchBriefing]);

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(BRIEFING_DISMISSED_KEY, "true");
    } catch {
      // sessionStorage unavailable
    }
  };

  // Don't render if dismissed, no unread messages, or too few to brief
  if (dismissed || unreadMessages.length < 3) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, height: 0 }}
        animate={{ opacity: 1, height: "auto" }}
        exit={{ opacity: 0, height: 0 }}
        transition={{ duration: 0.3 }}
        className="border-b border-border"
      >
        <div className="px-5 py-4">
          {/* Header */}
          <div className="flex items-center gap-2 mb-2">
            <div className="flex items-center justify-center h-7 w-7 rounded-full bg-brand-500/10">
              <CuteSparklesIcon className="h-4 w-4 text-brand-500" />
            </div>
            <span className="text-sm font-semibold text-foreground">
              While you were away...
            </span>
            <div className="flex-1" />
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-xs text-muted-foreground"
              onClick={() => setCollapsed(!collapsed)}
            >
              <motion.div
                animate={{ rotate: collapsed ? 0 : 180 }}
                transition={{ duration: 0.2 }}
              >
                <CuteChevronDownIcon className="h-3.5 w-3.5" />
              </motion.div>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-xs text-muted-foreground"
              onClick={handleDismiss}
            >
              Dismiss
            </Button>
          </div>

          {/* Content */}
          <AnimatePresence initial={false}>
            {!collapsed && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="overflow-hidden"
              >
                {loading && (
                  <div className="flex items-center gap-2 py-3">
                    <div className="h-4 w-4 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
                    <span className="text-sm text-muted-foreground">
                      Analyzing your messages...
                    </span>
                  </div>
                )}

                {error && (
                  <div className="flex items-center gap-2 py-2 text-sm text-muted-foreground">
                    <CuteAlertIcon className="h-4 w-4 text-amber-500" />
                    <span>
                      {connectionFailure
                        ? aiConnectionNotice.messageFor(connectionFailure)
                        : "Couldn't generate briefing."}
                    </span>
                    {connectionFailure &&
                      aiConnectionNotice.offersSettings(connectionFailure) && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-6 text-xs text-brand-500"
                          onClick={aiConnectionNotice.openAISettings}
                        >
                          {aiConnectionNotice.actionLabel}
                        </Button>
                      )}
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 text-xs text-brand-500"
                      onClick={fetchBriefing}
                    >
                      Retry
                    </Button>
                  </div>
                )}

                {briefing && (
                  <div className="space-y-2">
                    {/* Greeting */}
                    <p className="text-sm text-muted-foreground">
                      {briefing.greeting}
                    </p>

                    {/* Action count badge */}
                    {briefing.actionCount > 0 && (
                      <div className="flex items-center gap-1.5 text-xs font-medium text-red-500">
                        <CuteAlertIcon className="h-3.5 w-3.5" />
                        {briefing.actionCount} item{briefing.actionCount > 1 ? "s" : ""} need your attention
                      </div>
                    )}

                    {/* Briefing items */}
                    <div className="space-y-1.5 pt-1">
                      {briefing.items.map((item) => {
                        const style = priorityStyles[item.priority];
                        return (
                          <button
                            key={item.messageId}
                            type="button"
                            onClick={() => onScrollToMessage?.(item.messageId)}
                            className={cn(
                              "flex items-start gap-2 w-full text-left px-2 py-1.5 rounded-md",
                              "hover:bg-muted/50 transition-colors text-sm",
                              "group cursor-pointer",
                            )}
                          >
                            <span
                              className={cn(
                                "w-2 h-2 rounded-full mt-1.5 flex-shrink-0",
                                style.dot,
                              )}
                            />
                            <span className="text-foreground/80 leading-relaxed">
                              {item.summary}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Mark all read shortcut */}
                    <div className="flex items-center pt-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 text-xs gap-1.5 text-muted-foreground hover:text-foreground"
                        onClick={handleDismiss}
                      >
                        <CuteCheckIcon className="h-3.5 w-3.5" />
                        Got it, thanks
                      </Button>
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
