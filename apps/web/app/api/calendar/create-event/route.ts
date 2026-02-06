import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { CalendarClient } from "@/lib/integrations/calendar/client";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";

/**
 * POST /api/calendar/create-event
 *
 * Creates a calendar event from a detected meeting.
 * Supports Google Calendar (via Gmail OAuth).
 *
 * Request body:
 * {
 *   title: string;
 *   description?: string;
 *   start: string; // ISO date
 *   end: string; // ISO date
 *   location?: string;
 *   attendees?: string[];
 *   addVideoConference?: boolean;
 *   calendarId?: string; // defaults to "primary"
 *   // Context for linking back to conversation
 *   messageId?: string;
 *   conversationId?: string;
 *   platform?: string;
 * }
 */

const createEventSchema = z.object({
  // Event details
  title: z.string().min(1, "Title is required"),
  description: z.string().optional(),
  start: z.string().transform((s) => new Date(s)),
  end: z.string().transform((s) => new Date(s)),
  location: z.string().optional(),
  attendees: z.array(z.string().email()).optional(),
  addVideoConference: z.boolean().optional().default(true),
  calendarId: z.string().optional().default("primary"),
  // Context (optional - for linking back)
  messageId: z.string().optional(),
  conversationId: z.string().optional(),
  platform: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const input = createEventSchema.parse(body);

    // Validate dates
    if (input.start >= input.end) {
      return NextResponse.json(
        { error: "End time must be after start time" },
        { status: 400 },
      );
    }

    // Check if start time is in the past
    const now = new Date();
    if (input.start < now) {
      return NextResponse.json(
        { error: "Cannot create events in the past" },
        { status: 400 },
      );
    }

    console.log("[Create Event] Creating calendar event:", {
      title: input.title,
      start: input.start.toISOString(),
      end: input.end.toISOString(),
      attendees: input.attendees?.length || 0,
      addVideo: input.addVideoConference,
    });

    // Initialize calendar client
    const calendarClient = new CalendarClient(session.user.id);

    // Create the event
    const event = await calendarClient.createEvent({
      calendarId: input.calendarId,
      title: input.title,
      description: input.description,
      location: input.location,
      start: input.start,
      end: input.end,
      attendees: input.attendees,
      conferenceType: input.addVideoConference ? "hangoutsMeet" : "none",
    });

    // If we have conversation context, create an agent action history entry
    if (input.conversationId && input.messageId) {
      try {
        const agentSettings = await prisma.agentSettings.findUnique({
          where: { userId: session.user.id },
        });

        if (agentSettings) {
          await prisma.agentActionHistory.create({
            data: {
              agentSettingsId: agentSettings.id,
              action: "AUTO_CALENDAR",
              status: "APPROVED",
              proposedContent: input.title,
              executedContent: `Created: ${input.title}`,
              reasoning: `User created calendar event from detected meeting in message`,
              confidence: 1.0,
              wasModified: false,
              proposedAt: new Date(),
              executedAt: new Date(),
              messageId: input.messageId,
              conversationId: input.conversationId,
              platform: (input.platform as any) || null,
            },
          });
        }
      } catch (historyError) {
        // Don't fail if history creation fails
        console.error(
          "[Create Event] Failed to create action history:",
          historyError,
        );
      }
    }

    console.log("[Create Event] Event created successfully:", event.id);

    return NextResponse.json({
      success: true,
      event: {
        id: event.id,
        title: event.title,
        start: event.start,
        end: event.end,
        location: event.location,
        hangoutLink: event.hangoutLink,
        htmlLink: event.htmlLink,
        attendees: event.attendees,
      },
    });
  } catch (error) {
    console.error("[Create Event] Error:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request", details: error.errors },
        { status: 400 },
      );
    }

    const message =
      error instanceof Error ? error.message : "Failed to create event";

    // Handle specific error cases
    if (message.includes("not connected") || message.includes("Gmail")) {
      return NextResponse.json(
        {
          error: "Calendar not connected",
          details:
            "Please connect your Gmail account to use calendar features.",
          code: "CALENDAR_NOT_CONNECTED",
        },
        { status: 400 },
      );
    }

    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/**
 * GET /api/calendar/create-event/availability
 *
 * Check user's availability around a proposed meeting time.
 * Returns conflicts and suggested alternative times.
 */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const startStr = searchParams.get("start");
    const endStr = searchParams.get("end");
    const durationStr = searchParams.get("duration");

    if (!startStr || !endStr) {
      return NextResponse.json(
        { error: "start and end parameters are required" },
        { status: 400 },
      );
    }

    const start = new Date(startStr);
    const end = new Date(endStr);
    const duration = durationStr ? parseInt(durationStr, 10) : 30;

    const calendarClient = new CalendarClient(session.user.id);

    // Get events in the time range
    const events = await calendarClient.listEvents("primary", {
      timeMin: start,
      timeMax: end,
    });

    // Check for conflicts with the proposed time
    const proposedStart = start;
    const proposedEnd = new Date(start.getTime() + duration * 60 * 1000);

    const conflicts = events.filter(
      (event) => proposedStart < event.end && proposedEnd > event.start,
    );

    // If there are conflicts, find alternative slots
    let alternatives: Array<{ start: Date; end: Date }> = [];
    if (conflicts.length > 0) {
      // Look for available slots in the next week
      const weekLater = new Date(start);
      weekLater.setDate(weekLater.getDate() + 7);

      alternatives = await calendarClient.findAvailableSlots(
        duration,
        start,
        weekLater,
      );
    }

    return NextResponse.json({
      isAvailable: conflicts.length === 0,
      conflicts: conflicts.map((c) => ({
        id: c.id,
        title: c.title,
        start: c.start,
        end: c.end,
      })),
      alternatives: alternatives.slice(0, 5),
    });
  } catch (error) {
    console.error("[Check Availability] Error:", error);
    const message =
      error instanceof Error ? error.message : "Failed to check availability";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
