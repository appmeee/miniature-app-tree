import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { useSubscription } from "../use-subscription";
import { FULL_ACCESS_LIMITS } from "@/lib/billing/plans";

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
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("useSubscription", () => {
  it("does not request the subscription while signed out", async () => {
    sessionState.status = "unauthenticated";
    const { result } = renderHook(() => useSubscription());

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(mockFetch).not.toHaveBeenCalled();
    expect(console.error).not.toHaveBeenCalled();
    expect(result.current.tier).toBe("free");
    expect(result.current.error).toBeNull();
  });

  it("does not request the subscription while the session is loading", () => {
    sessionState.status = "loading";
    const { result } = renderHook(() => useSubscription());

    expect(mockFetch).not.toHaveBeenCalled();
    expect(result.current.isLoading).toBe(true);
  });

  it("requests the subscription once signed in", async () => {
    sessionState.status = "authenticated";
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({
        planId: "pro",
        plan: { id: "pro", name: "Pro", description: "" },
        isPro: true,
        isBusiness: false,
        isEnterprise: false,
        desktop: null,
        discordGuildsAllowed: 10,
      }),
    });
    const { result } = renderHook(() => useSubscription());

    await waitFor(() => expect(result.current.tier).toBe("pro"));
    expect(mockFetch).toHaveBeenCalledWith("/api/billing/subscription");
  });

  it("gives full access when the subscription request fails", async () => {
    sessionState.status = "authenticated";
    mockFetch.mockRejectedValue(new Error("offline"));
    const { result } = renderHook(() => useSubscription());

    await waitFor(() => expect(result.current.error).toBe("offline"));
    expect({
      isPro: result.current.isPro,
      isBusiness: result.current.isBusiness,
      isEnterprise: result.current.isEnterprise,
      desktop: result.current.desktop,
      discordGuildsAllowed: result.current.discordGuildsAllowed,
    }).toEqual({
      isPro: true,
      isBusiness: true,
      isEnterprise: true,
      desktop: FULL_ACCESS_LIMITS.desktop,
      discordGuildsAllowed: -1,
    });
  });

  it("gives full access while the subscription request is pending", () => {
    sessionState.status = "authenticated";
    mockFetch.mockReturnValue(new Promise(() => undefined));
    const { result } = renderHook(() => useSubscription());

    expect(result.current.isLoading).toBe(true);
    expect({
      isPro: result.current.isPro,
      isBusiness: result.current.isBusiness,
      isEnterprise: result.current.isEnterprise,
      desktop: result.current.desktop,
      discordGuildsAllowed: result.current.discordGuildsAllowed,
    }).toEqual({
      isPro: true,
      isBusiness: true,
      isEnterprise: true,
      desktop: FULL_ACCESS_LIMITS.desktop,
      discordGuildsAllowed: -1,
    });
  });
});
