"use client";

/**
 * Smart Send Suggestion
 *
 * Shows AI-powered send time suggestions based on recipient engagement.
 * Integrates with compose UI and send later functionality.
 */

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles,
  ChevronDown,
  ChevronUp,
  Check,
  Zap,
  TrendingUp,
  Calendar,
  Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { format, isToday, isTomorrow, differenceInHours } from "date-fns";

interface SmartSendSuggestion {
  suggestedTime: string;
  confidence: "high" | "medium" | "low";
  reason: string;
  engagementScore: number;
  alternativeTimes?: string[];
}

interface SmartSendSuggestionProps {
  recipients: string[];
  onSelectTime: (time: Date) => void;
  selectedTime?: Date | null;
  className?: string;
}

export function SmartSendSuggestion({
  recipients,
  onSelectTime,
  selectedTime,
  className,
}: SmartSendSuggestionProps) {
  const [suggestion, setSuggestion] = useState<SmartSendSuggestion | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState(false);
  const [showAlternatives, setShowAlternatives] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch suggestion when recipients change
  const fetchSuggestion = useCallback(async () => {
    if (recipients.length === 0) {
      setSuggestion(null);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/email/smart-send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipients }),
      });

      if (res.ok) {
        const data = await res.json();
        setSuggestion(data.suggestion);
      } else {
        // Fall back to quick suggestion
        const quickRes = await fetch("/api/email/smart-send");
        if (quickRes.ok) {
          const data = await quickRes.json();
          setSuggestion(data.suggestion);
        }
      }
    } catch (err) {
      console.error("Failed to fetch smart send suggestion:", err);
      setError("Could not load suggestion");
    } finally {
      setIsLoading(false);
    }
  }, [recipients]);

  useEffect(() => {
    // Debounce the fetch
    const timeout = setTimeout(fetchSuggestion, 500);
    return () => clearTimeout(timeout);
  }, [fetchSuggestion]);

  if (recipients.length === 0) {
    return null;
  }

  const formatSuggestedTime = (isoTime: string) => {
    const date = new Date(isoTime);
    if (isToday(date)) {
      return `Today at ${format(date, "h:mm a")}`;
    }
    if (isTomorrow(date)) {
      return `Tomorrow at ${format(date, "h:mm a")}`;
    }
    return format(date, "EEEE 'at' h:mm a");
  };

  const getTimeUntil = (isoTime: string) => {
    const hours = differenceInHours(new Date(isoTime), new Date());
    if (hours < 1) return "Less than an hour";
    if (hours === 1) return "In 1 hour";
    if (hours < 24) return `In ${hours} hours`;
    const days = Math.floor(hours / 24);
    return days === 1 ? "In 1 day" : `In ${days} days`;
  };

  const isSelected = (isoTime: string) => {
    if (!selectedTime) return false;
    return (
      Math.abs(selectedTime.getTime() - new Date(isoTime).getTime()) < 60000
    ); // Within 1 minute
  };

  return (
    <div
      className={cn(
        "rounded-lg border border-gray-200 dark:border-zinc-700 overflow-hidden",
        className,
      )}
    >
      {/* Header */}
      <div className="flex items-center gap-2 px-3 py-2 bg-gradient-to-r from-brand-50 to-cyan-50 dark:from-brand-500/10 dark:to-cyan-500/10 border-b border-gray-200 dark:border-zinc-700">
        <Sparkles className="w-4 h-4 text-brand-500" />
        <span className="text-sm font-medium text-gray-700 dark:text-zinc-300">
          Smart Send
        </span>
        {suggestion?.confidence && (
          <ConfidenceBadge confidence={suggestion.confidence} />
        )}
      </div>

      {/* Content */}
      <div className="p-3 bg-white dark:bg-zinc-800/50">
        {isLoading ? (
          <div className="flex items-center gap-2 py-2">
            <Loader2 className="w-4 h-4 text-brand-500 animate-spin" />
            <span className="text-sm text-gray-500 dark:text-zinc-500">
              Analyzing recipient engagement...
            </span>
          </div>
        ) : error ? (
          <p className="text-sm text-gray-500 dark:text-zinc-500">{error}</p>
        ) : suggestion ? (
          <div className="space-y-3">
            {/* Main suggestion */}
            <button
              onClick={() => onSelectTime(new Date(suggestion.suggestedTime))}
              className={cn(
                "w-full flex items-center gap-3 p-3 rounded-lg transition-all",
                "border-2",
                isSelected(suggestion.suggestedTime)
                  ? "border-brand-500 bg-brand-50 dark:bg-brand-500/10"
                  : "border-gray-200 dark:border-zinc-700 hover:border-brand-300 dark:hover:border-brand-500/50 hover:bg-gray-50 dark:hover:bg-zinc-800",
              )}
            >
              <div
                className={cn(
                  "w-10 h-10 rounded-lg flex items-center justify-center",
                  isSelected(suggestion.suggestedTime)
                    ? "bg-brand-500 text-white"
                    : "bg-brand-100 dark:bg-brand-500/20 text-brand-600 dark:text-brand-400",
                )}
              >
                <Zap className="w-5 h-5" />
              </div>

              <div className="flex-1 text-left">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-gray-900 dark:text-zinc-200">
                    {formatSuggestedTime(suggestion.suggestedTime)}
                  </span>
                  {isSelected(suggestion.suggestedTime) && (
                    <Check className="w-4 h-4 text-brand-500" />
                  )}
                </div>
                <p className="text-xs text-gray-500 dark:text-zinc-500 mt-0.5">
                  {getTimeUntil(suggestion.suggestedTime)}
                </p>
              </div>

              <div className="flex items-center gap-1 text-xs text-brand-600 dark:text-brand-400">
                <TrendingUp className="w-3.5 h-3.5" />
                <span>{suggestion.engagementScore}%</span>
              </div>
            </button>

            {/* Reason */}
            <p className="text-xs text-gray-500 dark:text-zinc-500 px-1">
              {suggestion.reason}
            </p>

            {/* Alternative times */}
            {suggestion.alternativeTimes &&
              suggestion.alternativeTimes.length > 0 && (
                <div>
                  <button
                    onClick={() => setShowAlternatives(!showAlternatives)}
                    className="flex items-center gap-1 text-xs text-gray-500 dark:text-zinc-500 hover:text-gray-700 dark:hover:text-zinc-300"
                  >
                    {showAlternatives ? (
                      <ChevronUp className="w-3 h-3" />
                    ) : (
                      <ChevronDown className="w-3 h-3" />
                    )}
                    {showAlternatives ? "Hide" : "Show"} alternatives
                  </button>

                  <AnimatePresence>
                    {showAlternatives && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden mt-2 space-y-2"
                      >
                        {suggestion.alternativeTimes.map((time, index) => (
                          <button
                            key={index}
                            onClick={() => onSelectTime(new Date(time))}
                            className={cn(
                              "w-full flex items-center gap-2 p-2 rounded-lg text-left",
                              "border transition-colors",
                              isSelected(time)
                                ? "border-brand-500 bg-brand-50 dark:bg-brand-500/10"
                                : "border-gray-200 dark:border-zinc-700 hover:border-brand-300 dark:hover:border-brand-500/50",
                            )}
                          >
                            <Calendar className="w-4 h-4 text-gray-400 dark:text-zinc-500" />
                            <span className="text-sm text-gray-700 dark:text-zinc-300">
                              {formatSuggestedTime(time)}
                            </span>
                            {isSelected(time) && (
                              <Check className="w-4 h-4 text-brand-500 ml-auto" />
                            )}
                          </button>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}
          </div>
        ) : (
          <p className="text-sm text-gray-500 dark:text-zinc-500">
            Add recipients to get send time suggestions
          </p>
        )}
      </div>
    </div>
  );
}

function ConfidenceBadge({
  confidence,
}: {
  confidence: "high" | "medium" | "low";
}) {
  const config = {
    high: {
      label: "High confidence",
      className:
        "bg-brand-100 dark:bg-brand-500/20 text-brand-700 dark:text-brand-400",
    },
    medium: {
      label: "Medium",
      className:
        "bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-400",
    },
    low: {
      label: "Estimate",
      className:
        "bg-gray-100 dark:bg-zinc-700 text-gray-600 dark:text-zinc-400",
    },
  };

  const { label, className: badgeClass } = config[confidence];

  return (
    <span
      className={cn(
        "text-[10px] font-medium px-1.5 py-0.5 rounded-full",
        badgeClass,
      )}
    >
      {label}
    </span>
  );
}

// Hook for using smart send in compose flows
export function useSmartSend(recipients: string[]) {
  const [suggestion, setSuggestion] = useState<SmartSendSuggestion | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState(false);

  const fetchSuggestion = useCallback(async () => {
    if (recipients.length === 0) {
      setSuggestion(null);
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch("/api/email/smart-send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipients }),
      });

      if (res.ok) {
        const data = await res.json();
        setSuggestion(data.suggestion);
      }
    } catch (error) {
      console.error("Smart send error:", error);
    } finally {
      setIsLoading(false);
    }
  }, [recipients]);

  useEffect(() => {
    const timeout = setTimeout(fetchSuggestion, 500);
    return () => clearTimeout(timeout);
  }, [fetchSuggestion]);

  return {
    suggestion,
    isLoading,
    refresh: fetchSuggestion,
  };
}
