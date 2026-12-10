import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { useMultiWindow, useCanPopOut } from "../use-multi-window";

const mockListOpen = vi.fn();

vi.mock("../use-electron", () => ({
  useElectron: () => ({
    isElectron: true,
    api: {
      windows: {
        openConversation: vi.fn(),
        closeConversation: vi.fn(),
        focusConversation: vi.fn(),
        listOpen: mockListOpen,
        isOpen: vi.fn(),
        closeAllConversations: vi.fn(),
      },
    },
  }),
}));

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: null, status: "authenticated" }),
}));

const mockFetch = vi.fn<typeof fetch>();

describe("multi-window access", () => {
  beforeEach(() => {
    mockListOpen.mockReset();
    mockListOpen.mockResolvedValue([]);
    mockFetch.mockReset();
    mockFetch.mockRejectedValue(new Error("offline"));
    vi.stubGlobal("fetch", mockFetch);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("lets the desktop app pop out when the plan request fails", async () => {
    const { result } = renderHook(() => useCanPopOut());

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current).toEqual({
      canPopOut: true,
      isLoading: false,
      reason: undefined,
    });
  });

  it("keeps multi-window available when the plan request fails", async () => {
    const { result } = renderHook(() => useMultiWindow());

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.isAvailable).toBe(true);
  });
});
