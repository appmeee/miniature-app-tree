"use client";

import { useState, useEffect, useCallback } from "react";
import type {
  CalendarEvent,
  CalendarInfo,
} from "@/lib/integrations/calendar/client";
import { HOOK_ERROR_CODES } from "./error-codes";

interface UseCalendarOptions {
  initialView?: "day" | "week";
  initialDate?: Date;
  autoFetch?: boolean;
}

interface CreateEventInput {
  title: string;
  description?: string;
  location?: string;
  start: Date;
  end: Date;
  allDay?: boolean;
  attendees?: string[];
  conferenceType?: "hangoutsMeet" | "none";
}

export function useCalendar(options: UseCalendarOptions = {}) {
  const {
    initialView = "day",
    initialDate = new Date(),
    autoFetch = true,
  } = options;

  const [view, setView] = useState<"day" | "week">(initialView);
  const [currentDate, setCurrentDate] = useState(initialDate);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [calendars, setCalendars] = useState<CalendarInfo[]>([]);
  const [selectedCalendarId, setSelectedCalendarId] = useState("primary");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch events for current view (with AbortController support)
  const fetchEvents = useCallback(
    async (signal?: AbortSignal) => {
      setIsLoading(true);
      setError(null);

      try {
        const params = new URLSearchParams({
          view,
          date: currentDate.toISOString(),
          calendarId: selectedCalendarId,
        });

        const response = await fetch(
          `/api/integrations/calendar/events?${params}`,
          { signal },
        );
        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.error || HOOK_ERROR_CODES.CALENDAR.FETCH_EVENTS_FAILED,
          );
        }

        // Parse dates from JSON
        const parsedEvents = data.events.map((event: CalendarEvent) => ({
          ...event,
          start: new Date(event.start),
          end: new Date(event.end),
        }));

        setEvents(parsedEvents);
      } catch (err) {
        // Ignore abort errors (component unmounted)
        if (err instanceof Error && err.name === "AbortError") return;
        const message =
          err instanceof Error
            ? err.message
            : HOOK_ERROR_CODES.CALENDAR.FETCH_EVENTS_FAILED;
        setError(message);
        console.error("Calendar fetch error:", err);
      } finally {
        setIsLoading(false);
      }
    },
    [view, currentDate, selectedCalendarId],
  );

  // Fetch user's calendars (with AbortController support)
  const fetchCalendars = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await fetch("/api/integrations/calendar/calendars", {
        signal,
      });
      const data = await response.json();

      if (!response.ok) {
        // Don't throw for expected "not connected" errors - just set error state
        const errorMsg =
          data.error || HOOK_ERROR_CODES.CALENDAR.FETCH_CALENDARS_FAILED;
        setError(errorMsg);
        setCalendars([]);
        return;
      }

      setCalendars(data.calendars);
      setError(null);

      // Set primary calendar as default
      const primary = data.calendars.find((c: CalendarInfo) => c.primary);
      if (primary) {
        setSelectedCalendarId(primary.id);
      }
    } catch (err) {
      // Ignore abort errors (component unmounted)
      if (err instanceof Error && err.name === "AbortError") return;
      // Network errors or unexpected issues
      const message =
        err instanceof Error
          ? err.message
          : HOOK_ERROR_CODES.CALENDAR.FETCH_CALENDARS_FAILED;
      setError(message);
      setCalendars([]);
    }
  }, []);

  // Create event
  const createEvent = useCallback(
    async (input: CreateEventInput) => {
      setIsLoading(true);
      setError(null);

      try {
        const response = await fetch("/api/integrations/calendar/events", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...input,
            calendarId: selectedCalendarId,
            start: input.start.toISOString(),
            end: input.end.toISOString(),
          }),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.error || HOOK_ERROR_CODES.CALENDAR.CREATE_EVENT_FAILED,
          );
        }

        // Refresh events
        await fetchEvents();

        return data.event;
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : HOOK_ERROR_CODES.CALENDAR.CREATE_EVENT_FAILED;
        setError(message);
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [selectedCalendarId, fetchEvents],
  );

  // Update event
  const updateEvent = useCallback(
    async (eventId: string, updates: Partial<CreateEventInput>) => {
      setIsLoading(true);
      setError(null);

      try {
        const response = await fetch("/api/integrations/calendar/events", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            eventId,
            calendarId: selectedCalendarId,
            ...updates,
            start: updates.start?.toISOString(),
            end: updates.end?.toISOString(),
          }),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.error || HOOK_ERROR_CODES.CALENDAR.UPDATE_EVENT_FAILED,
          );
        }

        // Refresh events
        await fetchEvents();

        return data.event;
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : HOOK_ERROR_CODES.CALENDAR.UPDATE_EVENT_FAILED;
        setError(message);
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [selectedCalendarId, fetchEvents],
  );

  // Delete event
  const deleteEvent = useCallback(
    async (eventId: string) => {
      setIsLoading(true);
      setError(null);

      try {
        const params = new URLSearchParams({
          eventId,
          calendarId: selectedCalendarId,
        });

        const response = await fetch(
          `/api/integrations/calendar/events?${params}`,
          {
            method: "DELETE",
          },
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.error || HOOK_ERROR_CODES.CALENDAR.DELETE_EVENT_FAILED,
          );
        }

        // Refresh events
        await fetchEvents();
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : HOOK_ERROR_CODES.CALENDAR.DELETE_EVENT_FAILED;
        setError(message);
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [selectedCalendarId, fetchEvents],
  );

  // Navigation
  const goToToday = useCallback(() => {
    setCurrentDate(new Date());
  }, []);

  const goToPrevious = useCallback(() => {
    const newDate = new Date(currentDate);
    if (view === "day") {
      newDate.setDate(newDate.getDate() - 1);
    } else {
      newDate.setDate(newDate.getDate() - 7);
    }
    setCurrentDate(newDate);
  }, [currentDate, view]);

  const goToNext = useCallback(() => {
    const newDate = new Date(currentDate);
    if (view === "day") {
      newDate.setDate(newDate.getDate() + 1);
    } else {
      newDate.setDate(newDate.getDate() + 7);
    }
    setCurrentDate(newDate);
  }, [currentDate, view]);

  const goToDate = useCallback((date: Date) => {
    setCurrentDate(date);
  }, []);

  // Auto-fetch calendars on mount with cleanup
  useEffect(() => {
    if (!autoFetch) return;
    const controller = new AbortController();
    fetchCalendars(controller.signal);
    return () => controller.abort();
  }, [autoFetch, fetchCalendars]);

  // Auto-fetch events when calendars change with cleanup
  useEffect(() => {
    if (!autoFetch || calendars.length === 0) return;
    const controller = new AbortController();
    fetchEvents(controller.signal);
    return () => controller.abort();
  }, [autoFetch, calendars.length, fetchEvents]);

  return {
    // State
    view,
    currentDate,
    events,
    calendars,
    selectedCalendarId,
    isLoading,
    error,

    // Setters
    setView,
    setSelectedCalendarId,

    // Actions
    fetchEvents,
    fetchCalendars,
    createEvent,
    updateEvent,
    deleteEvent,

    // Navigation
    goToToday,
    goToPrevious,
    goToNext,
    goToDate,
  };
}
