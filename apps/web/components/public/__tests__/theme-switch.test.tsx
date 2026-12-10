import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { I18nProvider } from "@/lib/i18n";
import en from "@/lib/i18n/dictionaries/en.json";
import { ThemeSwitch } from "../theme-switch";

const mockSetTheme = vi.fn();
const themeState: { resolvedTheme: string | undefined } = {
  resolvedTheme: "dark",
};

vi.mock("next-themes", () => ({
  useTheme: () => ({
    setTheme: mockSetTheme,
    resolvedTheme: themeState.resolvedTheme,
  }),
}));

vi.mock("@/components/icons/cute-icons", () => ({
  CuteSunIcon: ({ className }: { className?: string }) => (
    <svg data-testid="sun-icon" className={className} />
  ),
  CuteMoonIcon: ({ className }: { className?: string }) => (
    <svg data-testid="moon-icon" className={className} />
  ),
}));

const withI18n = (node: React.ReactNode) => (
  <I18nProvider locale="en" dictionary={en}>
    {node}
  </I18nProvider>
);

describe("ThemeSwitch", () => {
  beforeEach(() => {
    mockSetTheme.mockClear();
    themeState.resolvedTheme = "dark";
  });

  describe("in dark", () => {
    it("shows a sun and offers the light theme", () => {
      render(withI18n(<ThemeSwitch />));
      const button = screen.getByRole("button", { name: "Switch to light theme" });
      expect(button.querySelector("[data-testid='sun-icon']")).not.toBeNull();
      expect(screen.queryByTestId("moon-icon")).not.toBeInTheDocument();
    });

    it("switches to light", async () => {
      const user = userEvent.setup();
      render(withI18n(<ThemeSwitch />));
      await user.click(screen.getByRole("button", { name: "Switch to light theme" }));
      expect(mockSetTheme).toHaveBeenCalledTimes(1);
      expect(mockSetTheme).toHaveBeenCalledWith("light");
    });
  });

  describe("in light", () => {
    beforeEach(() => {
      themeState.resolvedTheme = "light";
    });

    it("shows a moon and offers the dark theme", () => {
      render(withI18n(<ThemeSwitch />));
      const button = screen.getByRole("button", { name: "Switch to dark theme" });
      expect(button.querySelector("[data-testid='moon-icon']")).not.toBeNull();
      expect(screen.queryByTestId("sun-icon")).not.toBeInTheDocument();
    });

    it("switches to dark", async () => {
      const user = userEvent.setup();
      render(withI18n(<ThemeSwitch />));
      await user.click(screen.getByRole("button", { name: "Switch to dark theme" }));
      expect(mockSetTheme).toHaveBeenCalledTimes(1);
      expect(mockSetTheme).toHaveBeenCalledWith("dark");
    });
  });

  it("uses the ghost icon button", () => {
    render(withI18n(<ThemeSwitch />));
    const button = screen.getByRole("button", { name: "Switch to light theme" });
    expect(button).toHaveClass("h-9", "w-9", "hover:bg-accent");
    expect(button).not.toHaveClass("bg-primary", "border-input");
  });

  it("passes its class names to the button", () => {
    render(withI18n(<ThemeSwitch className="hidden sm:flex" />));
    const button = screen.getByRole("button", { name: "Switch to light theme" });
    expect(button).toHaveClass("hidden", "sm:flex");
  });

  describe("before it is mounted", () => {
    const renderOnServer = (className?: string) => {
      const host = document.createElement("div");
      host.innerHTML = renderToString(withI18n(<ThemeSwitch className={className} />));
      return host;
    };

    it("renders a hidden placeholder instead of the button", () => {
      const host = renderOnServer();
      expect(host.querySelector("button")).toBeNull();
      expect(host.querySelector("svg")).toBeNull();
      const placeholder = host.firstElementChild;
      expect(placeholder).toHaveAttribute("aria-hidden", "true");
    });

    it("gives the placeholder the same size as the button", () => {
      const placeholder = renderOnServer().firstElementChild;
      expect(placeholder).toHaveClass("inline-flex", "h-9", "w-9");
    });

    it("passes its class names to the placeholder", () => {
      const placeholder = renderOnServer("hidden sm:flex").firstElementChild;
      expect(placeholder).toHaveClass("hidden", "sm:flex", "h-9", "w-9");
    });
  });
});
