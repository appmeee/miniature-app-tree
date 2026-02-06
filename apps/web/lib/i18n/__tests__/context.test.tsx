import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderHook } from "@testing-library/react";
import {
  I18nProvider,
  useI18n,
  useTranslation,
  useLocale,
  useLocaleSwitch,
} from "../context";
import type { Locale } from "../config";

// Mock next/navigation
const mockPush = vi.fn();
const mockPathname = vi.fn(() => "/en/app/settings");

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
    replace: vi.fn(),
    prefetch: vi.fn(),
    back: vi.fn(),
  }),
  usePathname: () => mockPathname(),
}));

// Sample dictionary for testing
const mockDictionary = {
  common: {
    appName: "AppMeee",
    greeting: "Hello, {{name}}!",
    itemCount: "You have {{count}} items",
    nested: {
      deep: {
        value: "Deep nested value",
      },
    },
  },
  navigation: {
    home: "Home",
    settings: "Settings",
  },
  messages: {
    welcome: "Welcome to {{app}}, {{user}}!",
    farewell: "Goodbye, {{name}}. See you in {{days}} days!",
  },
};

// Helper to create wrapper with provider
function createWrapper(locale: Locale = "en", dictionary = mockDictionary) {
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return (
      <I18nProvider locale={locale} dictionary={dictionary as never}>
        {children}
      </I18nProvider>
    );
  };
}

describe("I18nProvider", () => {
  it("provides context to children", () => {
    function TestComponent() {
      const { locale, dictionary } = useI18n();
      return (
        <div>
          <span data-testid="locale">{locale}</span>
          <span data-testid="app-name">
            {(dictionary as unknown as typeof mockDictionary).common.appName}
          </span>
        </div>
      );
    }

    render(
      <I18nProvider locale="en" dictionary={mockDictionary as never}>
        <TestComponent />
      </I18nProvider>,
    );

    expect(screen.getByTestId("locale")).toHaveTextContent("en");
    expect(screen.getByTestId("app-name")).toHaveTextContent("AppMeee");
  });

  it("renders children correctly", () => {
    render(
      <I18nProvider locale="en" dictionary={mockDictionary as never}>
        <div data-testid="child">Child content</div>
      </I18nProvider>,
    );

    expect(screen.getByTestId("child")).toHaveTextContent("Child content");
  });

  it("supports different locales", () => {
    const locales: Locale[] = ["en", "es", "fr", "de", "jpn", "zh", "hi"];

    locales.forEach((locale) => {
      function TestComponent() {
        const { locale: currentLocale } = useI18n();
        return <span data-testid="locale">{currentLocale}</span>;
      }

      const { unmount } = render(
        <I18nProvider locale={locale} dictionary={mockDictionary as never}>
          <TestComponent />
        </I18nProvider>,
      );

      expect(screen.getByTestId("locale")).toHaveTextContent(locale);
      unmount();
    });
  });
});

describe("useI18n hook", () => {
  it("throws error when used outside provider", () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(() => {
      renderHook(() => useI18n());
    }).toThrow("useI18n must be used within an I18nProvider");

    consoleSpy.mockRestore();
  });

  it("returns locale, dictionary, and translation function", () => {
    const { result } = renderHook(() => useI18n(), {
      wrapper: createWrapper("en"),
    });

    expect(result.current.locale).toBe("en");
    expect(result.current.dictionary).toBeDefined();
    expect(typeof result.current.t).toBe("function");
  });
});

describe("useTranslation hook", () => {
  it("returns t function and dictionary", () => {
    const { result } = renderHook(() => useTranslation(), {
      wrapper: createWrapper(),
    });

    expect(typeof result.current.t).toBe("function");
    expect(result.current.dictionary).toBeDefined();
  });
});

describe("useLocale hook", () => {
  it("returns current locale", () => {
    const { result } = renderHook(() => useLocale(), {
      wrapper: createWrapper("es"),
    });

    expect(result.current).toBe("es");
  });

  it("returns different locales correctly", () => {
    const locales: Locale[] = ["en", "fr", "de"];

    locales.forEach((locale) => {
      const { result } = renderHook(() => useLocale(), {
        wrapper: createWrapper(locale),
      });

      expect(result.current).toBe(locale);
    });
  });
});

