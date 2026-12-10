import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { ReactNode } from "react";
import { renderHook, waitFor } from "@testing-library/react";
import {
  PremiumThemeProvider,
  usePremiumTheme,
} from "../premium-theme-context";

vi.mock("next-themes", () => ({
  useTheme: () => ({ resolvedTheme: "dark", theme: "dark", setTheme: vi.fn() }),
}));

vi.mock("next-auth/react", () => ({
  useSession: () => ({
    data: { user: { id: "user-1" }, expires: "2099-01-01" },
    status: "authenticated",
  }),
}));

const mockFetch = vi.fn<typeof fetch>();

function wrapper({ children }: { children: ReactNode }) {
  return <PremiumThemeProvider>{children}</PremiumThemeProvider>;
}

describe("PremiumThemeProvider access", () => {
  beforeEach(() => {
    localStorage.clear();
    mockFetch.mockReset();
    mockFetch.mockImplementation(async (input) => {
      if (String(input) === "/api/billing/subscription") {
        throw new Error("offline");
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal("fetch", mockFetch);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("unlocks every theme when the plan request fails", async () => {
    const { result } = renderHook(() => usePremiumTheme(), { wrapper });

    await waitFor(() =>
      expect(mockFetch).toHaveBeenCalledWith("/api/billing/subscription"),
    );
    await waitFor(() =>
      expect(console.error).toHaveBeenCalledWith(
        "[useSubscription] Error:",
        expect.any(Error),
      ),
    );
    expect(result.current.isPremium).toBe(true);
  });
});
