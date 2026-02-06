import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { activeLogins } from "@/lib/integrations/discord/qr-state";

// GET - Check login status
export async function GET() {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const loginState = activeLogins.get(session.user.id);

  if (!loginState) {
    return NextResponse.json({
      status: "not_found",
      error: "No active login session",
    });
  }

  // Clean up old sessions (older than 3 minutes)
  if (Date.now() - loginState.timestamp > 180000) {
    activeLogins.delete(session.user.id);
    return NextResponse.json({
      status: "expired",
      error: "Session expired",
    });
  }

  return NextResponse.json({
    status: loginState.status,
    error: loginState.error,
  });
}
