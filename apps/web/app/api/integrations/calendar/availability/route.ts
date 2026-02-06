import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { CalendarClient } from "@/lib/integrations/calendar/client";
import { z } from "zod";

// POST /api/integrations/calendar/availability - Find available slots
const availabilitySchema = z.object({
  duration: z.number().min(15).max(480), // 15 min to 8 hours
  timeMin: z.string().transform((s) => new Date(s)),
  timeMax: z.string().transform((s) => new Date(s)),
  calendarIds: z.array(z.string()).optional(),
  workingHours: z
    .object({
      start: z.number().min(0).max(23),
      end: z.number().min(0).max(24),
    })
    .optional(),
});

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const input = availabilitySchema.parse(body);

    const calendarClient = new CalendarClient(session.user.id);
    const slots = await calendarClient.findAvailableSlots(
      input.duration,
      input.timeMin,
      input.timeMax,
      input.calendarIds,
      input.workingHours,
    );

    return NextResponse.json({ slots });
  } catch (error) {
    console.error("Find availability error:", error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors }, { status: 400 });
    }
    const message =
      error instanceof Error ? error.message : "Failed to find availability";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// GET /api/integrations/calendar/availability - Get free/busy info
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const timeMinStr = searchParams.get("timeMin");
    const timeMaxStr = searchParams.get("timeMax");
    const calendarIdsStr = searchParams.get("calendarIds");

    if (!timeMinStr || !timeMaxStr) {
      return NextResponse.json(
        { error: "timeMin and timeMax are required" },
        { status: 400 },
      );
    }

    const timeMin = new Date(timeMinStr);
    const timeMax = new Date(timeMaxStr);
    const calendarIds = calendarIdsStr
      ? calendarIdsStr.split(",")
      : ["primary"];

    const calendarClient = new CalendarClient(session.user.id);
    const freeBusy = await calendarClient.getFreeBusy(
      timeMin,
      timeMax,
      calendarIds,
    );

    // Convert Map to object for JSON serialization
    const freeBusyObj: Record<
      string,
      Array<{ start: string; end: string }>
    > = {};
    for (const [calId, busy] of freeBusy) {
      freeBusyObj[calId] = busy.map((slot) => ({
        start: slot.start.toISOString(),
        end: slot.end.toISOString(),
      }));
    }

    return NextResponse.json({ freeBusy: freeBusyObj });
  } catch (error) {
    console.error("Get free/busy error:", error);
    const message =
      error instanceof Error ? error.message : "Failed to get availability";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
