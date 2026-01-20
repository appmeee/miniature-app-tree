import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { z } from 'zod';
import {
  type SharedAvailability,
  generateShareSlug,
  buildShareUrl,
  validateBookingRequest,
} from '@/lib/calendar/availability';
import { CalendarClient } from '@/lib/integrations/calendar/client';

// ═══════════════════════════════════════════════════════════════════════════
// SCHEMAS
// ═══════════════════════════════════════════════════════════════════════════

const timeSlotSchema = z.object({
  start: z.string().transform((s) => new Date(s)),
  end: z.string().transform((s) => new Date(s)),
});

const availabilitySelectionSchema = z.object({
  slots: z.array(timeSlotSchema).min(1, 'At least one slot is required'),
  timezone: z.string().min(1, 'Timezone is required'),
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
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('Valid email is required'),
  notes: z.string().optional(),
});

// ═══════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════

// In-memory store for shared availability (should use database in production)
// For now, we'll store in a Map until we add proper DB models
const sharedAvailabilityStore = new Map<string, SharedAvailability>();

function storeSharedAvailability(availability: SharedAvailability): void {
  sharedAvailabilityStore.set(availability.shareUrl, availability);
}

function getSharedAvailability(shareUrl: string): SharedAvailability | undefined {
  return sharedAvailabilityStore.get(shareUrl);
}

function getSharedAvailabilityById(id: string): SharedAvailability | undefined {
  for (const availability of sharedAvailabilityStore.values()) {
    if (availability.id === id) {
      return availability;
    }
  }
  return undefined;
}

// ═══════════════════════════════════════════════════════════════════════════
// POST - Create shareable availability link
// ═══════════════════════════════════════════════════════════════════════════

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const input = createShareSchema.parse(body);

    // Validate that slots are in the future
    const now = new Date();
    for (const slot of input.selection.slots) {
      if (slot.start < now) {
        return NextResponse.json(
          { error: 'Cannot share availability for past times' },
          { status: 400 }
        );
      }
    }

    // Generate unique share slug
    const shareSlug = generateShareSlug();
    const shareUrl = buildShareUrl(shareSlug);

    // Calculate expiration
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + input.expiresInDays);

    // Create shared availability record
    const sharedAvailability: SharedAvailability = {
      id: crypto.randomUUID(),
      userId: session.user.id,
      selection: input.selection,
      shareUrl: shareSlug,
      expiresAt,
      createdAt: new Date(),
    };

    // Store (in production, save to database)
    storeSharedAvailability(sharedAvailability);

    return NextResponse.json({
      id: sharedAvailability.id,
      shareUrl,
      shareSlug,
      expiresAt: expiresAt.toISOString(),
    });
  } catch (error) {
    console.error('Create shared availability error:', error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors }, { status: 400 });
    }
    const message = error instanceof Error ? error.message : 'Failed to create shared availability';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// GET - Get shared availability by slug (public) or user's shares (authenticated)
