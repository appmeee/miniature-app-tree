import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { CalendarClient } from "@/lib/integrations/calendar/client";

// GET /api/integrations/calendar/calendars - List user's calendars
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const calendarClient = new CalendarClient(session.user.id);
    const calendars = await calendarClient.listCalendars();

    return NextResponse.json({ calendars });
  } catch (error) {
    console.error("List calendars error:", error);
    const message =
      error instanceof Error ? error.message : "Failed to fetch calendars";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
