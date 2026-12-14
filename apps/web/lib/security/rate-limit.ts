// In-memory rate limiter for DDoS protection
// For production with multiple instances, consider using Redis

import { isIP } from "node:net";

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

interface RateLimiterOptions {
  maxRequests: number; // Max requests per window
  windowMs: number; // Time window in milliseconds
}

interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

export const UNKNOWN_CLIENT_IP = "unknown";
export const CLIENT_ADDRESS_NOT_AVAILABLE = "not-available";

const stores = new Map<string, Map<string, RateLimitEntry>>();
const locks = new Map<string, Map<string, Promise<RateLimitResult>>>();

export class RateLimiter {
  private store: Map<string, RateLimitEntry>;
  private lockStore: Map<string, Promise<RateLimitResult>>;
  private maxRequests: number;
  private windowMs: number;

  constructor(name: string, options: RateLimiterOptions) {
    this.maxRequests = options.maxRequests;
    this.windowMs = options.windowMs;

    // Get or create store for this limiter
    if (!stores.has(name)) {
      stores.set(name, new Map());
    }
    this.store = stores.get(name)!;

    // Get or create lock store for this limiter
    if (!locks.has(name)) {
      locks.set(name, new Map());
    }
    this.lockStore = locks.get(name)!;

    // Periodic cleanup of expired entries (every 5 minutes)
    if (typeof setInterval !== "undefined") {
      setInterval(() => this.cleanup(), 5 * 60 * 1000);
    }
  }

  private cleanup(): void {
    const now = Date.now();
    for (const [key, entry] of this.store.entries()) {
      if (entry.resetAt < now) {
        this.store.delete(key);
      }
    }
  }

  /**
   * Atomic check-and-increment operation
   * Performs read, check, and write in a single synchronous block
   */
  private checkAndIncrement(key: string): RateLimitResult {
    const now = Date.now();
    if (key === CLIENT_ADDRESS_NOT_AVAILABLE) {
      return {
        allowed: true,
        remaining: this.maxRequests,
        resetAt: now + this.windowMs,
      };
    }
    const entry = this.store.get(key);

    if (!entry || entry.resetAt < now) {
      // No entry or expired - create new window with count already at 1
      const resetAt = now + this.windowMs;
      this.store.set(key, { count: 1, resetAt });
      return { allowed: true, remaining: this.maxRequests - 1, resetAt };
    }

    if (entry.count >= this.maxRequests) {
      // Rate limited - don't increment
      return { allowed: false, remaining: 0, resetAt: entry.resetAt };
    }

    // Atomically increment and return result
    // Pre-increment ensures we count this request before returning
    const newCount = ++entry.count;
    return {
      allowed: true,
      remaining: this.maxRequests - newCount,
      resetAt: entry.resetAt,
    };
  }

  /**
   * Check if request should be allowed (async for mutex support)
   * Uses a per-key lock to ensure atomic check-and-increment under concurrent requests
   * @param key - Unique identifier (IP, user ID, email, etc.)
   * @returns Promise with allowed status and remaining info
   */
  async check(key: string): Promise<RateLimitResult> {
    // Wait for any existing operation on this key to complete
    const existingLock = this.lockStore.get(key);
    if (existingLock) {
      await existingLock;
    }

    // Create a new lock for this operation
    let resolve: (result: RateLimitResult) => void;
    const lockPromise = new Promise<RateLimitResult>((r) => {
      resolve = r;
    });
    this.lockStore.set(key, lockPromise);

    try {
      // Perform atomic check-and-increment
      const result = this.checkAndIncrement(key);
      resolve!(result);
      return result;
    } finally {
      // Clean up lock after operation completes
      // Use queueMicrotask to ensure waiting callers see the result first
      queueMicrotask(() => {
        if (this.lockStore.get(key) === lockPromise) {
          this.lockStore.delete(key);
        }
      });
    }
  }

