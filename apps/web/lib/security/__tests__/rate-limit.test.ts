import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  RateLimiter,
  rateLimiters,
  getClientIP,
  checkRateLimit,
  checkRateLimitSync,
  rateLimitResponse,
} from "../rate-limit";

describe("RateLimiter", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("constructor", () => {
    it("should create a rate limiter with specified options", () => {
      const limiter = new RateLimiter("test-constructor", {
        maxRequests: 10,
        windowMs: 60000,
      });

      const result = limiter.checkSync("test-key");
      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(9);
    });

    it("should share store across instances with the same name", () => {
      const limiter1 = new RateLimiter("shared-store-test", {
        maxRequests: 5,
        windowMs: 60000,
      });
      const limiter2 = new RateLimiter("shared-store-test", {
        maxRequests: 5,
        windowMs: 60000,
      });

      limiter1.checkSync("shared-key");
      limiter1.checkSync("shared-key");

      const result = limiter2.checkSync("shared-key");
      expect(result.remaining).toBe(2);
    });

    it("should isolate stores for different limiter names", () => {
      const limiter1 = new RateLimiter("isolated-store-1", {
        maxRequests: 5,
        windowMs: 60000,
      });
      const limiter2 = new RateLimiter("isolated-store-2", {
        maxRequests: 5,
        windowMs: 60000,
      });

      limiter1.checkSync("same-key");
      limiter1.checkSync("same-key");
      limiter1.checkSync("same-key");

      const result = limiter2.checkSync("same-key");
      expect(result.remaining).toBe(4);
    });
  });

  describe("checkSync", () => {
    it("should allow requests within the limit", () => {
      const limiter = new RateLimiter("check-sync-basic", {
        maxRequests: 5,
        windowMs: 60000,
      });

      for (let i = 0; i < 5; i++) {
        const result = limiter.checkSync("user-1");
        expect(result.allowed).toBe(true);
        expect(result.remaining).toBe(4 - i);
      }
    });

    it("should block requests exceeding the limit", () => {
      const limiter = new RateLimiter("check-sync-block", {
        maxRequests: 3,
        windowMs: 60000,
      });

      limiter.checkSync("user-1");
      limiter.checkSync("user-1");
      limiter.checkSync("user-1");

      const result = limiter.checkSync("user-1");
      expect(result.allowed).toBe(false);
      expect(result.remaining).toBe(0);
    });

    it("should track different keys independently", () => {
      const limiter = new RateLimiter("check-sync-keys", {
        maxRequests: 2,
        windowMs: 60000,
      });

      limiter.checkSync("user-a");
      limiter.checkSync("user-a");

      const resultA = limiter.checkSync("user-a");
      expect(resultA.allowed).toBe(false);

      const resultB = limiter.checkSync("user-b");
      expect(resultB.allowed).toBe(true);
      expect(resultB.remaining).toBe(1);
    });

    it("should return correct resetAt timestamp", () => {
      const now = Date.now();
      vi.setSystemTime(now);

      const limiter = new RateLimiter("check-sync-reset", {
        maxRequests: 5,
        windowMs: 60000,
      });

      const result = limiter.checkSync("user-1");
      expect(result.resetAt).toBe(now + 60000);
    });

    it("should not increment count when rate limited", () => {
      const limiter = new RateLimiter("check-sync-no-increment", {
        maxRequests: 2,
        windowMs: 60000,
      });

      limiter.checkSync("user-1");
      limiter.checkSync("user-1");

      // These should not increment the count
      limiter.checkSync("user-1");
      limiter.checkSync("user-1");
      limiter.checkSync("user-1");

      // After window expires, should still only be at 0 remaining
      const result = limiter.checkSync("user-1");
      expect(result.allowed).toBe(false);
      expect(result.remaining).toBe(0);
    });
  });

  describe("check (async)", () => {
    it("should allow requests within the limit", async () => {
      const limiter = new RateLimiter("check-async-basic", {
        maxRequests: 5,
        windowMs: 60000,
      });

      for (let i = 0; i < 5; i++) {
        const result = await limiter.check("user-1");
        expect(result.allowed).toBe(true);
        expect(result.remaining).toBe(4 - i);
      }
    });

    it("should block requests exceeding the limit", async () => {
      const limiter = new RateLimiter("check-async-block", {
        maxRequests: 3,
        windowMs: 60000,
      });

      await limiter.check("user-1");
      await limiter.check("user-1");
      await limiter.check("user-1");

      const result = await limiter.check("user-1");
      expect(result.allowed).toBe(false);
      expect(result.remaining).toBe(0);
    });

    it("should handle concurrent requests with mutex", async () => {
      const limiter = new RateLimiter("check-async-concurrent", {
        maxRequests: 5,
        windowMs: 60000,
      });

      // Fire multiple concurrent requests
      const promises = Array(5)
        .fill(null)
        .map(() => limiter.check("concurrent-user"));

      const results = await Promise.all(promises);

      // All should be allowed
      results.forEach((result) => {
        expect(result.allowed).toBe(true);
      });

      // The remaining counts should be unique (4, 3, 2, 1, 0)
      const remainingCounts = results
        .map((r) => r.remaining)
        .sort((a, b) => b - a);
      expect(remainingCounts).toEqual([4, 3, 2, 1, 0]);
    });

    it("should prevent race conditions with concurrent limit-edge requests", async () => {
      const limiter = new RateLimiter("check-async-race", {
        maxRequests: 3,
        windowMs: 60000,
      });

      // Use up 2 of 3 allowed requests
      await limiter.check("race-user");
      await limiter.check("race-user");

      // Fire 5 concurrent requests when only 1 slot remains
      const promises = Array(5)
        .fill(null)
        .map(() => limiter.check("race-user"));

      const results = await Promise.all(promises);

      // Exactly 1 should be allowed
      const allowedCount = results.filter((r) => r.allowed).length;
      expect(allowedCount).toBe(1);
    });
  });

  describe("window expiry", () => {
    it("should reset count after window expires", () => {
      const limiter = new RateLimiter("window-expiry-basic", {
        maxRequests: 2,
        windowMs: 60000,
      });

      limiter.checkSync("user-1");
      limiter.checkSync("user-1");

      const blockedResult = limiter.checkSync("user-1");
      expect(blockedResult.allowed).toBe(false);

      // Advance time past the window
      vi.advanceTimersByTime(60001);

      const allowedResult = limiter.checkSync("user-1");
      expect(allowedResult.allowed).toBe(true);
      expect(allowedResult.remaining).toBe(1);
    });

    it("should create new window with fresh resetAt", () => {
      const now = Date.now();
      vi.setSystemTime(now);

      const limiter = new RateLimiter("window-expiry-reset", {
        maxRequests: 5,
        windowMs: 30000,
      });

      const firstResult = limiter.checkSync("user-1");
      expect(firstResult.resetAt).toBe(now + 30000);

      // Advance time past the window
      vi.advanceTimersByTime(30001);

      const newResult = limiter.checkSync("user-1");
      expect(newResult.resetAt).toBe(now + 30001 + 30000);
      expect(newResult.remaining).toBe(4);
    });

    it("should maintain window until full expiry", () => {
      const limiter = new RateLimiter("window-maintain", {
        maxRequests: 3,
        windowMs: 60000,
      });

      limiter.checkSync("user-1");

      // Advance time but not past window
      vi.advanceTimersByTime(30000);

      const midResult = limiter.checkSync("user-1");
      expect(midResult.remaining).toBe(1);

      // Advance more but still within window
      vi.advanceTimersByTime(20000);

      const stillInWindow = limiter.checkSync("user-1");
      expect(stillInWindow.remaining).toBe(0);

      // Now pass the window
      vi.advanceTimersByTime(15000);

      const newWindow = limiter.checkSync("user-1");
      expect(newWindow.remaining).toBe(2);
    });

    it("should handle async check with window expiry", async () => {
      const limiter = new RateLimiter("window-expiry-async", {
        maxRequests: 2,
        windowMs: 60000,
      });

      await limiter.check("user-1");
      await limiter.check("user-1");

      const blocked = await limiter.check("user-1");
      expect(blocked.allowed).toBe(false);

      vi.advanceTimersByTime(60001);

      const allowed = await limiter.check("user-1");
      expect(allowed.allowed).toBe(true);
    });
  });

  describe("getHeaders", () => {
    it("should return correct rate limit headers", () => {
      const limiter = new RateLimiter("headers-basic", {
        maxRequests: 100,
        windowMs: 60000,
      });

      const result = limiter.checkSync("user-1");
      const headers = limiter.getHeaders(result);

      expect(headers["X-RateLimit-Limit"]).toBe("100");
      expect(headers["X-RateLimit-Remaining"]).toBe("99");
      expect(headers["X-RateLimit-Reset"]).toBeDefined();
    });

    it("should return 0 remaining when negative", () => {
      const limiter = new RateLimiter("headers-negative", {
        maxRequests: 1,
        windowMs: 60000,
      });

      limiter.checkSync("user-1");
      const result = limiter.checkSync("user-1");
      const headers = limiter.getHeaders(result);

      expect(headers["X-RateLimit-Remaining"]).toBe("0");
    });

    it("should return reset time in seconds", () => {
      const now = Date.now();
      vi.setSystemTime(now);

      const limiter = new RateLimiter("headers-reset-time", {
        maxRequests: 5,
        windowMs: 60000,
      });

      const result = limiter.checkSync("user-1");
      const headers = limiter.getHeaders(result);

      const expectedResetSeconds = Math.ceil((now + 60000) / 1000);
      expect(headers["X-RateLimit-Reset"]).toBe(String(expectedResetSeconds));
    });
  });

  describe("cleanup", () => {
    it("should remove expired entries during cleanup", async () => {
      // Use a unique name to avoid interference from other tests
      const limiter = new RateLimiter("cleanup-test-unique", {
        maxRequests: 5,
        windowMs: 1000, // Short window for testing
      });

      // Create some entries
      limiter.checkSync("key-1");
      limiter.checkSync("key-2");

      // Wait for entries to expire
      vi.advanceTimersByTime(1500);

      // Trigger cleanup by advancing to next cleanup interval
      vi.advanceTimersByTime(5 * 60 * 1000);

      // New entries should start fresh
      const result1 = limiter.checkSync("key-1");
      const result2 = limiter.checkSync("key-2");

      expect(result1.remaining).toBe(4);
      expect(result2.remaining).toBe(4);
    });
  });
});

