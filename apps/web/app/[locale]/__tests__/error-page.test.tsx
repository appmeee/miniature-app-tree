import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import en from "@/lib/i18n/dictionaries/en.json";

const renderErrorPage = async () => {
  vi.resetModules();
  vi.stubEnv("NODE_ENV", "development");
  const { default: ErrorPage } = await import("../error");
  const { I18nProvider } = await import("@/lib/i18n");
  const error = Object.assign(new Error("boom"), { stack: "Error: boom\n    at frame" });
  return render(
    <I18nProvider locale="en" dictionary={en}>
      <ErrorPage error={error} reset={vi.fn()} />
    </I18nProvider>,
  );
};

describe("ErrorPage in development", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("shows the stack trace on the muted surface in either theme", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await renderErrorPage();
    const block = screen.getByText(/at frame/).parentElement;
    expect(block).toHaveClass("bg-muted", "text-foreground");
    expect(block?.className).not.toMatch(/gray-9|gray-1/);
  });
});
