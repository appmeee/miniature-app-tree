"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  CuteCalendarIcon,
  CuteClockIcon,
  CuteMapPinIcon,
  CuteUsersIcon,
  CuteVideoIcon,
  CuteXIcon,
  CuteLoaderIcon,
  CutePlusIcon,
  CuteSparklesIcon,
} from "@/components/icons/cute-icons";
import { format, addHours, setMinutes, setHours } from "date-fns";
import { toast } from "sonner";
import { useCalendar } from "@/hooks/use-calendar";

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

interface CreateEventModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialData?: {
    title?: string;
    description?: string;
    attendees?: string[];
    suggestedTime?: Date;
  };
  onEventCreated?: () => void;
}

// ═══════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════

function roundToNext30Minutes(date: Date): Date {
  const minutes = date.getMinutes();
  const roundedMinutes = minutes < 30 ? 30 : 0;
  const roundedDate = setMinutes(date, roundedMinutes);
  if (roundedMinutes === 0) {
    return addHours(roundedDate, 1);
  }
  return roundedDate;
}

function parseTime(timeStr: string): { hours: number; minutes: number } | null {
  const match = timeStr.match(/^(\d{1,2}):?(\d{2})?\s*(am|pm)?$/i);
  if (!match) return null;

  let hours = parseInt(match[1], 10);
  const minutes = match[2] ? parseInt(match[2], 10) : 0;
  const meridiem = match[3]?.toLowerCase();

  if (meridiem === "pm" && hours < 12) hours += 12;
  if (meridiem === "am" && hours === 12) hours = 0;

  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;

  return { hours, minutes };
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

export function CreateEventModal({
  isOpen,
  onClose,
  initialData,
  onEventCreated,
}: CreateEventModalProps) {
  const { createEvent, isLoading } = useCalendar({ autoFetch: false });

  // Form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [startDate, setStartDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [attendeesInput, setAttendeesInput] = useState("");
  const [attendees, setAttendees] = useState<string[]>([]);
  const [addMeetLink, setAddMeetLink] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Initialize form when modal opens or initialData changes
  useEffect(() => {
    if (isOpen) {
      const defaultStart =
        initialData?.suggestedTime || roundToNext30Minutes(new Date());
      const defaultEnd = addHours(defaultStart, 1);

      setTitle(initialData?.title || "");
      setDescription(initialData?.description || "");
      setLocation("");
      setStartDate(format(defaultStart, "yyyy-MM-dd"));
      setStartTime(format(defaultStart, "HH:mm"));
      setEndTime(format(defaultEnd, "HH:mm"));
      setAttendees(initialData?.attendees || []);
      setAttendeesInput("");
      setAddMeetLink(false);
    }
  }, [isOpen, initialData]);

  const handleAddAttendee = () => {
    const email = attendeesInput.trim().toLowerCase();
    if (email && email.includes("@") && !attendees.includes(email)) {
      setAttendees([...attendees, email]);
      setAttendeesInput("");
    }
  };

  const handleRemoveAttendee = (email: string) => {
    setAttendees(attendees.filter((a) => a !== email));
  };

  // Combine loading states
  const formDisabled = isLoading || isSubmitting;

  const handleSubmit = async () => {
    console.log("[CreateEvent] handleSubmit called", {
      title,
      startDate,
      startTime,
      endTime,
    });

    if (!title.trim()) {
      toast.error("Please enter an event title");
      return;
    }

    const startDateTime = new Date(`${startDate}T${startTime}`);
    let endDateTime = new Date(`${startDate}T${endTime}`);

    // Handle crossing midnight - if end time appears before start time, add a day
    if (endDateTime <= startDateTime) {
      endDateTime = new Date(endDateTime.getTime() + 24 * 60 * 60 * 1000);
    }

    console.log("[CreateEvent] Parsed dates", { startDateTime, endDateTime });

    if (isNaN(startDateTime.getTime()) || isNaN(endDateTime.getTime())) {
      toast.error("Invalid date or time");
      return;
    }

    setIsSubmitting(true);
    console.log("[CreateEvent] Calling createEvent API...");

    try {
      const result = await createEvent({
        title: title.trim(),
        description: description.trim() || undefined,
        location: location.trim() || undefined,
        start: startDateTime,
        end: endDateTime,
        attendees: attendees.length > 0 ? attendees : undefined,
        conferenceType: addMeetLink ? "hangoutsMeet" : "none",
      });

      console.log("[CreateEvent] Success:", result);

      toast.success("Event created", {
        description: `${title} on ${format(startDateTime, "MMM d")} at ${format(startDateTime, "h:mm a")}`,
      });

      onEventCreated?.();
      onClose();
    } catch (error) {
      console.error("[CreateEvent] Failed:", error);
      toast.error("Failed to create event");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[500px] p-0 gap-0 bg-background/95 backdrop-blur-xl border-border/50">
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-border/30">
          <DialogTitle className="flex items-center gap-2 text-lg">
            <CuteCalendarIcon className="h-5 w-5 text-brand-500" />
            Create Event
            {initialData?.title && (
              <span className="flex items-center gap-1 text-xs font-normal text-purple-400 bg-purple-500/10 px-2 py-0.5 rounded-full">
                <CuteSparklesIcon className="h-3 w-3" />
                AI Suggested
              </span>
            )}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Create a new calendar event with title, date, time, and optional
            location.
          </DialogDescription>
        </DialogHeader>

        <div className="px-6 py-4 space-y-4 max-h-[60vh] overflow-y-auto">
          {/* Title */}
          <div>
            <Input
              placeholder="Event title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="text-base font-medium h-12 bg-transparent border-border/30 focus:border-brand-500/50"
              autoFocus
            />
          </div>

          {/* Date & Time */}
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-1">
              <label className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-1.5 flex items-center gap-1">
                <CuteCalendarIcon className="h-3 w-3" />
                Date
              </label>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                disabled={formDisabled}
                className="bg-transparent border-border/30 focus:border-brand-500/50"
              />
            </div>
            <div>
              <label className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-1.5 flex items-center gap-1">
                <CuteClockIcon className="h-3 w-3" />
                Start
              </label>
              <Input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                disabled={formDisabled}
                className="bg-transparent border-border/30 focus:border-brand-500/50"
              />
            </div>
            <div>
              <label className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-1.5 flex items-center gap-1">
                <CuteClockIcon className="h-3 w-3" />
                End
              </label>
              <Input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                disabled={formDisabled}
                className="bg-transparent border-border/30 focus:border-brand-500/50"
              />
            </div>
          </div>

          {/* Quick Time Shortcuts */}
          <div className="flex flex-wrap gap-2">
            {["30m", "1h", "2h"].map((duration) => {
              const durationMinutes =
                duration === "30m" ? 30 : duration === "1h" ? 60 : 120;
              return (
                <button
                  key={duration}
                  type="button"
                  onClick={() => {
                    if (startTime) {
                      const parsed = parseTime(startTime);
                      if (parsed) {
                        const endDate = setMinutes(
                          setHours(new Date(), parsed.hours),
                          parsed.minutes + durationMinutes,
                        );
                        setEndTime(format(endDate, "HH:mm"));
                      }
                    }
                  }}
                  disabled={formDisabled || !startTime}
                  className="px-2 py-1 text-xs rounded-md bg-muted/30 hover:bg-muted/50 text-muted-foreground disabled:opacity-50 transition-colors"
                >
                  {duration}
                </button>
              );
            })}
            <span className="text-[10px] text-muted-foreground/60 self-center ml-1">
              duration
            </span>
          </div>

          {/* Location */}
          <div>
            <label className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-1.5 flex items-center gap-1">
              <CuteMapPinIcon className="h-3 w-3" />
              Location
            </label>
            <Input
              placeholder="Add location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="bg-transparent border-border/30 focus:border-brand-500/50"
            />
          </div>

          {/* Video Conference */}
          <div>
            <button
              type="button"
              onClick={() => setAddMeetLink(!addMeetLink)}
              className={cn(
                "flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors w-full",
                addMeetLink
                  ? "bg-brand-500/20 text-brand-300 border border-brand-500/30"
                  : "bg-muted/30 text-muted-foreground hover:bg-muted/50 border border-transparent",
              )}
            >
              <CuteVideoIcon className="h-4 w-4" />
              <span>Add Google Meet</span>
              {addMeetLink && (
                <span className="ml-auto text-xs opacity-60">Enabled</span>
              )}
            </button>
          </div>

          {/* Attendees */}
          <div>
            <label className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-1.5 flex items-center gap-1">
              <CuteUsersIcon className="h-3 w-3" />
              Attendees
            </label>
            <div className="flex gap-2">
              <Input
                placeholder="Add email address"
                value={attendeesInput}
                onChange={(e) => setAttendeesInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddAttendee();
                  }
                }}
                className="bg-transparent border-border/30 focus:border-brand-500/50"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={handleAddAttendee}
                disabled={!attendeesInput.includes("@")}
              >
                <CutePlusIcon className="h-4 w-4" />
              </Button>
            </div>

            {/* Attendee chips */}
            {attendees.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2">
                <AnimatePresence mode="popLayout">
                  {attendees.map((email) => (
                    <motion.div
                      key={email}
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                      className="flex items-center gap-1 px-2 py-1 bg-muted/50 rounded-md text-xs"
                    >
                      <span className="truncate max-w-[150px]">{email}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveAttendee(email)}
                        className="text-muted-foreground hover:text-foreground"
                      >
                        <CuteXIcon className="h-3 w-3" />
                      </button>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )}
          </div>

          {/* Description */}
          <div>
            <label className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-1.5 block">
              Description
            </label>
            <Textarea
              placeholder="Add description or notes"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="bg-transparent border-border/30 focus:border-brand-500/50 resize-none"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-border/30 flex items-center justify-between">
          <Button variant="ghost" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!title.trim() || isSubmitting}
            className="bg-brand-500 hover:bg-brand-600 text-white gap-2"
          >
            {isSubmitting ? (
              <>
                <CuteLoaderIcon className="h-4 w-4 animate-spin" />
                Creating...
              </>
            ) : (
              <>
                <CuteCalendarIcon className="h-4 w-4" />
                Create Event
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
