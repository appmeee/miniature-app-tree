import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { generateShareSlug, buildShareUrl } from "@/lib/calendar/availability";
import { CalendarClient } from "@/lib/integrations/calendar/client";

// ═══════════════════════════════════════════════════════════════════════════
// SCHEMAS
// ═══════════════════════════════════════════════════════════════════════════

const timeSlotSchema = z.object({
  start: z.string().transform((s) => new Date(s)),
  end: z.string().transform((s) => new Date(s)),
});

const availabilitySelectionSchema = z.object({
  slots: z.array(timeSlotSchema).min(1, "At least one slot is required"),
  timezone: z.string().min(1, "Timezone is required"),
  preferredDuration: z.number().optional(),
  meetingTitle: z.string().optional(),
});

const createShareSchema = z.object({
  selection: availabilitySelectionSchema,
  expiresInDays: z.number().min(1).max(30).default(7),
});

const bookSlotSchema = z.object({
  shareId: z.string(),
  slot: timeSlotSchema,
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Valid email is required"),
  notes: z.string().optional(),
});

// ═══════════════════════════════════════════════════════════════════════════
// POST - Create shareable availability link
// ═══════════════════════════════════════════════════════════════════════════

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const input = createShareSchema.parse(body);

    // Validate that slots are in the future
    const now = new Date();
    for (const slot of input.selection.slots) {
      if (slot.start < now) {
        return NextResponse.json(
          { error: "Cannot share availability for past times" },
          { status: 400 },
        );
      }
    }

    // Generate unique share slug
    const shareSlug = generateShareSlug();
    const locale = request.headers.get("X-Locale") || "en";
    const shareUrl = buildShareUrl(shareSlug, locale);

    // Calculate expiration
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + input.expiresInDays);

    // Convert slots to JSON-serializable format
    const slotsJson = input.selection.slots.map((slot) => ({
      start: slot.start.toISOString(),
      end: slot.end.toISOString(),
    }));

    // Store in database
    const sharedAvailability = await prisma.sharedAvailability.create({
      data: {
        userId: session.user.id,
        shareSlug,
        slots: slotsJson,
        timezone: input.selection.timezone,
        preferredDuration: input.selection.preferredDuration,
        meetingTitle: input.selection.meetingTitle,
        expiresAt,
      },
    });

    return NextResponse.json({
      id: sharedAvailability.id,
      shareUrl,
      shareSlug,
      expiresAt: expiresAt.toISOString(),
    });
  } catch (error) {
    console.error("Create shared availability error:", error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors }, { status: 400 });
    }
    const message =
      error instanceof Error
        ? error.message
        : "Failed to create shared availability";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// GET - Get shared availability by slug (public) or user's shares (authenticated)
