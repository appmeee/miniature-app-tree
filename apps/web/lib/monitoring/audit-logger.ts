import { prisma } from "@/lib/db/prisma";
import type { AuditLogAction, AuditLogLevel, Prisma } from "@prisma/client";

// Device info parsed from user agent
interface DeviceInfo {
  deviceType: "desktop" | "mobile" | "tablet" | "unknown";
  browserName: string | null;
  browserVersion: string | null;
  osName: string | null;
  osVersion: string | null;
  isElectron: boolean;
}

// Geo info derived from IP (IP not stored)
interface GeoInfo {
  country: string | null;
  region: string | null;
  timezone: string | null;
}

interface AuditLogContext {
  userId?: string;
  action: AuditLogAction;
  level: AuditLogLevel;
  resource?: string;
  resourceId?: string;
  message: string;
  metadata?: Record<string, unknown>;
  duration?: number;
  statusCode?: number;
  error?: Error;
  method?: string;
  path?: string;
  queryParams?: Record<string, unknown>;
  requestBody?: Record<string, unknown>;
  responseBody?: Record<string, unknown>;
  sessionId?: string;
  correlationId?: string;
  requestId?: string;
  screenResolution?: string;
  riskScore?: number;
  riskFactors?: string[];
}

/**
 * Parse user agent string to extract device info
 */
function parseUserAgent(userAgent: string | null): DeviceInfo {
  if (!userAgent) {
    return {
      deviceType: "unknown",
      browserName: null,
      browserVersion: null,
      osName: null,
      osVersion: null,
      isElectron: false,
    };
  }

  const ua = userAgent.toLowerCase();

  // Check for Electron first
  const isElectron = ua.includes("electron");

  // Detect device type
  let deviceType: DeviceInfo["deviceType"] = "desktop";
  if (/mobile|android|iphone|ipod|blackberry|windows phone/i.test(ua)) {
    deviceType = "mobile";
  } else if (/ipad|tablet|playbook|silk/i.test(ua)) {
    deviceType = "tablet";
  }

  // Detect browser
  let browserName: string | null = null;
  let browserVersion: string | null = null;

  if (isElectron) {
    browserName = "Electron";
    const electronMatch = userAgent.match(/Electron\/([\d.]+)/i);
    browserVersion = electronMatch?.[1] || null;
  } else if (ua.includes("firefox")) {
    browserName = "Firefox";
    const match = userAgent.match(/Firefox\/([\d.]+)/i);
    browserVersion = match?.[1] || null;
  } else if (ua.includes("edg/")) {
    browserName = "Edge";
    const match = userAgent.match(/Edg\/([\d.]+)/i);
    browserVersion = match?.[1] || null;
  } else if (ua.includes("chrome") && !ua.includes("chromium")) {
    browserName = "Chrome";
    const match = userAgent.match(/Chrome\/([\d.]+)/i);
    browserVersion = match?.[1] || null;
  } else if (ua.includes("safari") && !ua.includes("chrome")) {
    browserName = "Safari";
    const match = userAgent.match(/Version\/([\d.]+)/i);
    browserVersion = match?.[1] || null;
  }

  // Detect OS
  let osName: string | null = null;
  let osVersion: string | null = null;

  if (ua.includes("mac os x")) {
    osName = "macOS";
    const match = userAgent.match(/Mac OS X ([\d_]+)/i);
    osVersion = match?.[1]?.replace(/_/g, ".") || null;
  } else if (ua.includes("windows")) {
    osName = "Windows";
    const match = userAgent.match(/Windows NT ([\d.]+)/i);
    osVersion = match?.[1] || null;
  } else if (ua.includes("iphone") || ua.includes("ipad")) {
    osName = "iOS";
    const match = userAgent.match(/OS ([\d_]+)/i);
    osVersion = match?.[1]?.replace(/_/g, ".") || null;
  } else if (ua.includes("android")) {
    osName = "Android";
    const match = userAgent.match(/Android ([\d.]+)/i);
    osVersion = match?.[1] || null;
  } else if (ua.includes("linux")) {
    osName = "Linux";
  }

  return {
    deviceType,
    browserName,
    browserVersion,
    osName,
    osVersion,
    isElectron,
  };
}

