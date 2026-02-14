import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Mocks (must be before imports) ──────────────────────────────────────────

vi.mock("@/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    openClawConnection: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
      update: vi.fn(),
    },
  },
}));

vi.mock("@/lib/security/encryption", () => ({
  encryptFast: vi.fn().mockReturnValue("enc:v2:encrypted-token"),
  decryptFast: vi.fn().mockReturnValue("decrypted-token"),
  hashData: vi.fn().mockReturnValue("hashed-token"),
}));

vi.mock("@/lib/monitoring/audit-logger", () => ({
  auditLogger: {
    log: vi.fn().mockResolvedValue(undefined),
  },
}));

const mockSendChallenge = vi.fn();
const mockTestConnection = vi.fn();

vi.mock("@/lib/integrations/openclaw/client", () => ({
  createOpenClawClient: vi.fn().mockReturnValue({
    testConnection: (...args: unknown[]) => mockTestConnection(...args),
    sendChallenge: (...args: unknown[]) => mockSendChallenge(...args),
  }),
}));

// ── Imports ─────────────────────────────────────────────────────────────────

import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { POST as connectRoute } from "../connect/route";
import { GET as statusRoute } from "../status/route";
import { POST as disconnectRoute } from "../disconnect/route";
import { POST as testRoute } from "../test/route";
import { POST as verifyRoute } from "../verify/route";

// ── Typed mock references ───────────────────────────────────────────────────

const mockAuth = vi.mocked(auth);
const mockPrisma = prisma as unknown as {
  openClawConnection: {
    findUnique: ReturnType<typeof vi.fn>;
    upsert: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
  };
};

// ── Helpers ─────────────────────────────────────────────────────────────────

