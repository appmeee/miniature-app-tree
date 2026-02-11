"use client";

/**
 * Meeting Action Component
 *
 * Displays a banner when a meeting is detected in a message,
 * allowing users to create a calendar event with one click.
 *
 * Features:
 * - Shows meeting details (time, duration, attendees)
 * - One-click calendar event creation
 * - Conflict detection with existing events
 * - Video conference option (Google Meet)
 * - Edit before creating
 */

import { useState, useCallback } from "react";
import { format, formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/lib/i18n";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import type { DetectedMeeting } from "@/lib/agent/capabilities/meeting-detector";
import {
  CuteCalendarIcon,
  CuteClockIcon,
  CuteCheckIcon,
  CuteXIcon,
  CuteVideoIcon,
  CuteUserIcon,
  CuteMapPinIcon,
  CuteLoaderIcon,
} from "@/components/icons/cute-icons";

interface MeetingActionProps {
  meeting: DetectedMeeting;
  onDismiss?: () => void;
  onEventCreated?: (eventId: string) => void;
  className?: string;
}

export function MeetingAction({
  meeting,
  onDismiss,
  onEventCreated,
  className,
}: MeetingActionProps) {
  const { t } = useTranslation();
  const [isCreating, setIsCreating] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [eventCreated, setEventCreated] = useState(false);

  // Edit form state
  const [editTitle, setEditTitle] = useState(
    meeting.title || `Meeting with ${meeting.senderName}`,
  );
  const [editDateTime, setEditDateTime] = useState(
    meeting.proposedDateTime?.parsed
      ? format(meeting.proposedDateTime.parsed, "yyyy-MM-dd'T'HH:mm")
      : "",
  );
  const [editDuration, setEditDuration] = useState(
    meeting.duration?.minutes || 30,
  );
  const [editLocation, setEditLocation] = useState(meeting.location || "");
  const [addVideoConference, setAddVideoConference] = useState(
    meeting.isVirtual ?? true,
  );

  const createCalendarEvent = useCallback(
    async (useEdited: boolean = false) => {
      if (!meeting.proposedDateTime?.parsed && !useEdited) {
        toast.error(t("conversation.calendar.noDateTime"));
        setShowEditDialog(true);
        return;
      }

      setIsCreating(true);

      try {
        const startDate = useEdited
          ? new Date(editDateTime)
          : meeting.proposedDateTime!.parsed!;

        const duration = useEdited
          ? editDuration
          : meeting.duration?.minutes || 30;
        const endDate = new Date(startDate.getTime() + duration * 60 * 1000);

        // Build description
        const descriptionParts = [
          `Meeting requested by ${meeting.senderName}`,
          "",
          "Original message:",
          `"${meeting.originalMessage}"`,
          "",
          `Platform: ${meeting.platform}`,
        ];

        const response = await fetch("/api/calendar/create-event", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: useEdited
              ? editTitle
              : meeting.title || `Meeting with ${meeting.senderName}`,
            description: descriptionParts.join("\n"),
            start: startDate.toISOString(),
            end: endDate.toISOString(),
            location: useEdited
              ? editLocation
              : meeting.isVirtual
                ? meeting.meetingLink
                : meeting.location,
            attendees: meeting.attendees.filter((a) => a && a.includes("@")),
            addVideoConference: useEdited
              ? addVideoConference
              : (meeting.isVirtual ?? true),
            messageId: meeting.messageId,
            conversationId: meeting.conversationId,
            platform: meeting.platform,
          }),
        });

        if (!response.ok) {
          const error = await response.json();
          if (error.code === "CALENDAR_NOT_CONNECTED") {
            toast.error(t("conversation.calendar.notConnected"), {
              description: t("conversation.calendar.connectDescription"),
              action: {
                label: t("conversation.calendar.connect"),
                onClick: () => window.open("/settings/integrations", "_blank"),
              },
            });
            return;
          }
          throw new Error(error.error || "Failed to create event");
        }

        const data = await response.json();

        setEventCreated(true);
        setShowEditDialog(false);

        toast.success(t("conversation.calendar.eventCreated"), {
          description: t("conversation.calendar.eventAddedToCalendar", {
            title: data.event.title,
          }),
          action: data.event.htmlLink
            ? {
                label: t("conversation.calendar.view"),
                onClick: () => window.open(data.event.htmlLink, "_blank"),
              }
            : undefined,
        });

        onEventCreated?.(data.event.id);
      } catch (error) {
        console.error("[MeetingAction] Create event error:", error);
        toast.error(
          error instanceof Error
            ? error.message
            : t("conversation.calendar.createFailed"),
        );
      } finally {
        setIsCreating(false);
      }
    },
    [
      meeting,
      editTitle,
      editDateTime,
      editDuration,
      editLocation,
      addVideoConference,
      onEventCreated,
      t,
    ],
  );

  // Don't show if event already created
  if (eventCreated) {
    return (
      <div
        className={cn(
          "flex items-center gap-2 px-3 py-2 rounded-lg",
          "bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800",
          className,
        )}
      >
        <CuteCheckIcon className="h-4 w-4 text-green-600 dark:text-green-400" />
        <span className="text-sm text-green-700 dark:text-green-300">
          {t("conversation.meeting.eventCreated")}
        </span>
      </div>
    );
  }

  // Format display time
  const displayTime = meeting.proposedDateTime?.parsed
    ? format(meeting.proposedDateTime.parsed, "EEE, MMM d · h:mm a")
    : meeting.proposedDateTime?.value ||
      t("conversation.meeting.timeNotDetected");

  const timeFromNow = meeting.proposedDateTime?.parsed
    ? formatDistanceToNow(meeting.proposedDateTime.parsed, { addSuffix: true })
    : null;

  return (
    <>
      <div
        className={cn(
          "flex flex-col gap-2 px-4 py-3 rounded-xl",
          "bg-gradient-to-r from-brand-50 to-cyan-50 dark:from-brand-950/40 dark:to-cyan-950/40",
          "border border-brand-200 dark:border-brand-800",
          className,
        )}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-brand-100 dark:bg-brand-950/50">
              <CuteCalendarIcon className="h-4 w-4 text-brand-600 dark:text-brand-400" />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-900 dark:text-white">
                {t("conversation.meeting.detected")}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {t("conversation.meeting.confidence", {
                  percent: Math.round(meeting.confidence * 100),
                })}
              </p>
            </div>
          </div>
          {onDismiss && (
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 -mr-1"
              onClick={onDismiss}
            >
              <CuteXIcon className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>

        {/* Meeting details */}
        <div className="space-y-1.5 pl-1">
          {/* Title */}
          <p className="text-sm font-medium text-gray-800 dark:text-gray-200">
            {meeting.title || `Meeting with ${meeting.senderName}`}
          </p>

          {/* Time */}
          <div className="flex items-center gap-1.5 text-sm text-gray-600 dark:text-gray-400">
            <CuteClockIcon className="h-3.5 w-3.5" />
            <span>{displayTime}</span>
            {timeFromNow && (
              <span className="text-xs text-gray-400 dark:text-gray-500">
                ({timeFromNow})
              </span>
            )}
          </div>

          {/* Duration */}
          {meeting.duration && (
            <div className="flex items-center gap-1.5 text-sm text-gray-600 dark:text-gray-400">
              <span className="w-3.5" /> {/* Spacer for alignment */}
              <span>{meeting.duration.display}</span>
            </div>
          )}

          {/* Location */}
          {(meeting.location || meeting.meetingLink) && (
            <div className="flex items-center gap-1.5 text-sm text-gray-600 dark:text-gray-400">
              {meeting.isVirtual ? (
                <CuteVideoIcon className="h-3.5 w-3.5" />
              ) : (
                <CuteMapPinIcon className="h-3.5 w-3.5" />
              )}
              <span className="truncate">
                {meeting.location || meeting.meetingLink}
              </span>
            </div>
          )}

          {/* Attendees */}
          {meeting.attendees.length > 0 && (
            <div className="flex items-center gap-1.5 text-sm text-gray-600 dark:text-gray-400">
              <CuteUserIcon className="h-3.5 w-3.5" />
              <span>
                {meeting.attendees.length === 1
                  ? t("conversation.meeting.attendee", { count: 1 })
                  : t("conversation.meeting.attendeesPlural", {
                      count: meeting.attendees.length,
                    })}
              </span>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-2 pt-1">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowEditDialog(true)}
            disabled={isCreating}
          >
            {t("conversation.meeting.edit")}
          </Button>
          <Button
            size="sm"
            className="bg-brand-600 hover:bg-brand-700 text-white"
            onClick={() => createCalendarEvent(false)}
            disabled={isCreating}
          >
            {isCreating ? (
              <>
                <CuteLoaderIcon className="h-4 w-4 mr-1.5 animate-spin" />
                {t("conversation.meeting.creating")}
              </>
            ) : (
              <>
                <CuteCalendarIcon className="h-4 w-4 mr-1.5" />
                {t("conversation.meeting.addToCalendar")}
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Edit Dialog */}
      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>{t("conversation.meeting.editTitle")}</DialogTitle>
            <DialogDescription>
              {t("conversation.meeting.editDescription")}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            {/* Title */}
            <div className="grid gap-2">
              <Label htmlFor="title">{t("conversation.meeting.title")}</Label>
              <Input
                id="title"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                placeholder={t("conversation.meeting.titlePlaceholder")}
              />
            </div>

            {/* Date & Time */}
            <div className="grid gap-2">
              <Label htmlFor="datetime">
                {t("conversation.meeting.dateTime")}
              </Label>
              <Input
                id="datetime"
                type="datetime-local"
                value={editDateTime}
                onChange={(e) => setEditDateTime(e.target.value)}
              />
            </div>

            {/* Duration */}
            <div className="grid gap-2">
              <Label htmlFor="duration">
                {t("conversation.meeting.duration")}
              </Label>
              <Input
                id="duration"
                type="number"
                value={editDuration}
                onChange={(e) =>
                  setEditDuration(parseInt(e.target.value) || 30)
                }
                min={15}
                max={480}
                step={15}
              />
            </div>

            {/* Location */}
            <div className="grid gap-2">
              <Label htmlFor="location">
                {t("conversation.meeting.location")}
              </Label>
              <Input
                id="location"
                value={editLocation}
                onChange={(e) => setEditLocation(e.target.value)}
                placeholder={t("conversation.meeting.locationPlaceholder")}
              />
            </div>

            {/* Video Conference */}
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="video">
                  {t("conversation.meeting.addGoogleMeet")}
                </Label>
                <p className="text-xs text-muted-foreground">
                  {t("conversation.meeting.addGoogleMeetDescription")}
                </p>
              </div>
              <Switch
                id="video"
                checked={addVideoConference}
                onCheckedChange={setAddVideoConference}
              />
            </div>

            {/* Attendees display */}
            {meeting.attendees.length > 0 && (
              <div className="grid gap-2">
                <Label>{t("conversation.meeting.attendees")}</Label>
                <div className="flex flex-wrap gap-1">
                  {meeting.attendees.map((attendee, i) => (
                    <span
                      key={i}
                      className="px-2 py-0.5 text-xs rounded-full bg-muted"
                    >
                      {attendee}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowEditDialog(false)}
              disabled={isCreating}
            >
              {t("common.cancel")}
            </Button>
            <Button
              onClick={() => createCalendarEvent(true)}
              disabled={isCreating || !editDateTime}
            >
              {isCreating ? (
                <>
                  <CuteLoaderIcon className="h-4 w-4 mr-1.5 animate-spin" />
                  {t("conversation.meeting.creating")}
                </>
              ) : (
                t("conversation.meeting.createEvent")
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/**
 * Compact inline meeting indicator
 * Shows a small badge that can be clicked to expand
 */
interface MeetingIndicatorProps {
  meeting: DetectedMeeting;
  onClick?: () => void;
  className?: string;
}

export function MeetingIndicator({
  meeting,
  onClick,
  className,
}: MeetingIndicatorProps) {
  const displayTime = meeting.proposedDateTime?.parsed
    ? format(meeting.proposedDateTime.parsed, "EEE h:mm a")
    : meeting.proposedDateTime?.value || "Meeting";

  return (
    <button
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 px-2 py-1 rounded-full",
        "bg-brand-100 dark:bg-brand-950/50",
        "text-brand-700 dark:text-brand-300",
        "text-xs font-medium",
        "hover:bg-brand-200 dark:hover:bg-brand-950/70",
        "transition-colors",
        className,
      )}
    >
      <CuteCalendarIcon className="h-3 w-3" />
      <span>{displayTime}</span>
    </button>
  );
}
