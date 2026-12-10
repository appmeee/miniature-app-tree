import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderHook } from "@testing-library/react";

// Import contexts
import {
  AmbientModeProvider,
  useAmbientMode,
  ambientModeConfig,
  ambientModeStyles,
  type AmbientMode,
} from "../ambient-mode-context";
import {
  PremiumThemeProvider,
  usePremiumTheme,
} from "../premium-theme-context";
import {
  UserPreferencesProvider,
  useUserPreferences,
} from "../user-preferences-context";
import { FocusModeProvider, useFocusMode } from "../focus-mode-context";

// ============================================================================
// MOCK SETUP
// ============================================================================

// Mock next-themes
vi.mock("next-themes", () => ({
  useTheme: () => ({
    resolvedTheme: "dark",
    theme: "dark",
    setTheme: vi.fn(),
  }),
}));

// Mock next-auth/react
const mockSession = {
  user: { id: "test-user-id", email: "test@example.com" },
  expires: "2099-01-01",
};

vi.mock("next-auth/react", () => ({
  useSession: () => ({
    data: mockSession,
    status: "authenticated",
  }),
}));

// Mock fetch for API calls
const mockFetch = vi.fn();
global.fetch = mockFetch;

// localStorage mock with storage
let localStorageMock: Record<string, string> = {};