describe("Pre-configured rateLimiters", () => {
  it("should have auth limiter with correct settings", async () => {
    const result = await rateLimiters.auth.check("test-auth-config");
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(4); // 5 max - 1 used = 4
  });

  it("should have passwordReset limiter with strict settings", async () => {
    const result = await rateLimiters.passwordReset.check(
      "test-password-reset-config",
    );
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(2); // 3 max - 1 used = 2
  });

  it("should have api limiter with lenient settings", async () => {
    const result = await rateLimiters.api.check("test-api-config");
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(99); // 100 max - 1 used = 99
  });

  it("should have ai limiter with strict settings", async () => {
    const result = await rateLimiters.ai.check("test-ai-config");
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(9); // 10 max - 1 used = 9
  });

  it("should have distinct stores for each limiter type", async () => {
    const sameKey = "shared-test-key";

    await rateLimiters.api.check(sameKey);
    await rateLimiters.api.check(sameKey);
    await rateLimiters.api.check(sameKey);

    // apiRead should have independent count
    const readResult = await rateLimiters.apiRead.check(sameKey);
    expect(readResult.remaining).toBe(99);

    // apiWrite should also be independent
    const writeResult = await rateLimiters.apiWrite.check(sameKey);
    expect(writeResult.remaining).toBe(19);
  });
});

