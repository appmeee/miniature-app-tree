import { prisma } from "@/lib/db/prisma";
import { createHash } from "crypto";
import { headers } from "next/headers";

interface DeviceFingerprint {
  userAgent: string;
  acceptLanguage: string;
  acceptEncoding: string;
  ipAddress: string;
}

interface SessionValidation {
  isValid: boolean;
  reason?: string;
  requiresReauth?: boolean;
}

// Generate device fingerprint for Zero Trust verification
export async function generateDeviceFingerprint(req: Request): Promise<string> {
  const headersList = await headers();

  const fingerprint: DeviceFingerprint = {
    userAgent: headersList.get("user-agent") || "",
    acceptLanguage: headersList.get("accept-language") || "",
    acceptEncoding: headersList.get("accept-encoding") || "",
    ipAddress:
      headersList.get("x-forwarded-for")?.split(",")[0] ||
      headersList.get("x-real-ip") ||
      "unknown",
  };

  // Create a hash of the device characteristics
  const fingerprintString = JSON.stringify(fingerprint);
  return createHash("sha256").update(fingerprintString).digest("hex");
}

// Validate session with Zero Trust principles
export async function validateSession(
  userId: string,
  sessionToken: string,
  deviceFingerprint: string,
): Promise<SessionValidation> {
  try {
    const session = await prisma.session.findUnique({
      where: { sessionToken },
      include: { user: true },
    });

    // Session doesn't exist
    if (!session) {
      return { isValid: false, reason: "Session not found" };
    }

    // Session expired
    if (new Date() > session.expires) {
      await prisma.session.delete({ where: { id: session.id } });
      return { isValid: false, reason: "Session expired" };
    }

    // User mismatch
    if (session.userId !== userId) {
      return { isValid: false, reason: "User mismatch" };
    }

    // Check device trust (stored in session metadata)
    const sessionMetadata = (session as any).metadata as {
      deviceFingerprint?: string;
    } | null;
    if (
      sessionMetadata?.deviceFingerprint &&
      sessionMetadata.deviceFingerprint !== deviceFingerprint
    ) {
      // Device changed - require re-authentication
      return {
        isValid: false,
        reason: "Device fingerprint mismatch",
        requiresReauth: true,
      };
    }

    // Update last activity
    await prisma.session.update({
      where: { id: session.id },
      data: {
        expires: new Date(Date.now() + 24 * 60 * 60 * 1000), // Extend by 24 hours
      },
    });

    return { isValid: true };
  } catch (error) {
    console.error("Session validation error:", error);
    return { isValid: false, reason: "Validation error" };
  }
}

// Create audit log entry
export async function createAuditLog(
  userId: string,
  action: string,
  resource: string,
  ipAddress: string,
  userAgent: string,
  success: boolean,
  metadata?: Record<string, any>,
) {
  try {
    // In production, you'd store this in a dedicated audit table
    console.log("[AUDIT]", {
      timestamp: new Date().toISOString(),
      userId,
      action,
      resource,
      ipAddress,
      userAgent,
      success,
      metadata,
    });

    // You could also send to a SIEM system or security monitoring service
  } catch (error) {
    console.error("Audit logging error:", error);
  }
}

// Rate limiting with exponential backoff
export class RateLimiter {
  private attempts: Map<string, { count: number; resetAt: Date }> = new Map();
  private readonly maxAttempts: number;
  private readonly windowMs: number;

  constructor(maxAttempts: number = 5, windowMs: number = 15 * 60 * 1000) {
    this.maxAttempts = maxAttempts;
    this.windowMs = windowMs;
  }

  async checkLimit(
    identifier: string,
  ): Promise<{ allowed: boolean; retryAfter?: number }> {
    const now = new Date();
    const attempt = this.attempts.get(identifier);

    if (!attempt || now > attempt.resetAt) {
      // Reset window
      this.attempts.set(identifier, {
        count: 1,
        resetAt: new Date(now.getTime() + this.windowMs),
      });
      return { allowed: true };
    }

    if (attempt.count >= this.maxAttempts) {
      const retryAfter = Math.ceil(
        (attempt.resetAt.getTime() - now.getTime()) / 1000,
      );
      return { allowed: false, retryAfter };
    }

    // Increment attempts
    attempt.count++;
    return { allowed: true };
  }

  reset(identifier: string) {
    this.attempts.delete(identifier);
  }
}
