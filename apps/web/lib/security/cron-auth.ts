import { timingSafeEqual } from "crypto";

/**
 * Verify cron request authorization using timing-safe comparison.
 * Returns true if the auth header matches Bearer <CRON_SECRET>.
 */
export function verifyCronSecret(authHeader: string | null): boolean {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || !authHeader) return false;

  const expected = `Bearer ${cronSecret}`;
  const a = Buffer.from(authHeader);
  const b = Buffer.from(expected);

  if (a.length !== b.length) {
    // Perform a dummy comparison to prevent length-based timing leaks
    timingSafeEqual(b, b);
    return false;
  }

  return timingSafeEqual(a, b);
}
