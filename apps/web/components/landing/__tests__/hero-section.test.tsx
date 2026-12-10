import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HeroSection } from "../hero-section";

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

const stubMatchMedia = (reduceMotion: boolean) => {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reduceMotion && query.includes("prefers-reduced-motion"),
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }));
};

const getSection = () => screen.getByRole("region", { name: "All your messages. Under your rules." });
const getWindow = (container: HTMLElement) => {
  const element = container.querySelector("[data-simulation-window]");
  if (!(element instanceof HTMLElement)) throw new Error("simulation window missing");
  return element;
};

describe("HeroSection", () => {
  beforeEach(() => {
    vi.stubGlobal("IntersectionObserver", StubObserver);
    vi.stubGlobal("ResizeObserver", StubObserver);
    stubMatchMedia(false);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("the message", () => {
    it("says the four lines word for word", () => {
      render(<HeroSection />);
      expect(screen.getByText("Power. Governed.")).toBeInTheDocument();
      expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
        "All your messages. Under your rules.",
      );
      expect(screen.getByText("15+ platforms. One inbox. AI with safety rails.")).toBeInTheDocument();
    });

    it("has exactly one h1, on two lines with the second in brand green", () => {
      render(<HeroSection />);
      const headings = screen.getAllByRole("heading", { level: 1 });
      expect(headings).toHaveLength(1);
      const second = within(headings[0]).getByText("Under your rules.");
      expect(second).toHaveClass("block");
      expect(second.className).toMatch(/text-brand-600/);
      expect(within(headings[0]).getByText("All your messages.")).toHaveClass("block");
    });

    it("sizes the headline with a viewport clamp that keeps each line whole on a phone", () => {
      render(<HeroSection />);
      const className = screen.getByRole("heading", { level: 1 }).className;
      expect(className).toMatch(/(^|\s)text-\[clamp\(2\.5rem,10\.6vw,3rem\)\]/);
      expect(className).toMatch(/(^|\s)md:text-\[clamp\(3rem,min\([^)]*vw,[^)]*vh\),7\.5rem\)\]/);
    });

    it("carries no copy beyond the message, the button labels and the simulation", () => {
      const { container } = render(<HeroSection />);
      const copy = getSection().cloneNode(true);
      if (!(copy instanceof HTMLElement)) throw new Error("section missing");
      copy.querySelectorAll("[data-simulation-window], .sr-only").forEach((node) => node.remove());
      expect(copy.textContent?.replace(/\s+/g, " ").trim()).toBe(
        "Power. Governed.All your messages. Under your rules.15+ platforms. One inbox. AI with safety rails.Get StartedWatch it work",
      );
      expect(container.querySelectorAll("section")).toHaveLength(1);
    });
  });

  describe("the actions", () => {
    it("links Get Started to the setup page", () => {
      render(<HeroSection />);
      expect(screen.getByRole("link", { name: "Get Started" })).toHaveAttribute("href", "/setup");
    });

    it("offers Watch it work as a button", () => {
      render(<HeroSection />);
      expect(screen.getByRole("button", { name: "Watch it work" })).toBeInTheDocument();
    });

    it("never links to the removed how-it-works section", () => {
      const { container } = render(<HeroSection />);
      expect(container.querySelector('[href*="how-it-works"], #how-it-works')).toBeNull();
    });
  });

  describe("the simulation", () => {
    it("lists the six chapters with one sentence each for assistive technology", () => {
      render(<HeroSection />);
      const list = screen.getByRole("list", { name: "What the simulation shows" });
      expect(list.tagName).toBe("OL");
      expect(list).toHaveClass("sr-only");
      const items = within(list).getAllByRole("listitem");
      expect(items).toHaveLength(6);
      expect(items[0]).toHaveTextContent(/^Every platform lands in one inbox\. .+\.$/);
      expect(items[4]).toHaveTextContent(/^Five checks before anything sends\. /);
    });

    it("hides the moving window from assistive technology and holds nothing focusable", () => {
      const { container } = render(<HeroSection />);
      const simulationWindow = getWindow(container);
      expect(simulationWindow).toHaveAttribute("aria-hidden", "true");
      expect(simulationWindow).toHaveAttribute("inert");
      expect(
        simulationWindow.querySelectorAll("a, button, input, select, textarea, [tabindex], [contenteditable]"),
      ).toHaveLength(0);
      expect(simulationWindow).toHaveTextContent("Every platform lands in one inbox");
    });

    it("keeps its controls outside the hidden window", () => {
      const { container } = render(<HeroSection />);
      const pause = screen.getByRole("button", { name: "Pause the simulation" });
      const expand = screen.getByRole("button", { name: "Watch it work full screen" });
      expect(getWindow(container).contains(pause)).toBe(false);
      expect(getWindow(container).contains(expand)).toBe(false);
    });

    it("pauses and plays from the small control", async () => {
      const user = userEvent.setup();
      render(<HeroSection />);
      await user.click(screen.getByRole("button", { name: "Pause the simulation" }));
      expect(screen.getByRole("button", { name: "Play the simulation" })).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Play the simulation" }));
      expect(screen.getByRole("button", { name: "Pause the simulation" })).toBeInTheDocument();
    });

    it("stops every looping flourish when paused", async () => {
      const user = userEvent.setup();
      const { container } = render(<HeroSection />);
      expect(container.querySelectorAll("[data-sim-loop]").length).toBeGreaterThan(0);
      await user.click(screen.getByRole("button", { name: "Pause the simulation" }));
      expect(container.querySelectorAll("[data-sim-loop]")).toHaveLength(0);
    });

    it("offers no chapter stepping while it plays", () => {
      render(<HeroSection />);
      expect(screen.queryByRole("button", { name: "Next chapter" })).toBeNull();
    });
  });

  describe("with reduced motion", () => {
    beforeEach(() => stubMatchMedia(true));

    it("does not autoplay and shows the end of the first chapter as a still", () => {
      const { container } = render(<HeroSection />);
      expect(screen.getByRole("button", { name: "Play the simulation" })).toBeInTheDocument();
      expect(getWindow(container)).toHaveTextContent("Every platform lands in one inbox");
      expect(getWindow(container)).toHaveTextContent("No rush, Friday works.");
    });

    it("steps through chapter stills with previous and next", async () => {
      const user = userEvent.setup();
      const { container } = render(<HeroSection />);
      await user.click(screen.getByRole("button", { name: "Next chapter" }));
      await waitFor(() => {
        expect(getWindow(container)).toHaveTextContent("One person, every platform");
        expect(getWindow(container)).toHaveTextContent(
          "The agent reads all three conversations before it drafts.",
        );
      });
      await user.click(screen.getByRole("button", { name: "Previous chapter" }));
      await waitFor(() =>
        expect(getWindow(container)).toHaveTextContent("Every platform lands in one inbox"),
      );
    });

    it("never shows the moving pointer", () => {
      const { container } = render(<HeroSection />);
      expect(container.querySelector("[data-sim-pointer]")).toBeNull();
    });

    it("keeps the still free of looping flourishes", () => {
      const { container } = render(<HeroSection />);
      expect(container.querySelectorAll("[data-sim-loop]")).toHaveLength(0);
    });
  });
});