describe("getClientIP", () => {
  it("should extract IP from x-forwarded-for header", () => {
    const request = new Request("https://example.com", {
      headers: {
        "x-forwarded-for": "192.168.1.1, 10.0.0.1",
      },
    });

    expect(getClientIP(request)).toBe("192.168.1.1");
  });

  it("should extract IP from x-forwarded-for with single IP", () => {
    const request = new Request("https://example.com", {
      headers: {
        "x-forwarded-for": "192.168.1.100",
      },
    });

    expect(getClientIP(request)).toBe("192.168.1.100");
  });

  it("should trim whitespace from x-forwarded-for", () => {
    const request = new Request("https://example.com", {
      headers: {
        "x-forwarded-for": "  192.168.1.1  , 10.0.0.1",
      },
    });

    expect(getClientIP(request)).toBe("192.168.1.1");
  });

  it("should fall back to x-real-ip header", () => {
    const request = new Request("https://example.com", {
      headers: {
        "x-real-ip": "10.0.0.50",
      },
    });

    expect(getClientIP(request)).toBe("10.0.0.50");
  });

  it("should fall back to cf-connecting-ip header", () => {
    const request = new Request("https://example.com", {
      headers: {
        "cf-connecting-ip": "172.16.0.1",
      },
    });

    expect(getClientIP(request)).toBe("172.16.0.1");
  });

  it("should prefer x-forwarded-for over x-real-ip", () => {
    const request = new Request("https://example.com", {
      headers: {
        "x-forwarded-for": "192.168.1.1",
        "x-real-ip": "10.0.0.1",
      },
    });

    expect(getClientIP(request)).toBe("192.168.1.1");
  });

  it("should prefer x-real-ip over cf-connecting-ip", () => {
    const request = new Request("https://example.com", {
      headers: {
        "x-real-ip": "10.0.0.1",
        "cf-connecting-ip": "172.16.0.1",
      },
    });

    expect(getClientIP(request)).toBe("10.0.0.1");
  });

  it('should return "unknown" when no IP headers present', () => {
    const request = new Request("https://example.com");

    expect(getClientIP(request)).toBe("unknown");
  });

  it("should handle IPv6 addresses", () => {
    const request = new Request("https://example.com", {
      headers: {
        "x-forwarded-for": "2001:db8::1, 2001:db8::2",
      },
    });

    expect(getClientIP(request)).toBe("2001:db8::1");
  });
});

