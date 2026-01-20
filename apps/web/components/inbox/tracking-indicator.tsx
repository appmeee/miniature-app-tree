'use client';

import { useState, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { formatDistanceToNow, format } from 'date-fns';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { CuteEyeIcon, CuteEyeOffIcon, CuteLoaderIcon } from '@/components/icons';

/**
 * Open statistics from the API
 */
interface OpenStats {
  messageId: string;
  trackingId: string;
  openCount: number;
  uniqueOpens: number;
  firstOpenAt: string | null;
  lastOpenAt: string | null;
  isEnabled: boolean;
}

interface TrackingIndicatorProps {
  messageId: string;
  className?: string;
  /** Compact mode shows just the icon without count */
  compact?: boolean;
  /** Auto-fetch stats on mount */
  autoFetch?: boolean;
  /** Pre-loaded stats (skip fetch if provided) */
  initialStats?: OpenStats;
}

/**
 * Tracking Indicator Component
 *
 * Displays email open tracking status with:
 * - Eye icon when opened (with count badge)
 * - Eye-off icon when not opened
 * - Tooltip with detailed stats (first/last opened, total opens)
 */
export function TrackingIndicator({
  messageId,
  className,
  compact = false,
  autoFetch = true,
  initialStats,
}: TrackingIndicatorProps) {
  const [stats, setStats] = useState<OpenStats | null>(initialStats || null);
  const [isLoading, setIsLoading] = useState(!initialStats && autoFetch);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!autoFetch || initialStats) {
      return;
    }

    const fetchStats = async () => {
      try {
        const res = await fetch(`/api/tracking/stats?messageId=${encodeURIComponent(messageId)}`);
        if (res.ok) {
          const data = await res.json();
          setStats(data);
        } else if (res.status === 404) {
          // No tracking for this message
          setStats(null);
        } else {
          setError('Failed to load tracking stats');
        }
      } catch (err) {
        console.error('[TrackingIndicator] Fetch error:', err);
        setError('Failed to load');
      } finally {
        setIsLoading(false);
      }
    };

    fetchStats();
  }, [messageId, autoFetch, initialStats]);

  // Loading state
  if (isLoading) {
    return (
      <span className={cn('inline-flex items-center', className)}>
        <CuteLoaderIcon className="h-4 w-4 text-slate-400 animate-spin" />
      </span>
    );
  }

  // No tracking data
  if (!stats || error) {
    return null;
  }

  // Not enabled
  if (!stats.isEnabled) {
    return null;
  }

  const hasOpens = stats.openCount > 0;

  // Format dates for tooltip
  const firstOpenFormatted = stats.firstOpenAt
    ? format(new Date(stats.firstOpenAt), 'MMM d, yyyy h:mm a')
    : null;
  const lastOpenFormatted = stats.lastOpenAt
    ? format(new Date(stats.lastOpenAt), 'MMM d, yyyy h:mm a')
    : null;
  const lastOpenRelative = stats.lastOpenAt
    ? formatDistanceToNow(new Date(stats.lastOpenAt), { addSuffix: true })
    : null;

  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <span
            className={cn(
              'inline-flex items-center gap-1 cursor-default',
              hasOpens
                ? 'text-teal-600 dark:text-teal-400'
                : 'text-slate-400 dark:text-slate-500',
              className
            )}
            role="status"
            aria-label={
              hasOpens
                ? `Opened ${stats.openCount} time${stats.openCount !== 1 ? 's' : ''}`
                : 'Not opened yet'
            }
          >
            {hasOpens ? (
              <CuteEyeIcon className="h-4 w-4" />
            ) : (
              <CuteEyeOffIcon className="h-4 w-4" />
            )}

            {!compact && hasOpens && stats.openCount > 0 && (
              <span className="text-xs font-medium tabular-nums">
                {stats.openCount}
              </span>
            )}
          </span>
        </TooltipTrigger>

        <TooltipContent
          side="top"
          className="max-w-[240px] p-3"
        >
          {hasOpens ? (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <CuteEyeIcon className="h-4 w-4 text-teal-500" />
                <span className="font-medium text-sm">
                  Opened {stats.openCount} time{stats.openCount !== 1 ? 's' : ''}
                </span>
              </div>

              {stats.uniqueOpens > 0 && stats.uniqueOpens !== stats.openCount && (
                <p className="text-xs text-muted-foreground">
                  {stats.uniqueOpens} unique open{stats.uniqueOpens !== 1 ? 's' : ''}
                </p>
              )}

              <div className="space-y-1 text-xs text-muted-foreground border-t pt-2">
                {firstOpenFormatted && (
                  <p>
                    <span className="font-medium">First opened:</span>{' '}
                    {firstOpenFormatted}
                  </p>
                )}
                {lastOpenFormatted && stats.openCount > 1 && (
                  <p>
                    <span className="font-medium">Last opened:</span>{' '}
                    {lastOpenRelative}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <CuteEyeOffIcon className="h-4 w-4 text-slate-400" />
              <span className="text-sm text-muted-foreground">
                Not opened yet
              </span>
            </div>
          )}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

/**
 * Compact tracking badge for message rows
 *
 * Shows a small badge with open count, designed to fit inline with other metadata.
 */
export function TrackingBadge({
  openCount,
  lastOpenAt,
  className,
}: {
  openCount: number;
  lastOpenAt?: string | null;
  className?: string;
}) {
  if (openCount === 0) {
    return null;
  }

  const lastOpenRelative = lastOpenAt
    ? formatDistanceToNow(new Date(lastOpenAt), { addSuffix: true })
    : null;

  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <span
            className={cn(
              'inline-flex items-center gap-1 px-1.5 py-0.5 rounded',
              'bg-teal-100 dark:bg-teal-900/30',
              'text-teal-700 dark:text-teal-300',
              'text-[11px] font-medium',
              className
            )}
          >
            <CuteEyeIcon className="h-3 w-3" />
            {openCount}
          </span>
        </TooltipTrigger>
        <TooltipContent side="top">
          <p className="text-sm">
            Opened {openCount} time{openCount !== 1 ? 's' : ''}
            {lastOpenRelative && (
              <span className="text-muted-foreground ml-1">
                ({lastOpenRelative})
              </span>
            )}
          </p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

/**
 * Hook to fetch tracking stats for multiple messages
 */
export function useTrackingStats(messageIds: string[]) {
  const [statsMap, setStatsMap] = useState<Map<string, OpenStats>>(new Map());
  const [isLoading, setIsLoading] = useState(false);

  // Memoize the message IDs string for dependency comparison
  const messageIdsKey = messageIds.join(',');

  useEffect(() => {
    if (messageIds.length === 0) {
      return;
    }

    const fetchStats = async () => {
      setIsLoading(true);
      try {
        const params = new URLSearchParams();
        messageIds.forEach((id) => params.append('messageIds', id));

        const res = await fetch(`/api/tracking/batch?${params.toString()}`);
        if (res.ok) {
          const data: OpenStats[] = await res.json();
          const map = new Map<string, OpenStats>();
          data.forEach((stat) => map.set(stat.messageId, stat));
          setStatsMap(map);
        }
      } catch (err) {
        console.error('[useTrackingStats] Fetch error:', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchStats();
  }, [messageIdsKey, messageIds]);

  return { statsMap, isLoading };
}

export default TrackingIndicator;
