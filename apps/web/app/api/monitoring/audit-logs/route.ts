import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { auditLogger } from "@/lib/monitoring/audit-logger";
import { z } from "zod";

const querySchema = z.object({
  type: z.enum(["user", "security", "error", "recent"]).optional(),
  limit: z
    .string()
    .transform(Number)
    .pipe(z.number().min(1).max(1000))
    .optional(),
  hours: z
    .string()
    .transform(Number)
    .pipe(z.number().min(1).max(168))
    .optional(),
  resource: z.string().optional(),
  resourceId: z.string().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const searchParams = Object.fromEntries(request.nextUrl.searchParams);
    const params = querySchema.parse(searchParams);

    let logs;

    switch (params.type) {
      case "user":
        logs = await auditLogger.getUserLogs(
          session.user.id,
          params.limit || 100,
        );
        break;

      case "security":
      case "error":
      case "recent":
        // These types expose cross-user data — restrict to user's own logs
        logs = await auditLogger.getUserLogs(
          session.user.id,
          params.limit || 100,
        );
        break;

      default:
        logs = await auditLogger.getUserLogs(
          session.user.id,
          params.limit || 100,
        );
    }

    return NextResponse.json({ logs });
  } catch (error) {
    console.error("Error fetching audit logs:", error);
    return NextResponse.json(
      {
        error: "Failed to fetch logs",
      },
      { status: 500 },
    );
  }
}