describe("checkRateLimit", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("should return null when request is allowed", async () => {
    const limiter = new RateLimiter("check-rate-limit-allowed", {
      maxRequests: 10,
      windowMs: 60000,
    });

    const request = new Request("https://example.com", {
      headers: { "x-forwarded-for": "192.168.1.1" },
    });

    const response = await checkRateLimit(request, limiter);
    expect(response).toBeNull();
  });

  it("should return 429 response when rate limited", async () => {
    const limiter = new RateLimiter("check-rate-limit-blocked", {
      maxRequests: 1,
      windowMs: 60000,
    });

    const request = new Request("https://example.com", {
      headers: { "x-forwarded-for": "192.168.1.2" },
    });

    await checkRateLimit(request, limiter);
    const response = await checkRateLimit(request, limiter);

    expect(response).not.toBeNull();
    expect(response?.status).toBe(429);
  });

  it("should use custom identifier when provided", async () => {
    const limiter = new RateLimiter("check-rate-limit-identifier", {
      maxRequests: 2,
      windowMs: 60000,
    });

    const request = new Request("https://example.com", {
      headers: { "x-forwarded-for": "192.168.1.1" },
    });

    // Use custom identifier instead of IP
    await checkRateLimit(request, limiter, "user-123");
    await checkRateLimit(request, limiter, "user-123");

    // Same IP, different identifier should still be allowed
    const response = await checkRateLimit(request, limiter, "user-456");
    expect(response).toBeNull();
  });

  it("should use default api limiter when none specified", async () => {
    const request = new Request("https://example.com", {
      headers: { "x-forwarded-for": "192.168.100.100" },
    });

    const response = await checkRateLimit(request);
    expect(response).toBeNull();
  });

  it("should include retry-after in 429 response", async () => {
    const now = Date.now();
    vi.setSystemTime(now);

    const limiter = new RateLimiter("check-rate-limit-retry", {
      maxRequests: 1,
      windowMs: 60000,
    });

    const request = new Request("https://example.com", {
      headers: { "x-forwarded-for": "192.168.1.3" },
    });

    await checkRateLimit(request, limiter);
    const response = await checkRateLimit(request, limiter);

    expect(response).not.toBeNull();
    const retryAfter = response?.headers.get("Retry-After");
    expect(retryAfter).toBeDefined();
    expect(Number(retryAfter)).toBeGreaterThan(0);
  });
});

