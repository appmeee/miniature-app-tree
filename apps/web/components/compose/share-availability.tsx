'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  format,
  addDays,
  startOfWeek,
  isWithinInterval,
  isBefore,
  startOfDay,
} from 'date-fns';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  type TimeSlot,
  type DayAvailability,
  type AvailabilitySelection,
  formatAvailabilityText,
  getTimezoneOptions,
  detectUserTimezone,
  formatTimeSlot,
} from '@/lib/calendar/availability';

// ═══════════════════════════════════════════════════════════════════════════
// ICONS
// ═══════════════════════════════════════════════════════════════════════════

function CalendarIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );
}

function ChevronLeftIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="15 18 9 12 15 6" />
    </svg>
  );
}

function ChevronRightIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="9 18 15 12 9 6" />
    </svg>
  );
}

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function CopyIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

function LinkIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  );
}

function Spinner({ className }: { className?: string }) {
  return (
    <motion.div
      animate={{ rotate: 360 }}
      transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
      className={cn('border-2 border-current/30 border-t-current rounded-full', className)}
    />
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

interface ShareAvailabilityProps {
  /** Callback when availability text is generated */
  onInsert?: (text: string, html?: string) => void;
  /** Callback when a share link is created */
  onShareLinkCreated?: (url: string) => void;
  /** Trigger element for the popover */
  trigger?: React.ReactNode;
  /** Popover positioning */
  side?: 'top' | 'bottom' | 'left' | 'right';
  align?: 'start' | 'center' | 'end';
  /** Disabled state */
  disabled?: boolean;
  /** Custom class name */
  className?: string;
}

type ViewMode = 'calendar' | 'slots' | 'preview';

// ═══════════════════════════════════════════════════════════════════════════
// COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

export function ShareAvailability({
  onInsert,
  onShareLinkCreated,
  trigger,
  side = 'top',
  align = 'end',
  disabled = false,
  className,
}: ShareAvailabilityProps) {
  const [open, setOpen] = React.useState(false);
  const [viewMode, setViewMode] = React.useState<ViewMode>('calendar');
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  // Calendar state
  const [currentWeekStart, setCurrentWeekStart] = React.useState(() =>
    startOfWeek(new Date(), { weekStartsOn: 1 })
  );
  const [availability, setAvailability] = React.useState<DayAvailability[]>([]);
  const [selectedSlots, setSelectedSlots] = React.useState<TimeSlot[]>([]);

  // Settings
  const [timezone, setTimezone] = React.useState(() => detectUserTimezone());
  const [meetingTitle, setMeetingTitle] = React.useState('');
  const [generateLink, setGenerateLink] = React.useState(false);

  // Fetch availability when popover opens or week changes
  React.useEffect(() => {
    if (!open) return;

    const fetchAvailability = async () => {
      setLoading(true);
      setError(null);

      try {
        const timeMin = currentWeekStart;
        const timeMax = addDays(currentWeekStart, 14); // 2 weeks

        const response = await fetch(
          `/api/integrations/calendar/availability?timeMin=${timeMin.toISOString()}&timeMax=${timeMax.toISOString()}`
        );

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Failed to fetch availability');
        }

        const data = await response.json();

        // Process the free/busy data to get available slots
        const freeBusy = data.freeBusy as Record<string, Array<{ start: string; end: string }>>;
        const busyPeriods: Array<{ start: Date; end: Date }> = [];

        for (const periods of Object.values(freeBusy)) {
          for (const period of periods) {
            busyPeriods.push({
              start: new Date(period.start),
              end: new Date(period.end),
            });
          }
        }

        // Generate availability for each day
        const days: DayAvailability[] = [];
        let currentDate = new Date(currentWeekStart);
        const endDate = timeMax;

        while (currentDate < endDate) {
          const dayOfWeek = currentDate.getDay();
          // Skip weekends
          if (dayOfWeek !== 0 && dayOfWeek !== 6) {
            const dayStart = new Date(currentDate);
            dayStart.setHours(9, 0, 0, 0);
            const dayEnd = new Date(currentDate);
            dayEnd.setHours(17, 0, 0, 0);

            // Filter busy periods for this day
            const dayBusy = busyPeriods.filter(
              (p) => p.start < dayEnd && p.end > dayStart
            );

            // Find available slots
            const slots = findAvailableSlots(currentDate, dayBusy);

            if (slots.length > 0) {
              days.push({ date: new Date(currentDate), slots });
            }
          }
          currentDate = addDays(currentDate, 1);
        }

        setAvailability(days);
      } catch (err) {
        console.error('Error fetching availability:', err);
        setError(err instanceof Error ? err.message : 'Failed to load calendar');
      } finally {
        setLoading(false);
      }
    };

    fetchAvailability();
  }, [open, currentWeekStart]);

  // Find available slots for a given day
  const findAvailableSlots = (
    date: Date,
    busyPeriods: Array<{ start: Date; end: Date }>
  ): TimeSlot[] => {
    const dayStart = new Date(date);
    dayStart.setHours(9, 0, 0, 0);
    const dayEnd = new Date(date);
    dayEnd.setHours(17, 0, 0, 0);

    // Sort and merge busy periods
    const sorted = [...busyPeriods].sort((a, b) => a.start.getTime() - b.start.getTime());
    const merged: Array<{ start: Date; end: Date }> = [];

    for (const period of sorted) {
      const last = merged[merged.length - 1];
      if (last && period.start <= last.end) {
        last.end = new Date(Math.max(last.end.getTime(), period.end.getTime()));
      } else {
        merged.push({ ...period });
      }
    }

    // Find gaps
    const slots: TimeSlot[] = [];
    let currentStart = dayStart;

    for (const busy of merged) {
      const busyStart = busy.start < dayStart ? dayStart : busy.start;
      const busyEnd = busy.end > dayEnd ? dayEnd : busy.end;

      if (currentStart < busyStart) {
        const gapMinutes = (busyStart.getTime() - currentStart.getTime()) / (1000 * 60);
        if (gapMinutes >= 30) {
          slots.push({ start: new Date(currentStart), end: new Date(busyStart) });
        }
      }
      currentStart = busyEnd;
    }

    if (currentStart < dayEnd) {
      const gapMinutes = (dayEnd.getTime() - currentStart.getTime()) / (1000 * 60);
      if (gapMinutes >= 30) {
        slots.push({ start: new Date(currentStart), end: new Date(dayEnd) });
      }
    }

    return slots;
  };

  // Toggle slot selection
  const toggleSlot = (slot: TimeSlot) => {
    setSelectedSlots((prev) => {
      const exists = prev.some(
        (s) =>
          s.start.getTime() === slot.start.getTime() &&
          s.end.getTime() === slot.end.getTime()
      );

      if (exists) {
        return prev.filter(
          (s) =>
            s.start.getTime() !== slot.start.getTime() ||
            s.end.getTime() !== slot.end.getTime()
        );
      } else {
        return [...prev, slot];
      }
    });
  };

  // Check if a slot is selected
  const isSlotSelected = (slot: TimeSlot): boolean => {
    return selectedSlots.some(
      (s) =>
        s.start.getTime() === slot.start.getTime() &&
        s.end.getTime() === slot.end.getTime()
    );
  };

  // Navigate weeks
  const goToPreviousWeek = () => {
    const newStart = addDays(currentWeekStart, -7);
    if (!isBefore(newStart, startOfDay(new Date()))) {
      setCurrentWeekStart(newStart);
    }
  };

  const goToNextWeek = () => {
    setCurrentWeekStart(addDays(currentWeekStart, 7));
  };

  // Generate and insert availability text
  const handleInsert = async () => {
    if (selectedSlots.length === 0) return;

    setLoading(true);
    setError(null);

    try {
      const selection: AvailabilitySelection = {
        slots: selectedSlots,
        timezone,
        meetingTitle: meetingTitle || undefined,
      };

      let url: string | undefined;

      if (generateLink) {
        // Create share link via API
        const response = await fetch('/api/calendar/availability', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            selection,
            expiresInDays: 7,
          }),
        });

        if (!response.ok) {
          throw new Error('Failed to create share link');
        }

        const data = await response.json();
        url = data.shareUrl as string;
        onShareLinkCreated?.(url);
      }

      const text = formatAvailabilityText(selection, {
        includeLink: generateLink,
        shareUrl: url,
        meetingTitle: meetingTitle || undefined,
      });

      onInsert?.(text);
      setOpen(false);

      // Reset state
      setSelectedSlots([]);
      setMeetingTitle('');
      setViewMode('calendar');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate availability');
    } finally {
      setLoading(false);
    }
  };

  // Copy text to clipboard
  const handleCopy = async () => {
    const selection: AvailabilitySelection = {
      slots: selectedSlots,
      timezone,
      meetingTitle: meetingTitle || undefined,
    };

    const text = formatAvailabilityText(selection, {
      includeLink: false,
    });

    await navigator.clipboard.writeText(text);
  };

  // Reset state when closing
  React.useEffect(() => {
    if (!open) {
      setTimeout(() => {
        setViewMode('calendar');
        setError(null);
      }, 150);
    }
  }, [open]);

  // Group availability by week for display
  const daysInView = availability.filter((day) =>
    isWithinInterval(day.date, { start: currentWeekStart, end: addDays(currentWeekStart, 13) })
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild disabled={disabled}>
        {trigger || (
          <Button variant="outline" size="sm" className={cn('gap-2', className)} disabled={disabled}>
            <CalendarIcon className="w-4 h-4" />
            <span>Share Availability</span>
          </Button>
        )}
      </PopoverTrigger>

      <PopoverContent
        side={side}
        align={align}
        className={cn(
          'w-[400px] p-0 overflow-hidden',
          'bg-gradient-to-b from-popover to-popover/95',
          'border-border/50 shadow-xl shadow-black/20',
          'backdrop-blur-xl'
        )}
      >
        <AnimatePresence mode="wait">
          {/* Calendar View */}
          {viewMode === 'calendar' && (
            <motion.div
              key="calendar"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.15, ease: 'easeOut' }}
            >
              {/* Header */}
              <div className="px-4 py-3 border-b border-border/50">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-brand-500/10">
                    <CalendarIcon className="w-4 h-4 text-brand-500" />
                  </div>
                  <div>
                    <h4 className="text-sm font-medium">Share Availability</h4>
                    <p className="text-xs text-muted-foreground">
                      Select times you&apos;re free
                    </p>
                  </div>
                </div>
              </div>

              {/* Week Navigation */}
              <div className="px-4 py-2 border-b border-border/50 flex items-center justify-between">
                <button
                  onClick={goToPreviousWeek}
                  disabled={isBefore(addDays(currentWeekStart, -7), startOfDay(new Date()))}
                  className={cn(
                    'p-1.5 rounded-lg transition-colors',
                    'hover:bg-accent disabled:opacity-50 disabled:cursor-not-allowed'
                  )}
                >
                  <ChevronLeftIcon className="w-4 h-4" />
                </button>
                <span className="text-sm font-medium">
                  {format(currentWeekStart, 'MMM d')} - {format(addDays(currentWeekStart, 13), 'MMM d, yyyy')}
                </span>
                <button
                  onClick={goToNextWeek}
                  className="p-1.5 rounded-lg hover:bg-accent transition-colors"
                >
                  <ChevronRightIcon className="w-4 h-4" />
                </button>
              </div>

              {/* Error State */}
              {error && (
                <div className="px-4 py-3 bg-destructive/10 border-b border-destructive/20">
                  <p className="text-sm text-destructive">{error}</p>
                </div>
              )}

              {/* Loading State */}
              {loading && (
                <div className="flex items-center justify-center py-12">
                  <Spinner className="w-6 h-6" />
                </div>
              )}

              {/* Availability Grid */}
              {!loading && !error && (
                <div className="max-h-[300px] overflow-y-auto">
                  {daysInView.length === 0 ? (
                    <div className="px-4 py-8 text-center">
                      <CalendarIcon className="w-10 h-10 mx-auto text-muted-foreground/30 mb-3" />
                      <p className="text-sm text-muted-foreground">
                        No availability found for this period
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Connect your calendar or check a different week
                      </p>
                    </div>
                  ) : (
                    <div className="p-2 space-y-2">
                      {daysInView.map((day) => (
                        <div
                          key={day.date.toISOString()}
                          className="p-3 rounded-lg bg-muted/30 border border-border/30"
                        >
                          <div className="text-sm font-medium mb-2">
                            {format(day.date, 'EEEE, MMM d')}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {day.slots.map((slot, idx) => {
                              const selected = isSlotSelected(slot);
                              return (
                                <button
                                  key={idx}
                                  onClick={() => toggleSlot(slot)}
                                  className={cn(
                                    'px-2.5 py-1.5 rounded-md text-xs font-medium transition-all',
                                    'border',
                                    selected
                                      ? 'bg-brand-500 text-white border-brand-500'
                                      : 'bg-background border-border hover:border-brand-500/50 hover:bg-brand-500/5'
                                  )}
                                >
                                  {formatTimeSlot(slot, timezone)}
                                  {selected && <CheckIcon className="w-3 h-3 ml-1 inline" />}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Footer */}
              <div className="px-4 py-3 border-t border-border/50 bg-muted/30 space-y-3">
                {/* Selected Count */}
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>
                    {selectedSlots.length} slot{selectedSlots.length !== 1 ? 's' : ''} selected
                  </span>
                  {selectedSlots.length > 0 && (
                    <button
                      onClick={() => setSelectedSlots([])}
                      className="text-brand-500 hover:underline"
                    >
                      Clear all
                    </button>
                  )}
                </div>

                {/* Action Button */}
                <Button
                  onClick={() => setViewMode('slots')}
                  disabled={selectedSlots.length === 0}
                  className="w-full"
                >
                  Continue
                  <ChevronRightIcon className="w-4 h-4 ml-2" />
                </Button>
              </div>
            </motion.div>
          )}

          {/* Slots Configuration View */}
          {viewMode === 'slots' && (
            <motion.div
              key="slots"
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              transition={{ duration: 0.15, ease: 'easeOut' }}
            >
              {/* Header */}
              <div className="px-4 py-3 border-b border-border/50">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setViewMode('calendar')}
                    className="p-1 rounded hover:bg-accent transition-colors"
                  >
                    <ChevronLeftIcon className="w-4 h-4" />
                  </button>
                  <h4 className="text-sm font-medium">Configure Availability</h4>
                </div>
              </div>

              <div className="p-4 space-y-4">
                {/* Meeting Title (Optional) */}
                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Meeting Purpose (Optional)
                  </label>
                  <input
                    type="text"
                    value={meetingTitle}
                    onChange={(e) => setMeetingTitle(e.target.value)}
                    placeholder="e.g., Quick sync, Project discussion"
                    className={cn(
                      'mt-1.5 w-full px-3 py-2 rounded-lg',
                      'bg-muted/50 border border-border/50',
                      'text-sm placeholder:text-muted-foreground/50',
                      'focus:outline-none focus:ring-2 focus:ring-brand-500/30'
                    )}
                  />
                </div>

                {/* Timezone Selector */}
                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Timezone
                  </label>
                  <select
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className={cn(
                      'mt-1.5 w-full px-3 py-2 rounded-lg',
                      'bg-muted/50 border border-border/50',
                      'text-sm',
                      'focus:outline-none focus:ring-2 focus:ring-brand-500/30'
                    )}
                  >
                    {getTimezoneOptions().map((tz) => (
                      <option key={tz.value} value={tz.value}>
                        {tz.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Generate Link Toggle */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <LinkIcon className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm">Generate scheduling link</span>
                  </div>
                  <button
                    onClick={() => setGenerateLink(!generateLink)}
                    className={cn(
                      'relative w-11 h-6 rounded-full transition-colors',
                      generateLink ? 'bg-brand-500' : 'bg-muted'
                    )}
                  >
                    <motion.div
                      className="absolute top-1 left-1 w-4 h-4 rounded-full bg-white shadow-sm"
                      animate={{ x: generateLink ? 20 : 0 }}
                      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                    />
                  </button>
                </div>

                {generateLink && (
                  <p className="text-xs text-muted-foreground pl-6">
                    Recipients can pick a time directly from the link
                  </p>
                )}

                {/* Selected Slots Summary */}
                <div className="p-3 rounded-lg bg-muted/30 border border-border/30">
                  <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
                    Selected Times
                  </div>
                  <div className="space-y-1 max-h-[100px] overflow-y-auto">
                    {selectedSlots
                      .sort((a, b) => a.start.getTime() - b.start.getTime())
                      .map((slot, idx) => (
                        <div key={idx} className="flex items-center justify-between text-sm">
                          <span>{format(slot.start, 'EEE, MMM d')}</span>
                          <span className="text-muted-foreground">
                            {formatTimeSlot(slot, timezone)}
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="px-4 py-3 border-t border-border/50 bg-muted/30 flex gap-2">
                <Button
                  variant="outline"
                  onClick={handleCopy}
                  className="flex-1"
                >
                  <CopyIcon className="w-4 h-4 mr-2" />
                  Copy Text
                </Button>
                <Button
                  onClick={handleInsert}
                  disabled={loading}
                  className="flex-1"
                >
                  {loading ? (
                    <Spinner className="w-4 h-4" />
                  ) : (
                    <>
                      Insert
                      <CheckIcon className="w-4 h-4 ml-2" />
                    </>
                  )}
                </Button>
              </div>

              {/* Error */}
              {error && (
                <div className="px-4 py-2 bg-destructive/10 border-t border-destructive/20">
                  <p className="text-xs text-destructive">{error}</p>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </PopoverContent>
    </Popover>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// HOOK FOR PROGRAMMATIC USE
// ═══════════════════════════════════════════════════════════════════════════

export function useShareAvailability() {
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const createShareLink = React.useCallback(
    async (selection: AvailabilitySelection, expiresInDays = 7) => {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch('/api/calendar/availability', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            selection,
            expiresInDays,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Failed to create share link');
        }

        const data = await response.json();
        return {
          shareUrl: data.shareUrl as string,
          shareId: data.id as string,
          expiresAt: new Date(data.expiresAt),
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to create share link';
        setError(message);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const getAvailabilityText = React.useCallback(
    (selection: AvailabilitySelection, options?: { shareUrl?: string }) => {
      return formatAvailabilityText(selection, {
        includeLink: !!options?.shareUrl,
        shareUrl: options?.shareUrl,
      });
    },
    []
  );

  return {
    createShareLink,
    getAvailabilityText,
    loading,
    error,
  };
}
