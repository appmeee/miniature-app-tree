"use client";

import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n";
import {
  CuteSparklesIcon,
  CuteChevronUpIcon,
  CuteCheckIcon,
  CuteXIcon,
} from "@/components/icons/cute-icons";

export interface PendingAction {
  id: string;
  type: "reply" | "archive" | "label" | "forward" | "schedule";
  title: string;
  description?: string;
  conversationId?: string;
}

interface AgentBarProps {
  className?: string;
  pendingActions?: PendingAction[];
  isProcessing?: boolean;
  onReview?: () => void;
  onApproveAll?: () => void;
  onDismiss?: () => void;
  onExpand?: () => void;
}

export function AgentBar({
  className,
  pendingActions = [],
  isProcessing = false,
  onReview,
  onApproveAll,
  onDismiss,
  onExpand,
}: AgentBarProps) {
  const { t } = useTranslation();
  const count = pendingActions.length;

  // Don't render if no pending actions
  if (count === 0 && !isProcessing) {
    return null;
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ y: 100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 100, opacity: 0 }}
        transition={{ type: "spring", damping: 25, stiffness: 300 }}
        className={cn(
          "fixed bottom-16 lg:bottom-0 inset-x-0 lg:left-16 z-40",
          "safe-area-bottom",
          className,
        )}
      >
        <div
          className={cn(
            "mx-4 lg:mx-6 mb-4 lg:mb-6",
            "bg-gray-900/95 dark:bg-gray-800/95 backdrop-blur-xl",
            "border border-gray-700/50 rounded-2xl shadow-2xl",
            "overflow-hidden",
          )}
        >
          <div className="flex items-center justify-between px-4 py-3">
            {/* Left: Status */}
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative flex-shrink-0">
                <div
                  className={cn(
                    "w-8 h-8 rounded-full flex items-center justify-center",
                    "bg-brand-500/20 text-brand-400",
                  )}
                >
                  <CuteSparklesIcon className="h-4 w-4" />
                </div>
                {isProcessing && (
                  <motion.div
                    className="absolute inset-0 rounded-full border-2 border-brand-400 border-t-transparent"
                    animate={{ rotate: 360 }}
                    transition={{
                      duration: 1,
                      repeat: Infinity,
                      ease: "linear",
                    }}
                  />
                )}
              </div>

              <div className="min-w-0">
                {isProcessing ? (
                  <p className="text-sm font-medium text-white">
                    {t("agent.processing")}
                  </p>
                ) : (
                  <>
                    <p className="text-sm font-medium text-white">
                      {count}{" "}
                      {count === 1
                        ? t("agent.actionReady")
                        : t("agent.actionsReady")}
                    </p>
                    {count > 0 && pendingActions[0] && (
                      <p className="text-xs text-gray-400 truncate">
                        {pendingActions[0].title}
                        {count > 1 && ` +${count - 1} more`}
                      </p>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* Right: Actions */}
            <div className="flex items-center gap-2">
              {/* Reject/Dismiss */}
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-gray-400 hover:text-red-400 hover:bg-red-500/10 focus-visible:ring-1 focus-visible:ring-red-500/50 focus-visible:ring-offset-0"
                onClick={onDismiss}
                aria-label={t("agent.reject")}
                title={t("agent.reject")}
              >
                <CuteXIcon className="h-4 w-4" />
                <span className="sr-only">{t("agent.reject")}</span>
              </Button>

              {/* Expand/Review */}
              <Button
                variant="ghost"
                size="sm"
                className="text-gray-300 hover:text-white hover:bg-gray-700/50"
                onClick={onReview || onExpand}
              >
                <span className="mr-1">{t("agent.review")}</span>
                <CuteChevronUpIcon className="h-3 w-3" />
              </Button>

              {/* Approve All */}
              {count > 0 && !isProcessing && (
                <Button
                  size="sm"
                  className={cn(
                    "bg-brand-500 hover:bg-brand-600 text-white",
                    "shadow-lg shadow-brand-500/20",
                  )}
                  onClick={onApproveAll}
                >
                  <CuteCheckIcon className="h-4 w-4 mr-1" />
                  {t("agent.approveAll")}
                </Button>
              )}
            </div>
          </div>

          {/* Progress bar when processing */}
          {isProcessing && (
            <div className="h-0.5 bg-gray-700">
              <motion.div
                className="h-full bg-brand-500"
                initial={{ width: "0%" }}
                animate={{ width: "100%" }}
                transition={{ duration: 3, ease: "easeInOut" }}
              />
            </div>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