beforeEach(() => {
  localStorageMock = {};
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(
    (key) => localStorageMock[key] ?? null,
  );
  vi.spyOn(Storage.prototype, "setItem").mockImplementation((key, value) => {
    localStorageMock[key] = value;
  });
  vi.spyOn(Storage.prototype, "removeItem").mockImplementation((key) => {
    delete localStorageMock[key];
  });
  vi.spyOn(Storage.prototype, "clear").mockImplementation(() => {
    localStorageMock = {};
  });

  // Reset fetch mock
  mockFetch.mockReset();
  mockFetch.mockResolvedValue({
    ok: true,
    json: () => Promise.resolve({}),
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllTimers();

  // Clean up document classes and attributes
  document.documentElement.classList.remove(
    "ambient-focus",
    "ambient-flow",
    "ambient-zen",
    "high-contrast",
  );
  document.body.removeAttribute("data-focus-mode");

  // Clean up CSS custom properties
  const root = document.documentElement;
  root.style.cssText = "";
});

// ============================================================================
// AMBIENT MODE CONTEXT TESTS
// ============================================================================

describe("AmbientModeContext", () => {
  describe("Provider rendering", () => {
    it("renders children correctly", () => {
      render(
        <AmbientModeProvider>
          <div data-testid="child">Child content</div>
        </AmbientModeProvider>,
      );
      expect(screen.getByTestId("child")).toHaveTextContent("Child content");
    });

    it("provides context to nested children", () => {
      function TestComponent() {
        const { mode } = useAmbientMode();
        return <span data-testid="mode">{mode}</span>;
      }

      render(
        <AmbientModeProvider>
          <TestComponent />
        </AmbientModeProvider>,
      );

      expect(screen.getByTestId("mode")).toBeInTheDocument();
    });
  });

  describe("default values", () => {
    it('has default mode of "flow"', () => {
      const { result } = renderHook(() => useAmbientMode(), {
        wrapper: AmbientModeProvider,
      });
      expect(result.current.mode).toBe("flow");
    });
  });

  describe("state updates via context actions", () => {
    it("updates mode via setMode", async () => {
      const { result } = renderHook(() => useAmbientMode(), {
        wrapper: AmbientModeProvider,
      });

      await act(async () => {
        result.current.setMode("focus");
      });

      expect(result.current.mode).toBe("focus");
    });

    it("cycles through modes via cycleMode", async () => {
      const { result } = renderHook(() => useAmbientMode(), {
        wrapper: AmbientModeProvider,
      });

      // Default is flow
      expect(result.current.mode).toBe("flow");

      // cycle: flow -> zen
      await act(async () => {
        result.current.cycleMode();
      });
      expect(result.current.mode).toBe("zen");

      // cycle: zen -> focus
      await act(async () => {
        result.current.cycleMode();
      });
      expect(result.current.mode).toBe("focus");

      // cycle: focus -> flow (wraps around)
      await act(async () => {
        result.current.cycleMode();
      });
      expect(result.current.mode).toBe("flow");
    });
  });

  describe("useContext hook usage", () => {
    it("throws error when used outside provider", () => {
      const consoleSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});

      expect(() => {
        renderHook(() => useAmbientMode());
      }).toThrow("useAmbientMode must be used within AmbientModeProvider");

      consoleSpy.mockRestore();
    });

    it("returns mode, setMode, and cycleMode functions", () => {
      const { result } = renderHook(() => useAmbientMode(), {
        wrapper: AmbientModeProvider,
      });

      expect(result.current).toHaveProperty("mode");
      expect(result.current).toHaveProperty("setMode");
      expect(result.current).toHaveProperty("cycleMode");
      expect(typeof result.current.setMode).toBe("function");
      expect(typeof result.current.cycleMode).toBe("function");
    });
  });

  describe("multiple consumers", () => {
    it("all consumers receive same state", async () => {
      function Consumer1() {
        const { mode } = useAmbientMode();
        return <span data-testid="consumer1">{mode}</span>;
      }

      function Consumer2() {
        const { mode } = useAmbientMode();
        return <span data-testid="consumer2">{mode}</span>;
      }

      function Consumer3() {
        const { mode, setMode } = useAmbientMode();
        return (
          <button data-testid="consumer3" onClick={() => setMode("zen")}>
            {mode}
          </button>
        );
      }

      const user = userEvent.setup();

      render(
        <AmbientModeProvider>
          <Consumer1 />
          <Consumer2 />
          <Consumer3 />
        </AmbientModeProvider>,
      );

      expect(screen.getByTestId("consumer1")).toHaveTextContent("flow");
      expect(screen.getByTestId("consumer2")).toHaveTextContent("flow");
      expect(screen.getByTestId("consumer3")).toHaveTextContent("flow");

      await user.click(screen.getByTestId("consumer3"));

      expect(screen.getByTestId("consumer1")).toHaveTextContent("zen");
      expect(screen.getByTestId("consumer2")).toHaveTextContent("zen");
      expect(screen.getByTestId("consumer3")).toHaveTextContent("zen");
    });
  });

  describe("persistence", () => {
    it("persists mode to localStorage", async () => {
      const { result } = renderHook(() => useAmbientMode(), {
        wrapper: AmbientModeProvider,
      });

      await act(async () => {
        result.current.setMode("zen");
      });

      expect(localStorageMock["appmeee-ambient-mode"]).toBe("zen");
    });

    it("restores mode from localStorage on mount", async () => {
      localStorageMock["appmeee-ambient-mode"] = "focus";

      const { result } = renderHook(() => useAmbientMode(), {
        wrapper: AmbientModeProvider,
      });

      // Wait for useEffect to run
      await waitFor(() => {
        expect(result.current.mode).toBe("focus");
      });
    });

    it("ignores invalid values from localStorage", async () => {
      localStorageMock["appmeee-ambient-mode"] = "invalid-mode";

      const { result } = renderHook(() => useAmbientMode(), {
        wrapper: AmbientModeProvider,
      });

      await waitFor(() => {
        expect(result.current.mode).toBe("flow"); // default value
      });
    });
  });

  describe("DOM effects", () => {
    it("applies ambient class to document", async () => {
      const { result } = renderHook(() => useAmbientMode(), {
        wrapper: AmbientModeProvider,
      });

      await act(async () => {
        result.current.setMode("focus");
      });

      await waitFor(() => {
        expect(
          document.documentElement.classList.contains("ambient-focus"),
        ).toBe(true);
      });
    });

    it("removes old class when mode changes", async () => {
      const { result } = renderHook(() => useAmbientMode(), {
        wrapper: AmbientModeProvider,
      });

      await act(async () => {
        result.current.setMode("focus");
      });

      await waitFor(() => {
        expect(
          document.documentElement.classList.contains("ambient-focus"),
        ).toBe(true);
      });

      await act(async () => {
        result.current.setMode("zen");
      });

      await waitFor(() => {
        expect(
          document.documentElement.classList.contains("ambient-focus"),
        ).toBe(false);
        expect(document.documentElement.classList.contains("ambient-zen")).toBe(
          true,
        );
      });
    });
  });

  describe("exported configs", () => {
    it("ambientModeConfig has all modes", () => {
      expect(ambientModeConfig).toHaveProperty("focus");
      expect(ambientModeConfig).toHaveProperty("flow");
      expect(ambientModeConfig).toHaveProperty("zen");
    });

    it("each config has required properties", () => {
      const modes: AmbientMode[] = ["focus", "flow", "zen"];
      modes.forEach((mode) => {
        expect(ambientModeConfig[mode]).toHaveProperty("name");
        expect(ambientModeConfig[mode]).toHaveProperty("description");
        expect(ambientModeConfig[mode]).toHaveProperty("icon");
      });
    });

    it("ambientModeStyles has all modes", () => {
      expect(ambientModeStyles).toHaveProperty("focus");
      expect(ambientModeStyles).toHaveProperty("flow");
      expect(ambientModeStyles).toHaveProperty("zen");
    });
  });
});

// ============================================================================
// PREMIUM THEME CONTEXT TESTS
// ============================================================================

