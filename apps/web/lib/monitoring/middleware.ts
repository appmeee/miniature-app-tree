import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { auditLogger } from "./audit-logger";
import { performanceMonitor } from "./performance-monitor";

export async function withMonitoring(
  request: NextRequest,
  handler: () => Promise<NextResponse>,
): Promise<NextResponse> {
  const perfContext = performanceMonitor.startTracking(
    request.nextUrl.pathname,
    request.method,
  );

  let response: NextResponse = NextResponse.json(
    { error: "Not initialized" },
    { status: 500 },
  );
  let error: Error | undefined;

  try {
    // Get user session for audit logging
    const session = await auth();
    if (session?.user?.id) {
      perfContext.userId = session.user.id;
    }

    // Execute the actual handler
    response = await handler();

    // Log successful API calls for important endpoints
    if (shouldAuditEndpoint(request.nextUrl.pathname, request.method)) {
      await logApiCall(request, response, session?.user?.id);
    }

    return response;
  } catch (err) {
    error = err as Error;
    response = NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );

    // Log error
    await auditLogger.logError(
      "CHANNEL_ERROR",
      `API error: ${error.message}`,
      error,
      {
        endpoint: request.nextUrl.pathname,
        method: request.method,
      },
    );

    throw err;
  } finally {
    // Always track performance
    await performanceMonitor.endTracking(
      perfContext,
      response.status,
      response.headers.get("content-length")
        ? parseInt(response.headers.get("content-length")!)
        : undefined,
    );
  }
}

function shouldAuditEndpoint(pathname: string, method: string): boolean {
  // Define which endpoints should be audited
  const auditPatterns = [
    /^\/api\/auth/,
    /^\/api\/channels/,
    /^\/api\/messages/,
    /^\/api\/ai\/smart-reply/,
    /^\/api\/integrations/,
  ];

  return auditPatterns.some((pattern) => pattern.test(pathname));
}

async function logApiCall(
  request: NextRequest,
  response: NextResponse,
  userId?: string,
) {
  const pathname = request.nextUrl.pathname;
  const method = request.method;

  // Map API endpoints to audit actions
  if (pathname.includes("/api/auth/login")) {
    await auditLogger.logLogin(userId || "", response.status === 200);
  } else if (pathname.includes("/api/channels") && method === "POST") {
    await auditLogger.log({
      userId,
      action: "CHANNEL_CONNECTED",
      level: "INFO",
      message: "Channel connection attempted",
      statusCode: response.status,
    });
  } else if (pathname.includes("/api/messages/send")) {
    await auditLogger.log({
      userId,
      action: "MESSAGE_SENT",
      level: "INFO",
      message: "Message sent via API",
      statusCode: response.status,
    });
  } else if (pathname.includes("/api/ai/smart-reply")) {
    await auditLogger.log({
      userId,
      action: method === "POST" ? "SMART_REPLY_GENERATED" : "SMART_REPLY_USED",
      level: "INFO",
      message: `Smart reply ${method === "POST" ? "generated" : "used"}`,
      statusCode: response.status,
    });
  }
}

// Rate limiting check with audit logging
export async function checkRateLimit(
  userId: string | undefined,
  endpoint: string,
  limit = 100,
  window = 60000, // 1 minute
): Promise<boolean> {
  // This is a simple in-memory rate limiter
  // In production, use Redis or a similar solution
  const key = `rate-limit:${userId || "anonymous"}:${endpoint}`;
  const now = Date.now();

  // Get request count from your preferred storage
  // This is a placeholder - implement actual rate limiting logic
  // TODO: Use 'key' to store/retrieve request counts in Redis or similar
  console.log(`Rate limit check for ${key} at ${now}`); // Temporary use of key
  const requestCount = 0; // TODO: Implement actual counting

  if (requestCount >= limit) {
    await auditLogger.logRateLimitExceeded(userId || "anonymous", endpoint, {
      limit,
      window,
      requestCount,
    });
    return false;
  }

  return true;
}
