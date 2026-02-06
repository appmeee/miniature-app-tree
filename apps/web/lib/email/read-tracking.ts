import { createHmac, randomBytes, timingSafeEqual } from "crypto";
import { prisma } from "@/lib/db/prisma";
import { z } from "zod";

/**
 * Read Tracking Module
 *
 * Provides secure email open tracking with signed tokens to prevent URL guessing.
 * Uses HMAC-SHA256 for token generation and verification.
 */

// Token expiration: 90 days (in milliseconds)
const TOKEN_EXPIRATION_MS = 90 * 24 * 60 * 60 * 1000;

/**
 * Get the signing key from environment or throw
 */
function getSigningKey(): string {
  const key = process.env.ENCRYPTION_KEY;
  if (!key) {
    throw new Error(
      "ENCRYPTION_KEY environment variable is required for read tracking",
    );
  }
  return key;
}

/**
 * Generate HMAC signature for a message ID
 */
function generateSignature(messageId: string, timestamp: number): string {
  const hmac = createHmac("sha256", getSigningKey());
  hmac.update(`${messageId}:${timestamp}`);
  return hmac.digest("hex").substring(0, 16); // Truncate for URL-friendliness
}

/**
 * Generate a unique tracking ID
 */
function generateTrackingId(): string {
  return randomBytes(12).toString("hex");
}

/**
 * Token structure: trackingId.timestamp.signature
 */
interface TokenParts {
  trackingId: string;
  timestamp: number;
  signature: string;
}

/**
 * Encode token parts into a URL-safe string
 */
function encodeToken(parts: TokenParts): string {
  const data = `${parts.trackingId}.${parts.timestamp}.${parts.signature}`;
  return Buffer.from(data).toString("base64url");
}

/**
 * Decode a token string into its parts
 */
function decodeToken(token: string): TokenParts | null {
  try {
    const decoded = Buffer.from(token, "base64url").toString("utf8");
    const [trackingId, timestampStr, signature] = decoded.split(".");

    if (!trackingId || !timestampStr || !signature) {
      return null;
    }

    const timestamp = parseInt(timestampStr, 10);
    if (isNaN(timestamp)) {
      return null;
    }

    return { trackingId, timestamp, signature };
  } catch {
    return null;
  }
}

/**
 * Verify a token's signature
 */
function verifySignature(
  trackingId: string,
  timestamp: number,
  providedSignature: string,
): boolean {
  try {
    const expectedSignature = generateSignature(trackingId, timestamp);
    const expected = Buffer.from(expectedSignature);
    const provided = Buffer.from(providedSignature);

    if (expected.length !== provided.length) {
      return false;
    }

    return timingSafeEqual(expected, provided);
  } catch {
    return false;
  }
}

/**
 * Check if a token has expired
 */
function isTokenExpired(timestamp: number): boolean {
  const now = Date.now();
  return now - timestamp > TOKEN_EXPIRATION_MS;
}

// ============================================================================
// Public API
// ============================================================================

/**
 * Tracking pixel generation result
 */
export interface TrackingPixelResult {
  trackingId: string;
  token: string;
  pixelUrl: string;
  pixelHtml: string;
}

/**
 * Generate a tracking pixel URL and HTML for a message
 *
 * @param messageId - The internal message ID to track
 * @returns TrackingPixelResult with URL and HTML snippet
 */
export async function generateTrackingPixel(
  messageId: string,
): Promise<TrackingPixelResult> {
  const trackingId = generateTrackingId();
  const timestamp = Date.now();
  const signature = generateSignature(trackingId, timestamp);

  const token = encodeToken({ trackingId, timestamp, signature });

  // Determine base URL
  const baseUrl = process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : process.env.NEXTAUTH_URL || "http://localhost:3000";

  const pixelUrl = `${baseUrl}/api/track/open/${token}/pixel.gif`;

  // Generate HTML for embedding in emails
  const pixelHtml = `<img src="${pixelUrl}" width="1" height="1" alt="" style="display:none;width:1px;height:1px;border:0;" aria-hidden="true" />`;

  // Create tracking record in database
  await prisma.emailTracking.create({
    data: {
      messageId,
      trackingId,
      isEnabled: true,
      openCount: 0,
    },
  });

  return {
    trackingId,
    token,
    pixelUrl,
    pixelHtml,
  };
}