/**
 * Get rough geographic location from request headers
 * Uses Vercel's geo headers or falls back to timezone detection
 * IMPORTANT: IP is never stored, only the derived location
 */
async function getGeoInfo(): Promise<GeoInfo> {
  try {
    const { headers } = await import("next/headers");
    const headersList = await headers();

    // Vercel provides geo headers automatically
    const country = headersList.get("x-vercel-ip-country");
    const region = headersList.get("x-vercel-ip-country-region");
    const timezone = headersList.get("x-vercel-ip-timezone");

    return {
      country: country || null,
      region: region || null,
      timezone: timezone || null,
    };
  } catch {
    // Headers not available
    return { country: null, region: null, timezone: null };
  }
}

/**
 * Calculate risk score based on various factors
 * Returns 0-100 (higher = more suspicious)
 */
function calculateRiskScore(
  context: AuditLogContext,
  deviceInfo: DeviceInfo,
): { score: number; factors: string[] } {
  const factors: string[] = [];
  let score = 0;

  // High-risk actions
  const highRiskActions: AuditLogAction[] = [
    "DATA_EXPORT",
    "SETTINGS_CHANGED",
    "PASSWORD_CHANGE",
    "USER_LOGOUT",
  ];

  if (highRiskActions.includes(context.action)) {
    score += 20;
    factors.push("high_risk_action");
  }

  // Error responses
  if (context.statusCode && context.statusCode >= 400) {
    score += 15;
    factors.push("error_response");
  }

  // Failed authentication
  if (context.action === "USER_LOGIN" && context.level === "WARNING") {
    score += 30;
    factors.push("failed_login");
  }

  // Rate limit exceeded
  if (context.action === "RATE_LIMIT_EXCEEDED") {
    score += 25;
    factors.push("rate_limited");
  }

  // Suspicious activity flag
  if (context.action === "SUSPICIOUS_ACTIVITY") {
    score += 50;
    factors.push("suspicious_activity_flag");
  }

  // Unknown device type
  if (deviceInfo.deviceType === "unknown") {
    score += 10;
    factors.push("unknown_device");
  }

  // No user agent
  if (!deviceInfo.browserName) {
    score += 15;
    factors.push("no_browser_detected");
  }

  return { score: Math.min(100, score), factors };
}

/**
 * Sanitize request/response bodies to remove sensitive data
 */
function sanitizeBody(
  body: Record<string, unknown> | undefined,
): Prisma.InputJsonValue | undefined {
  if (!body) return undefined;

  const sensitiveKeys = [
    "password",
    "token",
    "accessToken",
    "refreshToken",
    "secret",
    "apiKey",
    "authorization",
    "credential",
    "private",
    "ssn",
    "creditCard",
    "cvv",
    "pin",
  ];

  const sanitized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(body)) {
    const lowerKey = key.toLowerCase();
    if (sensitiveKeys.some((sk) => lowerKey.includes(sk))) {
      sanitized[key] = "[REDACTED]";
    } else if (typeof value === "object" && value !== null) {
      sanitized[key] = sanitizeBody(value as Record<string, unknown>);
    } else {
      sanitized[key] = value;
    }
  }
  return sanitized as Prisma.InputJsonValue;
}

export class AuditLogger {
  private static instance: AuditLogger;

  private constructor() {}

  static getInstance(): AuditLogger {
    if (!AuditLogger.instance) {
      AuditLogger.instance = new AuditLogger();
    }
    return AuditLogger.instance;
  }

