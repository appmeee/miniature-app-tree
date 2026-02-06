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
        // Only admins can view security logs
        // TODO: Add admin role check
        logs = await auditLogger.getSecurityLogs(params.limit || 100);
        break;

      case "error":
        logs = await auditLogger.getErrorLogs(params.limit || 100);
        break;

      case "recent":
        logs = await auditLogger.getRecentActivity(
          params.hours || 24,
          params.limit || 500,
        );
        break;

      default:
        if (params.resource) {
          logs = await auditLogger.getLogsByResource(
            params.resource,
            params.resourceId,
            params.limit || 100,
          );
        } else {
          logs = await auditLogger.getUserLogs(
            session.user.id,
            params.limit || 100,
          );
        }
    }

    return NextResponse.json({ logs });
  } catch (error) {
    console.error("Error fetching audit logs:", error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to fetch logs",
      },
      { status: 500 },
    );
  }
}