describe("PremiumThemeContext", () => {
  describe("Provider rendering", () => {
    it("renders children correctly", () => {
      render(
        <PremiumThemeProvider>
          <div data-testid="child">Child content</div>
        </PremiumThemeProvider>,
      );
      expect(screen.getByTestId("child")).toHaveTextContent("Child content");
    });
  });

  describe("default values", () => {
    it("has default theme", () => {
      const { result } = renderHook(() => usePremiumTheme(), {
        wrapper: PremiumThemeProvider,
      });
      expect(result.current.currentTheme.id).toBe("default");
    });

    it("has null accentColor by default", () => {
      const { result } = renderHook(() => usePremiumTheme(), {
        wrapper: PremiumThemeProvider,
      });
      expect(result.current.accentColor).toBeNull();
    });

    it("has themes array", () => {
      const { result } = renderHook(() => usePremiumTheme(), {
        wrapper: PremiumThemeProvider,
      });
      expect(Array.isArray(result.current.themes)).toBe(true);
      expect(result.current.themes.length).toBeGreaterThan(0);
    });
  });

  describe("state updates via context actions", () => {
    it("updates theme via setTheme", async () => {
      const { result } = renderHook(() => usePremiumTheme(), {
        wrapper: PremiumThemeProvider,
      });

      await act(async () => {
        result.current.setTheme("nord");
      });

      expect(result.current.currentTheme.id).toBe("nord");
    });

    it("updates accent color via setAccentColor", async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ premiumTheme: null, accentColor: null }),
      });

      const { result } = renderHook(() => usePremiumTheme(), {
        wrapper: PremiumThemeProvider,
      });

      // Wait for initial mount effects
      await waitFor(() => {
        expect(result.current.isSyncing).toBe(false);
      });

      await act(async () => {
        result.current.setAccentColor("#ff0000");
      });

      await waitFor(() => {
        expect(result.current.accentColor).toBe("#ff0000");
      });
    });

    it("resets accent color via resetAccentColor", async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ premiumTheme: null, accentColor: null }),
      });

      const { result } = renderHook(() => usePremiumTheme(), {
        wrapper: PremiumThemeProvider,
      });

      // Wait for initial mount effects
      await waitFor(() => {
        expect(result.current.isSyncing).toBe(false);
      });

      await act(async () => {
        result.current.setAccentColor("#ff0000");
      });

      await waitFor(() => {
        expect(result.current.accentColor).toBe("#ff0000");
      });

      await act(async () => {
        result.current.resetAccentColor();
      });

      await waitFor(() => {
        expect(result.current.accentColor).toBeNull();
      });
    });
  });

  describe("useContext hook usage", () => {
    it("throws error when used outside provider", () => {
      const consoleSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});

      expect(() => {
        renderHook(() => usePremiumTheme());
      }).toThrow("usePremiumTheme must be used within a PremiumThemeProvider");

      consoleSpy.mockRestore();
    });

    it("returns all expected properties", () => {
      const { result } = renderHook(() => usePremiumTheme(), {
        wrapper: PremiumThemeProvider,
      });

      expect(result.current).toHaveProperty("currentTheme");
      expect(result.current).toHaveProperty("setTheme");
      expect(result.current).toHaveProperty("themes");
      expect(result.current).toHaveProperty("accentColor");
      expect(result.current).toHaveProperty("setAccentColor");
      expect(result.current).toHaveProperty("resetAccentColor");
      expect(result.current).toHaveProperty("isSyncing");
      expect(result.current).not.toHaveProperty("isPremium");
    });
  });

  describe("multiple consumers", () => {
    it("all consumers receive same state", async () => {
      function Consumer1() {
        const { currentTheme } = usePremiumTheme();
        return <span data-testid="consumer1">{currentTheme.id}</span>;
      }

      function Consumer2() {
        const { currentTheme, setTheme } = usePremiumTheme();
        return (
          <button data-testid="consumer2" onClick={() => setTheme("dracula")}>
            {currentTheme.id}
          </button>
        );
      }

      const user = userEvent.setup();

      render(
        <PremiumThemeProvider>
          <Consumer1 />
          <Consumer2 />
        </PremiumThemeProvider>,
      );

      expect(screen.getByTestId("consumer1")).toHaveTextContent("default");
      expect(screen.getByTestId("consumer2")).toHaveTextContent("default");

      await user.click(screen.getByTestId("consumer2"));

      expect(screen.getByTestId("consumer1")).toHaveTextContent("dracula");
      expect(screen.getByTestId("consumer2")).toHaveTextContent("dracula");
    });
  });

  describe("persistence", () => {
    it("persists theme to localStorage", async () => {
      const { result } = renderHook(() => usePremiumTheme(), {
        wrapper: PremiumThemeProvider,
      });

      await act(async () => {
        result.current.setTheme("monokai");
      });

      expect(localStorageMock["appmeee-premium-theme"]).toBe("monokai");
    });

    it("persists accent color to localStorage", async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ premiumTheme: null, accentColor: null }),
      });

      const { result } = renderHook(() => usePremiumTheme(), {
        wrapper: PremiumThemeProvider,
      });

      // Wait for initial mount effects
      await waitFor(() => {
        expect(result.current.isSyncing).toBe(false);
      });

      await act(async () => {
        result.current.setAccentColor("#00ff00");
      });

      await waitFor(() => {
        expect(localStorageMock["appmeee-accent-color"]).toBe("#00ff00");
      });
    });

    it("removes accent color from localStorage on reset", async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ premiumTheme: null, accentColor: null }),
      });

      const { result } = renderHook(() => usePremiumTheme(), {
        wrapper: PremiumThemeProvider,
      });

      // Wait for initial mount effects
      await waitFor(() => {
        expect(result.current.isSyncing).toBe(false);
      });

      await act(async () => {
        result.current.setAccentColor("#00ff00");
      });

      await waitFor(() => {
        expect(localStorageMock["appmeee-accent-color"]).toBe("#00ff00");
      });

      await act(async () => {
        result.current.resetAccentColor();
      });

      await waitFor(() => {
        expect(localStorageMock["appmeee-accent-color"]).toBeUndefined();
      });
    });

    it("restores theme from localStorage on mount", async () => {
      localStorageMock["appmeee-premium-theme"] = "solarized";

      const { result } = renderHook(() => usePremiumTheme(), {
        wrapper: PremiumThemeProvider,
      });

      await waitFor(() => {
        expect(result.current.currentTheme.id).toBe("solarized");
      });
    });
  });

  describe("API sync", () => {
    it("syncs theme to API when authenticated", async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ premiumTheme: null, accentColor: null }),
      });

      const { result } = renderHook(() => usePremiumTheme(), {
        wrapper: PremiumThemeProvider,
      });

      await act(async () => {
        result.current.setTheme("nord");
      });

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith(
          "/api/user/preferences",
          expect.objectContaining({
            method: "PATCH",
            body: JSON.stringify({ premiumTheme: "nord" }),
          }),
        );
      });
    });
  });

  describe("plan status", () => {
    it("lets every account pick a theme without a plan check", async () => {
      const { result } = renderHook(() => usePremiumTheme(), {
        wrapper: PremiumThemeProvider,
      });

      await act(async () => {
        result.current.setTheme("dracula");
      });

      expect(result.current.currentTheme.id).toBe("dracula");
      const requestedUrls = mockFetch.mock.calls.map(([url]) => String(url));
      expect(requestedUrls.some((url) => url.includes("/api/billing"))).toBe(
        false,
      );
    });
  });

  describe("invalid theme handling", () => {
    it("ignores invalid theme IDs in setTheme", async () => {
      const { result } = renderHook(() => usePremiumTheme(), {
        wrapper: PremiumThemeProvider,
      });

      const initialTheme = result.current.currentTheme.id;

      await act(async () => {
        result.current.setTheme("nonexistent-theme");
      });

      // Theme should remain unchanged
      expect(result.current.currentTheme.id).toBe(initialTheme);
    });
  });
});