  async log(context: AuditLogContext): Promise<void> {
    try {
      let userAgent: string | null = null;

      // Get headers if available
      try {
        const { headers } = await import("next/headers");
        const headersList = await headers();
        userAgent = headersList.get("user-agent");
      } catch {
        // Headers not available
      }

      // Parse device info from user agent
      const deviceInfo = parseUserAgent(userAgent);

      // Get geo info (IP never stored)
      const geoInfo = await getGeoInfo();

      // Calculate risk score
      const { score: riskScore, factors: riskFactors } = calculateRiskScore(
        context,
        deviceInfo,
      );

      await prisma.auditLog.create({
        data: {
          userId: context.userId,
          action: context.action,
          level: context.level,

          // Geo (derived from IP, IP never stored)
          country: geoInfo.country,
          region: geoInfo.region,
          timezone: geoInfo.timezone,

          // Device info
          userAgent: userAgent || undefined,
          deviceType: deviceInfo.deviceType,
          browserName: deviceInfo.browserName,
          browserVersion: deviceInfo.browserVersion,
          osName: deviceInfo.osName,
          osVersion: deviceInfo.osVersion,
          isElectron: deviceInfo.isElectron,
          screenResolution: context.screenResolution,

          // Session & correlation
          sessionId: context.sessionId,
          correlationId: context.correlationId,
          requestId: context.requestId,

          // Resource
          resource: context.resource,
          resourceId: context.resourceId,

          // Request/Response
          method: context.method,
          path: context.path,
          queryParams: context.queryParams as Prisma.InputJsonValue | undefined,
          requestBody: sanitizeBody(context.requestBody),
          responseBody: sanitizeBody(context.responseBody),
          statusCode: context.statusCode,
          duration: context.duration,

          // Error
          errorCode: context.error?.name,
          errorMessage: context.error?.message,
          stackTrace: context.error?.stack,

          // Context
          message: context.message,
          metadata: context.metadata as Prisma.InputJsonValue | undefined,

          // Fraud detection
          riskScore: context.riskScore ?? riskScore,
          riskFactors:
            context.riskFactors ??
            (riskFactors.length > 0 ? riskFactors : undefined),
        },
      });
    } catch (error) {
      // Log to console as fallback - never lose audit data silently
      console.error("[AuditLogger] Failed to write audit log:", error);
      console.error(
        "[AuditLogger] Original context:",
        JSON.stringify(context, null, 2),
      );
    }
  }

  // Convenience methods - all wrapped in try-catch to prevent audit failures from crashing main flow
  async logInfo(
    action: AuditLogAction,
    message: string,
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    try {
      await this.log({ action, level: "INFO", message, metadata });
    } catch (error) {
      console.error("[AuditLogger.logInfo] Failed:", error);
    }
  }

  async logWarning(
    action: AuditLogAction,
    message: string,
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    try {
      await this.log({ action, level: "WARNING", message, metadata });
    } catch (error) {
      console.error("[AuditLogger.logWarning] Failed:", error);
    }
  }

  async logError(
    action: AuditLogAction,
    message: string,
    error?: Error,
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    try {
      await this.log({ action, level: "ERROR", message, error, metadata });
    } catch (err) {
      console.error("[AuditLogger.logError] Failed:", err);
    }
  }

  async logSecurity(
    action: AuditLogAction,
    message: string,
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    try {
      await this.log({ action, level: "SECURITY", message, metadata });
    } catch (error) {
      console.error("[AuditLogger.logSecurity] Failed:", error);
    }
  }

  async logCritical(
    action: AuditLogAction,
    message: string,
    error?: Error,
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    try {
      await this.log({ action, level: "CRITICAL", message, error, metadata });
    } catch (err) {
      console.error("[AuditLogger.logCritical] Failed:", err);
    }
  }

  // Domain-specific logging methods - all wrapped in try-catch to prevent audit failures from crashing main flow
  async logLogin(
    userId: string,
    success: boolean,
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    try {
      if (success) {
        await this.log({
          userId,
          action: "USER_LOGIN",
          level: "INFO",
          message: "User logged in successfully",
          metadata,
        });
      } else {
        await this.log({
          action: "USER_LOGIN",
          level: "WARNING",
          message: "Failed login attempt",
          metadata,
          riskScore: 30,
          riskFactors: ["failed_login"],
        });
      }
    } catch (error) {
      console.error("[AuditLogger.logLogin] Failed:", error);
    }
  }

  async logLogout(userId: string, reason?: string): Promise<void> {
    try {
      await this.log({
        userId,
        action: "USER_LOGOUT",
        level: "INFO",
        message: reason ? `User logged out: ${reason}` : "User logged out",
        metadata: reason ? { reason } : undefined,
      });
    } catch (error) {
      console.error("[AuditLogger.logLogout] Failed:", error);
    }
  }

