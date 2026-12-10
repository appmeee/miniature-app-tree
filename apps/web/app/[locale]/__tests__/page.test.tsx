import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import { I18nProvider } from "@/lib/i18n";
import en from "@/lib/i18n/dictionaries/en.json";
import LandingPage from "../page";

vi.mock("next/link", () => ({
  default: ({
    children,
    href,
    ...props
  }: {
    children: React.ReactNode;
    href: string;
    [key: string]: unknown;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

class StubObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}

const renderPage = async () => {
  const view = render(
    <I18nProvider locale="en" dictionary={en}>
      <LandingPage />
    </I18nProvider>,
  );
  await act(async () => {
    await vi.dynamicImportSettled();
  });
  await act(async () => {
    await vi.dynamicImportSettled();
  });
  return view;
};

describe("the web landing page", () => {
  beforeEach(() => {
    vi.stubGlobal("IntersectionObserver", StubObserver);
    vi.stubGlobal("ResizeObserver", StubObserver);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders the nav, one section and the footer", async () => {
    await renderPage();
    expect(screen.getByRole("navigation", { name: "Site navigation" })).toBeInTheDocument();
    const main = screen.getByRole("main");
    expect(main.querySelectorAll("section")).toHaveLength(1);
    expect(main.children).toHaveLength(1);
    expect(screen.getByRole("contentinfo")).toBeInTheDocument();
  });

  it("opens on the one big message", async () => {
    await renderPage();
    const main = screen.getByRole("main");
    expect(within(main).getByRole("heading", { level: 1 }).textContent).toBe(
      "All your messages. Under your rules.",
    );
    expect(within(main).queryAllByRole("heading", { level: 2 })).toHaveLength(0);
  });

  it("shows none of the removed sections", async () => {
    const { container } = await renderPage();
    expect(screen.queryByText(/Ten apps\./)).toBeNull();
    expect(screen.queryByText("FEATURES")).toBeNull();
    expect(screen.queryByText(/You control the/)).toBeNull();
    expect(screen.queryByText(en.landing.demo.description)).toBeNull();
    expect(container.querySelector("#how-it-works, #control-spectrum")).toBeNull();
    expect(container.querySelector("canvas")).toBeNull();
  });

  it("leaves no duplicate ids", async () => {
    const { container } = await renderPage();
    const ids = Array.from(container.querySelectorAll("[id]"), (element) => element.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
