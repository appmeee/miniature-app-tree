import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";
import {
  UserPreferencesProvider,
  useUserPreferences,
} from "../user-preferences-context";

const sessionState = vi.hoisted(() => ({
  status: "unauthenticated" as "loading" | "authenticated" | "unauthenticated",
}));

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: null, status: sessionState.status }),
}));

const mockFetch = vi.fn();

beforeEach(() => {
  mockFetch.mockReset();
  vi.stubGlobal("fetch", mockFetch);
});

describe("UserPreferencesProvider session gating", () => {
  it("does not request preferences while signed out", async () => {
    sessionState.status = "unauthenticated";
    const { result } = renderHook(() => useUserPreferences(), {
      wrapper: UserPreferencesProvider,
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("does not save preferences to the server while signed out", async () => {
    vi.useFakeTimers();
    sessionState.status = "unauthenticated";
    const { result } = renderHook(() => useUserPreferences(), {
      wrapper: UserPreferencesProvider,
    });

    act(() => result.current.setHighContrast(true));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    vi.useRealTimers();

    expect(mockFetch).not.toHaveBeenCalled();
    expect(result.current.highContrast).toBe(true);
  });

  it("requests preferences once signed in", async () => {
    sessionState.status = "authenticated";
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ preferences: { highContrast: true } }),
    });
    const { result } = renderHook(() => useUserPreferences(), {
      wrapper: UserPreferencesProvider,
    });

    await waitFor(() => expect(result.current.highContrast).toBe(true));
    expect(mockFetch).toHaveBeenCalledWith(
      "/api/preferences",
      expect.anything(),
    );
  });
});