  async logChannelConnection(
    userId: string,
    channelType: string,
    success: boolean,
    error?: Error,
  ): Promise<void> {
    try {
      if (success) {
        await this.log({
          userId,
          action: "CHANNEL_CONNECTED",
          level: "INFO",
          message: `${channelType} channel connected`,
          metadata: { channelType },
        });
      } else {
        await this.log({
          userId,
          action: "CHANNEL_ERROR",
          level: "ERROR",
          message: `Failed to connect ${channelType} channel`,
          error,
          metadata: { channelType },
        });
      }
    } catch (err) {
      console.error("[AuditLogger.logChannelConnection] Failed:", err);
    }
  }

  async logChannelDisconnected(
    userId: string,
    channelType: string,
  ): Promise<void> {
    try {
      await this.log({
        userId,
        action: "CHANNEL_DISCONNECTED",
        level: "INFO",
        message: `${channelType} channel disconnected`,
        metadata: { channelType },
      });
    } catch (error) {
      console.error("[AuditLogger.logChannelDisconnected] Failed:", error);
    }
  }

  async logMessageActivity(
    userId: string,
    action: "MESSAGE_SENT" | "MESSAGE_RECEIVED" | "MESSAGE_DELETED",
    messageId: string,
    channelType: string,
  ): Promise<void> {
    try {
      await this.log({
        userId,
        action,
        level: "INFO",
        resource: "message",
        resourceId: messageId,
        message: `Message ${action.split("_")[1].toLowerCase()} via ${channelType}`,
        metadata: { channelType },
      });
    } catch (error) {
      console.error("[AuditLogger.logMessageActivity] Failed:", error);
    }
  }

  async logSmartReplyActivity(
    userId: string,
    action: "SMART_REPLY_GENERATED" | "SMART_REPLY_USED",
    messageId: string,
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    try {
      await this.log({
        userId,
        action,
        level: "INFO",
        resource: "message",
        resourceId: messageId,
        message:
          action === "SMART_REPLY_GENERATED"
            ? "Smart reply suggestions generated"
            : "Smart reply suggestion used",
        metadata,
      });
    } catch (error) {
      console.error("[AuditLogger.logSmartReplyActivity] Failed:", error);
    }
  }

  async logDataExport(
    userId: string,
    exportType: string,
    recordCount: number,
  ): Promise<void> {
    try {
      await this.log({
        userId,
        action: "DATA_EXPORT",
        level: "INFO",
        message: `User exported ${recordCount} ${exportType} records`,
        metadata: { exportType, recordCount },
        riskScore: 20,
        riskFactors: ["data_export"],
      });
    } catch (error) {
      console.error("[AuditLogger.logDataExport] Failed:", error);
    }
  }

  async logSettingsChanged(
    userId: string,
    setting: string,
    oldValue?: unknown,
    newValue?: unknown,
  ): Promise<void> {
    try {
      await this.log({
        userId,
        action: "SETTINGS_CHANGED",
        level: "INFO",
        message: `User changed setting: ${setting}`,
        metadata: {
          setting,
          oldValue:
            typeof oldValue === "string" && oldValue.length > 100
              ? "[TRUNCATED]"
              : oldValue,
          newValue:
            typeof newValue === "string" && newValue.length > 100
              ? "[TRUNCATED]"
              : newValue,
        },
      });
    } catch (error) {
      console.error("[AuditLogger.logSettingsChanged] Failed:", error);
    }
  }

  async logSuspiciousActivity(
    activity: string,
    userId?: string,
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    try {
      await this.log({
        userId,
        action: "SUSPICIOUS_ACTIVITY",
        level: "SECURITY",
        message: `Suspicious activity: ${activity}`,
        metadata,
        riskScore: 50,
        riskFactors: ["suspicious_activity"],
      });
    } catch (error) {
      console.error("[AuditLogger.logSuspiciousActivity] Failed:", error);
    }
  }

  async logRateLimitExceeded(
    endpoint: string,
    userId?: string,
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    try {
      await this.log({
        userId,
        action: "RATE_LIMIT_EXCEEDED",
        level: "WARNING",
        message: `Rate limit exceeded: ${endpoint}`,
        metadata: { endpoint, ...metadata },
        riskScore: 25,
        riskFactors: ["rate_limited"],
      });
    } catch (error) {
      console.error("[AuditLogger.logRateLimitExceeded] Failed:", error);
    }
  }