describe("checkRateLimitSync", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("should return null when request is allowed", () => {
    const limiter = new RateLimiter("check-rate-limit-sync-allowed", {
      maxRequests: 10,
      windowMs: 60000,
    });

    const request = new Request("https://example.com", {
      headers: { "x-forwarded-for": "192.168.1.1" },
    });

    const response = checkRateLimitSync(request, limiter);
    expect(response).toBeNull();
  });

  it("should return 429 response when rate limited", () => {
    const limiter = new RateLimiter("check-rate-limit-sync-blocked", {
      maxRequests: 1,
      windowMs: 60000,
    });

    const request = new Request("https://example.com", {
      headers: { "x-forwarded-for": "192.168.1.4" },
    });

    checkRateLimitSync(request, limiter);
    const response = checkRateLimitSync(request, limiter);

    expect(response).not.toBeNull();
    expect(response?.status).toBe(429);
  });

  it("should use custom identifier when provided", () => {
    const limiter = new RateLimiter("check-rate-limit-sync-identifier", {
      maxRequests: 1,
      windowMs: 60000,
    });

    const request = new Request("https://example.com", {
      headers: { "x-forwarded-for": "192.168.1.1" },
    });

    checkRateLimitSync(request, limiter, "user-abc");

    // Same IP, different identifier should still be allowed
    const response = checkRateLimitSync(request, limiter, "user-xyz");
    expect(response).toBeNull();
  });
});

describe("rateLimitResponse", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("should return 429 status", () => {
    const now = Date.now();
    vi.setSystemTime(now);

    const response = rateLimitResponse(now + 60000);
    expect(response.status).toBe(429);
  });

  it("should include Retry-After header", () => {
    const now = Date.now();
    vi.setSystemTime(now);

    const response = rateLimitResponse(now + 30000);
    const retryAfter = response.headers.get("Retry-After");

    expect(retryAfter).toBe("30");
  });

  it("should include Content-Type header", () => {
    const now = Date.now();
    vi.setSystemTime(now);

    const response = rateLimitResponse(now + 60000);
    expect(response.headers.get("Content-Type")).toBe("application/json");
  });

  it("should include error message in body", async () => {
    const now = Date.now();
    vi.setSystemTime(now);

    const response = rateLimitResponse(now + 60000);
    const body = await response.json();

    expect(body.error).toBe("Too many requests. Please try again later.");
    expect(body.retryAfter).toBe(60);
  });

  it("should calculate correct retryAfter for partial seconds", () => {
    const now = Date.now();
    vi.setSystemTime(now);

    const response = rateLimitResponse(now + 45500);
    const retryAfter = response.headers.get("Retry-After");

    // Should round up
    expect(retryAfter).toBe("46");
  });

  it("should handle past resetAt time", async () => {
    const now = Date.now();
    vi.setSystemTime(now);

    const response = rateLimitResponse(now - 1000);
    const body = await response.json();

    // Should be negative or zero
    expect(body.retryAfter).toBeLessThanOrEqual(0);
  });
});