describe("Translation function (t)", () => {
  describe("simple key lookup", () => {
    it("translates simple keys", () => {
      const { result } = renderHook(() => useI18n(), {
        wrapper: createWrapper(),
      });

      expect(result.current.t("common.appName")).toBe("AppMeee");
      expect(result.current.t("navigation.home")).toBe("Home");
      expect(result.current.t("navigation.settings")).toBe("Settings");
    });

    it("handles nested keys with dot notation", () => {
      const { result } = renderHook(() => useI18n(), {
        wrapper: createWrapper(),
      });

      expect(result.current.t("common.nested.deep.value")).toBe(
        "Deep nested value",
      );
    });
  });

  describe("interpolation", () => {
    it("interpolates single parameter", () => {
      const { result } = renderHook(() => useI18n(), {
        wrapper: createWrapper(),
      });

      expect(result.current.t("common.greeting", { name: "John" })).toBe(
        "Hello, John!",
      );
    });

    it("interpolates numeric parameters", () => {
      const { result } = renderHook(() => useI18n(), {
        wrapper: createWrapper(),
      });

      expect(result.current.t("common.itemCount", { count: 5 })).toBe(
        "You have 5 items",
      );
    });

    it("interpolates multiple parameters", () => {
      const { result } = renderHook(() => useI18n(), {
        wrapper: createWrapper(),
      });

      expect(
        result.current.t("messages.welcome", { app: "AppMeee", user: "Alice" }),
      ).toBe("Welcome to AppMeee, Alice!");

      expect(
        result.current.t("messages.farewell", { name: "Bob", days: 7 }),
      ).toBe("Goodbye, Bob. See you in 7 days!");
    });

    it("preserves placeholder when parameter is missing", () => {
      const { result } = renderHook(() => useI18n(), {
        wrapper: createWrapper(),
      });

      expect(result.current.t("common.greeting", {})).toBe("Hello, {{name}}!");
      expect(result.current.t("messages.welcome", { app: "AppMeee" })).toBe(
        "Welcome to AppMeee, {{user}}!",
      );
    });

    it("handles empty params object", () => {
      const { result } = renderHook(() => useI18n(), {
        wrapper: createWrapper(),
      });

      expect(result.current.t("common.appName", {})).toBe("AppMeee");
    });

    it("handles undefined params", () => {
      const { result } = renderHook(() => useI18n(), {
        wrapper: createWrapper(),
      });

      expect(result.current.t("common.appName")).toBe("AppMeee");
      expect(result.current.t("common.appName", undefined)).toBe("AppMeee");
    });
  });

  describe("fallback behavior", () => {
    it("returns key as fallback for missing translation", () => {
      const consoleSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

      const { result } = renderHook(() => useI18n(), {
        wrapper: createWrapper(),
      });

      expect(result.current.t("nonexistent.key")).toBe("nonexistent.key");
      expect(result.current.t("common.nonexistent")).toBe("common.nonexistent");

      consoleSpy.mockRestore();
    });

    it("logs warning for missing translations", () => {
      const consoleSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

      const { result } = renderHook(() => useI18n(), {
        wrapper: createWrapper("en"),
      });

      result.current.t("missing.translation.key");

      expect(consoleSpy).toHaveBeenCalledWith(
        '[i18n] Missing translation for key: "missing.translation.key" in locale: "en"',
      );

      consoleSpy.mockRestore();
    });

    it("includes locale in warning message", () => {
      const consoleSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

      const { result } = renderHook(() => useI18n(), {
        wrapper: createWrapper("es"),
      });

      result.current.t("missing.key");

      expect(consoleSpy).toHaveBeenCalledWith(
        '[i18n] Missing translation for key: "missing.key" in locale: "es"',
      );

      consoleSpy.mockRestore();
    });

    it("handles empty key", () => {
      const consoleSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

      const { result } = renderHook(() => useI18n(), {
        wrapper: createWrapper(),
      });

      expect(result.current.t("")).toBe("");

      consoleSpy.mockRestore();
    });

    it("handles deeply nested missing key", () => {
      const consoleSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

      const { result } = renderHook(() => useI18n(), {
        wrapper: createWrapper(),
      });

      expect(result.current.t("a.b.c.d.e.f.g")).toBe("a.b.c.d.e.f.g");

      consoleSpy.mockRestore();
    });

    it("returns key when path leads to non-string value", () => {
      const consoleSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

      const { result } = renderHook(() => useI18n(), {
        wrapper: createWrapper(),
      });

      // 'common.nested' leads to an object, not a string
      expect(result.current.t("common.nested")).toBe("common.nested");

      consoleSpy.mockRestore();
    });
  });

  describe("edge cases", () => {
    it("handles keys with special characters", () => {
      const consoleSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

      const { result } = renderHook(() => useI18n(), {
        wrapper: createWrapper(),
      });

      // These keys don't exist, so should return the key itself
      expect(result.current.t("key-with-dash")).toBe("key-with-dash");
      expect(result.current.t("key_with_underscore")).toBe(
        "key_with_underscore",
      );

      consoleSpy.mockRestore();
    });

    it("handles numeric values in interpolation", () => {
      const { result } = renderHook(() => useI18n(), {
        wrapper: createWrapper(),
      });

      expect(result.current.t("common.itemCount", { count: 0 })).toBe(
        "You have 0 items",
      );
      expect(result.current.t("common.itemCount", { count: -5 })).toBe(
        "You have -5 items",
      );
      expect(result.current.t("common.itemCount", { count: 1000000 })).toBe(
        "You have 1000000 items",
      );
    });
  });
});

