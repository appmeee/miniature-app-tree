import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { useScheduledMessages } from "../use-scheduled-messages";

const mockFetch = vi.fn<typeof fetch>();

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("useScheduledMessages", () => {
  beforeEach(() => {
    mockFetch.mockReset();
    vi.stubGlobal("fetch", mockFetch);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("lists scheduled messages with no upgrade flag", async () => {
    mockFetch.mockResolvedValue(
      jsonResponse({ messages: [], grouped: null, total: 0 }),
    );

    const { result } = renderHook(() => useScheduledMessages());

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.error).toBeNull();
    expect(result.current.total).toBe(0);
    expect(result.current).not.toHaveProperty("requiresUpgrade");
  });

  it("reports a refused list as an error, not as an upgrade", async () => {
    mockFetch.mockResolvedValue(
      jsonResponse({ error: "Forbidden", code: "UPGRADE_REQUIRED" }, 403),
    );

    const { result } = renderHook(() => useScheduledMessages());

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.error).toBe("Forbidden");
  });
});