describe("Edge cases", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("should handle very short window", () => {
    const limiter = new RateLimiter("edge-short-window", {
      maxRequests: 3,
      windowMs: 100,
    });

    limiter.checkSync("user-1");
    limiter.checkSync("user-1");
    limiter.checkSync("user-1");

    const blocked = limiter.checkSync("user-1");
    expect(blocked.allowed).toBe(false);

    vi.advanceTimersByTime(101);

    const allowed = limiter.checkSync("user-1");
    expect(allowed.allowed).toBe(true);
  });

  it("should handle maxRequests of 1", () => {
    const limiter = new RateLimiter("edge-max-one", {
      maxRequests: 1,
      windowMs: 60000,
    });

    const first = limiter.checkSync("user-1");
    expect(first.allowed).toBe(true);
    expect(first.remaining).toBe(0);

    const second = limiter.checkSync("user-1");
    expect(second.allowed).toBe(false);
  });

  it("should handle very large maxRequests", () => {
    const limiter = new RateLimiter("edge-large-max", {
      maxRequests: 1000000,
      windowMs: 60000,
    });

    const result = limiter.checkSync("user-1");
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(999999);
  });

  it("should handle empty string key", () => {
    const limiter = new RateLimiter("edge-empty-key", {
      maxRequests: 5,
      windowMs: 60000,
    });

    const result = limiter.checkSync("");
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(4);
  });

  it("should handle special characters in key", () => {
    const limiter = new RateLimiter("edge-special-chars", {
      maxRequests: 5,
      windowMs: 60000,
    });

    const specialKey = "user@example.com:!#$%^&*()";
    const result = limiter.checkSync(specialKey);

    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(4);
  });

  it("should handle unicode characters in key", () => {
    const limiter = new RateLimiter("edge-unicode", {
      maxRequests: 5,
      windowMs: 60000,
    });

    const unicodeKey = "user-123";
    const result = limiter.checkSync(unicodeKey);

    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(4);
  });

  it("should handle rapid succession of requests", () => {
    const limiter = new RateLimiter("edge-rapid", {
      maxRequests: 10,
      windowMs: 60000,
    });

    const results: boolean[] = [];
    for (let i = 0; i < 15; i++) {
      results.push(limiter.checkSync("user-1").allowed);
    }

    const allowedCount = results.filter(Boolean).length;
    const blockedCount = results.filter((r) => !r).length;

    expect(allowedCount).toBe(10);
    expect(blockedCount).toBe(5);
  });

  it("should handle exactly at window boundary", () => {
    const now = Date.now();
    vi.setSystemTime(now);

    const limiter = new RateLimiter("edge-boundary", {
      maxRequests: 2,
      windowMs: 60000,
    });

    limiter.checkSync("user-1");
    limiter.checkSync("user-1");

    // Advance exactly to the boundary (resetAt is now + 60000)
    // The condition is `entry.resetAt < now`, so at exactly resetAt, window is still active
    vi.setSystemTime(now + 60000);

    // At exactly the boundary, window is still active (resetAt < now is false)
    const boundaryResult = limiter.checkSync("user-1");
    expect(boundaryResult.allowed).toBe(false);
    expect(boundaryResult.remaining).toBe(0);

    // One millisecond past the boundary should create new window
    vi.setSystemTime(now + 60001);

    const pastBoundaryResult = limiter.checkSync("user-1");
    expect(pastBoundaryResult.allowed).toBe(true);
    expect(pastBoundaryResult.remaining).toBe(1);
  });

  it("should handle time going backwards (edge case)", () => {
    const now = Date.now();
    vi.setSystemTime(now);

    const limiter = new RateLimiter("edge-time-backward", {
      maxRequests: 5,
      windowMs: 60000,
    });

    limiter.checkSync("user-1");

    // Time goes backwards (shouldn't happen in practice, but handle gracefully)
    vi.setSystemTime(now - 10000);

    // Should still track correctly within the existing window
    const result = limiter.checkSync("user-1");
    expect(result.allowed).toBe(true);
  });
});

describe("Multiple windows lifecycle", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("should track requests across multiple window cycles", () => {
    const limiter = new RateLimiter("lifecycle-multi-window", {
      maxRequests: 3,
      windowMs: 10000,
    });

    // Window 1
    limiter.checkSync("user-1");
    limiter.checkSync("user-1");
    limiter.checkSync("user-1");
    expect(limiter.checkSync("user-1").allowed).toBe(false);

    // Window 2
    vi.advanceTimersByTime(10001);
    limiter.checkSync("user-1");
    limiter.checkSync("user-1");
    expect(limiter.checkSync("user-1").remaining).toBe(0);

    // Window 3
    vi.advanceTimersByTime(10001);
    const result = limiter.checkSync("user-1");
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(2);
  });

  it("should handle partial usage before window expiry", () => {
    const limiter = new RateLimiter("lifecycle-partial", {
      maxRequests: 5,
      windowMs: 30000,
    });

    // Use 2 of 5 in first window
    limiter.checkSync("user-1");
    limiter.checkSync("user-1");

    // Window expires
    vi.advanceTimersByTime(30001);

    // New window should have full 5
    const result = limiter.checkSync("user-1");
    expect(result.remaining).toBe(4);
  });
});

