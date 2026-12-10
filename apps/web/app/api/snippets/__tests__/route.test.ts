import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mockAuth = vi.hoisted(() => vi.fn());
const mockUserFindUnique = vi.hoisted(() => vi.fn());
const mockSnippetCount = vi.hoisted(() => vi.fn());
const mockSnippetCreate = vi.hoisted(() => vi.fn());
const mockSnippetCreateMany = vi.hoisted(() => vi.fn());
const mockSnippetFindMany = vi.hoisted(() => vi.fn());
const mockSnippetFindUnique = vi.hoisted(() => vi.fn());

vi.mock("@/auth", () => ({ auth: mockAuth }));

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    user: { findUnique: mockUserFindUnique },
    snippet: {
      count: mockSnippetCount,
      create: mockSnippetCreate,
      createMany: mockSnippetCreateMany,
      findMany: mockSnippetFindMany,
      findUnique: mockSnippetFindUnique,
    },
  },
}));

import { GET, POST } from "../route";

beforeEach(() => {
  vi.clearAllMocks();
  mockAuth.mockResolvedValue({ user: { id: "user-1" } });
  mockUserFindUnique.mockResolvedValue({ planId: "free" });
  mockSnippetCount.mockResolvedValue(3);
  mockSnippetFindUnique.mockResolvedValue(null);
  mockSnippetFindMany.mockResolvedValue([]);
  mockSnippetCreateMany.mockResolvedValue({ count: 0 });
});

describe("/api/snippets", () => {
  it("creates a fourth personal snippet", async () => {
    mockSnippetCreate.mockImplementation(async ({ data }) => ({
      id: "snippet-4",
      ...data,
    }));

    const response = await POST(
      new NextRequest("http://localhost/api/snippets", {
        method: "POST",
        body: JSON.stringify({
          name: "Follow up",
          content: "Hi {{name}}, just following up.",
          shortcut: "fu",
        }),
      }),
    );

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.snippet).toMatchObject({
      id: "snippet-4",
      variables: ["name"],
    });
  });

  it("reports no snippet limit", async () => {
    const response = await GET(
      new NextRequest("http://localhost/api/snippets"),
    );

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data).toMatchObject({ limit: -1, count: 3, canCreate: true });
    expect(data).not.toHaveProperty("planId");
  });
});
