import { NextResponse } from "next/server";
import { auditLogger } from "@/lib/monitoring/audit-logger";
import type { AuditLogAction } from "@prisma/client";

const isDevelopment = process.env.NODE_ENV === "development";

// Sensitive fields to redact from logs
const SENSITIVE_FIELDS = [
  "password",
  "token",
  "accessToken",
  "refreshToken",
  "access_token",
  "refresh_token",
  "secret",
  "apiKey",
  "api_key",
  "authorization",
  "cookie",
  "credentials",
  "privateKey",
  "private_key",
];

// Generic error messages for production (hide internal details)
const GENERIC_ERRORS: Record<number, string> = {
  400: "Invalid request",
  401: "Authentication required",
  403: "Access denied",
  404: "Resource not found",
  409: "Conflict with current state",
  422: "Invalid data provided",
  429: "Too many requests",
  500: "An unexpected error occurred",
  502: "Service temporarily unavailable",
  503: "Service temporarily unavailable",
};

/**
 * Redact sensitive fields from an object for logging
 */
export function redactSensitiveData(
  data: Record<string, unknown>,
  depth = 0,
): Record<string, unknown> {
  if (depth > 5 || !data || typeof data !== "object") return data;

  const redacted: Record<string, unknown> = { ...data };
  for (const key of Object.keys(redacted)) {
    const lowerKey = key.toLowerCase();
    if (
      SENSITIVE_FIELDS.some((field) => lowerKey.includes(field.toLowerCase()))
    ) {
      redacted[key] = "[REDACTED]";
    } else if (typeof redacted[key] === "object" && redacted[key] !== null) {
      redacted[key] = redactSensitiveData(
        redacted[key] as Record<string, unknown>,
        depth + 1,
      );
    }
  }
  return redacted;
}

interface ApiErrorOptions {
  status: number;
  message: string;
  code?: string;
  details?: unknown;
  error?: Error;
  userId?: string;
  action?: AuditLogAction;
  resource?: string;
  resourceId?: string;
}

/**
 * Create a secure API error response
 * - Logs full details server-side
 * - Returns sanitized response to client
 */
export async function apiError({
  status,
  message,
  code,
  details,
  error,
  userId,
  action,
  resource,
  resourceId,
}: ApiErrorOptions): Promise<NextResponse> {
  // Server-side: Log full error details
  const logMetadata = {
    code,
    details: details
      ? redactSensitiveData(details as Record<string, unknown>)
      : undefined,
    stack: error?.stack,
    errorMessage: error?.message,
    errorName: error?.name,
  };

  // Log to audit system (only if action provided)
  if (action) {
    await auditLogger.log({
      userId,
      action,
      level: status >= 500 ? "ERROR" : "WARNING",
      resource,
      resourceId,
      message: `API Error: ${message}`,
      statusCode: status,
      error,
      metadata: logMetadata,
    });
  }

  // Also log to console for immediate visibility
  console.error(`[API Error] ${status} - ${message}`, {
    ...logMetadata,
    timestamp: new Date().toISOString(),
  });

  // Client-side: Return sanitized response
  const clientResponse: Record<string, unknown> = {
    error: isDevelopment
      ? message
      : GENERIC_ERRORS[status] || GENERIC_ERRORS[500],
  };

  // In development, include additional debug info
  if (isDevelopment) {
    clientResponse.code = code;
    clientResponse.details = details;
    if (error) {
      clientResponse.debug = {
        name: error.name,
        message: error.message,
        stack: error.stack?.split("\n").slice(0, 5),
      };
    }
  } else if (code) {
    // In production, only include error code (not details)
    clientResponse.code = code;
  }

  return NextResponse.json(clientResponse, { status });
}

interface ApiSuccessOptions<T> {
  data: T;
  status?: number;
  userId?: string;
  action?: AuditLogAction;
  resource?: string;
  resourceId?: string;
  logResponse?: boolean;
}

/**
 * Create a secure API success response
 * - Optionally logs the response server-side
 * - Returns data to client
 */
export async function apiSuccess<T>({
  data,
  status = 200,
  userId,
  action,
  resource,
  resourceId,
  logResponse = false,
}: ApiSuccessOptions<T>): Promise<NextResponse> {
  // Optionally log successful responses (e.g., for sensitive operations)
  if (logResponse && action) {
    await auditLogger.log({
      userId,
      action,
      level: "INFO",
      resource,
      resourceId,
      message: `API Success: ${action}`,
      statusCode: status,
      metadata: isDevelopment
        ? { response: redactSensitiveData(data as Record<string, unknown>) }
        : undefined,
    });
  }

  return NextResponse.json(data, { status });
}

/**
 * Wrap an API handler with automatic error handling and logging
 */
export function withSecureApi<T>(
  handler: () => Promise<T>,
  options: {
    userId?: string;
    action?: AuditLogAction;
    resource?: string;
    resourceId?: string;
  } = {},
): Promise<NextResponse> {
  return handler()
    .then((data) =>
      apiSuccess({
        data,
        ...options,
      }),
    )
    .catch((error: Error) =>
      apiError({
        status: 500,
        message: error.message,
        error,
        ...options,
      }),
    );
}

/**
 * Server-side request logger - logs request details without exposing to client
 */
export function logRequest(
  request: Request,
  metadata?: Record<string, unknown>,
): void {
  const url = new URL(request.url);

  console.log(`[Request] ${request.method} ${url.pathname}`, {
    timestamp: new Date().toISOString(),
    query: redactSensitiveData(Object.fromEntries(url.searchParams)),
    headers: redactSensitiveData({
      "content-type": request.headers.get("content-type"),
      "user-agent": request.headers.get("user-agent"),
      // Don't log authorization headers in detail
      hasAuth: !!request.headers.get("authorization"),
    }),
    ...metadata,
  });
}