describe("callers whose address is not available", () => {
  const notAvailableRequest = () => {
    vi.stubEnv("TRUST_PROXY", "false");
    return new Request("https://example.com", {
      headers: { "x-forwarded-for": "198.51.100.9" },
    });
  };

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("are not counted together by a limiter", async () => {
    const limiter = new RateLimiter("address-not-available-check", {
      maxRequests: 1,
      windowMs: 60000,
    });
    const address = getClientIP(notAvailableRequest());

    await limiter.check(address);
    const result = await limiter.check(address);

    expect(result.allowed).toBe(true);
  });

  it("are not counted together by a synchronous check", () => {
    const limiter = new RateLimiter("address-not-available-check-sync", {
      maxRequests: 1,
      windowMs: 60000,
    });
    const address = getClientIP(notAvailableRequest());

    limiter.checkSync(address);

    expect(limiter.checkSync(address).allowed).toBe(true);
  });

  it("are not limited together by checkRateLimit", async () => {
    const limiter = new RateLimiter("address-not-available-requests", {
      maxRequests: 1,
      windowMs: 60000,
    });

    await checkRateLimit(notAvailableRequest(), limiter);
    const response = await checkRateLimit(notAvailableRequest(), limiter);

    expect(response).toBeNull();
  });

  it("still leaves a known key limited", async () => {
    const limiter = new RateLimiter("known-key-still-limited", {
      maxRequests: 1,
      windowMs: 60000,
    });

    await limiter.check("203.0.113.7");
    const result = await limiter.check("203.0.113.7");

    expect(result.allowed).toBe(false);
  });
});

