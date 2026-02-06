"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { format, parseISO } from "date-fns";
import { formatInTimeZone, toZonedTime } from "date-fns-tz";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  getTimezoneOptions,
  detectUserTimezone,
  getTimezoneDisplay,
} from "@/lib/calendar/availability";
import {
  CuteCalendarIcon,
  CuteClockIcon,
  CuteGlobeIcon,
  CuteCheckCircleIcon,
  CuteMailIcon,
} from "@/components/icons/cute-icons";
import { CuteUserIcon } from "@/components/icons/cute-icons-core";

// ═══════════════════════════════════════════════════════════════════════════
// SPINNER COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

function Spinner({ className }: { className?: string }) {
  return (
    <motion.div
      animate={{ rotate: 360 }}
      transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
      className={cn(
        "border-2 border-current/30 border-t-current rounded-full",
        className,
      )}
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

type ViewState = "select" | "confirm" | "success";

// ═══════════════════════════════════════════════════════════════════════════
// COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

export function AvailabilityBookingPage({
  slug,
  initialData,
}: AvailabilityBookingPageProps) {
  const [viewState, setViewState] = React.useState<ViewState>("select");
  const [selectedSlot, setSelectedSlot] = React.useState<TimeSlot | null>(null);
  const [userTimezone, setUserTimezone] = React.useState(() =>
    detectUserTimezone(),
  );
  const [showTimezoneSelector, setShowTimezoneSelector] = React.useState(false);

  // Form state
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [notes, setNotes] = React.useState("");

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
      const dateKey = format(zonedStart, "yyyy-MM-dd");

      if (!grouped.has(dateKey)) {
        grouped.set(dateKey, []);
      }
      grouped.get(dateKey)!.push(slot);
    }

    // Sort dates
    return new Map(
      Array.from(grouped.entries()).sort(([a], [b]) => a.localeCompare(b)),
    );
  }, [slots, userTimezone]);

  // Format time in user's timezone
  const formatSlotTime = (slot: TimeSlot): string => {
    const start = formatInTimeZone(slot.start, userTimezone, "h:mm a");
    const end = formatInTimeZone(slot.end, userTimezone, "h:mm a");
    return `${start} - ${end}`;
  };

  // Handle slot selection
  const handleSelectSlot = (slot: TimeSlot) => {
    setSelectedSlot(slot);
    setViewState("confirm");
    setError(null);
  };

  // Handle booking confirmation
  const handleConfirmBooking = async () => {
    if (!selectedSlot || !name.trim() || !email.trim()) {
      setError("Please fill in all required fields");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/calendar/availability", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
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
        throw new Error(errorData.error || "Failed to book slot");
      }

      setIsBooked(true);
      setViewState("success");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to book slot");
    } finally {
      setLoading(false);
    }
  };

  // Already booked view
  if (isBooked && viewState !== "success") {
    return (
      <div className="min-h-screen bg-white dark:bg-gray-950 flex items-center justify-center p-4">
        <div className="max-w-md w-full text-center">
          <div className="p-4 rounded-full bg-brand-500/10 w-fit mx-auto mb-6">
            <CuteCheckCircleIcon className="w-12 h-12 text-brand-500" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
            Time Already Booked
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            This availability has already been booked by someone else.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white dark:bg-gray-950">
      {/* Header */}
      <header className="border-b border-gray-200 dark:border-white/10 bg-white/90 dark:bg-gray-950/90 backdrop-blur-xl sticky top-0 z-10">
        <div className="max-w-2xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CuteCalendarIcon className="w-5 h-5 text-brand-500" />
            <span className="font-semibold">AppMeee</span>
          </div>
          <div className="relative">
            <button
              onClick={() => setShowTimezoneSelector(!showTimezoneSelector)}
              className={cn(
                "flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm",
                "border border-gray-200 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors",
              )}
            >
              <CuteGlobeIcon className="w-4 h-4 text-gray-500 dark:text-gray-400" />
              <span className="hidden sm:inline">
                {getTimezoneDisplay(userTimezone)}
              </span>
            </button>

            {/* Timezone Dropdown */}
            <AnimatePresence>
              {showTimezoneSelector && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className={cn(
                    "absolute right-0 mt-2 w-64 rounded-lg border border-gray-200 dark:border-white/10",
                    "bg-white dark:bg-gray-900 shadow-xl shadow-black/10 dark:shadow-black/30 overflow-hidden z-50",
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
                          "w-full text-left px-3 py-2 rounded-md text-sm text-gray-700 dark:text-gray-300",
                          "hover:bg-gray-100 dark:hover:bg-white/5 transition-colors",
                          userTimezone === tz.value &&
                            "bg-gray-100 dark:bg-white/10",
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
          {viewState === "select" && (
            <motion.div
              key="select"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
            >
              {/* Title */}
              <div className="text-center mb-8">
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                  {initialData.selection.meetingTitle || "Pick a Time"}
                </h1>
                <p className="text-gray-600 dark:text-gray-400">
                  Select a time slot that works for you
                </p>
              </div>

              {/* Time Slots */}
              <div className="space-y-4">
                {Array.from(slotsByDate.entries()).map(
                  ([dateKey, daySlots]) => (
                    <div
                      key={dateKey}
                      className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-gray-900/50 overflow-hidden"
                    >
                      {/* Date Header */}
                      <div className="px-4 py-3 bg-gray-50 dark:bg-white/5 border-b border-gray-200 dark:border-white/10">
                        <h3 className="font-medium text-gray-900 dark:text-white">
                          {format(parseISO(dateKey), "EEEE, MMMM d, yyyy")}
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
                                "px-4 py-3 rounded-lg text-sm font-medium text-gray-700 dark:text-gray-300",
                                "border border-gray-200 dark:border-white/10 bg-white dark:bg-transparent",
                                "hover:border-brand-500 hover:bg-brand-500/5",
                                "focus:outline-none focus:ring-2 focus:ring-brand-500/30",
                                "transition-all duration-150",
                              )}
                            >
                              <div className="flex items-center justify-center gap-2">
                                <CuteClockIcon className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                                <span>{formatSlotTime(slot)}</span>
                              </div>
                            </button>
                          ))}
                      </div>
                    </div>
                  ),
                )}
              </div>

              {/* Owner Timezone Info */}
              <p className="text-center text-xs text-gray-500 dark:text-gray-500 mt-6">
                Original times in{" "}
                {getTimezoneDisplay(initialData.selection.timezone)}
              </p>
            </motion.div>
          )}

          {/* Confirm Booking View */}
          {viewState === "confirm" && selectedSlot && (
            <motion.div
              key="confirm"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
            >
              {/* Back Button */}
              <button
                onClick={() => setViewState("select")}
                className="flex items-center gap-2 text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white mb-6"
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
                    <CuteCalendarIcon className="w-5 h-5 text-brand-500" />
                  </div>
                  <div>
                    <div className="font-medium text-gray-900 dark:text-white">
                      {format(
                        toZonedTime(selectedSlot.start, userTimezone),
                        "EEEE, MMMM d",
                      )}
                    </div>
                    <div className="text-sm text-gray-600 dark:text-gray-400">
                      {formatSlotTime(selectedSlot)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Title */}
              <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-6">
                {initialData.selection.meetingTitle || "Confirm Your Booking"}
              </h2>

              {/* Form */}
              <div className="space-y-4">
                {/* Name */}
                <div>
                  <label className="flex items-center gap-2 text-sm font-medium text-gray-900 dark:text-white mb-1.5">
                    <CuteUserIcon className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                    Your Name *
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="John Smith"
                    className={cn(
                      "w-full px-4 py-3 rounded-lg text-gray-900 dark:text-white",
                      "bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10",
                      "text-sm placeholder:text-gray-400 dark:placeholder:text-gray-500",
                      "focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500/50",
                      "transition-all",
                    )}
                  />
                </div>

                {/* Email */}
                <div>
                  <label className="flex items-center gap-2 text-sm font-medium text-gray-900 dark:text-white mb-1.5">
                    <CuteMailIcon className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                    Your Email *
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="john@example.com"
                    className={cn(
                      "w-full px-4 py-3 rounded-lg text-gray-900 dark:text-white",
                      "bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10",
                      "text-sm placeholder:text-gray-400 dark:placeholder:text-gray-500",
                      "focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500/50",
                      "transition-all",
                    )}
                  />
                </div>

                {/* Notes */}
                <div>
                  <label className="text-sm font-medium text-gray-900 dark:text-white mb-1.5 block">
                    Additional Notes (Optional)
                  </label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Anything you'd like to discuss..."
                    rows={3}
                    className={cn(
                      "w-full px-4 py-3 rounded-lg resize-none text-gray-900 dark:text-white",
                      "bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10",
                      "text-sm placeholder:text-gray-400 dark:placeholder:text-gray-500",
                      "focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500/50",
                      "transition-all",
                    )}
                  />
                </div>

                {/* Error */}
                {error && (
                  <div className="p-3 rounded-lg bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20">
                    <p className="text-sm text-red-600 dark:text-red-400">
                      {error}
                    </p>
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
                    "Confirm Booking"
                  )}
                </Button>
              </div>
            </motion.div>
          )}

          {/* Success View */}
          {viewState === "success" && selectedSlot && (
            <motion.div
              key="success"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3, ease: "easeOut" }}
              className="text-center py-12"
            >
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.1, type: "spring", stiffness: 300 }}
                className="p-4 rounded-full bg-brand-500/10 w-fit mx-auto mb-6"
              >
                <CuteCheckCircleIcon className="w-12 h-12 text-brand-500" />
              </motion.div>

              <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                You&apos;re All Set!
              </h1>
              <p className="text-gray-600 dark:text-gray-400 mb-8">
                Your meeting has been scheduled
              </p>

              {/* Booking Details */}
              <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-gray-900/50 p-6 max-w-sm mx-auto text-left">
                <div className="space-y-4">
                  <div>
                    <div className="text-xs font-medium text-gray-500 dark:text-gray-500 uppercase tracking-wide mb-1">
                      When
                    </div>
                    <div className="font-medium text-gray-900 dark:text-white">
                      {format(
                        toZonedTime(selectedSlot.start, userTimezone),
                        "EEEE, MMMM d, yyyy",
                      )}
                    </div>
                    <div className="text-sm text-gray-600 dark:text-gray-400">
                      {formatSlotTime(selectedSlot)}
                    </div>
                  </div>

                  {initialData.selection.meetingTitle && (
                    <div>
                      <div className="text-xs font-medium text-gray-500 dark:text-gray-500 uppercase tracking-wide mb-1">
                        Meeting
                      </div>
                      <div className="font-medium text-gray-900 dark:text-white">
                        {initialData.selection.meetingTitle}
                      </div>
                    </div>
                  )}

                  <div>
                    <div className="text-xs font-medium text-gray-500 dark:text-gray-500 uppercase tracking-wide mb-1">
                      Confirmation sent to
                    </div>
                    <div className="text-sm text-gray-700 dark:text-gray-300">
                      {email}
                    </div>
                  </div>
                </div>
              </div>

              <p className="text-xs text-gray-500 dark:text-gray-500 mt-8">
                A calendar invite will be sent to your email shortly
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="border-t border-gray-200 dark:border-white/10 mt-auto">
        <div className="max-w-2xl mx-auto px-4 py-6 text-center">
          <p className="text-sm text-gray-500 dark:text-gray-500">
            Powered by{" "}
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