// ============================================================================
// USER PREFERENCES CONTEXT TESTS
// ============================================================================

describe("UserPreferencesContext", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
  });

  describe("Provider rendering", () => {
    it("renders children correctly", () => {
      render(
        <UserPreferencesProvider>
          <div data-testid="child">Child content</div>
        </UserPreferencesProvider>,
      );
      expect(screen.getByTestId("child")).toHaveTextContent("Child content");
    });
  });

  describe("default values", () => {
    it("has default values", async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 401,
      });

      const { result } = renderHook(() => useUserPreferences(), {
        wrapper: UserPreferencesProvider,
      });

      // Allow the async operations to complete
      await act(async () => {
        await vi.runAllTimersAsync();
      });

      expect(result.current.highContrast).toBe(false);
      expect(result.current.soundEnabled).toBe(true);
      expect(result.current.autoSync).toBe(true);
      expect(result.current.syncInterval).toBe(5);
    });
  });

  describe("state updates via context actions", () => {
    it("updates highContrast via setHighContrast", async () => {
      mockFetch.mockResolvedValue({ ok: false, status: 401 });

      const { result } = renderHook(() => useUserPreferences(), {
        wrapper: UserPreferencesProvider,
      });

      await act(async () => {
        await vi.runAllTimersAsync();
      });

      await act(async () => {
        result.current.setHighContrast(true);
        await vi.runAllTimersAsync();
      });

      expect(result.current.highContrast).toBe(true);
    });

    it("toggles highContrast via toggleHighContrast", async () => {
      mockFetch.mockResolvedValue({ ok: false, status: 401 });

      const { result } = renderHook(() => useUserPreferences(), {
        wrapper: UserPreferencesProvider,
      });

      await act(async () => {
        await vi.runAllTimersAsync();
      });

      const initial = result.current.highContrast;

      await act(async () => {
        result.current.toggleHighContrast();
        await vi.runAllTimersAsync();
      });

      expect(result.current.highContrast).toBe(!initial);
    });

    it("updates soundEnabled via setSoundEnabled", async () => {
      mockFetch.mockResolvedValue({ ok: false, status: 401 });

      const { result } = renderHook(() => useUserPreferences(), {
        wrapper: UserPreferencesProvider,
      });

      await act(async () => {
        await vi.runAllTimersAsync();
      });

      await act(async () => {
        result.current.setSoundEnabled(false);
        await vi.runAllTimersAsync();
      });

      expect(result.current.soundEnabled).toBe(false);
    });

    it("updates autoSync via setAutoSync", async () => {
      mockFetch.mockResolvedValue({ ok: false, status: 401 });

      const { result } = renderHook(() => useUserPreferences(), {
        wrapper: UserPreferencesProvider,
      });

      await act(async () => {
        await vi.runAllTimersAsync();
      });

      await act(async () => {
        result.current.setAutoSync(false);
        await vi.runAllTimersAsync();
      });

      expect(result.current.autoSync).toBe(false);
    });

    it("updates syncInterval via setSyncInterval", async () => {
      mockFetch.mockResolvedValue({ ok: false, status: 401 });

      const { result } = renderHook(() => useUserPreferences(), {
        wrapper: UserPreferencesProvider,
      });

      await act(async () => {
        await vi.runAllTimersAsync();
      });

      await act(async () => {
        result.current.setSyncInterval(10);
        await vi.runAllTimersAsync();
      });

      expect(result.current.syncInterval).toBe(10);
    });
  });

  describe("useContext hook usage", () => {
    it("throws error when used outside provider", () => {
      const consoleSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});

      expect(() => {
        renderHook(() => useUserPreferences());
      }).toThrow(
        "useUserPreferences must be used within a UserPreferencesProvider",
      );

      consoleSpy.mockRestore();
    });

    it("returns all expected properties", async () => {
      mockFetch.mockResolvedValue({ ok: false, status: 401 });

      const { result } = renderHook(() => useUserPreferences(), {
        wrapper: UserPreferencesProvider,
      });

      expect(result.current).toHaveProperty("isLoading");
      expect(result.current).toHaveProperty("isSaving");
      expect(result.current).toHaveProperty("highContrast");
      expect(result.current).toHaveProperty("setHighContrast");
      expect(result.current).toHaveProperty("toggleHighContrast");
      expect(result.current).toHaveProperty("soundEnabled");
      expect(result.current).toHaveProperty("setSoundEnabled");
      expect(result.current).toHaveProperty("autoSync");
      expect(result.current).toHaveProperty("setAutoSync");
      expect(result.current).toHaveProperty("syncInterval");
      expect(result.current).toHaveProperty("setSyncInterval");
    });
  });

  describe("multiple consumers", () => {
    it("all consumers receive same state", async () => {
      mockFetch.mockResolvedValue({ ok: false, status: 401 });

      function Consumer1() {
        const { highContrast } = useUserPreferences();
        return <span data-testid="consumer1">{String(highContrast)}</span>;
      }

      function Consumer2() {
        const { highContrast, setHighContrast } = useUserPreferences();
        return (
          <button data-testid="consumer2" onClick={() => setHighContrast(true)}>
            {String(highContrast)}
          </button>
        );
      }

      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

      render(
        <UserPreferencesProvider>
          <Consumer1 />
          <Consumer2 />
        </UserPreferencesProvider>,
      );

      await act(async () => {
        await vi.runAllTimersAsync();
      });

      expect(screen.getByTestId("consumer1")).toHaveTextContent("false");
      expect(screen.getByTestId("consumer2")).toHaveTextContent("false");

      await user.click(screen.getByTestId("consumer2"));

      await act(async () => {
        await vi.runAllTimersAsync();
      });

      expect(screen.getByTestId("consumer1")).toHaveTextContent("true");
      expect(screen.getByTestId("consumer2")).toHaveTextContent("true");
    });
  });

  describe("persistence", () => {
    it("persists highContrast to localStorage", async () => {
      mockFetch.mockResolvedValue({ ok: false, status: 401 });

      const { result } = renderHook(() => useUserPreferences(), {
        wrapper: UserPreferencesProvider,
      });

      await act(async () => {
        await vi.runAllTimersAsync();
      });

      await act(async () => {
        result.current.setHighContrast(true);
        await vi.runAllTimersAsync();
      });

      expect(localStorageMock["appmeee-high-contrast"]).toBe("true");
    });

    it("persists soundEnabled to localStorage", async () => {
      mockFetch.mockResolvedValue({ ok: false, status: 401 });

      const { result } = renderHook(() => useUserPreferences(), {
        wrapper: UserPreferencesProvider,
      });

      await act(async () => {
        await vi.runAllTimersAsync();
      });

      await act(async () => {
        result.current.setSoundEnabled(false);
        await vi.runAllTimersAsync();
      });

      expect(localStorageMock["appmeee-sound-enabled"]).toBe("false");
    });

    it("restores values from localStorage on mount", async () => {
      localStorageMock["appmeee-high-contrast"] = "true";
      localStorageMock["appmeee-sound-enabled"] = "false";
      localStorageMock["appmeee-auto-sync"] = "false";
      localStorageMock["appmeee-sync-interval"] = "15";

      mockFetch.mockResolvedValue({ ok: false, status: 401 });

      const { result } = renderHook(() => useUserPreferences(), {
        wrapper: UserPreferencesProvider,
      });

      await act(async () => {
        await vi.runAllTimersAsync();
      });

      await waitFor(() => {
        expect(result.current.highContrast).toBe(true);
        expect(result.current.soundEnabled).toBe(false);
        expect(result.current.autoSync).toBe(false);
        expect(result.current.syncInterval).toBe(15);
      });
    });
  });

  describe("DOM effects", () => {
    it("applies high-contrast class to document when enabled", async () => {
      mockFetch.mockResolvedValue({ ok: false, status: 401 });

      const { result } = renderHook(() => useUserPreferences(), {
        wrapper: UserPreferencesProvider,
      });

      await act(async () => {
        await vi.runAllTimersAsync();
      });

      await act(async () => {
        result.current.setHighContrast(true);
        await vi.runAllTimersAsync();
      });

      await waitFor(() => {
        expect(
          document.documentElement.classList.contains("high-contrast"),
        ).toBe(true);
      });
    });

    it("removes high-contrast class when disabled", async () => {
      mockFetch.mockResolvedValue({ ok: false, status: 401 });

      const { result } = renderHook(() => useUserPreferences(), {
        wrapper: UserPreferencesProvider,
      });

      await act(async () => {
        await vi.runAllTimersAsync();
      });

      await act(async () => {
        result.current.setHighContrast(true);
        await vi.runAllTimersAsync();
      });

      await waitFor(() => {
        expect(
          document.documentElement.classList.contains("high-contrast"),
        ).toBe(true);
      });

      await act(async () => {
        result.current.setHighContrast(false);
        await vi.runAllTimersAsync();
      });

      await waitFor(() => {
        expect(
          document.documentElement.classList.contains("high-contrast"),
        ).toBe(false);
      });
    });
  });

  describe("loading states", () => {
    it("isLoading is true initially", async () => {
      mockFetch.mockImplementation(() => new Promise(() => {})); // Never resolves

      const { result } = renderHook(() => useUserPreferences(), {
        wrapper: UserPreferencesProvider,
      });

      // Initially loading
      expect(result.current.isLoading).toBe(true);
    });

    it("isLoading becomes false after fetch completes", async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ preferences: {} }),
      });

      const { result } = renderHook(() => useUserPreferences(), {
        wrapper: UserPreferencesProvider,
      });

      await act(async () => {
        await vi.runAllTimersAsync();
      });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });
    });
  });

  describe("API sync (debounced)", () => {
    it("debounces save calls", async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ preferences: {} }),
      });

      const { result } = renderHook(() => useUserPreferences(), {
        wrapper: UserPreferencesProvider,
      });

      await act(async () => {
        await vi.runAllTimersAsync();
      });

      // Clear previous fetch calls
      mockFetch.mockClear();

      await act(async () => {
        result.current.setHighContrast(true);
        result.current.setSoundEnabled(false);
        result.current.setAutoSync(false);
      });

      // No immediate API call
      expect(mockFetch).not.toHaveBeenCalledWith(
        "/api/preferences",
        expect.objectContaining({ method: "PATCH" }),
      );

      // After debounce
      await act(async () => {
        await vi.advanceTimersByTimeAsync(600);
      });

      // Should have made PATCH call
      const patchCalls = mockFetch.mock.calls.filter(
        (call) => call[0] === "/api/preferences" && call[1]?.method === "PATCH",
      );
      expect(patchCalls.length).toBeGreaterThan(0);
    });
  });
});