function makeRequest(body?: Record<string, unknown>): Request {
  return new Request("http://localhost:3000/api/integrations/openclaw", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
}

// ── Tests ───────────────────────────────────────────────────────────────────

describe("OpenClaw API routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockTestConnection.mockResolvedValue({
      reachable: true,
      latencyMs: 42,
      error: null,
    });
    mockSendChallenge.mockResolvedValue({
      success: true,
      response: "run-123",
      error: null,
    });
  });

  // ── Connect ─────────────────────────────────────────────────────────────

  describe("POST /connect", () => {
    it("returns 401 when not authenticated", async () => {
      mockAuth.mockResolvedValue(null as never);
      const res = await connectRoute(
        makeRequest({
          gatewayUrl: "http://localhost:18789",
          webhookToken: "test-token-12345678",
          riskAcknowledged: true,
        }),
      );
      expect(res.status).toBe(401);
    });

    it("returns 400 when riskAcknowledged is false", async () => {
      mockAuth.mockResolvedValue({ user: { id: "user-1" } } as never);
      const res = await connectRoute(
        makeRequest({
          gatewayUrl: "http://localhost:18789",
          webhookToken: "test-token-12345678",
          riskAcknowledged: false,
        }),
      );
      expect(res.status).toBe(400);
    });

    it("returns 400 when gatewayUrl is invalid", async () => {
      mockAuth.mockResolvedValue({ user: { id: "user-1" } } as never);
      const res = await connectRoute(
        makeRequest({
          gatewayUrl: "not-a-url",
          webhookToken: "test-token-12345678",
          riskAcknowledged: true,
        }),
      );
      expect(res.status).toBe(400);
    });

    it("returns 400 when token is too short", async () => {
      mockAuth.mockResolvedValue({ user: { id: "user-1" } } as never);
      const res = await connectRoute(
        makeRequest({
          gatewayUrl: "http://localhost:18789",
          webhookToken: "short",
          riskAcknowledged: true,
        }),
      );
      expect(res.status).toBe(400);
    });

    it("upserts connection with verification challenge", async () => {
      mockAuth.mockResolvedValue({ user: { id: "user-1" } } as never);
      mockPrisma.openClawConnection.upsert.mockResolvedValue({});

      const res = await connectRoute(
        makeRequest({
          gatewayUrl: "http://localhost:18789",
          webhookToken: "test-token-12345678",
          riskAcknowledged: true,
        }),
      );

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.success).toBe(true);
      expect(body.requiresVerification).toBe(true);

      const upsertCall = mockPrisma.openClawConnection.upsert.mock.calls[0][0];
      expect(upsertCall.create.isVerified).toBe(false);
      expect(upsertCall.create.verificationChallenge).toMatch(
        /^appmeee-verify-[a-f0-9]{32}$/,
      );
      expect(upsertCall.create.webhookToken).toBe("enc:v2:encrypted-token");
      expect(upsertCall.create.tokenHash).toBe("hashed-token");
    });
  });

  // ── Verify ──────────────────────────────────────────────────────────────

  describe("POST /verify", () => {
    it("returns 401 when not authenticated", async () => {
      mockAuth.mockResolvedValue(null as never);
      const res = await verifyRoute();
      expect(res.status).toBe(401);
    });

    it("returns 404 when no connection exists", async () => {
      mockAuth.mockResolvedValue({ user: { id: "user-1" } } as never);
      mockPrisma.openClawConnection.findUnique.mockResolvedValue(null);

      const res = await verifyRoute();
      expect(res.status).toBe(404);
    });

    it("returns already-verified for verified connections", async () => {
      mockAuth.mockResolvedValue({ user: { id: "user-1" } } as never);
      mockPrisma.openClawConnection.findUnique.mockResolvedValue({
        isActive: true,
        isVerified: true,
        verificationMethod: "gateway-challenge",
        webhookToken: "enc:v2:token",
      });

      const res = await verifyRoute();
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.verified).toBe(true);
      expect(body.method).toBe("gateway-challenge");
    });

    it("returns 400 when no challenge exists", async () => {
      mockAuth.mockResolvedValue({ user: { id: "user-1" } } as never);
      mockPrisma.openClawConnection.findUnique.mockResolvedValue({
        isActive: true,
        isVerified: false,
        verificationChallenge: null,
        webhookToken: "enc:v2:token",
        gatewayUrl: "http://localhost:18789",
      });

      const res = await verifyRoute();
      expect(res.status).toBe(400);
    });

    it("verifies agent when gateway accepts challenge", async () => {
      mockAuth.mockResolvedValue({ user: { id: "user-1" } } as never);
      mockPrisma.openClawConnection.findUnique.mockResolvedValue({
        isActive: true,
        isVerified: false,
        verificationChallenge: "appmeee-verify-abc123",
        webhookToken: "enc:v2:token",
        gatewayUrl: "http://localhost:18789",
      });
      mockPrisma.openClawConnection.update.mockResolvedValue({});

      const res = await verifyRoute();
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.verified).toBe(true);
      expect(body.method).toBe("gateway-challenge");

      expect(mockSendChallenge).toHaveBeenCalledWith("appmeee-verify-abc123");
      expect(mockPrisma.openClawConnection.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            isVerified: true,
            verificationMethod: "gateway-challenge",
            verificationChallenge: null,
          }),
        }),
      );
    });

    it("rejects when gateway fails challenge", async () => {
      mockAuth.mockResolvedValue({ user: { id: "user-1" } } as never);
      mockPrisma.openClawConnection.findUnique.mockResolvedValue({
        isActive: true,
        isVerified: false,
        verificationChallenge: "appmeee-verify-abc123",
        webhookToken: "enc:v2:token",
        gatewayUrl: "http://localhost:18789",
      });
      mockSendChallenge.mockResolvedValue({
        success: false,
        response: null,
        error: "Gateway returned 401",
      });
      mockPrisma.openClawConnection.update.mockResolvedValue({});

      const res = await verifyRoute();
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.verified).toBe(false);
      expect(body.error).toBe("Gateway returned 401");
    });
  });

  // ── Status ──────────────────────────────────────────────────────────────

  describe("GET /status", () => {
    it("returns 401 when not authenticated", async () => {
      mockAuth.mockResolvedValue(null as never);
      const res = await statusRoute();
      expect(res.status).toBe(401);
    });

    it("returns not-connected with isVerified false when no record", async () => {
      mockAuth.mockResolvedValue({ user: { id: "user-1" } } as never);
      mockPrisma.openClawConnection.findUnique.mockResolvedValue(null);

      const res = await statusRoute();
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.connected).toBe(false);
      expect(body.isVerified).toBe(false);
    });

    it("returns verification status for connected agent", async () => {
      mockAuth.mockResolvedValue({ user: { id: "user-1" } } as never);
      mockPrisma.openClawConnection.findUnique.mockResolvedValue({
        isActive: true,
        isVerified: true,
        verificationMethod: "gateway-challenge",
        verifiedAt: new Date("2024-06-01"),
        gatewayUrl: "http://localhost:18789",
        lastConnectedAt: new Date("2024-06-01"),
        lastError: null,
      });

      const res = await statusRoute();
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.connected).toBe(true);
      expect(body.isVerified).toBe(true);
      expect(body.verificationMethod).toBe("gateway-challenge");
    });
  });

  // ── Disconnect ──────────────────────────────────────────────────────────

  describe("POST /disconnect", () => {
    it("returns 401 when not authenticated", async () => {
      mockAuth.mockResolvedValue(null as never);
      const res = await disconnectRoute();
      expect(res.status).toBe(401);
    });

    it("returns 404 when no connection exists", async () => {
      mockAuth.mockResolvedValue({ user: { id: "user-1" } } as never);
      mockPrisma.openClawConnection.findUnique.mockResolvedValue(null);

      const res = await disconnectRoute();
      expect(res.status).toBe(404);
    });

    it("clears verification along with token", async () => {
      mockAuth.mockResolvedValue({ user: { id: "user-1" } } as never);
      mockPrisma.openClawConnection.findUnique.mockResolvedValue({
        id: "conn-1",
        isActive: true,
        isVerified: true,
      });
      mockPrisma.openClawConnection.update.mockResolvedValue({});

      const res = await disconnectRoute();
      expect(res.status).toBe(200);
      expect(mockPrisma.openClawConnection.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            isActive: false,
            isVerified: false,
            verifiedAt: null,
            verificationMethod: null,
            verificationChallenge: null,
            webhookToken: "",
            tokenHash: null,
          }),
        }),
      );
    });
  });

  // ── Test Connection ─────────────────────────────────────────────────────

  describe("POST /test", () => {
    it("returns 401 when not authenticated", async () => {
      mockAuth.mockResolvedValue(null as never);
      const res = await testRoute();
      expect(res.status).toBe(401);
    });

    it("returns 404 when no active connection", async () => {
      mockAuth.mockResolvedValue({ user: { id: "user-1" } } as never);
      mockPrisma.openClawConnection.findUnique.mockResolvedValue(null);

      const res = await testRoute();
      expect(res.status).toBe(404);
    });

    it("returns 404 when connection is inactive", async () => {
      mockAuth.mockResolvedValue({ user: { id: "user-1" } } as never);
      mockPrisma.openClawConnection.findUnique.mockResolvedValue({
        isActive: false,
        webhookToken: "enc:v2:token",
        gatewayUrl: "http://localhost:18789",
      });

      const res = await testRoute();
      expect(res.status).toBe(404);
    });

    it("returns test result from gateway", async () => {
      mockAuth.mockResolvedValue({ user: { id: "user-1" } } as never);
      mockPrisma.openClawConnection.findUnique.mockResolvedValue({
        isActive: true,
        webhookToken: "enc:v2:token",
        gatewayUrl: "http://localhost:18789",
      });
      mockPrisma.openClawConnection.update.mockResolvedValue({});

      const res = await testRoute();
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.reachable).toBe(true);
      expect(body.latencyMs).toBe(42);
    });
  });
});