  /**
   * Synchronous check - use only when you're certain there's no concurrent access
   * @param key - Unique identifier (IP, user ID, email, etc.)
   * @returns Object with allowed status and remaining info
   */
  checkSync(key: string): RateLimitResult {
    return this.checkAndIncrement(key);
  }

  clear(key: string): void {
    this.store.delete(key);
  }

  refund(key: string): void {
    const entry = this.store.get(key);
    if (!entry || entry.resetAt < Date.now() || entry.count === 0) {
      return;
    }
    entry.count -= 1;
  }

  /**
   * Get rate limit headers for response
   */
  getHeaders(result: {
    remaining: number;
    resetAt: number;
  }): Record<string, string> {
    return {
      "X-RateLimit-Limit": String(this.maxRequests),
      "X-RateLimit-Remaining": String(Math.max(0, result.remaining)),
      "X-RateLimit-Reset": String(Math.ceil(result.resetAt / 1000)),
    };
  }
}

// Pre-configured rate limiters for different use cases
export const rateLimiters = {
  // Auth endpoints - strict limits
  auth: new RateLimiter("auth", {
    maxRequests: 5, // 5 attempts
    windowMs: 15 * 60 * 1000, // per 15 minutes
  }),

  // Password reset - very strict
  passwordReset: new RateLimiter("password-reset", {
    maxRequests: 3, // 3 attempts
    windowMs: 60 * 60 * 1000, // per hour
  }),

  // Email verification
  emailVerification: new RateLimiter("email-verification", {
    maxRequests: 5, // 5 attempts
    windowMs: 60 * 60 * 1000, // per hour
  }),

  // Waitlist signup
  waitlist: new RateLimiter("waitlist", {
    maxRequests: 3, // 3 signups
    windowMs: 60 * 60 * 1000, // per hour per IP
  }),

  // General API - more lenient
  api: new RateLimiter("api", {
    maxRequests: 100, // 100 requests
    windowMs: 60 * 1000, // per minute
  }),

  // Read operations - lenient (fetching messages, conversations)
  apiRead: new RateLimiter("api-read", {
    maxRequests: 100, // 100 reads
    windowMs: 60 * 1000, // per minute
  }),

  // Write operations - stricter (sending messages, updates)
  apiWrite: new RateLimiter("api-write", {
    maxRequests: 20, // 20 writes
    windowMs: 60 * 1000, // per minute
  }),

  // AI operations - strict due to compute cost
  ai: new RateLimiter("ai", {
    maxRequests: 10, // 10 AI requests
    windowMs: 60 * 1000, // per minute
  }),

  passwordResetByEmail: new RateLimiter("password-reset-by-email", {
    maxRequests: 3,
    windowMs: 60 * 60 * 1000,
  }),

  verificationEmailByEmail: new RateLimiter("verification-email-by-email", {
    maxRequests: 3,
    windowMs: 60 * 60 * 1000,
  }),

  signInByAddress: new RateLimiter("sign-in-by-address", {
    maxRequests: 20,
    windowMs: 15 * 60 * 1000,
  }),

  signupByEmail: new RateLimiter("signup-by-email", {
    maxRequests: 5,
    windowMs: 60 * 60 * 1000,
  }),

  confirmationMail: new RateLimiter("confirmation-mail", {
    maxRequests: 2,
    windowMs: 24 * 60 * 60 * 1000,
  }),

  signupWithoutAddress: new RateLimiter("signup-without-address", {
    maxRequests: 30,
    windowMs: 15 * 60 * 1000,
  }),

  contactSalesWithoutAddress: new RateLimiter("contact-sales-without-address", {
    maxRequests: 20,
    windowMs: 60 * 60 * 1000,
  }),

  waitlistWithoutAddress: new RateLimiter("waitlist-without-address", {
    maxRequests: 20,
    windowMs: 60 * 60 * 1000,
  }),
  aiConnectionKeys: new RateLimiter("ai-connection-keys", {
    maxRequests: 5,
    windowMs: 10 * 60 * 1000,
  }),
};

