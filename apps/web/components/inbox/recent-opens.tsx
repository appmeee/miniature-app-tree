"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Eye,
  Monitor,
  Smartphone,
  Tablet,
  Clock,
  ExternalLink,
  RefreshCw,
  Bell,
  BellOff,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useTranslation } from "@/lib/i18n";

interface EmailOpen {
  id: string;
  trackingId: string;
  openedAt: string;
  device: string | null;
  country?: string | null;
  region?: string | null;
}

interface TrackingRecord {
  id: string;
  messageId: string;
  subject: string;
  preview: string;
  sentAt: string | null;
  openCount: number;
  firstOpenAt: string | null;
  lastOpenAt: string | null;
  conversationId: string | null;
}

interface RecentOpensProps {
  className?: string;
  maxItems?: number;
  onViewConversation?: (conversationId: string) => void;
  showHeader?: boolean;
  autoRefresh?: boolean;
  refreshInterval?: number; // ms
}

export function RecentOpens({
  className,
  maxItems = 10,
  onViewConversation,
  showHeader = true,
  autoRefresh = true,
  refreshInterval = 30000,
}: RecentOpensProps) {
  const { t } = useTranslation();
  const [tracking, setTracking] = useState<TrackingRecord[]>([]);
  const [recentOpens, setRecentOpens] = useState<EmailOpen[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [newOpenIds, setNewOpenIds] = useState<Set<string>>(new Set());

  const fetchOpens = useCallback(
    async (showRefreshing = false) => {
      if (showRefreshing) setIsRefreshing(true);
      try {
        const res = await fetch(`/api/tracking?limit=${maxItems}`);
        if (res.ok) {
          const data = await res.json();

          // Track new opens for animation
          const oldIds = new Set(recentOpens.map((o) => o.id));
          const newIds = new Set<string>(
            (data.recentOpens || [])
              .filter((o: EmailOpen) => !oldIds.has(o.id))
              .map((o: EmailOpen) => o.id),
          );
          setNewOpenIds(newIds);

          // Clear new flags after animation
          setTimeout(() => setNewOpenIds(new Set()), 3000);

          setTracking(data.tracking || []);
          setRecentOpens(data.recentOpens || []);
        }
      } catch (error) {
        console.error("Failed to fetch opens:", error);
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [maxItems, recentOpens],
  );

  useEffect(() => {
    fetchOpens();
  }, []);

  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => fetchOpens(false), refreshInterval);
    return () => clearInterval(interval);
  }, [autoRefresh, refreshInterval, fetchOpens]);

  const getDeviceIcon = (device: string | null) => {
    if (!device) return Monitor;
    const lower = device.toLowerCase();
    if (
      lower.includes("mobile") ||
      lower.includes("iphone") ||
      lower.includes("android")
    ) {
      return Smartphone;
    }
    if (lower.includes("tablet") || lower.includes("ipad")) {
      return Tablet;
    }
    return Monitor;
  };

  if (isLoading) {
    return (
      <div className={cn("flex flex-col", className)}>
        {showHeader && <RecentOpensHeader t={t} />}
        <div className="flex-1 flex items-center justify-center py-12">
          <motion.div
            className="w-8 h-8 border-2 border-brand-500/30 border-t-brand-500 rounded-full"
            animate={{ rotate: 360 }}
            transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
          />
        </div>
      </div>
    );
  }

  return (
    <TooltipProvider delayDuration={200}>
      <div className={cn("flex flex-col", className)}>
        {showHeader && (
          <RecentOpensHeader
            t={t}
            onRefresh={() => fetchOpens(true)}
            isRefreshing={isRefreshing}
            notificationsEnabled={notificationsEnabled}
            onToggleNotifications={() =>
              setNotificationsEnabled(!notificationsEnabled)
            }
          />
        )}

        <div className="flex-1 overflow-y-auto">
          {tracking.length === 0 ? (
            <EmptyState t={t} />
          ) : (
            <div className="divide-y divide-border">
              <AnimatePresence mode="popLayout">
                {tracking.map((record, index) => (
                  <OpenItem
                    key={record.id}
                    record={record}
                    opens={recentOpens.filter((o) =>
                      tracking
                        .slice(0, index + 1)
                        .some((t) => t.id === record.id),
                    )}
                    isNew={newOpenIds.has(record.id)}
                    onViewConversation={onViewConversation}
                    getDeviceIcon={getDeviceIcon}
                    t={t}
                  />
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>
    </TooltipProvider>
  );
}

// Translation function type
type TranslationFn = (
  key: string,
  params?: Record<string, string | number>,
) => string;

function RecentOpensHeader({
  t,
  onRefresh,
  isRefreshing,
  notificationsEnabled,
  onToggleNotifications,
}: {
  t: TranslationFn;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  notificationsEnabled?: boolean;
  onToggleNotifications?: () => void;
}) {
  return (
    <div className="flex items-center justify-between px-4 py-3 border-b border-border">
      <div className="flex items-center gap-2">
        <div className="relative">
          <Eye className="w-4 h-4 text-brand-400" aria-hidden="true" />
          <motion.div
            className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-brand-500 rounded-full"
            animate={{ scale: [1, 1.2, 1] }}
            transition={{ duration: 2, repeat: Infinity }}
          />
        </div>
        <h3 className="text-sm font-semibold text-foreground">
          {t("inbox.recentOpens.title")}
        </h3>
      </div>

      <div className="flex items-center gap-1">
        {onToggleNotifications && (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={onToggleNotifications}
                aria-label={
                  notificationsEnabled
                    ? t("inbox.recentOpens.disableNotifications")
                    : t("inbox.recentOpens.enableNotifications")
                }
                className={cn(
                  "p-1.5 rounded-md transition-colors",
                  notificationsEnabled
                    ? "text-brand-400 hover:bg-brand-500/10"
                    : "text-muted-foreground hover:bg-muted",
                )}
              >
                {notificationsEnabled ? (
                  <Bell className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <BellOff className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </TooltipTrigger>
            <TooltipContent>
              {notificationsEnabled
                ? t("inbox.recentOpens.disableNotifications")
                : t("inbox.recentOpens.enableNotifications")}
            </TooltipContent>
          </Tooltip>
        )}

        {onRefresh && (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={onRefresh}
                disabled={isRefreshing}
                aria-label={t("inbox.recentOpens.refresh")}
                className={cn(
                  "p-1.5 rounded-md transition-colors",
                  "text-muted-foreground hover:text-foreground hover:bg-muted",
                  "disabled:opacity-50",
                )}
              >
                <RefreshCw
                  className={cn("w-4 h-4", isRefreshing && "animate-spin")}
                  aria-hidden="true"
                />
              </button>
            </TooltipTrigger>
            <TooltipContent>{t("inbox.recentOpens.refresh")}</TooltipContent>
          </Tooltip>
        )}
      </div>
    </div>
  );
}

interface OpenItemProps {
  record: TrackingRecord;
  opens: EmailOpen[];
  isNew: boolean;
  onViewConversation?: (conversationId: string) => void;
  getDeviceIcon: (
    device: string | null,
  ) => React.ComponentType<{ className?: string }>;
  t: TranslationFn;
}

function OpenItem({
  record,
  isNew,
  onViewConversation,
  getDeviceIcon,
  t,
}: OpenItemProps) {
  const DeviceIcon = getDeviceIcon(null);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      className={cn(
        "relative px-4 py-3 hover:bg-muted/50 transition-colors cursor-pointer group",
        isNew && "bg-brand-500/5",
      )}
      onClick={() =>
        record.conversationId && onViewConversation?.(record.conversationId)
      }
    >
      {/* New indicator */}
      {isNew && (
        <motion.div
          className="absolute left-0 top-0 bottom-0 w-0.5 bg-brand-500"
          initial={{ scaleY: 0 }}
          animate={{ scaleY: 1 }}
          transition={{ duration: 0.3 }}
        />
      )}

      {/* Pulse animation for new items */}
      {isNew && (
        <motion.div
          className="absolute inset-0 bg-brand-500/10 rounded-lg"
          initial={{ opacity: 0.5 }}
          animate={{ opacity: 0 }}
          transition={{ duration: 2 }}
        />
      )}

      <div className="flex items-start gap-3">
        {/* Open count badge */}
        <div className="relative flex-shrink-0">
          <div
            className={cn(
              "w-10 h-10 rounded-lg flex items-center justify-center",
              "bg-gradient-to-br from-brand-500/20 to-brand-600/10",
              "border border-brand-500/20",
            )}
          >
            <span className="text-sm font-bold text-brand-400">
              {record.openCount}
            </span>
          </div>
          {isNew && (
            <motion.div
              className="absolute -top-1 -right-1 w-3 h-3 bg-brand-500 rounded-full border-2 border-background"
              animate={{ scale: [1, 1.2, 1] }}
              transition={{ duration: 1.5, repeat: Infinity }}
            />
          )}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-foreground truncate">
            {record.subject || t("inbox.recentOpens.noSubject")}
          </p>
          <p className="text-xs text-muted-foreground truncate mt-0.5">
            {record.preview}
          </p>

          <div className="flex items-center gap-3 mt-2">
            {/* Last opened time */}
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <Clock className="w-3 h-3" aria-hidden="true" />
              <span>
                {record.lastOpenAt
                  ? formatDistanceToNow(new Date(record.lastOpenAt), {
                      addSuffix: true,
                    })
                  : t("inbox.recentOpens.never")}
              </span>
            </div>

            {/* Device */}
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <DeviceIcon className="w-3 h-3" aria-hidden="true" />
            </div>
          </div>
        </div>

        {/* View button */}
        {record.conversationId && (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                aria-label={t("inbox.recentOpens.viewConversation")}
                className={cn(
                  "opacity-0 group-hover:opacity-100 p-1.5 rounded-md",
                  "text-muted-foreground hover:text-foreground hover:bg-muted",
                  "transition-all",
                )}
              >
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
              </button>
            </TooltipTrigger>
            <TooltipContent>
              {t("inbox.recentOpens.viewConversation")}
            </TooltipContent>
          </Tooltip>
        )}
      </div>
    </motion.div>
  );
}

function EmptyState({ t }: { t: TranslationFn }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
      <div
        className={cn(
          "w-16 h-16 rounded-2xl flex items-center justify-center mb-4",
          "bg-muted border border-border",
        )}
      >
        <Eye className="w-7 h-7 text-muted-foreground" aria-hidden="true" />
      </div>
      <h4 className="text-sm font-medium text-foreground mb-1">
        {t("inbox.recentOpens.emptyTitle")}
      </h4>
      <p className="text-xs text-muted-foreground max-w-[200px]">
        {t("inbox.recentOpens.emptyDescription")}
      </p>
    </div>
  );
}

// Hook for real-time open notifications
export function useRecentOpens(options?: {
  onNewOpen?: (open: EmailOpen, record: TrackingRecord) => void;
  pollInterval?: number;
}) {
  const [latestOpens, setLatestOpens] = useState<EmailOpen[]>([]);
  const [tracking, setTracking] = useState<TrackingRecord[]>([]);
  const [lastFetch, setLastFetch] = useState<Date>(new Date());

  const fetchOpens = useCallback(async () => {
    try {
      const res = await fetch("/api/tracking?limit=10");
      if (res.ok) {
        const data = await res.json();
        const newOpens = (data.recentOpens || []).filter(
          (o: EmailOpen) =>
            new Date(o.openedAt) > lastFetch &&
            !latestOpens.some((lo) => lo.id === o.id),
        );

        if (newOpens.length > 0 && options?.onNewOpen) {
          newOpens.forEach((open: EmailOpen) => {
            const record = (data.tracking || []).find(
              (t: TrackingRecord) => t.messageId === open.trackingId,
            );
            if (record) {
              options.onNewOpen?.(open, record);
            }
          });
        }

        setLatestOpens(data.recentOpens || []);
        setTracking(data.tracking || []);
        setLastFetch(new Date());
      }
    } catch (error) {
      console.error("Failed to fetch opens:", error);
    }
  }, [lastFetch, latestOpens, options]);

  useEffect(() => {
    fetchOpens();
    const interval = setInterval(fetchOpens, options?.pollInterval || 30000);
    return () => clearInterval(interval);
  }, [fetchOpens, options?.pollInterval]);

  return { latestOpens, tracking, refresh: fetchOpens };
}
