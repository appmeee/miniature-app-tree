import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { TRANSPARENT_GIF, parseUserAgent, hashIp } from "@/lib/email/tracking";

/**
 * GET /api/track/[trackingId]/pixel.gif
 *
 * Tracking pixel endpoint for email open tracking.
 * When an email client loads this image, we record the open.
 *
 * Returns a 1x1 transparent GIF image.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ trackingId: string }> },
) {
  const { trackingId } = await params;

  // Always return the GIF immediately for best UX
  // Process tracking asynchronously
  const response = new NextResponse(TRANSPARENT_GIF, {
    status: 200,
    headers: {
      "Content-Type": "image/gif",
      "Content-Length": TRANSPARENT_GIF.length.toString(),
      // Prevent caching so each open is tracked
      "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
      Pragma: "no-cache",
      Expires: "0",
    },
  });

  // Fire and forget: record the open in background
  recordOpen(trackingId, request).catch((err) => {
    console.error("[ReadTracking] Failed to record open:", err);
  });

  return response;
}

/**
 * Record an email open event
 */
async function recordOpen(
  trackingId: string,
  request: NextRequest,
): Promise<void> {
  try {
    // Find the tracking record
    const tracking = await prisma.emailTracking.findUnique({
      where: { trackingId },
    });

    if (!tracking) {
      // Tracking ID not found - might be old or invalid
      console.log("[ReadTracking] Unknown tracking ID:", trackingId);
      return;
    }

    if (!tracking.isEnabled) {
      // Tracking disabled for this email
      return;
    }

    // Extract metadata from request
    const userAgent = request.headers.get("user-agent");
    const forwarded = request.headers.get("x-forwarded-for");
    const realIp = request.headers.get("x-real-ip");
    const ip = forwarded?.split(",")[0] || realIp || "unknown";

    const { device, browser, os } = parseUserAgent(userAgent);
    const ipHash = ip !== "unknown" ? hashIp(ip) : null;

    // Create the open record
    await prisma.emailOpen.create({
      data: {
        messageId: tracking.messageId,
        trackingId,
        device: device
          ? `${device}${browser ? ` / ${browser}` : ""}${os ? ` (${os})` : ""}`
          : null,
        userAgent: userAgent?.substring(0, 500) || null, // Truncate for storage
        ipHash,
        // Note: For geo lookup, you'd need a service like MaxMind
        // country and region fields are available but we won't populate them here
      },
    });

    // Update the tracking summary
    const now = new Date();
    await prisma.emailTracking.update({
      where: { id: tracking.id },
      data: {
        openCount: { increment: 1 },
        lastOpenAt: now,
        firstOpenAt: tracking.firstOpenAt || now,
      },
    });

    console.log("[ReadTracking] Open recorded:", {
      trackingId,
      messageId: tracking.messageId,
      device,
    });
  } catch (error) {
    // Don't throw - this is fire-and-forget
    console.error("[ReadTracking] Error recording open:", error);
  }
}
