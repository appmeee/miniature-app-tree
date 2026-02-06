import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import {
  verifyTrackingToken,
  recordOpen,
  TRANSPARENT_GIF,
} from "@/lib/email/read-tracking";

/**
 * GET /api/track/open/[token]/pixel.gif
 *
 * Tracking pixel endpoint for email open tracking with signed tokens.
 * When an email client loads this image, we record the open event.
 *
 * Security:
 * - Uses HMAC-signed tokens to prevent URL guessing
 * - Tokens expire after 90 days
 * - IP addresses are hashed before storage (privacy-first)
 *
 * Returns a 1x1 transparent GIF image.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;

  // Always return the transparent GIF immediately for best UX
  // We don't want tracking failures to impact email rendering
  const gifResponse = () =>
    new NextResponse(TRANSPARENT_GIF, {
      status: 200,
      headers: {
        "Content-Type": "image/gif",
        "Content-Length": TRANSPARENT_GIF.length.toString(),
        // Prevent caching so each open is tracked
        "Cache-Control":
          "no-store, no-cache, must-revalidate, proxy-revalidate",
        Pragma: "no-cache",
        Expires: "0",
        // Privacy headers
        "X-Content-Type-Options": "nosniff",
      },
    });

  // Fire and forget: process tracking in background
  processTracking(token, request).catch((err) => {
    console.error("[ReadTracking] Failed to process tracking:", err);
  });

  return gifResponse();
}

/**
 * Process the tracking event asynchronously
 */
async function processTracking(
  token: string,
  request: NextRequest,
): Promise<void> {
  try {
    // Verify the token signature and check expiration
    const trackingId = verifyTrackingToken(token);

    if (!trackingId) {
      console.log("[ReadTracking] Invalid or expired token");
      return;
    }

    // Find the tracking record by trackingId
    const tracking = await prisma.emailTracking.findUnique({
      where: { trackingId },
    });

    if (!tracking) {
      console.log("[ReadTracking] No tracking record found:", trackingId);
      return;
    }

    if (!tracking.isEnabled) {
      console.log("[ReadTracking] Tracking disabled:", trackingId);
      return;
    }

    // Extract IP address (handles proxies)
    const forwarded = request.headers.get("x-forwarded-for");
    const realIp = request.headers.get("x-real-ip");
    const ip = forwarded?.split(",")[0]?.trim() || realIp || "unknown";

    // Extract user agent
    const userAgent = request.headers.get("user-agent") || undefined;

    // Record the open event
    await recordOpen(tracking.messageId, {
      ip,
      userAgent,
      timestamp: new Date(),
    });

    console.log("[ReadTracking] Open recorded for:", {
      trackingId,
      messageId: tracking.messageId,
    });
  } catch (error) {
    // Don't throw - this is fire-and-forget
    console.error("[ReadTracking] Error processing tracking:", error);
  }
}

/**
 * HEAD request support for email clients that pre-check URLs
 */
export async function HEAD() {
  return new NextResponse(null, {
    status: 200,
    headers: {
      "Content-Type": "image/gif",
      "Content-Length": TRANSPARENT_GIF.length.toString(),
      "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
    },
  });
}
