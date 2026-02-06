import { randomBytes } from "crypto";

/**
 * Email open tracking utilities.
 *
 * How it works:
 * 1. When sending an email, generateTrackingPixel() creates a unique tracking URL
 * 2. The HTML body includes an invisible 1x1 pixel image from that URL
 * 3. When the recipient opens the email, their client loads the image
 * 4. Our pixel endpoint records the open with metadata
 */

/**
 * Generate a cryptographically secure tracking ID
 */
export function generateTrackingId(): string {
  return randomBytes(16).toString("hex");
}

/**
 * Get the base URL for tracking (handles dev vs production)
 */
export function getTrackingBaseUrl(): string {
  // In production, use the actual domain
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  // In development, use NEXTAUTH_URL or localhost
  return process.env.NEXTAUTH_URL || "http://localhost:3000";
}

/**
 * Generate the tracking pixel URL for a given tracking ID
 */
export function getTrackingPixelUrl(trackingId: string): string {
  const baseUrl = getTrackingBaseUrl();
  return `${baseUrl}/api/track/${trackingId}/pixel.gif`;
}

/**
 * Generate an HTML img tag for the tracking pixel
 * Uses a transparent 1x1 GIF that's invisible to the recipient
 */
export function generateTrackingPixelHtml(trackingId: string): string {
  const pixelUrl = getTrackingPixelUrl(trackingId);

  // The image is:
  // - 1x1 pixel (invisible)
  // - display: none as backup (some clients strip style)
  // - alt="" for accessibility
  // - aria-hidden to hide from screen readers
  return `<img src="${pixelUrl}" width="1" height="1" alt="" style="display:none;width:1px;height:1px;border:0;" aria-hidden="true" />`;
}

/**
 * Inject tracking pixel into HTML email body
 * Adds the pixel just before the closing body tag
 */
export function injectTrackingPixel(
  htmlBody: string,
  trackingId: string,
): string {
  const pixel = generateTrackingPixelHtml(trackingId);

  // Try to inject before </body>
  if (htmlBody.toLowerCase().includes("</body>")) {
    return htmlBody.replace(/<\/body>/i, `${pixel}</body>`);
  }

  // Fallback: append to end
  return htmlBody + pixel;
}

/**
 * Parse user agent to extract device/browser info
 */
export function parseUserAgent(userAgent: string | null): {
  device: string | null;
  browser: string | null;
  os: string | null;
} {
  if (!userAgent) {
    return { device: null, browser: null, os: null };
  }

  let device: string | null = null;
  let browser: string | null = null;
  let os: string | null = null;

  // Detect device type
  if (/mobile/i.test(userAgent)) {
    device = "Mobile";
  } else if (/tablet|ipad/i.test(userAgent)) {
    device = "Tablet";
  } else {
    device = "Desktop";
  }

  // Detect browser
  if (/chrome/i.test(userAgent) && !/edg/i.test(userAgent)) {
    browser = "Chrome";
  } else if (/firefox/i.test(userAgent)) {
    browser = "Firefox";
  } else if (/safari/i.test(userAgent) && !/chrome/i.test(userAgent)) {
    browser = "Safari";
  } else if (/edg/i.test(userAgent)) {
    browser = "Edge";
  } else if (/outlook/i.test(userAgent)) {
    browser = "Outlook";
  } else if (/thunderbird/i.test(userAgent)) {
    browser = "Thunderbird";
  }

  // Detect OS
  if (/windows/i.test(userAgent)) {
    os = "Windows";
  } else if (/mac/i.test(userAgent)) {
    os = "macOS";
  } else if (/linux/i.test(userAgent)) {
    os = "Linux";
  } else if (/android/i.test(userAgent)) {
    os = "Android";
  } else if (/iphone|ipad|ipod/i.test(userAgent)) {
    os = "iOS";
  }

  return { device, browser, os };
}

/**
 * Hash an IP address for privacy-preserving analytics
 * We store a hash instead of the actual IP
 */
export function hashIp(ip: string): string {
  const crypto = require("crypto");
  const salt = process.env.ENCRYPTION_KEY || "default-salt";
  return crypto
    .createHash("sha256")
    .update(ip + salt)
    .digest("hex")
    .substring(0, 16); // Truncate for storage efficiency
}

/**
 * 1x1 transparent GIF as a Buffer
 * This is the smallest valid GIF file (43 bytes)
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
