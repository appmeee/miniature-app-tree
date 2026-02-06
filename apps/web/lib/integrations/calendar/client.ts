import { google, calendar_v3 } from "googleapis";
import { prisma } from "@/lib/db/prisma";
import { decryptCredentials } from "@/lib/security/encryption";
import { ChannelType } from "@prisma/client";

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

export interface CalendarEvent {
  id: string;
  calendarId: string;
  title: string;
  description?: string;
  location?: string;
  start: Date;
  end: Date;
  allDay: boolean;
  status: "confirmed" | "tentative" | "cancelled";
  organizer?: {
    email: string;
    displayName?: string;
    self?: boolean;
  };
  attendees?: Array<{
    email: string;
    displayName?: string;
    responseStatus: "needsAction" | "declined" | "tentative" | "accepted";
    self?: boolean;
  }>;
  hangoutLink?: string;
  conferenceData?: {
    type: "hangoutsMeet" | "addOn";
    uri?: string;
  };
  recurrence?: string[];
  recurringEventId?: string;
  color?: string;
  visibility?: "default" | "public" | "private" | "confidential";
  htmlLink?: string;
}

export interface CalendarInfo {
  id: string;
  summary: string;
  description?: string;
  primary?: boolean;
  backgroundColor?: string;
  foregroundColor?: string;
  accessRole: "freeBusyReader" | "reader" | "writer" | "owner";
  selected?: boolean;
}

export interface CreateEventInput {
  calendarId?: string;
  title: string;
  description?: string;
  location?: string;
  start: Date;
  end: Date;
  allDay?: boolean;
  attendees?: string[];
  conferenceType?: "hangoutsMeet" | "none";
  recurrence?: string[];
  reminders?: {
    useDefault?: boolean;
    overrides?: Array<{ method: "email" | "popup"; minutes: number }>;
  };
}

export interface UpdateEventInput extends Partial<CreateEventInput> {
  eventId: string;
  calendarId?: string;
}

// ═══════════════════════════════════════════════════════════════════════════
// CALENDAR CLIENT
// ═══════════════════════════════════════════════════════════════════════════

// Calendar OAuth configuration (shares credentials with Gmail)
const CALENDAR_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const CALENDAR_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;

type OAuth2ClientType = InstanceType<typeof google.auth.OAuth2>;

export class CalendarClient {
  private oauth2Client: OAuth2ClientType;
  private calendar: calendar_v3.Calendar | null = null;
  private userId: string;

  constructor(userId: string) {
    this.userId = userId;

    if (!CALENDAR_CLIENT_ID || !CALENDAR_CLIENT_SECRET) {
      throw new Error("Google OAuth credentials not configured");
    }

    this.oauth2Client = new google.auth.OAuth2(
      CALENDAR_CLIENT_ID,
      CALENDAR_CLIENT_SECRET,
    );
  }

  async initialize(): Promise<void> {
    // Get stored tokens from Gmail channel (calendar uses same OAuth)
    const channel = await prisma.channel.findFirst({
      where: {
        userId: this.userId,
        type: ChannelType.GMAIL,
        isActive: true,
      },
    });

    if (!channel || !channel.credentials) {
      throw new Error(
        "Gmail/Calendar not connected. Please connect Gmail first.",
      );
    }

    // Decrypt stored tokens
    const tokens = await decryptCredentials(channel.credentials as string);
    this.oauth2Client.setCredentials(tokens);

    // Initialize Calendar API
    this.calendar = google.calendar({ version: "v3", auth: this.oauth2Client });
  }

