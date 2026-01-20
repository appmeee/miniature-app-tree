'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { format, parseISO } from 'date-fns';
import { formatInTimeZone, toZonedTime } from 'date-fns-tz';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  getTimezoneOptions,
  detectUserTimezone,
  getTimezoneDisplay,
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

function ClockIcon({ className }: { className?: string }) {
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
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  );
}

function GlobeIcon({ className }: { className?: string }) {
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
      <circle cx="12" cy="12" r="10" />
      <line x1="2" y1="12" x2="22" y2="12" />
      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
    </svg>
  );
}

function CheckCircleIcon({ className }: { className?: string }) {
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
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </svg>
  );
}

function UserIcon({ className }: { className?: string }) {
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
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}

function MailIcon({ className }: { className?: string }) {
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
      <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
      <polyline points="22,6 12,13 2,6" />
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

interface TimeSlot {
  start: Date;
  end: Date;
}

interface AvailabilityData {
  id: string;
  selection: {
    slots: Array<{ start: string; end: string }>;
    timezone: string;
    preferredDuration?: number;
    meetingTitle?: string;
  };
  expiresAt: string;
  isBooked: boolean;
  bookedSlot?: { start: string; end: string };
}

interface AvailabilityBookingPageProps {
  slug: string;
  initialData: AvailabilityData;
}

type ViewState = 'select' | 'confirm' | 'success';

// ═══════════════════════════════════════════════════════════════════════════
// COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

export function AvailabilityBookingPage({
  slug,
  initialData,
}: AvailabilityBookingPageProps) {
  const [viewState, setViewState] = React.useState<ViewState>('select');
  const [selectedSlot, setSelectedSlot] = React.useState<TimeSlot | null>(null);
  const [userTimezone, setUserTimezone] = React.useState(() => detectUserTimezone());
  const [showTimezoneSelector, setShowTimezoneSelector] = React.useState(false);

  // Form state
  const [name, setName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [notes, setNotes] = React.useState('');

  // Status
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [isBooked, setIsBooked] = React.useState(initialData.isBooked);

  // Parse slots into Date objects
  const slots: TimeSlot[] = React.useMemo(() => {
    return initialData.selection.slots.map((s) => ({
      start: parseISO(s.start),
      end: parseISO(s.end),
    }));
  }, [initialData.selection.slots]);

  // Group slots by date
  const slotsByDate = React.useMemo(() => {
    const grouped = new Map<string, TimeSlot[]>();

    for (const slot of slots) {
      // Convert to user's timezone for grouping
      const zonedStart = toZonedTime(slot.start, userTimezone);
      const dateKey = format(zonedStart, 'yyyy-MM-dd');

      if (!grouped.has(dateKey)) {
        grouped.set(dateKey, []);
      }
      grouped.get(dateKey)!.push(slot);
    }

    // Sort dates
    return new Map(
      Array.from(grouped.entries()).sort(([a], [b]) => a.localeCompare(b))
    );
  }, [slots, userTimezone]);

  // Format time in user's timezone
  const formatSlotTime = (slot: TimeSlot): string => {
    const start = formatInTimeZone(slot.start, userTimezone, 'h:mm a');
    const end = formatInTimeZone(slot.end, userTimezone, 'h:mm a');
    return `${start} - ${end}`;
  };

  // Handle slot selection
  const handleSelectSlot = (slot: TimeSlot) => {
    setSelectedSlot(slot);
    setViewState('confirm');
    setError(null);
  };

  // Handle booking confirmation
  const handleConfirmBooking = async () => {
    if (!selectedSlot || !name.trim() || !email.trim()) {
      setError('Please fill in all required fields');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/calendar/availability', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shareId: initialData.id,
          slot: {
            start: selectedSlot.start.toISOString(),
            end: selectedSlot.end.toISOString(),
          },
          name: name.trim(),
          email: email.trim(),
          notes: notes.trim() || undefined,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to book slot');
      }

      setIsBooked(true);
      setViewState('success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to book slot');
    } finally {
      setLoading(false);
    }
  };

  // Already booked view
  if (isBooked && viewState !== 'success') {
    return (
      <div className="min-h-screen bg-gradient-to-b from-background to-muted/30 flex items-center justify-center p-4">
        <div className="max-w-md w-full text-center">
          <div className="p-4 rounded-full bg-brand-500/10 w-fit mx-auto mb-6">
            <CheckCircleIcon className="w-12 h-12 text-brand-500" />
          </div>
          <h1 className="text-2xl font-bold mb-2">Time Already Booked</h1>
          <p className="text-muted-foreground">
            This availability has already been booked by someone else.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/30">
      {/* Header */}
      <header className="border-b border-border/50 bg-background/80 backdrop-blur-xl sticky top-0 z-10">
        <div className="max-w-2xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarIcon className="w-5 h-5 text-brand-500" />
            <span className="font-semibold">AppMeee</span>
          </div>
          <div className="relative">
            <button
              onClick={() => setShowTimezoneSelector(!showTimezoneSelector)}
              className={cn(
                'flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm',
                'border border-border/50 hover:bg-accent transition-colors'
              )}
            >
              <GlobeIcon className="w-4 h-4 text-muted-foreground" />
              <span className="hidden sm:inline">{getTimezoneDisplay(userTimezone)}</span>
            </button>

            {/* Timezone Dropdown */}
            <AnimatePresence>
              {showTimezoneSelector && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className={cn(
                    'absolute right-0 mt-2 w-64 rounded-lg border border-border/50',
                    'bg-popover shadow-xl shadow-black/20 overflow-hidden z-50'
                  )}
                >
                  <div className="p-2 max-h-64 overflow-y-auto">
                    {getTimezoneOptions().map((tz) => (
                      <button
                        key={tz.value}
                        onClick={() => {
                          setUserTimezone(tz.value);
                          setShowTimezoneSelector(false);
                        }}
                        className={cn(
                          'w-full text-left px-3 py-2 rounded-md text-sm',
                          'hover:bg-accent transition-colors',
                          userTimezone === tz.value && 'bg-accent'
                        )}
                      >
                        {tz.label}
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-2xl mx-auto px-4 py-8">
        <AnimatePresence mode="wait">
          {/* Select Time View */}
          {viewState === 'select' && (
            <motion.div
              key="select"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
            >
              {/* Title */}
              <div className="text-center mb-8">
                <h1 className="text-2xl font-bold mb-2">
                  {initialData.selection.meetingTitle || 'Pick a Time'}
                </h1>
                <p className="text-muted-foreground">
                  Select a time slot that works for you
                </p>
              </div>

              {/* Time Slots */}
              <div className="space-y-4">
                {Array.from(slotsByDate.entries()).map(([dateKey, daySlots]) => (
                  <div
                    key={dateKey}
                    className="rounded-xl border border-border/50 bg-card overflow-hidden"
                  >
                    {/* Date Header */}
                    <div className="px-4 py-3 bg-muted/30 border-b border-border/30">
                      <h3 className="font-medium">
                        {format(parseISO(dateKey), 'EEEE, MMMM d, yyyy')}
                      </h3>
                    </div>

                    {/* Slots */}
                    <div className="p-3 grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {daySlots
                        .sort((a, b) => a.start.getTime() - b.start.getTime())
                        .map((slot, idx) => (
                          <button
                            key={idx}
                            onClick={() => handleSelectSlot(slot)}
                            className={cn(
                              'px-4 py-3 rounded-lg text-sm font-medium',
                              'border border-border/50',
                              'hover:border-brand-500 hover:bg-brand-500/5',
                              'focus:outline-none focus:ring-2 focus:ring-brand-500/30',
                              'transition-all duration-150'
                            )}
                          >
                            <div className="flex items-center justify-center gap-2">
                              <ClockIcon className="w-4 h-4 text-muted-foreground" />
                              <span>{formatSlotTime(slot)}</span>
                            </div>
                          </button>
                        ))}
                    </div>
                  </div>
                ))}
              </div>

              {/* Owner Timezone Info */}
              <p className="text-center text-xs text-muted-foreground mt-6">
                Original times in {getTimezoneDisplay(initialData.selection.timezone)}
              </p>
            </motion.div>
          )}

          {/* Confirm Booking View */}
          {viewState === 'confirm' && selectedSlot && (
            <motion.div
              key="confirm"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
            >
              {/* Back Button */}
              <button
                onClick={() => setViewState('select')}
                className="flex items-center gap-2 text-muted-foreground hover:text-foreground mb-6"
              >
                <svg
                  className="w-4 h-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <polyline points="15 18 9 12 15 6" />
                </svg>
                Back to times
              </button>

              {/* Selected Time */}
              <div className="rounded-xl border border-brand-500/30 bg-brand-500/5 p-4 mb-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-brand-500/10">
                    <CalendarIcon className="w-5 h-5 text-brand-500" />
                  </div>
                  <div>
                    <div className="font-medium">
                      {format(toZonedTime(selectedSlot.start, userTimezone), 'EEEE, MMMM d')}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {formatSlotTime(selectedSlot)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Title */}
              <h2 className="text-xl font-bold mb-6">
                {initialData.selection.meetingTitle || 'Confirm Your Booking'}
              </h2>

              {/* Form */}
              <div className="space-y-4">
                {/* Name */}
                <div>
                  <label className="flex items-center gap-2 text-sm font-medium mb-1.5">
                    <UserIcon className="w-4 h-4 text-muted-foreground" />
                    Your Name *
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="John Smith"
                    className={cn(
                      'w-full px-4 py-3 rounded-lg',
                      'bg-muted/50 border border-border/50',
                      'text-sm placeholder:text-muted-foreground/50',
                      'focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500/50',
                      'transition-all'
                    )}
                  />
                </div>

                {/* Email */}
                <div>
                  <label className="flex items-center gap-2 text-sm font-medium mb-1.5">
                    <MailIcon className="w-4 h-4 text-muted-foreground" />
                    Your Email *
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="john@example.com"
                    className={cn(
                      'w-full px-4 py-3 rounded-lg',
                      'bg-muted/50 border border-border/50',
                      'text-sm placeholder:text-muted-foreground/50',
                      'focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500/50',
                      'transition-all'
                    )}
                  />
                </div>

                {/* Notes */}
                <div>
                  <label className="text-sm font-medium mb-1.5 block">
                    Additional Notes (Optional)
                  </label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Anything you'd like to discuss..."
                    rows={3}
                    className={cn(
                      'w-full px-4 py-3 rounded-lg resize-none',
                      'bg-muted/50 border border-border/50',
                      'text-sm placeholder:text-muted-foreground/50',
                      'focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500/50',
                      'transition-all'
                    )}
                  />
                </div>

                {/* Error */}
                {error && (
                  <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20">
                    <p className="text-sm text-destructive">{error}</p>
                  </div>
                )}

                {/* Submit Button */}
                <Button
                  onClick={handleConfirmBooking}
                  disabled={loading || !name.trim() || !email.trim()}
                  className="w-full h-12"
                  size="lg"
                >
                  {loading ? (
                    <Spinner className="w-5 h-5" />
                  ) : (
                    'Confirm Booking'
                  )}
                </Button>
              </div>
            </motion.div>
          )}

          {/* Success View */}
          {viewState === 'success' && selectedSlot && (
            <motion.div
              key="success"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3, ease: 'easeOut' }}
              className="text-center py-12"
            >
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.1, type: 'spring', stiffness: 300 }}
                className="p-4 rounded-full bg-semantic-success/10 w-fit mx-auto mb-6"
              >
                <CheckCircleIcon className="w-12 h-12 text-semantic-success" />
              </motion.div>

              <h1 className="text-2xl font-bold mb-2">You&apos;re All Set!</h1>
              <p className="text-muted-foreground mb-8">
                Your meeting has been scheduled
              </p>

              {/* Booking Details */}
              <div className="rounded-xl border border-border/50 bg-card p-6 max-w-sm mx-auto text-left">
                <div className="space-y-4">
                  <div>
                    <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                      When
                    </div>
                    <div className="font-medium">
                      {format(toZonedTime(selectedSlot.start, userTimezone), 'EEEE, MMMM d, yyyy')}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {formatSlotTime(selectedSlot)}
                    </div>
                  </div>

                  {initialData.selection.meetingTitle && (
                    <div>
                      <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                        Meeting
                      </div>
                      <div className="font-medium">
                        {initialData.selection.meetingTitle}
                      </div>
                    </div>
                  )}

                  <div>
                    <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                      Confirmation sent to
                    </div>
                    <div className="text-sm">{email}</div>
                  </div>
                </div>
              </div>

              <p className="text-xs text-muted-foreground mt-8">
                A calendar invite will be sent to your email shortly
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="border-t border-border/50 mt-auto">
        <div className="max-w-2xl mx-auto px-4 py-6 text-center">
          <p className="text-sm text-muted-foreground">
            Powered by{' '}
            <a
              href="https://appmeee.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-brand-500 hover:underline"
            >
              AppMeee
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}
