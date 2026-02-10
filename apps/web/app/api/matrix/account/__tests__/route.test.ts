import { describe, it, expect, vi, beforeEach, afterAll } from "vitest";

// ── Mocks (must be before imports) ──────────────────────────────────────────

vi.mock("@/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    channel: {
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      deleteMany: vi.fn(),
    },
    userDevice: {
      upsert: vi.fn(),
      updateMany: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

vi.mock("@/lib/security/encryption", () => ({
  encryptCredentials: vi.fn().mockResolvedValue("encrypted-blob"),
  decryptCredentials: vi.fn(),
}));

vi.mock("@/lib/matrix/client", () => ({
  MATRIX_CONFIG: {
    homeserverUrl: "https://matrix.test.local",
    serverName: "test.local",
  },
  getCfAccessHeaders: vi.fn().mockReturnValue({}),
}));

// ── Imports ─────────────────────────────────────────────────────────────────

import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { decryptCredentials } from "@/lib/security/encryption";
import { GET, POST } from "../route";

// ── Typed mock references ───────────────────────────────────────────────────

const mockAuth = vi.mocked(auth);
const mockDecrypt = vi.mocked(decryptCredentials);
const mockPrisma = prisma as unknown as {
  channel: {
    findFirst: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
    deleteMany: ReturnType<typeof vi.fn>;
  };
  userDevice: {
    upsert: ReturnType<typeof vi.fn>;
    updateMany: ReturnType<typeof vi.fn>;
  };
  $transaction: ReturnType<typeof vi.fn>;
};

// ── Helpers ─────────────────────────────────────────────────────────────────

const originalFetch = global.fetch;

function makeRequest(
  method: string,
  params: Record<string, string> = {},
): Request {
  const url = new URL("http://localhost:3000/api/matrix/account");
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }
  return new Request(url.toString(), { method });
}

/** Extract the parsed JSON body from the Nth fetch() call */
function getFetchBody(callIndex: number): Record<string, unknown> {
  const calls = vi.mocked(global.fetch).mock.calls;
  if (callIndex >= calls.length) {
    throw new Error(
      `Expected fetch call at index ${callIndex}, only ${calls.length} calls made`,
    );
  }
  const body = calls[callIndex][1]?.body;
  return JSON.parse(body as string);
}

/** Get the URL string from the Nth fetch() call */
function getFetchUrl(callIndex: number): string {
  const calls = vi.mocked(global.fetch).mock.calls;
  return calls[callIndex][0] as string;
}

function stubSession(userId = "test-user-123") {
  mockAuth.mockResolvedValue({
    user: { id: userId },
    expires: new Date(Date.now() + 86400000).toISOString(),
  } as never);
}

function stubMatrixChannel(overrides: Record<string, unknown> = {}) {
  mockPrisma.channel.findFirst.mockResolvedValue({
    id: "channel-1",
    matrixUserId: "@appmeee_abc123:test.local",
    matrixHomeserver: "https://matrix.test.local",
    credentials: "encrypted-blob",
    ...overrides,
  });
}

function stubDecryptedCredentials(
  overrides: Record<string, unknown> = {},
) {
  mockDecrypt.mockResolvedValue({
    password: "stored-password-123",
    devices: {},
    ...overrides,
  } as never);
}

// ── Setup / teardown ────────────────────────────────────────────────────────

beforeEach(() => {
  vi.clearAllMocks();
  global.fetch = vi.fn();
  vi.stubEnv("MATRIX_ADMIN_PROXY_KEY", "admin-key-123");
});

afterAll(() => {
  global.fetch = originalFetch;
});

// ── Tests ───────────────────────────────────────────────────────────────────