  async logApiRequest(
    userId: string | undefined,
    method: string,
    path: string,
    statusCode: number,
    duration: number,
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    try {
      const level: AuditLogLevel =
        statusCode >= 500 ? "ERROR" : statusCode >= 400 ? "WARNING" : "INFO";
      await this.log({
        userId,
        action: "API_REQUEST",
        level,
        method,
        path,
        statusCode,
        duration,
        message: `${method} ${path} - ${statusCode} (${duration}ms)`,
        metadata,
      });
    } catch (error) {
      console.error("[AuditLogger.logApiRequest] Failed:", error);
    }
  }

  // Query methods - wrapped in try-catch to prevent failures from crashing the application
  // These return empty arrays on failure to maintain consistent return types
  async getUserLogs(userId: string, limit = 100) {
    try {
      return await prisma.auditLog.findMany({
        where: { userId },
        orderBy: { timestamp: "desc" },
        take: limit,
      });
    } catch (error) {
      console.error("[AuditLogger.getUserLogs] Failed:", error);
      return [];
    }
  }

  async getSecurityLogs(limit = 100) {
    try {
      return await prisma.auditLog.findMany({
        where: {
          OR: [
            { level: "SECURITY" },
            { level: "CRITICAL" },
            { action: "SUSPICIOUS_ACTIVITY" },
            { riskScore: { gte: 50 } },
          ],
        },
        orderBy: { timestamp: "desc" },
        take: limit,
      });
    } catch (error) {
      console.error("[AuditLogger.getSecurityLogs] Failed:", error);
      return [];
    }
  }

  async getHighRiskLogs(minRiskScore = 30, limit = 100) {
    try {
      return await prisma.auditLog.findMany({
        where: {
          riskScore: { gte: minRiskScore },
        },
        orderBy: [{ riskScore: "desc" }, { timestamp: "desc" }],
        take: limit,
      });
    } catch (error) {
      console.error("[AuditLogger.getHighRiskLogs] Failed:", error);
      return [];
    }
  }

  async getErrorLogs(limit = 100) {
    try {
      return await prisma.auditLog.findMany({
        where: { level: "ERROR" },
        orderBy: { timestamp: "desc" },
        take: limit,
      });
    } catch (error) {
      console.error("[AuditLogger.getErrorLogs] Failed:", error);
      return [];
    }
  }

  async getLogsBySession(sessionId: string, limit = 500) {
    try {
      return await prisma.auditLog.findMany({
        where: { sessionId },
        orderBy: { timestamp: "asc" },
        take: limit,
      });
    } catch (error) {
      console.error("[AuditLogger.getLogsBySession] Failed:", error);
      return [];
    }
  }

  async getLogsByCorrelation(correlationId: string, limit = 100) {
    try {
      return await prisma.auditLog.findMany({
        where: { correlationId },
        orderBy: { timestamp: "asc" },
        take: limit,
      });
    } catch (error) {
      console.error("[AuditLogger.getLogsByCorrelation] Failed:", error);
      return [];
    }
  }

  async getLogsByCountry(country: string, limit = 100) {
    try {
      return await prisma.auditLog.findMany({
        where: { country },
        orderBy: { timestamp: "desc" },
        take: limit,
      });
    } catch (error) {
      console.error("[AuditLogger.getLogsByCountry] Failed:", error);
      return [];
    }
  }

  async getRecentActivity(hours = 24, limit = 500) {
    try {
      const since = new Date();
      since.setHours(since.getHours() - hours);

      return await prisma.auditLog.findMany({
        where: { timestamp: { gte: since } },
        orderBy: { timestamp: "desc" },
        take: limit,
      });
    } catch (error) {
      console.error("[AuditLogger.getRecentActivity] Failed:", error);
      return [];
    }
  }

  async getLogsByResource(resource: string, resourceId?: string, limit = 100) {
    try {
      return await prisma.auditLog.findMany({
        where: {
          resource,
          ...(resourceId && { resourceId }),
        },
        orderBy: { timestamp: "desc" },
        take: limit,
      });
    } catch (error) {
      console.error("[AuditLogger.getLogsByResource] Failed:", error);
      return [];
    }
  }
}

export const auditLogger = AuditLogger.getInstance();