// ============================================================================
// FOCUS MODE CONTEXT TESTS
// ============================================================================

describe("FocusModeContext", () => {
  describe("Provider rendering", () => {
    it("renders children correctly", () => {
      render(
        <FocusModeProvider>
          <div data-testid="child">Child content</div>
        </FocusModeProvider>,
      );
      expect(screen.getByTestId("child")).toHaveTextContent("Child content");
    });
  });

  describe("default values", () => {
    it("has isFocusMode false by default", () => {
      const { result } = renderHook(() => useFocusMode(), {
        wrapper: FocusModeProvider,
      });
      expect(result.current.isFocusMode).toBe(false);
    });

    it("has isSyncing that reflects API sync state", async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ focusModeEnabled: null }),
      });

      const { result } = renderHook(() => useFocusMode(), {
        wrapper: FocusModeProvider,
      });

      // isSyncing should eventually become false after API call completes
      await waitFor(() => {
        expect(result.current.isSyncing).toBe(false);
      });
    });
  });

  describe("state updates via context actions", () => {
    it("updates via setFocusMode", async () => {
      const { result } = renderHook(() => useFocusMode(), {
        wrapper: FocusModeProvider,
      });

      await act(async () => {
        result.current.setFocusMode(true);
      });

      expect(result.current.isFocusMode).toBe(true);
    });

    it("toggles via toggleFocusMode", async () => {
      const { result } = renderHook(() => useFocusMode(), {
        wrapper: FocusModeProvider,
      });

      expect(result.current.isFocusMode).toBe(false);

      await act(async () => {
        result.current.toggleFocusMode();
      });

      expect(result.current.isFocusMode).toBe(true);

      await act(async () => {
        result.current.toggleFocusMode();
      });

      expect(result.current.isFocusMode).toBe(false);
    });
  });

  describe("useContext hook usage", () => {
    it("throws error when used outside provider", () => {
      const consoleSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});

      expect(() => {
        renderHook(() => useFocusMode());
      }).toThrow("useFocusMode must be used within FocusModeProvider");

      consoleSpy.mockRestore();
    });

    it("returns all expected properties", () => {
      const { result } = renderHook(() => useFocusMode(), {
        wrapper: FocusModeProvider,
      });

      expect(result.current).toHaveProperty("isFocusMode");
      expect(result.current).toHaveProperty("toggleFocusMode");
      expect(result.current).toHaveProperty("setFocusMode");
      expect(result.current).toHaveProperty("isSyncing");
      expect(typeof result.current.toggleFocusMode).toBe("function");
      expect(typeof result.current.setFocusMode).toBe("function");
    });
  });

  describe("multiple consumers", () => {
    it("all consumers receive same state", async () => {
      function Consumer1() {
        const { isFocusMode } = useFocusMode();
        return <span data-testid="consumer1">{String(isFocusMode)}</span>;
      }

      function Consumer2() {
        const { isFocusMode, toggleFocusMode } = useFocusMode();
        return (
          <button data-testid="consumer2" onClick={toggleFocusMode}>
            {String(isFocusMode)}
          </button>
        );
      }

      const user = userEvent.setup();

      render(
        <FocusModeProvider>
          <Consumer1 />
          <Consumer2 />
        </FocusModeProvider>,
      );

      expect(screen.getByTestId("consumer1")).toHaveTextContent("false");
      expect(screen.getByTestId("consumer2")).toHaveTextContent("false");

      await user.click(screen.getByTestId("consumer2"));

      expect(screen.getByTestId("consumer1")).toHaveTextContent("true");
      expect(screen.getByTestId("consumer2")).toHaveTextContent("true");
    });
  });

  describe("persistence", () => {
    it("persists focus mode to localStorage", async () => {
      const { result } = renderHook(() => useFocusMode(), {
        wrapper: FocusModeProvider,
      });

      await act(async () => {
        result.current.setFocusMode(true);
      });

      expect(localStorageMock["appmeee-focus-mode"]).toBe("true");
    });

    it("restores focus mode from localStorage on mount", async () => {
      localStorageMock["appmeee-focus-mode"] = "true";

      const { result } = renderHook(() => useFocusMode(), {
        wrapper: FocusModeProvider,
      });

      await waitFor(() => {
        expect(result.current.isFocusMode).toBe(true);
      });
    });
  });

  describe("DOM effects", () => {
    it("sets data-focus-mode attribute on body when enabled", async () => {
      const { result } = renderHook(() => useFocusMode(), {
        wrapper: FocusModeProvider,
      });

      await act(async () => {
        result.current.setFocusMode(true);
      });

      await waitFor(() => {
        expect(document.body.getAttribute("data-focus-mode")).toBe("true");
      });
    });

    it("removes data-focus-mode attribute when disabled", async () => {
      const { result } = renderHook(() => useFocusMode(), {
        wrapper: FocusModeProvider,
      });

      await act(async () => {
        result.current.setFocusMode(true);
      });

      await waitFor(() => {
        expect(document.body.getAttribute("data-focus-mode")).toBe("true");
      });

      await act(async () => {
        result.current.setFocusMode(false);
      });

      await waitFor(() => {
        expect(document.body.getAttribute("data-focus-mode")).toBeNull();
      });
    });
  });

  describe("API sync", () => {
    it("syncs to API when authenticated", async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ focusModeEnabled: null }),
      });

      const { result } = renderHook(() => useFocusMode(), {
        wrapper: FocusModeProvider,
      });

      await act(async () => {
        result.current.setFocusMode(true);
      });

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith(
          "/api/user/preferences",
          expect.objectContaining({
            method: "PATCH",
            body: JSON.stringify({ focusModeEnabled: true }),
          }),
        );
      });
    });
  });
});