describe("GET /api/matrix/account", () => {
  describe("authentication", () => {
    it("returns 401 when no session", async () => {
      mockAuth.mockResolvedValue(null as never);

      const response = await GET(makeRequest("GET"));

      expect(response.status).toBe(401);
      const body = await response.json();
      expect(body.error).toBe("Unauthorized");
    });
  });

  describe("matrixLogin() payload shape", () => {
    it("sends correct m.login.password payload with all required fields", async () => {
      stubSession();
      stubMatrixChannel();
      stubDecryptedCredentials();

      // Token validation fails → triggers re-login for new device
      vi.mocked(global.fetch)
        // validateToken call (whoami) — not ok
        .mockResolvedValueOnce({
          ok: false,
        } as Response)
        // matrixLogin call — success
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            access_token: "new-token",
            device_id: "WEB_AABBCCDD",
            user_id: "@appmeee_abc123:test.local",
          }),
        } as Response);

      // Give the user a device with an expired token
      stubDecryptedCredentials({
        devices: {
          WEB: {
            deviceId: "WEB_OLD123",
            accessToken: "expired-token",
            createdAt: "2024-01-01",
          },
        },
      });

      await GET(makeRequest("GET"));

      // The second fetch call is matrixLogin
      const loginBody = getFetchBody(1);
      expect(loginBody).toEqual({
        type: "m.login.password",
        identifier: { type: "m.id.user", user: "appmeee_abc123" },
        password: "stored-password-123",
        device_id: "WEB_OLD123",
        initial_device_display_name: expect.stringContaining("AppMeee WEB"),
      });

      const loginUrl = getFetchUrl(1);
      expect(loginUrl).toBe(
        "https://matrix.test.local/_matrix/client/v3/login",
      );
    });

    it("includes password field in login payload (regression guard)", async () => {
      stubSession();
      stubMatrixChannel();
      stubDecryptedCredentials({
        devices: {
          WEB: {
            deviceId: "WEB_OLD123",
            accessToken: "expired-token",
            createdAt: "2024-01-01",
          },
        },
      });

      vi.mocked(global.fetch)
        .mockResolvedValueOnce({ ok: false } as Response) // whoami fails
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            access_token: "t",
            device_id: "d",
            user_id: "u",
          }),
        } as Response);

      await GET(makeRequest("GET"));

      const loginBody = getFetchBody(1);
      expect(loginBody).toHaveProperty("password");
      expect(typeof loginBody.password).toBe("string");
      expect(loginBody.password).not.toBe("");
    });
  });

  describe("provisioning (registration)", () => {
    it("sends correct registration payload with username, password, and auth type", async () => {
      stubSession();
      mockPrisma.channel.findFirst.mockResolvedValue(null); // no existing channel
      mockPrisma.channel.deleteMany.mockResolvedValue({ count: 0 });
      mockPrisma.channel.create.mockResolvedValue({});

      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          user_id: "@appmeee_abc123:test.local",
          access_token: "new-access-token",
          device_id: "WEB_REG123",
        }),
      } as Response);

      await GET(makeRequest("GET"));

      const registerBody = getFetchBody(0);
      expect(registerBody).toEqual({
        username: expect.stringMatching(/^appmeee_[a-f0-9]{12}$/),
        password: expect.any(String),
        initial_device_display_name: expect.stringContaining("AppMeee"),
        auth: { type: "m.login.dummy" },
      });

      expect(registerBody.password).not.toBe("");
      expect(getFetchUrl(0)).toBe(
        "https://matrix.test.local/_matrix/client/v3/register",
      );
    });

    it("sends admin password reset with userId and password when user exists", async () => {
      stubSession();
      mockPrisma.channel.findFirst.mockResolvedValue(null);
      mockPrisma.channel.deleteMany.mockResolvedValue({ count: 0 });
      mockPrisma.channel.create.mockResolvedValue({});

      vi.mocked(global.fetch)
        // Registration fails with M_USER_IN_USE
        .mockResolvedValueOnce({
          ok: false,
          json: async () => ({ errcode: "M_USER_IN_USE" }),
        } as Response)
        // Admin password reset succeeds
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({}),
        } as Response)
        // Login after reset succeeds
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            access_token: "recovered-token",
            device_id: "WEB_RECOV",
            user_id: "@appmeee_abc123:test.local",
          }),
        } as Response);

      await GET(makeRequest("GET"));

      // Second call is admin password reset
      const resetBody = getFetchBody(1);
      expect(resetBody).toEqual({
        userId: expect.stringMatching(/^@appmeee_[a-f0-9]{12}:test\.local$/),
        password: expect.any(String),
      });

      const resetUrl = getFetchUrl(1);
      expect(resetUrl).toBe(
        "https://matrix.test.local/_appmeee/admin/reset-password",
      );
    });
  });
});

