import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mockAuth = vi.hoisted(() => vi.fn());

vi.mock("@/auth", () => ({ auth: mockAuth }));

import { POST } from "../route";

const PAGE =
  '<html><head><title>Example page</title><meta property="og:description" content="About the page"></head></html>';

const globalFetch = vi.fn(
  async () =>
    new Response(PAGE, {
      status: 200,
      headers: { "content-type": "text/html; charset=utf-8" },
    }),
);

function unfurlRequest(body: Record<string, unknown>): NextRequest {
  return new NextRequest("http://localhost/api/unfurl", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("fetch", globalFetch);
  mockAuth.mockResolvedValue({ user: { id: "user-1" } });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("POST /api/unfurl", () => {
  it("answers 401 without a session and fetches nothing", async () => {
    mockAuth.mockResolvedValue(null);

    const response = await POST(
      unfurlRequest({ url: "https://example.com/no-session" }),
    );

    expect(response.status).toBe(401);
    expect(globalFetch).not.toHaveBeenCalled();
  });
});