export async function refusalWithoutAddress(
  address: string,
  limiter: RateLimiter,
  sharedKey: string,
): Promise<Response | null> {
  if (address !== CLIENT_ADDRESS_NOT_AVAILABLE) {
    return null;
  }
  const result = await limiter.check(sharedKey);
  return result.allowed ? null : rateLimitResponse(result.resetAt);
}

export async function confirmationMailAllowed(
  recipient: string,
): Promise<boolean> {
  const result = await rateLimiters.confirmationMail.check(
    `confirmation-mail:${recipient.trim().toLowerCase()}`,
  );
  return result.allowed;
}

function forwardingHeadersTrusted(): boolean {
  const setting = (process.env.TRUST_PROXY ?? "").trim().toLowerCase();
  return setting !== "false" && setting !== "0";
}

const LONGEST_ADDRESS_LENGTH = 45;
const BRACKETED_ADDRESS = /^\[([^\]]*)\](?::\d{1,5})?$/;
const IPV4_WITH_PORT = /^(\d{1,3}(?:\.\d{1,3}){3}):\d{1,5}$/;

function withoutPortOrBrackets(value: string): string {
  const bracketed = BRACKETED_ADDRESS.exec(value);
  if (bracketed) {
    return bracketed[1];
  }
  const ipv4WithPort = IPV4_WITH_PORT.exec(value);
  return ipv4WithPort ? ipv4WithPort[1] : value;
}

function wellFormedAddress(value: string | null | undefined): string | null {
  const candidate = value?.trim() ?? "";
  if (candidate.includes("%")) {
    return null;
  }
  const address = withoutPortOrBrackets(candidate);
  if (address.length > LONGEST_ADDRESS_LENGTH) {
    return null;
  }
  return isIP(address) === 0 ? null : address;
}

// Helper to get client IP from request
export function getClientIP(request: Request): string {
  if (!forwardingHeadersTrusted()) {
    return CLIENT_ADDRESS_NOT_AVAILABLE;
  }

  // Check various headers (in order of preference)
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    // Take first IP if multiple
    const firstForwarded = wellFormedAddress(forwardedFor.split(",")[0]);
    if (firstForwarded) {
      return firstForwarded;
    }
  }

  const realIP = wellFormedAddress(request.headers.get("x-real-ip"));
  if (realIP) {
    return realIP;
  }

  const cfConnectingIP = wellFormedAddress(
    request.headers.get("cf-connecting-ip"),
  );
  if (cfConnectingIP) {
    return cfConnectingIP;
  }

  // Fallback
  return UNKNOWN_CLIENT_IP;
}

/**
 * Check rate limit and return response if exceeded (async for atomic operations)
 * @returns Promise with Response if rate limited, null if allowed
 */
export async function checkRateLimit(
  request: Request,
  limiter: RateLimiter = rateLimiters.api,
  identifier?: string,
): Promise<Response | null> {
  const key = identifier || getClientIP(request);
  const result = await limiter.check(key);

  if (!result.allowed) {
    return rateLimitResponse(result.resetAt);
  }

  return null;
}

/**
 * Synchronous check rate limit - use only when certain there's no concurrent access
 * @returns Response if rate limited, null if allowed
 */
export function checkRateLimitSync(
  request: Request,
  limiter: RateLimiter = rateLimiters.api,
  identifier?: string,
): Response | null {
  const key = identifier || getClientIP(request);
  const result = limiter.checkSync(key);

  if (!result.allowed) {
    return rateLimitResponse(result.resetAt);
  }

  return null;
}

// Utility function to create rate limit response
export function rateLimitResponse(resetAt: number): Response {
  const retryAfter = Math.ceil((resetAt - Date.now()) / 1000);
  return new Response(
    JSON.stringify({
      error: "Too many requests. Please try again later.",
      retryAfter,
    }),
    {
      status: 429,
      headers: {
        "Content-Type": "application/json",
        "Retry-After": String(retryAfter),
      },
    },
  );
}