describe("callers whose forwarding headers hold no address", () => {
  const notAvailableKey = (() => {
    vi.stubEnv("TRUST_PROXY", "false");
    const key = getClientIP(new Request("https://example.com"));
    vi.unstubAllEnvs();
    return key;
  })();

  const rubbish: Array<[string, Record<string, string>]> = [
    ["x-forwarded-for: unknown", { "x-forwarded-for": "unknown" }],
    [
      "x-forwarded-for: unknown, 203.0.113.1",
      { "x-forwarded-for": "unknown, 203.0.113.1" },
    ],
    ["x-real-ip: unknown", { "x-real-ip": "unknown" }],
    ["cf-connecting-ip: unknown", { "cf-connecting-ip": "unknown" }],
    ["x-forwarded-for: rubbish", { "x-forwarded-for": "<script>;drop" }],
    ["x-forwarded-for: 999.1.1.1", { "x-forwarded-for": "999.1.1.1" }],
    [
      "x-forwarded-for: the not-available key",
      { "x-forwarded-for": notAvailableKey },
    ],
  ];

  beforeEach(() => {
    vi.stubEnv("TRUST_PROXY", undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each(rubbish)("are still limited when sending %s", async (label, headers) => {
    const limiter = new RateLimiter(`rubbish-address-${label}`, {
      maxRequests: 1,
      windowMs: 60000,
    });

    await checkRateLimit(new Request("https://example.com", { headers }), limiter);
    const response = await checkRateLimit(
      new Request("https://example.com", { headers }),
      limiter,
    );

    expect(response?.status).toBe(429);
  });

  it.each(rubbish)(
    "are counted with callers that send no header when sending %s",
    async (label, headers) => {
      const limiter = new RateLimiter(`rubbish-address-together-${label}`, {
        maxRequests: 1,
        windowMs: 60000,
      });

      await checkRateLimit(new Request("https://example.com"), limiter);
      const response = await checkRateLimit(
        new Request("https://example.com", { headers }),
        limiter,
      );

      expect(response?.status).toBe(429);
    },
  );

  it("try the next header when one is not an address", () => {
    const request = new Request("https://example.com", {
      headers: {
        "x-forwarded-for": "unknown",
        "x-real-ip": "rubbish",
        "cf-connecting-ip": "203.0.113.5",
      },
    });

    expect(getClientIP(request)).toBe("203.0.113.5");
  });

  it("read only the first x-forwarded-for entry", () => {
    const request = new Request("https://example.com", {
      headers: {
        "x-forwarded-for": "unknown, 203.0.113.1",
        "x-real-ip": "203.0.113.9",
      },
    });

    expect(getClientIP(request)).toBe("203.0.113.9");
  });
});

describe("addresses that arrive with a port or in brackets", () => {
  const fromHeaders = (headers: Record<string, string>) =>
    new Request("https://example.com", { headers });

  beforeEach(() => {
    vi.stubEnv("TRUST_PROXY", undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    ["203.0.113.5:51234", "203.0.113.5"],
    ["[2001:db8::1]", "2001:db8::1"],
    ["[2001:db8::1]:51234", "2001:db8::1"],
    ["2001:db8::1", "2001:db8::1"],
    ["::ffff:203.0.113.5", "::ffff:203.0.113.5"],
  ])("reads %s as %s", (header, address) => {
    expect(getClientIP(fromHeaders({ "x-forwarded-for": header }))).toBe(
      address,
    );
  });

  it.each([
    ["fe80::1%eth0", "fe80::1%eth0"],
    ["a 5,000-character zone", `fe80::1%${"a".repeat(5000)}`],
    ["a bracketed zone", "[fe80::1%eth0]:443"],
    ["longer than 45 characters", `${"1:".repeat(23)}1`],
  ])("refuses %s and tries the next header", (_label, header) => {
    expect(
      getClientIP(
        fromHeaders({ "x-forwarded-for": header, "x-real-ip": "203.0.113.9" }),
      ),
    ).toBe("203.0.113.9");
  });

  it("counts one address the same whatever port it arrives from", async () => {
    const limiter = new RateLimiter("one-address-many-ports", {
      maxRequests: 1,
      windowMs: 60000,
    });

    await checkRateLimit(
      fromHeaders({ "x-forwarded-for": "203.0.113.5:1000" }),
      limiter,
    );
    const samePort = await checkRateLimit(
      fromHeaders({ "x-forwarded-for": "203.0.113.5:2000" }),
      limiter,
    );
    const otherAddress = await checkRateLimit(
      fromHeaders({ "x-forwarded-for": "203.0.113.6:1000" }),
      limiter,
    );

    expect(samePort?.status).toBe(429);
    expect(otherAddress).toBeNull();
  });
});

describe("getClientIP and TRUST_PROXY", () => {
  const forwardedRequest = (header: string) =>
    new Request("https://example.com", {
      headers: { [header]: "198.51.100.9" },
    });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each(["x-forwarded-for", "x-real-ip", "cf-connecting-ip"])(
    "reads %s when TRUST_PROXY is not set",
    (header) => {
      vi.stubEnv("TRUST_PROXY", undefined);

      expect(getClientIP(forwardedRequest(header))).toBe("198.51.100.9");
    },
  );

  it.each(["false", "FALSE", "False", "0"])(
    "ignores every forwarding header when TRUST_PROXY is %s",
    (setting) => {
      vi.stubEnv("TRUST_PROXY", setting);

      const withoutHeaders = getClientIP(new Request("https://example.com"));
      for (const header of ["x-forwarded-for", "x-real-ip", "cf-connecting-ip"]) {
        expect(getClientIP(forwardedRequest(header))).toBe(withoutHeaders);
      }
    },
  );

  it.each(["true", ""])(
    "reads forwarding headers when TRUST_PROXY is %j",
    (setting) => {
      vi.stubEnv("TRUST_PROXY", setting);

      expect(getClientIP(forwardedRequest("x-forwarded-for"))).toBe(
        "198.51.100.9",
      );
    },
  );
});

describe("RateLimiter.refund", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("gives back one count to a key", async () => {
    const limiter = new RateLimiter("refund-gives-back", {
      maxRequests: 2,
      windowMs: 60000,
    });

    await limiter.check("person-1");
    await limiter.check("person-1");
    limiter.refund("person-1");

    expect((await limiter.check("person-1")).allowed).toBe(true);
    expect((await limiter.check("person-1")).allowed).toBe(false);
  });

  it("does nothing for a key it has not seen", async () => {
    const limiter = new RateLimiter("refund-unseen", {
      maxRequests: 1,
      windowMs: 60000,
    });

    limiter.refund("person-1");
    await limiter.check("person-1");

    expect((await limiter.check("person-1")).allowed).toBe(false);
  });

  it("never gives back more than was taken", async () => {
    const limiter = new RateLimiter("refund-floor", {
      maxRequests: 1,
      windowMs: 60000,
    });

    await limiter.check("person-1");
    limiter.refund("person-1");
    limiter.refund("person-1");
    await limiter.check("person-1");

    expect((await limiter.check("person-1")).allowed).toBe(false);
  });
});

describe("RateLimiter.clear", () => {
  it("forgets the count of one key", async () => {
    const limiter = new RateLimiter("clear-forgets", {
      maxRequests: 1,
      windowMs: 60000,
    });
    await limiter.check("person-1");
    await limiter.check("person-2");

    limiter.clear("person-1");

    expect((await limiter.check("person-1")).allowed).toBe(true);
    expect((await limiter.check("person-2")).allowed).toBe(false);
  });
});