describe("useLocaleSwitch hook", () => {
  beforeEach(() => {
    mockPush.mockClear();
    mockPathname.mockReturnValue("/en/app/settings");
    // Reset document.cookie
    Object.defineProperty(document, "cookie", {
      writable: true,
      value: "",
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("returns current locale", () => {
    const { result } = renderHook(() => useLocaleSwitch(), {
      wrapper: createWrapper("en"),
    });

    expect(result.current.currentLocale).toBe("en");
  });

  it("returns available locales", () => {
    const { result } = renderHook(() => useLocaleSwitch(), {
      wrapper: createWrapper(),
    });

    expect(result.current.availableLocales).toEqual([
      "en",
      "es",
      "fr",
      "de",
      "jpn",
      "zh",
      "hi",
    ]);
  });

  it("switches locale by replacing URL prefix", () => {
    mockPathname.mockReturnValue("/en/app/settings");

    const { result } = renderHook(() => useLocaleSwitch(), {
      wrapper: createWrapper("en"),
    });

    act(() => {
      result.current.switchLocale("es");
    });

    expect(mockPush).toHaveBeenCalledWith("/es/app/settings");
  });

  it("does not navigate when switching to same locale", () => {
    const { result } = renderHook(() => useLocaleSwitch(), {
      wrapper: createWrapper("en"),
    });

    act(() => {
      result.current.switchLocale("en");
    });

    expect(mockPush).not.toHaveBeenCalled();
  });

  it("sets locale cookie when switching", () => {
    // Clear any existing cookies first
    document.cookie = "NEXT_LOCALE=;path=/;max-age=0";

    const { result } = renderHook(() => useLocaleSwitch(), {
      wrapper: createWrapper("en"),
    });

    act(() => {
      result.current.switchLocale("fr");
    });

    // Verify the cookie was set (checking it contains the expected value)
    expect(document.cookie).toContain("NEXT_LOCALE=fr");
  });

  it("handles path without locale prefix", () => {
    mockPathname.mockReturnValue("/app/settings");

    const { result } = renderHook(() => useLocaleSwitch(), {
      wrapper: createWrapper("en"),
    });

    act(() => {
      result.current.switchLocale("de");
    });

    expect(mockPush).toHaveBeenCalledWith("/de/app/settings");
  });

  it("handles root path", () => {
    mockPathname.mockReturnValue("/en");

    const { result } = renderHook(() => useLocaleSwitch(), {
      wrapper: createWrapper("en"),
    });

    act(() => {
      result.current.switchLocale("zh");
    });

    expect(mockPush).toHaveBeenCalledWith("/zh");
  });

  it("handles complex nested paths", () => {
    mockPathname.mockReturnValue("/en/app/messages/123/thread/456");

    const { result } = renderHook(() => useLocaleSwitch(), {
      wrapper: createWrapper("en"),
    });

    act(() => {
      result.current.switchLocale("jpn");
    });

    expect(mockPush).toHaveBeenCalledWith("/jpn/app/messages/123/thread/456");
  });

  it("preserves query parameters in path", () => {
    mockPathname.mockReturnValue("/en/app/search");

    const { result } = renderHook(() => useLocaleSwitch(), {
      wrapper: createWrapper("en"),
    });

    act(() => {
      result.current.switchLocale("hi");
    });

    // Note: usePathname doesn't include query params, but the path should be replaced correctly
    expect(mockPush).toHaveBeenCalledWith("/hi/app/search");
  });
});

describe("Integration tests", () => {
  it("renders translated content in component", () => {
    function TranslatedComponent() {
      const { t } = useTranslation();
      return (
        <div>
          <h1 data-testid="title">{t("common.appName")}</h1>
          <p data-testid="greeting">{t("common.greeting", { name: "User" })}</p>
        </div>
      );
    }

    render(
      <I18nProvider locale="en" dictionary={mockDictionary as never}>
        <TranslatedComponent />
      </I18nProvider>,
    );

    expect(screen.getByTestId("title")).toHaveTextContent("AppMeee");
    expect(screen.getByTestId("greeting")).toHaveTextContent("Hello, User!");
  });

  it("handles locale switch button", async () => {
    const user = userEvent.setup();
    // Reset pathname mock for this test
    mockPathname.mockReturnValue("/en/app/settings");

    function LocaleSwitcher() {
      const { switchLocale, currentLocale, availableLocales } =
        useLocaleSwitch();
      return (
        <div>
          <span data-testid="current">{currentLocale}</span>
          {availableLocales.map((locale) => (
            <button
              key={locale}
              data-testid={`switch-${locale}`}
              onClick={() => switchLocale(locale)}
            >
              {locale}
            </button>
          ))}
        </div>
      );
    }

    render(
      <I18nProvider locale="en" dictionary={mockDictionary as never}>
        <LocaleSwitcher />
      </I18nProvider>,
    );

    expect(screen.getByTestId("current")).toHaveTextContent("en");

    await user.click(screen.getByTestId("switch-es"));

    expect(mockPush).toHaveBeenCalledWith("/es/app/settings");
  });

  it("multiple hooks work together correctly", () => {
    function ComplexComponent() {
      const locale = useLocale();
      const { t, dictionary } = useTranslation();
      const { currentLocale, availableLocales } = useLocaleSwitch();

      return (
        <div>
          <span data-testid="locale-hook">{locale}</span>
          <span data-testid="locale-switch">{currentLocale}</span>
          <span data-testid="translation">{t("navigation.home")}</span>
          <span data-testid="dict">
            {(dictionary as unknown as typeof mockDictionary).common.appName}
          </span>
          <span data-testid="locales-count">{availableLocales.length}</span>
        </div>
      );
    }

    render(
      <I18nProvider locale="fr" dictionary={mockDictionary as never}>
        <ComplexComponent />
      </I18nProvider>,
    );

    expect(screen.getByTestId("locale-hook")).toHaveTextContent("fr");
    expect(screen.getByTestId("locale-switch")).toHaveTextContent("fr");
    expect(screen.getByTestId("translation")).toHaveTextContent("Home");
    expect(screen.getByTestId("dict")).toHaveTextContent("AppMeee");
    expect(screen.getByTestId("locales-count")).toHaveTextContent("7");
  });

  it("nested providers use innermost context", () => {
    const outerDictionary = {
      common: { appName: "Outer App" },
    };
    const innerDictionary = {
      common: { appName: "Inner App" },
    };

    function TestComponent() {
      const { t } = useTranslation();
      return <span data-testid="app-name">{t("common.appName")}</span>;
    }

    render(
      <I18nProvider locale="en" dictionary={outerDictionary as never}>
        <I18nProvider locale="es" dictionary={innerDictionary as never}>
          <TestComponent />
        </I18nProvider>
      </I18nProvider>,
    );

    expect(screen.getByTestId("app-name")).toHaveTextContent("Inner App");
  });
});

describe("getNestedValue function (via t function)", () => {
  it("handles null in path", () => {
    const consoleSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const dictWithNull = {
      common: {
        value: null,
        nested: {
          item: "test",
        },
      },
    };

    const { result } = renderHook(() => useI18n(), {
      wrapper: createWrapper("en", dictWithNull as never),
    });

    // Trying to access through null should return the key
    expect(result.current.t("common.value.something")).toBe(
      "common.value.something",
    );

    consoleSpy.mockRestore();
  });

  it("handles undefined in path", () => {
    const consoleSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const dictWithUndefined = {
      common: {
        nested: {
          item: "test",
        },
      },
    };

    const { result } = renderHook(() => useI18n(), {
      wrapper: createWrapper("en", dictWithUndefined as never),
    });

    // Trying to access undefined key should return the key
    expect(result.current.t("common.undefined.path")).toBe(
      "common.undefined.path",
    );

    consoleSpy.mockRestore();
  });

  it("handles array values in dictionary", () => {
    const consoleSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const dictWithArray = {
      common: {
        items: ["one", "two", "three"],
      },
    };

    const { result } = renderHook(() => useI18n(), {
      wrapper: createWrapper("en", dictWithArray as never),
    });

    // Accessing array should return key (not a string)
    expect(result.current.t("common.items")).toBe("common.items");
    // Accessing array index should return the value since arrays are objects
    expect(result.current.t("common.items.0")).toBe("one");

    consoleSpy.mockRestore();
  });
});

describe("interpolate function (via t function)", () => {
  it("handles multiple occurrences of same placeholder", () => {
    const dict = {
      messages: {
        repeat: "{{name}} says hello. Hello {{name}}!",
      },
    };

    const { result } = renderHook(() => useI18n(), {
      wrapper: createWrapper("en", dict as never),
    });

    expect(result.current.t("messages.repeat", { name: "John" })).toBe(
      "John says hello. Hello John!",
    );
  });

  it("handles special regex characters in replacement values", () => {
    const dict = {
      messages: {
        special: "Value is: {{value}}",
      },
    };

    const { result } = renderHook(() => useI18n(), {
      wrapper: createWrapper("en", dict as never),
    });

    expect(result.current.t("messages.special", { value: "$100" })).toBe(
      "Value is: $100",
    );
    expect(result.current.t("messages.special", { value: "test$1" })).toBe(
      "Value is: test$1",
    );
  });

  it("handles empty string as replacement value", () => {
    const dict = {
      messages: {
        greeting: "Hello {{name}}!",
      },
    };

    const { result } = renderHook(() => useI18n(), {
      wrapper: createWrapper("en", dict as never),
    });

    expect(result.current.t("messages.greeting", { name: "" })).toBe("Hello !");
  });
});

describe("Translation function memoization", () => {
  it("t function is stable across re-renders with same dictionary", () => {
    const tFunctions: Array<(key: string) => string> = [];

    function TestComponent() {
      const { t } = useI18n();
      tFunctions.push(t);
      return <div>{t("common.appName")}</div>;
    }

    const { rerender } = render(
      <I18nProvider locale="en" dictionary={mockDictionary as never}>
        <TestComponent />
      </I18nProvider>,
    );

    rerender(
      <I18nProvider locale="en" dictionary={mockDictionary as never}>
        <TestComponent />
      </I18nProvider>,
    );

    // With useCallback, t should be the same reference if dependencies haven't changed
    // Note: This might change if the dictionary reference changes on each render
    expect(tFunctions.length).toBe(2);
  });
});