/**
 * Verify a tracking token and return the tracking ID if valid
 *
 * @param token - The signed token from the URL
 * @returns The tracking ID if valid, null otherwise
 */
export function verifyTrackingToken(token: string): string | null {
  const parts = decodeToken(token);
  if (!parts) {
    return null;
  }

  // Check expiration
  if (isTokenExpired(parts.timestamp)) {
    console.log("[ReadTracking] Token expired:", {
      trackingId: parts.trackingId,
    });
    return null;
  }

  // Verify signature
  if (!verifySignature(parts.trackingId, parts.timestamp, parts.signature)) {
    console.log("[ReadTracking] Invalid signature");
    return null;
  }

  return parts.trackingId;
}

/**
 * Open event metadata schema
 */
export const openMetadataSchema = z.object({
  ip: z.string().optional(),
  userAgent: z.string().optional(),
  timestamp: z.date().optional(),
});

export type OpenMetadata = z.infer<typeof openMetadataSchema>;

/**
 * Record an email open event
 *
 * @param messageId - The internal message ID (from tracking record)
 * @param metadata - Optional metadata about the open event
 */
export async function recordOpen(
  messageId: string,
  metadata: OpenMetadata = {},
): Promise<void> {
  const { ip, userAgent, timestamp = new Date() } = metadata;

  // Find the tracking record
  const tracking = await prisma.emailTracking.findUnique({
    where: { messageId },
  });

  if (!tracking) {
    console.log(
      "[ReadTracking] No tracking record found for messageId:",
      messageId,
    );
    return;
  }

  if (!tracking.isEnabled) {
    console.log("[ReadTracking] Tracking disabled for messageId:", messageId);
    return;
  }

  // Hash IP for privacy
  let ipHash: string | null = null;
  if (ip && ip !== "unknown") {
    const hmac = createHmac("sha256", getSigningKey());
    hmac.update(ip);
    ipHash = hmac.digest("hex").substring(0, 16);
  }

  // Parse device info from user agent
  const device = parseDevice(userAgent);

  // Create the open record
  await prisma.emailOpen.create({
    data: {
      messageId,
      trackingId: tracking.trackingId,
      openedAt: timestamp,
      device,
      userAgent: userAgent?.substring(0, 500) || null,
      ipHash,
    },
  });

  // Update tracking summary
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
    messageId,
    trackingId: tracking.trackingId,
    device,
  });
}

/**
 * Open statistics result
 */
export interface OpenStats {
  messageId: string;
  trackingId: string;
  openCount: number;
  uniqueOpens: number;
  firstOpenAt: Date | null;
  lastOpenAt: Date | null;
  isEnabled: boolean;
  opens: Array<{
    id: string;
    openedAt: Date;
    device: string | null;
    country: string | null;
    region: string | null;
  }>;
}

/**
 * Get open statistics for a message
 *
 * @param messageId - The internal message ID
 * @returns Open statistics or null if not tracked
 */
