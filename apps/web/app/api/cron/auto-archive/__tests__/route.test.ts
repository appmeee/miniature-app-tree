import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock auto-archive module
vi.mock("@/lib/email/auto-archive", () => ({
  runAutoArchiveRules: vi.fn(),
}));

// Mock Prisma
vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    autoArchiveRule: {
      findMany: vi.fn(),
    },
  },
}));

import { runAutoArchiveRules } from "@/lib/email/auto-archive";
import { prisma } from "@/lib/db/prisma";
import { GET, POST } from "../route";

const mockRunRules = vi.mocked(runAutoArchiveRules);
const mockPrisma = prisma as unknown as {
  autoArchiveRule: {
    findMany: ReturnType<typeof vi.fn>;
  };
};

function makeRequest(method: string, auth?: string): Request {
  const headers = new Headers();
  if (auth) headers.set("authorization", auth);
  return new Request("http://localhost:3000/api/cron/auto-archive", {
    method,
    headers,
  });
}

describe("POST /api/cron/auto-archive", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NODE_ENV", "development");
  });

  it("runs auto-archive for all users with enabled rules", async () => {
    mockPrisma.autoArchiveRule.findMany.mockResolvedValue([
      { userId: "user-1" },
      { userId: "user-2" },
    ] as never);

    mockRunRules
      .mockResolvedValueOnce({ archived: 3, deleted: 0, markedRead: 1 })
      .mockResolvedValueOnce({ archived: 0, deleted: 2, markedRead: 0 });

    const response = await POST(makeRequest("POST") as never);
    const body = await response.json();

    expect(body.success).toBe(true);
    expect(body.totals.archived).toBe(3);
    expect(body.totals.deleted).toBe(2);
    expect(body.totals.markedRead).toBe(1);
    expect(mockRunRules).toHaveBeenCalledTimes(2);
  });

  it("returns success with zeros when no users have rules", async () => {
    mockPrisma.autoArchiveRule.findMany.mockResolvedValue([]);

    const response = await POST(makeRequest("POST") as never);
    const body = await response.json();

    expect(body.success).toBe(true);
    expect(body.totals).toEqual({ archived: 0, deleted: 0, markedRead: 0 });
    expect(mockRunRules).not.toHaveBeenCalled();
  });

  it("continues processing if one user fails", async () => {
    mockPrisma.autoArchiveRule.findMany.mockResolvedValue([
      { userId: "user-1" },
      { userId: "user-2" },
    ] as never);

    mockRunRules
      .mockRejectedValueOnce(new Error("DB timeout"))
      .mockResolvedValueOnce({ archived: 5, deleted: 0, markedRead: 0 });

    const response = await POST(makeRequest("POST") as never);
    const body = await response.json();

    expect(body.success).toBe(true);
    expect(body.totals.archived).toBe(5);
    expect(body.errors).toBe(1);
  });

  it("rejects unauthorized requests in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CRON_SECRET", "my-secret");

    const response = await POST(makeRequest("POST", "Bearer wrong") as never);

    expect(response.status).toBe(401);
  });

  it("accepts valid cron secret in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CRON_SECRET", "my-secret");

    mockPrisma.autoArchiveRule.findMany.mockResolvedValue([]);

    const response = await POST(
      makeRequest("POST", "Bearer my-secret") as never,
    );
    const body = await response.json();

    expect(body.success).toBe(true);
  });
});

describe("GET /api/cron/auto-archive", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NODE_ENV", "development");
  });

  it("delegates to POST handler", async () => {
    mockPrisma.autoArchiveRule.findMany.mockResolvedValue([]);

    const response = await GET(makeRequest("GET") as never);
    const body = await response.json();

    expect(body.success).toBe(true);
  });
});