describe("POST /api/matrix/account", () => {
  describe("authentication", () => {
    it("returns 401 when no session", async () => {
      mockAuth.mockResolvedValue(null as never);

      const response = await POST(
        makeRequest("POST", { forceNewDevice: "true" }),
      );

      expect(response.status).toBe(401);
    });
  });

  describe("device deletion UIA auth payload (PR #288 regression)", () => {
    it("sends UIA auth with password when deleting old device", async () => {
      stubSession("post-delete-user-1");
      stubMatrixChannel();
      stubDecryptedCredentials({
        devices: {
          WEB: {
            deviceId: "WEB_OLD456",
            accessToken: "old-access-token",
            createdAt: "2024-01-01",
          },
        },
      });

      vi.mocked(global.fetch)
        // Device deletion
        .mockResolvedValueOnce({ ok: true } as Response)
        // matrixLogin for new device
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            access_token: "new-token",
            device_id: "WEB_NEW789",
            user_id: "@appmeee_abc123:test.local",
          }),
        } as Response);

      // Atomic update passthrough
      mockPrisma.$transaction.mockImplementation(async (fn: Function) => {
        return fn({
          channel: {
            findUnique: vi.fn().mockResolvedValue({
              credentials: "encrypted-blob",
            }),
            update: vi.fn(),
          },
        });
      });

      await POST(makeRequest("POST", { forceNewDevice: "true" }));

      // First fetch call is the device deletion
      const deleteUrl = getFetchUrl(0);
      expect(deleteUrl).toContain("/_matrix/client/v3/devices/WEB_OLD456");

      const deleteBody = getFetchBody(0);
      expect(deleteBody.auth).toEqual({
        type: "m.login.password",
        identifier: { type: "m.id.user", user: "appmeee_abc123" },
        password: "stored-password-123",
      });
    });

    it("UIA auth body includes password field (exact regression guard for PR #288)", async () => {
      stubSession("post-delete-user-2");
      stubMatrixChannel();
      stubDecryptedCredentials({
        devices: {
          WEB: {
            deviceId: "WEB_OLD456",
            accessToken: "old-access-token",
            createdAt: "2024-01-01",
          },
        },
      });

      vi.mocked(global.fetch)
        .mockResolvedValueOnce({ ok: true } as Response)
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            access_token: "t",
            device_id: "d",
            user_id: "u",
          }),
        } as Response);

      mockPrisma.$transaction.mockImplementation(async (fn: Function) => {
        return fn({
          channel: {
            findUnique: vi.fn().mockResolvedValue({
              credentials: "encrypted-blob",
            }),
            update: vi.fn(),
          },
        });
      });

      await POST(makeRequest("POST", { forceNewDevice: "true" }));

      const deleteBody = getFetchBody(0);
      const uiaAuth = deleteBody.auth as Record<string, unknown>;
      // THE critical assertion — password must exist in UIA auth
      expect(uiaAuth).toHaveProperty("password");
      expect(typeof uiaAuth.password).toBe("string");
      expect(uiaAuth.password).not.toBe("");
    });
  });

  describe("device reset UIA auth payload", () => {
    it("sends UIA auth with password during device reset", async () => {
      stubSession("post-reset-user-1");
      stubMatrixChannel();
      stubDecryptedCredentials({
        devices: {
          WEB: {
            deviceId: "WEB_RESET1",
            accessToken: "reset-access-token",
            createdAt: "2024-01-01",
          },
        },
      });

      vi.mocked(global.fetch)
        // Device deletion (reset step 1)
        .mockResolvedValueOnce({ ok: true } as Response)
        // Re-login with same device ID (reset step 2)
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            access_token: "fresh-token",
            device_id: "WEB_RESET1",
            user_id: "@appmeee_abc123:test.local",
          }),
        } as Response);

      mockPrisma.$transaction.mockImplementation(async (fn: Function) => {
        return fn({
          channel: {
            findUnique: vi.fn().mockResolvedValue({
              credentials: "encrypted-blob",
            }),
            update: vi.fn(),
          },
        });
      });

      await POST(makeRequest("POST", { resetDevice: "true" }));

      // First fetch is the device deletion during reset
      const deleteBody = getFetchBody(0);
      expect(deleteBody.auth).toEqual({
        type: "m.login.password",
        identifier: { type: "m.id.user", user: "appmeee_abc123" },
        password: "stored-password-123",
      });

      // Second fetch is the re-login with same device ID
      const loginBody = getFetchBody(1);
      expect(loginBody).toEqual({
        type: "m.login.password",
        identifier: { type: "m.id.user", user: "appmeee_abc123" },
        password: "stored-password-123",
        device_id: "WEB_RESET1",
        initial_device_display_name: expect.stringContaining("AppMeee WEB"),
      });
    });
  });

  describe("rate limiting", () => {
    it("returns 429 when device creation is rate limited", async () => {
      stubSession("rate-limited-user");
      stubMatrixChannel();
      stubDecryptedCredentials();

      // Only one fetch: matrixLogin (no old device to delete for DESKTOP)
      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          access_token: "t1",
          device_id: "DESKTOP_RL1",
          user_id: "@appmeee_abc123:test.local",
        }),
      } as Response);

      mockPrisma.$transaction.mockImplementation(async (fn: Function) => {
        return fn({
          channel: {
            findUnique: vi.fn().mockResolvedValue({
              credentials: "encrypted-blob",
            }),
            update: vi.fn(),
          },
        });
      });

      // First call succeeds and records the device creation
      const firstResponse = await POST(
        makeRequest("POST", {
          forceNewDevice: "true",
          clientType: "DESKTOP",
        }),
      );
      expect(firstResponse.status).toBe(200);

      // Second call within cooldown should be rate limited
      stubSession("rate-limited-user");

      const response = await POST(
        makeRequest("POST", {
          forceNewDevice: "true",
          clientType: "DESKTOP",
        }),
      );

      expect(response.status).toBe(429);
      const body = await response.json();
      expect(body.error).toBe("RATE_LIMITED");
    });
  });

  describe("validation", () => {
    it("returns 400 when neither forceNewDevice nor resetDevice is set", async () => {
      const response = await POST(makeRequest("POST"));

      expect(response.status).toBe(400);
    });
  });
});