// ═══════════════════════════════════════════════════════════════════════════

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const slug = searchParams.get("slug");
    const id = searchParams.get("id");

    // If slug provided, this is a public lookup
    if (slug) {
      const availability = await prisma.sharedAvailability.findUnique({
        where: { shareSlug: slug },
      });

      if (!availability) {
        return NextResponse.json(
          { error: "Availability not found" },
          { status: 404 },
        );
      }

      // Check if expired
      if (new Date() > availability.expiresAt) {
        return NextResponse.json(
          { error: "This availability has expired" },
          { status: 410 },
        );
      }

      // Return public info (without user ID)
      return NextResponse.json({
        id: availability.id,
        selection: {
          slots: availability.slots,
          timezone: availability.timezone,
          preferredDuration: availability.preferredDuration,
          meetingTitle: availability.meetingTitle,
        },
        expiresAt: availability.expiresAt.toISOString(),
        isBooked: availability.isBooked,
        bookedSlot: availability.bookedSlot,
      });
    }

    // If ID provided, get specific availability (authenticated)
    if (id) {
      const session = await auth();
      if (!session?.user?.id) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      const availability = await prisma.sharedAvailability.findUnique({
        where: { id },
      });

      if (!availability || availability.userId !== session.user.id) {
        return NextResponse.json(
          { error: "Availability not found" },
          { status: 404 },
        );
      }

      const locale = request.headers.get("X-Locale") || "en";
      return NextResponse.json({
        id: availability.id,
        shareUrl: buildShareUrl(availability.shareSlug, locale),
        selection: {
          slots: availability.slots,
          timezone: availability.timezone,
          preferredDuration: availability.preferredDuration,
          meetingTitle: availability.meetingTitle,
        },
        expiresAt: availability.expiresAt.toISOString(),
        isBooked: availability.isBooked,
        bookedAt: availability.bookedAt?.toISOString(),
        bookedSlot: availability.bookedSlot,
        bookerEmail: availability.bookerEmail,
        bookerName: availability.bookerName,
        createdAt: availability.createdAt.toISOString(),
      });
    }

    // List user's shared availabilities (authenticated)
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userAvailabilities = await prisma.sharedAvailability.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
    });

    const locale = request.headers.get("X-Locale") || "en";
    return NextResponse.json({
      availabilities: userAvailabilities.map((a) => ({
        id: a.id,
        shareUrl: buildShareUrl(a.shareSlug, locale),
        meetingTitle: a.meetingTitle,
        slotCount: Array.isArray(a.slots) ? a.slots.length : 0,
        expiresAt: a.expiresAt.toISOString(),
        isBooked: a.isBooked,
        bookerName: a.bookerName,
        createdAt: a.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error("Get shared availability error:", error);
    const message =
      error instanceof Error
        ? error.message
        : "Failed to get shared availability";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// PUT - Book a slot (public endpoint)
// ═══════════════════════════════════════════════════════════════════════════

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const input = bookSlotSchema.parse(body);

    const availability = await prisma.sharedAvailability.findUnique({
      where: { id: input.shareId },
    });

    if (!availability) {
      return NextResponse.json(
        { error: "Availability not found" },
        { status: 404 },
      );
    }

    // Check if expired
    if (new Date() > availability.expiresAt) {
      return NextResponse.json(
        { error: "This availability has expired" },
        { status: 410 },
      );
    }

    // Check if already booked
    if (availability.isBooked) {
      return NextResponse.json(
        { error: "This availability has already been booked" },
        { status: 400 },
      );
    }

    // Validate the slot is one of the available slots
    const slots = availability.slots as Array<{ start: string; end: string }>;
    const isValidSlot = slots.some(
      (s) =>
        new Date(s.start).getTime() === input.slot.start.getTime() &&
        new Date(s.end).getTime() === input.slot.end.getTime(),
    );

    if (!isValidSlot) {
      return NextResponse.json(
        { error: "Invalid time slot selected" },
        { status: 400 },
      );
    }

    // Update availability with booking
    const bookedSlotJson = {
      start: input.slot.start.toISOString(),
      end: input.slot.end.toISOString(),
    };

    await prisma.sharedAvailability.update({
      where: { id: input.shareId },
      data: {
        isBooked: true,
        bookedAt: new Date(),
        bookedSlot: bookedSlotJson,
        bookerEmail: input.email,
        bookerName: input.name,
        bookerNotes: input.notes,
      },
    });

    // Try to create calendar event for the owner
    try {
      const calendarClient = new CalendarClient(availability.userId);
      await calendarClient.createEvent({
        title: availability.meetingTitle || `Meeting with ${input.name}`,
        description: `Booked via Share Availability\n\nBooked by: ${input.name} (${input.email})${input.notes ? `\n\nNotes: ${input.notes}` : ""}`,
        start: input.slot.start,
        end: input.slot.end,
        attendees: [input.email],
        conferenceType: "hangoutsMeet",
      });
    } catch (calendarError) {
      // Log but don't fail the booking
      console.error("Failed to create calendar event:", calendarError);
    }

    return NextResponse.json({
      success: true,
      bookedSlot: bookedSlotJson,
      message: "Time slot booked successfully",
    });
  } catch (error) {
    console.error("Book slot error:", error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors }, { status: 400 });
    }
    const message =
      error instanceof Error ? error.message : "Failed to book slot";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// DELETE - Cancel/delete shared availability
// ═══════════════════════════════════════════════════════════════════════════

export async function DELETE(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "ID is required" }, { status: 400 });
    }

    const availability = await prisma.sharedAvailability.findUnique({
      where: { id },
    });

    if (!availability) {
      return NextResponse.json(
        { error: "Availability not found" },
        { status: 404 },
      );
    }

    if (availability.userId !== session.user.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    // Delete from database
    await prisma.sharedAvailability.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Delete shared availability error:", error);
    const message =
      error instanceof Error
        ? error.message
        : "Failed to delete shared availability";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