  private getCalendar(): calendar_v3.Calendar {
    if (!this.calendar) {
      throw new Error(
        "Calendar client not initialized. Call initialize() first.",
      );
    }
    return this.calendar;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // CALENDAR LIST OPERATIONS
  // ═══════════════════════════════════════════════════════════════════════════

  async listCalendars(): Promise<CalendarInfo[]> {
    await this.initialize();
    const calendar = this.getCalendar();

    const response = await calendar.calendarList.list();
    const items = response.data.items || [];

    return items.map((cal) => ({
      id: cal.id || "",
      summary: cal.summary || "Untitled Calendar",
      description: cal.description || undefined,
      primary: cal.primary || false,
      backgroundColor: cal.backgroundColor || undefined,
      foregroundColor: cal.foregroundColor || undefined,
      accessRole: (cal.accessRole as CalendarInfo["accessRole"]) || "reader",
      selected: cal.selected || false,
    }));
  }

  async getPrimaryCalendarId(): Promise<string> {
    const calendars = await this.listCalendars();
    const primary = calendars.find((c) => c.primary);
    return primary?.id || "primary";
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // EVENT OPERATIONS
  // ═══════════════════════════════════════════════════════════════════════════

  async listEvents(
    calendarId: string = "primary",
    options: {
      timeMin?: Date;
      timeMax?: Date;
      maxResults?: number;
      singleEvents?: boolean;
      orderBy?: "startTime" | "updated";
      q?: string;
    } = {},
  ): Promise<CalendarEvent[]> {
    await this.initialize();
    const calendar = this.getCalendar();

    const {
      timeMin = new Date(),
      timeMax,
      maxResults = 250,
      singleEvents = true,
      orderBy = "startTime",
      q,
    } = options;

    const response = await calendar.events.list({
      calendarId,
      timeMin: timeMin.toISOString(),
      timeMax: timeMax?.toISOString(),
      maxResults,
      singleEvents,
      orderBy,
      q,
    });

    const events = response.data.items || [];
    return events.map(this.mapEventToCalendarEvent);
  }

  async getEventsForDay(
    date: Date,
    calendarIds?: string[],
  ): Promise<CalendarEvent[]> {
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);

    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    const calendarsToFetch = calendarIds || ["primary"];
    const allEvents: CalendarEvent[] = [];

    for (const calendarId of calendarsToFetch) {
      try {
        const events = await this.listEvents(calendarId, {
          timeMin: startOfDay,
          timeMax: endOfDay,
        });
        allEvents.push(...events);
      } catch (error) {
        console.error(
          "Error fetching events from calendar:",
          calendarId,
          error,
        );
      }
    }

    // Sort by start time
    return allEvents.sort((a, b) => a.start.getTime() - b.start.getTime());
  }

  async getEventsForWeek(
    startDate: Date,
    calendarIds?: string[],
  ): Promise<CalendarEvent[]> {
    const startOfWeek = new Date(startDate);
    startOfWeek.setHours(0, 0, 0, 0);

    const endOfWeek = new Date(startDate);
    endOfWeek.setDate(endOfWeek.getDate() + 7);
    endOfWeek.setHours(23, 59, 59, 999);

    const calendarsToFetch = calendarIds || ["primary"];
    const allEvents: CalendarEvent[] = [];

    for (const calendarId of calendarsToFetch) {
      try {
        const events = await this.listEvents(calendarId, {
          timeMin: startOfWeek,
          timeMax: endOfWeek,
        });
        allEvents.push(...events);
      } catch (error) {
        console.error(
          "Error fetching events from calendar:",
          calendarId,
          error,
        );
      }
    }

    return allEvents.sort((a, b) => a.start.getTime() - b.start.getTime());
  }

  async getEvent(calendarId: string, eventId: string): Promise<CalendarEvent> {
    await this.initialize();
    const calendar = this.getCalendar();

    const response = await calendar.events.get({
      calendarId,
      eventId,
    });

    return this.mapEventToCalendarEvent(response.data);
  }

  async createEvent(input: CreateEventInput): Promise<CalendarEvent> {
    await this.initialize();
    const calendar = this.getCalendar();

    const calendarId = input.calendarId || "primary";

    const eventResource: calendar_v3.Schema$Event = {
      summary: input.title,
      description: input.description,
      location: input.location,
      start: input.allDay
        ? { date: input.start.toISOString().split("T")[0] }
        : { dateTime: input.start.toISOString() },
      end: input.allDay
        ? { date: input.end.toISOString().split("T")[0] }
        : { dateTime: input.end.toISOString() },
      attendees: input.attendees?.map((email) => ({ email })),
      recurrence: input.recurrence,
      reminders: input.reminders,
    };

    // Add conference data if requested
    if (input.conferenceType === "hangoutsMeet") {
      eventResource.conferenceData = {
        createRequest: {
          requestId: `meet-${Date.now()}`,
          conferenceSolutionKey: { type: "hangoutsMeet" },
        },
      };
    }

    const response = await calendar.events.insert({
      calendarId,
      requestBody: eventResource,
      conferenceDataVersion: input.conferenceType === "hangoutsMeet" ? 1 : 0,
      sendUpdates: input.attendees?.length ? "all" : "none",
    });

    return this.mapEventToCalendarEvent(response.data);
  }

  async updateEvent(input: UpdateEventInput): Promise<CalendarEvent> {
    await this.initialize();
    const calendar = this.getCalendar();

    const calendarId = input.calendarId || "primary";

    // Get existing event first
    const existing = await this.getEvent(calendarId, input.eventId);

    const eventResource: calendar_v3.Schema$Event = {
      summary: input.title ?? existing.title,
      description: input.description ?? existing.description,
      location: input.location ?? existing.location,
    };

    if (input.start) {
      eventResource.start = input.allDay
        ? { date: input.start.toISOString().split("T")[0] }
        : { dateTime: input.start.toISOString() };
    }

    if (input.end) {
      eventResource.end = input.allDay
        ? { date: input.end.toISOString().split("T")[0] }
        : { dateTime: input.end.toISOString() };
    }

    if (input.attendees) {
      eventResource.attendees = input.attendees.map((email) => ({ email }));
    }

    const response = await calendar.events.patch({
      calendarId,
      eventId: input.eventId,
      requestBody: eventResource,
      sendUpdates: "all",
    });

    return this.mapEventToCalendarEvent(response.data);
  }

  async deleteEvent(
    calendarId: string,
    eventId: string,
    sendUpdates: "all" | "externalOnly" | "none" = "all",
  ): Promise<void> {
    await this.initialize();
    const calendar = this.getCalendar();

    await calendar.events.delete({
      calendarId,
      eventId,
      sendUpdates,
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // AVAILABILITY & FREE/BUSY
  // ═══════════════════════════════════════════════════════════════════════════

  async getFreeBusy(
    timeMin: Date,
    timeMax: Date,
    calendarIds: string[] = ["primary"],
  ): Promise<Map<string, Array<{ start: Date; end: Date }>>> {
    await this.initialize();
    const calendar = this.getCalendar();

    const response = await calendar.freebusy.query({
      requestBody: {
        timeMin: timeMin.toISOString(),
        timeMax: timeMax.toISOString(),
        items: calendarIds.map((id) => ({ id })),
      },
    });

    const result = new Map<string, Array<{ start: Date; end: Date }>>();

    if (response.data.calendars) {
      for (const [calId, calData] of Object.entries(response.data.calendars)) {
        const busy = (calData.busy || []).map((slot) => ({
          start: new Date(slot.start || ""),
          end: new Date(slot.end || ""),
        }));
        result.set(calId, busy);
      }
    }

    return result;
  }

  async findAvailableSlots(
    duration: number, // in minutes
    timeMin: Date,
    timeMax: Date,
    calendarIds: string[] = ["primary"],
    workingHours: { start: number; end: number } = { start: 9, end: 17 },
  ): Promise<Array<{ start: Date; end: Date }>> {
    const freeBusy = await this.getFreeBusy(timeMin, timeMax, calendarIds);

    // Merge all busy periods
    const allBusy: Array<{ start: Date; end: Date }> = [];
    for (const busy of freeBusy.values()) {
      allBusy.push(...busy);
    }

    // Sort by start time
    allBusy.sort((a, b) => a.start.getTime() - b.start.getTime());

    // Find available slots
    const slots: Array<{ start: Date; end: Date }> = [];
    const durationMs = duration * 60 * 1000;

    const current = new Date(timeMin);
    current.setMinutes(0, 0, 0);

    while (current < timeMax) {
      const hour = current.getHours();

      // Skip non-working hours
      if (hour < workingHours.start) {
        current.setHours(workingHours.start, 0, 0, 0);
        continue;
      }
      if (hour >= workingHours.end) {
        current.setDate(current.getDate() + 1);
        current.setHours(workingHours.start, 0, 0, 0);
        continue;
      }

      const slotEnd = new Date(current.getTime() + durationMs);

      // Check if this slot overlaps with any busy period
      const isAvailable = !allBusy.some(
        (busy) => current < busy.end && slotEnd > busy.start,
      );

      if (isAvailable && slotEnd.getHours() <= workingHours.end) {
        slots.push({ start: new Date(current), end: slotEnd });
      }

      // Move to next 30-minute slot
      current.setMinutes(current.getMinutes() + 30);
    }

    return slots.slice(0, 10); // Return top 10 slots
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // HELPERS
  // ═══════════════════════════════════════════════════════════════════════════

  private mapEventToCalendarEvent(
    event: calendar_v3.Schema$Event,
  ): CalendarEvent {
    const isAllDay = !event.start?.dateTime;

    return {
      id: event.id || "",
      calendarId: event.organizer?.email || "primary",
      title: event.summary || "Untitled Event",
      description: event.description || undefined,
      location: event.location || undefined,
      start: new Date(event.start?.dateTime || event.start?.date || ""),
      end: new Date(event.end?.dateTime || event.end?.date || ""),
      allDay: isAllDay,
      status: (event.status as CalendarEvent["status"]) || "confirmed",
      organizer: event.organizer
        ? {
            email: event.organizer.email || "",
            displayName: event.organizer.displayName || undefined,
            self: event.organizer.self || false,
          }
        : undefined,
      attendees: event.attendees?.map((a) => ({
        email: a.email || "",
        displayName: a.displayName || undefined,
        responseStatus:
          (a.responseStatus as
            | "needsAction"
            | "declined"
            | "tentative"
            | "accepted") || "needsAction",
        self: a.self || false,
      })),
      hangoutLink: event.hangoutLink || undefined,
      conferenceData: event.conferenceData?.entryPoints?.[0]
        ? {
            type:
              event.conferenceData.conferenceSolution?.key?.type ===
              "hangoutsMeet"
                ? "hangoutsMeet"
                : "addOn",
            uri: event.conferenceData.entryPoints[0].uri || undefined,
          }
        : undefined,
      recurrence: event.recurrence || undefined,
      recurringEventId: event.recurringEventId || undefined,
      color: event.colorId || undefined,
      visibility:
        (event.visibility as CalendarEvent["visibility"]) || "default",
      htmlLink: event.htmlLink || undefined,
    };
  }
}