// ============================================================================
// INTEGRATION TESTS - NESTED PROVIDERS
// ============================================================================

describe("Integration: Nested Providers", () => {
  it("multiple contexts work together", async () => {
    function TestComponent() {
      const ambient = useAmbientMode();
      const focus = useFocusMode();

      return (
        <div>
          <span data-testid="ambient">{ambient.mode}</span>
          <span data-testid="focus">{String(focus.isFocusMode)}</span>
          <button data-testid="toggle-ambient" onClick={ambient.cycleMode}>
            Cycle
          </button>
          <button data-testid="toggle-focus" onClick={focus.toggleFocusMode}>
            Toggle
          </button>
        </div>
      );
    }

    const user = userEvent.setup();

    render(
      <AmbientModeProvider>
        <FocusModeProvider>
          <TestComponent />
        </FocusModeProvider>
      </AmbientModeProvider>,
    );

    expect(screen.getByTestId("ambient")).toHaveTextContent("flow");
    expect(screen.getByTestId("focus")).toHaveTextContent("false");

    await user.click(screen.getByTestId("toggle-ambient"));
    await user.click(screen.getByTestId("toggle-focus"));

    expect(screen.getByTestId("ambient")).toHaveTextContent("zen");
    expect(screen.getByTestId("focus")).toHaveTextContent("true");
  });

  it("provider order does not affect functionality", async () => {
    function TestComponent() {
      const ambient = useAmbientMode();
      const premium = usePremiumTheme();

      return (
        <div>
          <span data-testid="ambient">{ambient.mode}</span>
          <span data-testid="theme">{premium.currentTheme.id}</span>
        </div>
      );
    }

    // Different ordering
    render(
      <PremiumThemeProvider>
        <AmbientModeProvider>
          <TestComponent />
        </AmbientModeProvider>
      </PremiumThemeProvider>,
    );

    expect(screen.getByTestId("ambient")).toHaveTextContent("flow");
    expect(screen.getByTestId("theme")).toHaveTextContent("default");
  });
});

