// In-memory rate limiter for DDoS protection
// For production with multiple instances, consider using Redis

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

interface RateLimiterOptions {
  maxRequests: number;  // Max requests per window
  windowMs: number;     // Time window in milliseconds
}

const stores = new Map<string, Map<string, RateLimitEntry>>();

export class RateLimiter {
  private store: Map<string, RateLimitEntry>;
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

    // Periodic cleanup of expired entries (every 5 minutes)
    if (typeof setInterval !== 'undefined') {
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
   * Check if request should be allowed
   * @param key - Unique identifier (IP, user ID, email, etc.)
   * @returns Object with allowed status and remaining info
   */
  check(key: string): { allowed: boolean; remaining: number; resetAt: number } {
    const now = Date.now();
    const entry = this.store.get(key);

    if (!entry || entry.resetAt < now) {
      // No entry or expired - create new window
      const resetAt = now + this.windowMs;
      this.store.set(key, { count: 1, resetAt });
      return { allowed: true, remaining: this.maxRequests - 1, resetAt };
    }

    if (entry.count >= this.maxRequests) {
      // Rate limited
      return { allowed: false, remaining: 0, resetAt: entry.resetAt };
    }

    // Increment and allow
    entry.count++;
    return { allowed: true, remaining: this.maxRequests - entry.count, resetAt: entry.resetAt };
  }

  /**
   * Get rate limit headers for response
   */
  getHeaders(result: { remaining: number; resetAt: number }): Record<string, string> {
    return {
      'X-RateLimit-Limit': String(this.maxRequests),
      'X-RateLimit-Remaining': String(Math.max(0, result.remaining)),
      'X-RateLimit-Reset': String(Math.ceil(result.resetAt / 1000)),
    };
  }
}

// Pre-configured rate limiters for different use cases
export const rateLimiters = {
  // Auth endpoints - strict limits
  auth: new RateLimiter('auth', {
    maxRequests: 5,      // 5 attempts
    windowMs: 15 * 60 * 1000,  // per 15 minutes
  }),

  // Password reset - very strict
  passwordReset: new RateLimiter('password-reset', {
    maxRequests: 3,      // 3 attempts
    windowMs: 60 * 60 * 1000,  // per hour
  }),

  // Email verification
  emailVerification: new RateLimiter('email-verification', {
    maxRequests: 5,      // 5 attempts
    windowMs: 60 * 60 * 1000,  // per hour
  }),

  // Waitlist signup
  waitlist: new RateLimiter('waitlist', {
    maxRequests: 3,      // 3 signups
    windowMs: 60 * 60 * 1000,  // per hour per IP
  }),

  // General API - more lenient
  api: new RateLimiter('api', {
    maxRequests: 100,    // 100 requests
    windowMs: 60 * 1000, // per minute
  }),

  // Read operations - lenient (fetching messages, conversations)
  apiRead: new RateLimiter('api-read', {
    maxRequests: 100,    // 100 reads
    windowMs: 60 * 1000, // per minute
  }),

  // Write operations - stricter (sending messages, updates)
  apiWrite: new RateLimiter('api-write', {
    maxRequests: 20,     // 20 writes
    windowMs: 60 * 1000, // per minute
  }),

  // AI operations - strict due to compute cost
  ai: new RateLimiter('ai', {
    maxRequests: 10,     // 10 AI requests
    windowMs: 60 * 1000, // per minute
  }),
};

// Helper to get client IP from request
export function getClientIP(request: Request): string {
  // Check various headers (in order of preference)
  const forwardedFor = request.headers.get('x-forwarded-for');
  if (forwardedFor) {
    // Take first IP if multiple
    return forwardedFor.split(',')[0].trim();
  }

  const realIP = request.headers.get('x-real-ip');
  if (realIP) {
    return realIP;
  }

  const cfConnectingIP = request.headers.get('cf-connecting-ip');
  if (cfConnectingIP) {
    return cfConnectingIP;
  }

  // Fallback
  return 'unknown';
}

/**
 * Check rate limit and return response if exceeded
 * @returns Response if rate limited, null if allowed
 */
export function checkRateLimit(
  request: Request,
  limiter: RateLimiter = rateLimiters.api,
  identifier?: string
): Response | null {
  const key = identifier || getClientIP(request);
  const result = limiter.check(key);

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
      error: 'Too many requests. Please try again later.',
      retryAfter,
    }),
    {
      status: 429,
      headers: {
        'Content-Type': 'application/json',
        'Retry-After': String(retryAfter),
      },
    }
  );
}