export async function getOpenStats(
  messageId: string,
): Promise<OpenStats | null> {
  const tracking = await prisma.emailTracking.findUnique({
    where: { messageId },
  });

  if (!tracking) {
    return null;
  }

  // Get all opens for this message
  const opens = await prisma.emailOpen.findMany({
    where: { messageId },
    orderBy: { openedAt: "desc" },
    select: {
      id: true,
      openedAt: true,
      device: true,
      country: true,
      region: true,
      ipHash: true,
    },
  });

  // Calculate unique opens (by IP hash)
  const uniqueIps = new Set(opens.map((o) => o.ipHash).filter(Boolean));
  const uniqueOpens = uniqueIps.size || (opens.length > 0 ? 1 : 0);

  return {
    messageId: tracking.messageId,
    trackingId: tracking.trackingId,
    openCount: tracking.openCount,
    uniqueOpens,
    firstOpenAt: tracking.firstOpenAt,
    lastOpenAt: tracking.lastOpenAt,
    isEnabled: tracking.isEnabled,
    opens: opens.map((o) => ({
      id: o.id,
      openedAt: o.openedAt,
      device: o.device,
      country: o.country,
      region: o.region,
    })),
  };
}

/**
 * Disable tracking for a message
 *
 * @param messageId - The internal message ID
 */
export async function disableTracking(messageId: string): Promise<void> {
  await prisma.emailTracking.update({
    where: { messageId },
    data: { isEnabled: false },
  });
}

/**
 * Enable tracking for a message
 *
 * @param messageId - The internal message ID
 */
export async function enableTracking(messageId: string): Promise<void> {
  await prisma.emailTracking.update({
    where: { messageId },
    data: { isEnabled: true },
  });
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Parse device type from user agent
 */
function parseDevice(userAgent: string | null | undefined): string | null {
  if (!userAgent) return null;

  const ua = userAgent.toLowerCase();

  // Detect device type
  let device = "Desktop";
  if (/mobile|android|iphone|ipod/i.test(ua)) {
    device = "Mobile";
  } else if (/tablet|ipad/i.test(ua)) {
    device = "Tablet";
  }

  // Detect browser/client
  let browser = "";
  if (/outlook/i.test(ua)) {
    browser = "Outlook";
  } else if (/thunderbird/i.test(ua)) {
    browser = "Thunderbird";
  } else if (/googleimageproxy/i.test(ua)) {
    browser = "Gmail";
  } else if (/yahoo/i.test(ua)) {
    browser = "Yahoo Mail";
  } else if (/chrome/i.test(ua) && !/edg/i.test(ua)) {
    browser = "Chrome";
  } else if (/firefox/i.test(ua)) {
    browser = "Firefox";
  } else if (/safari/i.test(ua) && !/chrome/i.test(ua)) {
    browser = "Safari";
  } else if (/edg/i.test(ua)) {
    browser = "Edge";
  }

  // Detect OS
  let os = "";
  if (/windows/i.test(ua)) {
    os = "Windows";
  } else if (/mac/i.test(ua)) {
    os = "macOS";
  } else if (/linux/i.test(ua)) {
    os = "Linux";
  } else if (/android/i.test(ua)) {
    os = "Android";
  } else if (/iphone|ipad|ipod/i.test(ua)) {
    os = "iOS";
  }

  const parts = [device, browser, os].filter(Boolean);
  return parts.join(" / ") || null;
}

/**
 * 1x1 transparent GIF as a Buffer (43 bytes)
 */
export const TRANSPARENT_GIF = Buffer.from([
  0x47,
  0x49,
  0x46,
  0x38,
  0x39,
  0x61, // GIF89a
  0x01,
  0x00,
  0x01,
  0x00, // 1x1
  0x80,
  0x00,
  0x00, // Global color table flag
  0xff,
  0xff,
  0xff, // White
  0x00,
  0x00,
  0x00, // Black
  0x21,
  0xf9,
  0x04, // Graphics control extension
  0x01,
  0x00,
  0x00,
  0x00,
  0x00, // Transparent
  0x2c, // Image descriptor
  0x00,
  0x00,
  0x00,
  0x00, // Position
  0x01,
  0x00,
  0x01,
  0x00, // 1x1 again
  0x00, // No local color table
  0x02,
  0x02,
  0x44,
  0x01,
  0x00, // LZW minimum code size + data
  0x3b, // GIF trailer
]);