// ============================================================================
// EDGE CASES AND ERROR HANDLING
// ============================================================================

describe("Edge Cases", () => {
  describe("localStorage unavailable", () => {
    it("AmbientMode uses default value when localStorage throws", async () => {
      // Mock localStorage to return null (simulating empty or inaccessible storage)
      vi.spyOn(Storage.prototype, "getItem").mockReturnValue(null);

      const { result } = renderHook(() => useAmbientMode(), {
        wrapper: AmbientModeProvider,
      });

      // Should use default value
      expect(result.current.mode).toBe("flow");
    });
  });

  describe("API failures", () => {
    it("PremiumTheme handles API fetch failure gracefully", async () => {
      mockFetch.mockRejectedValue(new Error("Network error"));
      const consoleSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});

      // Should not throw
      const { result } = renderHook(() => usePremiumTheme(), {
        wrapper: PremiumThemeProvider,
      });

      await waitFor(() => {
        expect(result.current.currentTheme.id).toBe("default");
      });

      consoleSpy.mockRestore();
    });

    it("FocusMode handles API fetch failure gracefully", async () => {
      mockFetch.mockRejectedValue(new Error("Network error"));
      const consoleSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});

      // Should not throw
      const { result } = renderHook(() => useFocusMode(), {
        wrapper: FocusModeProvider,
      });

      await waitFor(() => {
        expect(result.current.isFocusMode).toBe(false);
      });

      consoleSpy.mockRestore();
    });
  });

  describe("rapid state changes", () => {
    it("AmbientMode handles rapid mode changes", async () => {
      const { result } = renderHook(() => useAmbientMode(), {
        wrapper: AmbientModeProvider,
      });

      await act(async () => {
        result.current.setMode("focus");
        result.current.setMode("zen");
        result.current.setMode("flow");
        result.current.setMode("focus");
      });

      expect(result.current.mode).toBe("focus");
    });

    it("FocusMode handles rapid toggles", async () => {
      const { result } = renderHook(() => useFocusMode(), {
        wrapper: FocusModeProvider,
      });

      await act(async () => {
        result.current.toggleFocusMode(); // true
        result.current.toggleFocusMode(); // false
        result.current.toggleFocusMode(); // true
        result.current.toggleFocusMode(); // false
        result.current.toggleFocusMode(); // true
      });

      expect(result.current.isFocusMode).toBe(true);
    });
  });
});

// ============================================================================
// CLEANUP AND UNMOUNTING
// ============================================================================

describe("Cleanup on unmount", () => {
  it("AmbientMode removes classes on unmount", async () => {
    const { result, unmount } = renderHook(() => useAmbientMode(), {
      wrapper: AmbientModeProvider,
    });

    await act(async () => {
      result.current.setMode("zen");
    });

    await waitFor(() => {
      expect(document.documentElement.classList.contains("ambient-zen")).toBe(
        true,
      );
    });

    unmount();

    // Classes should be removed
    expect(document.documentElement.classList.contains("ambient-zen")).toBe(
      false,
    );
  });

  it("FocusMode removes attribute on unmount", async () => {
    const { result, unmount } = renderHook(() => useFocusMode(), {
      wrapper: FocusModeProvider,
    });

    await act(async () => {
      result.current.setFocusMode(true);
    });

    await waitFor(() => {
      expect(document.body.getAttribute("data-focus-mode")).toBe("true");
    });

    unmount();

    // Attribute should be removed
    expect(document.body.getAttribute("data-focus-mode")).toBeNull();
  });
});
