"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/context";
import {
  CuteSparklesIcon,
  CuteClockIcon,
  CuteXIcon,
  CuteCheckIcon,
  CuteChevronDownIcon,
} from "@/components/icons";

interface SmartSendSuggestionProps {
  recipientEmails: string[];
  onSchedule: (scheduledAt: Date) => Promise<void>;
  onDismiss?: () => void;
  className?: string;
  compact?: boolean;
}

interface SuggestionData {
  suggestedTime: string;
  confidence: number;
  reasoning: string;
  formattedTime: string;
  metrics?: {
    predictedOpenRate: number;
    predictedResponseRate: number;
    recipientActiveHours: string;
  };
  alternativeTimes?: string[];
}

export function SmartSendSuggestion({
  recipientEmails,
  onSchedule,
  onDismiss,
  className,
  compact = false,
}: SmartSendSuggestionProps) {
  const { t } = useTranslation();
  const [loading, setLoading] = React.useState(false);
  const [scheduling, setScheduling] = React.useState(false);
  const [suggestion, setSuggestion] = React.useState<SuggestionData | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);
  const [dismissed, setDismissed] = React.useState(false);
  const [showDetails, setShowDetails] = React.useState(false);

  // Fetch suggestion when recipients change
  React.useEffect(() => {
    if (recipientEmails.length === 0 || dismissed) {
      setSuggestion(null);
      return;
    }

    const fetchSuggestion = async () => {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch("/api/ai/smart-send-time", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ recipientEmails }),
        });

        if (!response.ok) {
          throw new Error("Failed to get suggestion");
        }

        const data = await response.json();
        setSuggestion(data);
      } catch (err) {
        console.error("Smart send time error:", err);
        setError(err instanceof Error ? err.message : "Failed to analyze");
      } finally {
        setLoading(false);
      }
    };

    // Debounce to avoid too many API calls
    const timer = setTimeout(fetchSuggestion, 500);
    return () => clearTimeout(timer);
  }, [recipientEmails.join(","), dismissed]);

  const handleSchedule = async () => {
    if (!suggestion) return;

    setScheduling(true);
    try {
      await onSchedule(new Date(suggestion.suggestedTime));
    } catch (err) {
      console.error("Schedule error:", err);
    } finally {
      setScheduling(false);
    }
  };

  const handleDismiss = () => {
    setDismissed(true);
    setSuggestion(null);
    onDismiss?.();
  };

  // Don't render if dismissed or no recipients
  if (dismissed || recipientEmails.length === 0) {
    return null;
  }

  // Loading state
  if (loading) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className={cn(
          "flex items-center gap-2 px-3 py-2 rounded-lg",
          "bg-brand-500/5 border border-brand-500/20",
          className,
        )}
      >
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
          className="w-4 h-4 border-2 border-brand-500/30 border-t-brand-500 rounded-full"
        />
        <span className="text-sm text-muted-foreground">
          {t("compose.smartSend.analyzing")}
        </span>
      </motion.div>
    );
  }

  // Error state
  if (error) {
    return null; // Silently fail - don't show errors for AI suggestions
  }

  // No suggestion
  if (!suggestion) {
    return null;
  }

  // Validate date before rendering
  const suggestedDate = new Date(suggestion.suggestedTime);
  if (isNaN(suggestedDate.getTime())) {
    return null; // Invalid date - silently fail
  }

  const confidencePercent = Math.round(suggestion.confidence * 100);
  const openRatePercent = suggestion.metrics
    ? Math.round(suggestion.metrics.predictedOpenRate * 100)
    : null;

  // Compact version for inline display
  if (compact) {
    return (
      <AnimatePresence>
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className={cn(
            "inline-flex items-center gap-2 px-3 py-1.5 rounded-full",
            "bg-brand-500/10 text-brand-600 dark:text-brand-400",
            "text-sm font-medium",
            className,
          )}
        >
          <CuteSparklesIcon className="w-3.5 h-3.5" />
          <span>Best: {suggestion.formattedTime}</span>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleSchedule}
            disabled={scheduling}
            className="h-6 px-2 text-xs hover:bg-brand-500/20"
          >
            {scheduling ? (
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                className="w-3 h-3 border-2 border-brand-500/30 border-t-brand-500 rounded-full"
              />
            ) : (
              <>
                <CuteClockIcon className="w-3 h-3 mr-1" />
                {t("compose.smartSend.schedule")}
              </>
            )}
          </Button>
          <button
            onClick={handleDismiss}
            className="p-0.5 rounded hover:bg-brand-500/20 transition-colors"
          >
            <CuteXIcon className="w-3.5 h-3.5" />
          </button>
        </motion.div>
      </AnimatePresence>
    );
  }

  // Full version with details
  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        className={cn(
          "rounded-xl overflow-hidden",
          "bg-gradient-to-r from-brand-500/5 via-brand-500/10 to-purple-500/5",
          "border border-brand-500/20",
          className,
        )}
      >
        {/* Main suggestion */}
        <div className="p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-brand-500/10 shrink-0">
                <CuteSparklesIcon className="w-5 h-5 text-brand-500" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-semibold">
                    {t("compose.smartSend.bestTimeToSend")}
                  </h4>
                  {openRatePercent && (
                    <span className="text-xs px-1.5 py-0.5 rounded-full bg-green-500/10 text-green-600 dark:text-green-400">
                      {t("compose.smartSend.openRate", {
                        percentage: openRatePercent,
                      })}
                    </span>
                  )}
                </div>
                <p className="text-lg font-medium mt-0.5">
                  {suggestion.formattedTime}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {format(suggestedDate, "EEEE, MMMM d, yyyy")}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                onClick={handleSchedule}
                disabled={scheduling}
                size="sm"
                className="gap-1.5"
              >
                {scheduling ? (
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{
                      duration: 1,
                      repeat: Infinity,
                      ease: "linear",
                    }}
                    className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full"
                  />
                ) : (
                  <>
                    <CuteCheckIcon className="w-4 h-4" />
                    {t("compose.smartSend.schedule")}
                  </>
                )}
              </Button>
              <button
                onClick={handleDismiss}
                className="p-1.5 rounded-lg hover:bg-muted/50 text-muted-foreground hover:text-foreground transition-colors"
                title={t("compose.smartSend.dismiss")}
              >
                <CuteXIcon className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Confidence indicator */}
          <div className="mt-3 flex items-center gap-2">
            <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${confidencePercent}%` }}
                transition={{ duration: 0.5, ease: "easeOut" }}
                className={cn(
                  "h-full rounded-full",
                  confidencePercent >= 70
                    ? "bg-green-500"
                    : confidencePercent >= 40
                      ? "bg-yellow-500"
                      : "bg-orange-500",
                )}
              />
            </div>
            <span className="text-xs text-muted-foreground">
              {t("compose.smartSend.confidence", {
                percentage: confidencePercent,
              })}
            </span>
          </div>

          {/* Expandable details */}
          <button
            onClick={() => setShowDetails(!showDetails)}
            className="mt-3 text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1"
          >
            {showDetails
              ? t("compose.smartSend.hideDetails")
              : t("compose.smartSend.showDetails")}
            <CuteChevronDownIcon
              className={cn(
                "w-3 h-3 transition-transform",
                showDetails && "rotate-180",
              )}
            />
          </button>
        </div>

        {/* Expanded details */}
        <AnimatePresence>
          {showDetails && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className="px-4 pb-4 pt-2 border-t border-brand-500/10 space-y-3">
                {/* Reasoning */}
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1">
                    {t("compose.smartSend.whyThisTime")}
                  </p>
                  <p className="text-sm">{suggestion.reasoning}</p>
                </div>

                {/* Metrics */}
                {suggestion.metrics && (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-2 rounded-lg bg-muted/30">
                      <p className="text-xs text-muted-foreground">
                        {t("compose.smartSend.expectedOpenRate")}
                      </p>
                      <p className="text-sm font-medium">
                        {Math.round(suggestion.metrics.predictedOpenRate * 100)}
                        %
                      </p>
                    </div>
                    <div className="p-2 rounded-lg bg-muted/30">
                      <p className="text-xs text-muted-foreground">
                        {t("compose.smartSend.expectedResponse")}
                      </p>
                      <p className="text-sm font-medium">
                        {Math.round(
                          suggestion.metrics.predictedResponseRate * 100,
                        )}
                        %
                      </p>
                    </div>
                  </div>
                )}

                {/* Active hours */}
                {suggestion.metrics?.recipientActiveHours && (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground mb-1">
                      {t("compose.smartSend.recipientActiveHours")}
                    </p>
                    <p className="text-sm">
                      {suggestion.metrics.recipientActiveHours}
                    </p>
                  </div>
                )}

                {/* Alternative times */}
                {suggestion.alternativeTimes &&
                  suggestion.alternativeTimes.length > 0 && (
                    <div>
                      <p className="text-xs font-medium text-muted-foreground mb-2">
                        {t("compose.smartSend.alternativeTimes")}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {suggestion.alternativeTimes
                          .slice(0, 3)
                          .map((time, i) => {
                            const altDate = new Date(time);
                            if (isNaN(altDate.getTime())) return null;
                            return (
                              <button
                                key={i}
                                onClick={() => onSchedule(altDate)}
                                className={cn(
                                  "px-2.5 py-1 rounded-lg text-xs",
                                  "bg-muted/50 hover:bg-muted",
                                  "transition-colors",
                                )}
                              >
                                {format(altDate, "EEE h:mm a")}
                              </button>
                            );
                          })}
                      </div>
                    </div>
                  )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </AnimatePresence>
  );
}

/**
 * Hook for fetching smart send time suggestions
 */
export function useSmartSendTime(recipientEmails: string[]) {
  const [loading, setLoading] = React.useState(false);
  const [suggestion, setSuggestion] = React.useState<SuggestionData | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);

  const fetchSuggestion = React.useCallback(async () => {
    if (recipientEmails.length === 0) {
      setSuggestion(null);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/ai/smart-send-time", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipientEmails }),
      });

      if (!response.ok) {
        throw new Error("Failed to get suggestion");
      }

      const data = await response.json();
      setSuggestion(data);
      return data;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to analyze");
      return null;
    } finally {
      setLoading(false);
    }
  }, [recipientEmails.join(",")]);

  return { loading, suggestion, error, fetchSuggestion };
}