// ═══════════════════════════════════════════════════════════════════════════

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const slug = searchParams.get('slug');
    const id = searchParams.get('id');

    // If slug provided, this is a public lookup
    if (slug) {
      const availability = getSharedAvailability(slug);

      if (!availability) {
        return NextResponse.json({ error: 'Availability not found' }, { status: 404 });
      }

      // Check if expired
      if (new Date() > availability.expiresAt) {
        return NextResponse.json({ error: 'This availability has expired' }, { status: 410 });
      }

      // Return public info (without user ID)
      return NextResponse.json({
        id: availability.id,
        selection: {
          slots: availability.selection.slots.map((s) => ({
            start: s.start.toISOString(),
            end: s.end.toISOString(),
          })),
          timezone: availability.selection.timezone,
          preferredDuration: availability.selection.preferredDuration,
          meetingTitle: availability.selection.meetingTitle,
        },
        expiresAt: availability.expiresAt.toISOString(),
        isBooked: !!availability.bookedAt,
        bookedSlot: availability.bookedSlot
          ? {
              start: availability.bookedSlot.start.toISOString(),
              end: availability.bookedSlot.end.toISOString(),
            }
          : undefined,
      });
    }

    // If ID provided, get specific availability (authenticated)
    if (id) {
      const session = await auth();
      if (!session?.user?.id) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }

      const availability = getSharedAvailabilityById(id);

      if (!availability || availability.userId !== session.user.id) {
        return NextResponse.json({ error: 'Availability not found' }, { status: 404 });
      }

      return NextResponse.json({
        id: availability.id,
        shareUrl: buildShareUrl(availability.shareUrl),
        selection: {
          slots: availability.selection.slots.map((s) => ({
            start: s.start.toISOString(),
            end: s.end.toISOString(),
          })),
          timezone: availability.selection.timezone,
          preferredDuration: availability.selection.preferredDuration,
          meetingTitle: availability.selection.meetingTitle,
        },
        expiresAt: availability.expiresAt.toISOString(),
        isBooked: !!availability.bookedAt,
        bookedAt: availability.bookedAt?.toISOString(),
        bookedSlot: availability.bookedSlot
          ? {
              start: availability.bookedSlot.start.toISOString(),
              end: availability.bookedSlot.end.toISOString(),
            }
          : undefined,
        bookerEmail: availability.bookerEmail,
        bookerName: availability.bookerName,
        createdAt: availability.createdAt.toISOString(),
      });
    }

    // List user's shared availabilities (authenticated)
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userAvailabilities: SharedAvailability[] = [];
    for (const availability of sharedAvailabilityStore.values()) {
      if (availability.userId === session.user.id) {
        userAvailabilities.push(availability);
      }
    }

    // Sort by creation date, newest first
    userAvailabilities.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    return NextResponse.json({
      availabilities: userAvailabilities.map((a) => ({
        id: a.id,
        shareUrl: buildShareUrl(a.shareUrl),
        meetingTitle: a.selection.meetingTitle,
        slotCount: a.selection.slots.length,
        expiresAt: a.expiresAt.toISOString(),
        isBooked: !!a.bookedAt,
        bookerName: a.bookerName,
        createdAt: a.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error('Get shared availability error:', error);
    const message = error instanceof Error ? error.message : 'Failed to get shared availability';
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

    const availability = getSharedAvailabilityById(input.shareId);

    if (!availability) {
      return NextResponse.json({ error: 'Availability not found' }, { status: 404 });
    }

    // Validate booking request
    const validation = validateBookingRequest(
      {
        shareId: input.shareId,
        slot: input.slot,
        name: input.name,
        email: input.email,
        notes: input.notes,
      },
      availability
    );

    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    // Update availability with booking
    availability.bookedAt = new Date();
    availability.bookedSlot = input.slot;
    availability.bookerEmail = input.email;
    availability.bookerName = input.name;

    // Store updated availability
    storeSharedAvailability(availability);

    // Try to create calendar event for the owner
    try {
      const calendarClient = new CalendarClient(availability.userId);
      await calendarClient.createEvent({
        title: availability.selection.meetingTitle || `Meeting with ${input.name}`,
        description: `Booked via Share Availability\n\nBooked by: ${input.name} (${input.email})${input.notes ? `\n\nNotes: ${input.notes}` : ''}`,
        start: input.slot.start,
        end: input.slot.end,
        attendees: [input.email],
        conferenceType: 'hangoutsMeet',
      });
    } catch (calendarError) {
      // Log but don't fail the booking
      console.error('Failed to create calendar event:', calendarError);
    }

    return NextResponse.json({
      success: true,
      bookedSlot: {
        start: input.slot.start.toISOString(),
        end: input.slot.end.toISOString(),
      },
      message: 'Time slot booked successfully',
    });
  } catch (error) {
    console.error('Book slot error:', error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors }, { status: 400 });
    }
    const message = error instanceof Error ? error.message : 'Failed to book slot';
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
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'ID is required' }, { status: 400 });
    }

    const availability = getSharedAvailabilityById(id);

    if (!availability) {
      return NextResponse.json({ error: 'Availability not found' }, { status: 404 });
    }

    if (availability.userId !== session.user.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    // Remove from store
    sharedAvailabilityStore.delete(availability.shareUrl);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete shared availability error:', error);
    const message = error instanceof Error ? error.message : 'Failed to delete shared availability';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
