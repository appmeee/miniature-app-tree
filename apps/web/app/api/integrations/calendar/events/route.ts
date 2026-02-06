import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { CalendarClient } from "@/lib/integrations/calendar/client";
import { z } from "zod";

// GET /api/integrations/calendar/events - List events
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const calendarId = searchParams.get("calendarId") || "primary";
    const view = searchParams.get("view") || "day"; // 'day' | 'week'
    const dateStr = searchParams.get("date");

    const date = dateStr ? new Date(dateStr) : new Date();

    const calendarClient = new CalendarClient(session.user.id);

    let events;
    if (view === "week") {
      events = await calendarClient.getEventsForWeek(date, [calendarId]);
    } else {
      events = await calendarClient.getEventsForDay(date, [calendarId]);
    }

    return NextResponse.json({ events });
  } catch (error) {
    console.error("Calendar events error:", error);
    const message =
      error instanceof Error ? error.message : "Failed to fetch events";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// POST /api/integrations/calendar/events - Create event
const createEventSchema = z.object({
  calendarId: z.string().optional(),
  title: z.string().min(1),
  description: z.string().optional(),
  location: z.string().optional(),
  start: z.string().transform((s) => new Date(s)),
  end: z.string().transform((s) => new Date(s)),
  allDay: z.boolean().optional(),
  attendees: z.array(z.string().email()).optional(),
  conferenceType: z.enum(["hangoutsMeet", "none"]).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const input = createEventSchema.parse(body);

    const calendarClient = new CalendarClient(session.user.id);
    const event = await calendarClient.createEvent(input);

    return NextResponse.json({ event });
  } catch (error) {
    console.error("Create event error:", error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors }, { status: 400 });
    }
    const message =
      error instanceof Error ? error.message : "Failed to create event";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// PATCH /api/integrations/calendar/events - Update event
const updateEventSchema = z.object({
  eventId: z.string(),
  calendarId: z.string().optional(),
  title: z.string().optional(),
  description: z.string().optional(),
  location: z.string().optional(),
  start: z
    .string()
    .transform((s) => new Date(s))
    .optional(),
  end: z
    .string()
    .transform((s) => new Date(s))
    .optional(),
  allDay: z.boolean().optional(),
  attendees: z.array(z.string().email()).optional(),
});

export async function PATCH(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const input = updateEventSchema.parse(body);

    const calendarClient = new CalendarClient(session.user.id);
    const event = await calendarClient.updateEvent(input);

    return NextResponse.json({ event });
  } catch (error) {
    console.error("Update event error:", error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors }, { status: 400 });
    }
    const message =
      error instanceof Error ? error.message : "Failed to update event";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// DELETE /api/integrations/calendar/events - Delete event
export async function DELETE(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const eventId = searchParams.get("eventId");
    const calendarId = searchParams.get("calendarId") || "primary";

    if (!eventId) {
      return NextResponse.json(
        { error: "eventId is required" },
        { status: 400 },
      );
    }

    const calendarClient = new CalendarClient(session.user.id);
    await calendarClient.deleteEvent(calendarId, eventId);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Delete event error:", error);
    const message =
      error instanceof Error ? error.message : "Failed to delete event";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
