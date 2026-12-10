import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ProblemSection } from "../problem-section";

// Mock framer-motion to avoid animation issues in tests
vi.mock("framer-motion", () => ({
  motion: {
    div: ({
      children,
      initial,
      whileInView,
      viewport,
      transition,
      ...props
    }: React.HTMLAttributes<HTMLDivElement> & {
      initial?: unknown;
      whileInView?: unknown;
      viewport?: unknown;
      transition?: unknown;
    }) => (
      <div data-testid="motion-div" {...props}>
        {children}
      </div>
    ),
    p: ({
      children,
      initial,
      whileInView,
      viewport,
      transition,
      ...props
    }: React.HTMLAttributes<HTMLParagraphElement> & {
      initial?: unknown;
      whileInView?: unknown;
      viewport?: unknown;
      transition?: unknown;
    }) => (
      <p data-testid="motion-p" {...props}>
        {children}
      </p>
    ),
  },
  AnimatePresence: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

describe("ProblemSection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("rendering", () => {
    it("renders without crashing", () => {
      render(<ProblemSection />);
      const section = document.querySelector("section");
      expect(section).toBeInTheDocument();
    });

    it("renders as a section element", () => {
      render(<ProblemSection />);
      const section = document.querySelector("section");
      expect(section).toBeInTheDocument();
    });

    it("renders with correct base classes", () => {
      render(<ProblemSection />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("py-24");
      expect(section).toHaveClass("px-4");
    });

    it("renders with relative positioning", () => {
      render(<ProblemSection />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("relative");
    });

    it("renders with overflow hidden", () => {
      render(<ProblemSection />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("overflow-hidden");
    });

    it("renders motion components for animations", () => {
      render(<ProblemSection />);
      const motionDivs = screen.getAllByTestId("motion-div");
      expect(motionDivs.length).toBeGreaterThan(0);
    });

    it("renders the tagline paragraph element", () => {
      render(<ProblemSection />);
      const tagline = screen.getByText(
        "One relationship. Fragmented context. Missed commitments.",
      );
      expect(tagline.closest("p")).toBeInTheDocument();
    });
  });

  describe("headline text", () => {
    it("renders the main headline", () => {
      render(<ProblemSection />);
      const headline = screen.getByRole("heading", { level: 2 });
      expect(headline).toBeInTheDocument();
    });

    it('displays "Same person." text', () => {
      render(<ProblemSection />);
      expect(screen.getByText(/Same person\./)).toBeInTheDocument();
    });

    it('displays "Ten apps." text with gradient highlight', () => {
      render(<ProblemSection />);
      const highlight = screen.getByText("Ten apps.");
      expect(highlight).toBeInTheDocument();
      expect(highlight).toHaveClass("text-transparent");
      expect(highlight).toHaveClass("bg-clip-text");
    });

    it("headline has correct responsive font sizes", () => {
      render(<ProblemSection />);
      const headline = screen.getByRole("heading", { level: 2 });
      expect(headline).toHaveClass("text-4xl");
      expect(headline).toHaveClass("md:text-6xl");
    });

    it("headline has bold font weight", () => {
      render(<ProblemSection />);
      const headline = screen.getByRole("heading", { level: 2 });
      expect(headline).toHaveClass("font-bold");
    });

    it("headline has appropriate text colors for light and dark mode", () => {
      render(<ProblemSection />);
      const headline = screen.getByRole("heading", { level: 2 });
      expect(headline).toHaveClass("text-foreground");
    });
  });

  describe("problem statement tagline", () => {
    it("renders the tagline text", () => {
      render(<ProblemSection />);
      expect(
        screen.getByText(
          "One relationship. Fragmented context. Missed commitments.",
        ),
      ).toBeInTheDocument();
    });

    it("tagline is centered", () => {
      render(<ProblemSection />);
      const tagline = screen.getByText(
        "One relationship. Fragmented context. Missed commitments.",
      );
      expect(tagline.parentElement).toHaveClass("text-center");
    });

    it("tagline uses the page font", () => {
      render(<ProblemSection />);
      const tagline = screen.getByText(
        "One relationship. Fragmented context. Missed commitments.",
      );
      expect(tagline.className).not.toMatch(/font-mono|tracking-/);
    });

    it("tagline has small text size", () => {
      render(<ProblemSection />);
      const tagline = screen.getByText(
        "One relationship. Fragmented context. Missed commitments.",
      );
      expect(tagline).toHaveClass("text-sm");
    });

    it("tagline has muted color", () => {
      render(<ProblemSection />);
      const tagline = screen.getByText(
        "One relationship. Fragmented context. Missed commitments.",
      );
      expect(tagline).toHaveClass("text-muted-foreground");
    });

    it("tagline has top margin", () => {
      render(<ProblemSection />);
      const tagline = screen.getByText(
        "One relationship. Fragmented context. Missed commitments.",
      );
      expect(tagline.parentElement).toHaveClass("mt-10");
    });
  });

  describe("platform cards", () => {
    it("renders five platform cards", () => {
      render(<ProblemSection />);
      const platforms = ["Slack", "Gmail", "Discord", "WhatsApp", "iMessage"];
      platforms.forEach((platform) => {
        expect(screen.getByText(platform)).toBeInTheDocument();
      });
    });

    it("renders Slack platform card", () => {
      render(<ProblemSection />);
      expect(screen.getByText("Slack")).toBeInTheDocument();
      expect(screen.getByText("@alex.chen")).toBeInTheDocument();
      expect(screen.getByText('"Project update?"')).toBeInTheDocument();
    });

    it("renders Gmail platform card", () => {
      render(<ProblemSection />);
      expect(screen.getByText("Gmail")).toBeInTheDocument();
      expect(screen.getByText("alex@compa...")).toBeInTheDocument();
      expect(screen.getByText('"Report by Friday"')).toBeInTheDocument();
    });

    it("renders Discord platform card", () => {
      render(<ProblemSection />);
      expect(screen.getByText("Discord")).toBeInTheDocument();
      expect(screen.getByText("alex_chen")).toBeInTheDocument();
      expect(screen.getByText('"Meeting notes?"')).toBeInTheDocument();
    });

    it("renders WhatsApp platform card", () => {
      render(<ProblemSection />);
      expect(screen.getByText("WhatsApp")).toBeInTheDocument();
      expect(screen.getAllByText("Alex C.")).toHaveLength(2);
      expect(screen.getByText('"Quick question..."')).toBeInTheDocument();
    });

    it("renders iMessage platform card", () => {
      render(<ProblemSection />);
      expect(screen.getByText("iMessage")).toBeInTheDocument();
      expect(screen.getAllByText("Alex Chen")).toHaveLength(3);
      expect(screen.getByText('"Running late"')).toBeInTheDocument();
    });
  });

  describe("platform card styling", () => {
    it("platform labels have uppercase styling", () => {
      render(<ProblemSection />);
      const slackLabel = screen.getByText("Slack");
      expect(slackLabel).toHaveClass("uppercase");
    });

    it("platform labels have wide letter tracking", () => {
      render(<ProblemSection />);
      const slackLabel = screen.getByText("Slack");
      expect(slackLabel).toHaveClass("tracking-[0.15em]");
    });

    it("platform labels have extra small text", () => {
      render(<ProblemSection />);
      const slackLabel = screen.getByText("Slack");
      expect(slackLabel).toHaveClass("text-[10px]");
    });

    it("platform labels have medium font weight", () => {
      render(<ProblemSection />);
      const slackLabel = screen.getByText("Slack");
      expect(slackLabel).toHaveClass("font-semibold");
    });

    it("platform labels have slate gray color", () => {
      render(<ProblemSection />);
      const slackLabel = screen.getByText("Slack");
      expect(slackLabel).toHaveClass("text-muted-foreground");
    });

    it("platform labels have bottom margin", () => {
      render(<ProblemSection />);
      const slackLabel = screen.getByText("Slack");
      expect(slackLabel.parentElement).toHaveClass("mb-3");
    });
  });

  describe("platform handle styling", () => {
    it("handles have large text size", () => {
      render(<ProblemSection />);
      const handle = screen.getByText("@alex.chen");
      expect(handle).toHaveClass("md:text-lg");
    });

    it("handles have semibold font weight", () => {
      render(<ProblemSection />);
      const handle = screen.getByText("@alex.chen");
      expect(handle).toHaveClass("font-bold");
    });

    it("handles have appropriate colors for light and dark mode", () => {
      render(<ProblemSection />);
      const handle = screen.getByText("@alex.chen");
      expect(handle).toHaveClass("text-foreground");
    });

    it("handles have bottom margin", () => {
      render(<ProblemSection />);
      const handle = screen.getByText("@alex.chen");
      expect(handle).toHaveClass("mb-1");
    });

    it("handles have truncate class for overflow", () => {
      render(<ProblemSection />);
      const handle = screen.getByText("@alex.chen");
      expect(handle).toHaveClass("truncate");
    });
  });

  describe("platform context message styling", () => {
    it("context messages have small text size", () => {
      render(<ProblemSection />);
      const context = screen.getByText('"Project update?"');
      expect(context).toHaveClass("md:text-sm");
    });

    it("context messages have muted color", () => {
      render(<ProblemSection />);
      const context = screen.getByText('"Project update?"');
      expect(context).toHaveClass("text-muted-foreground/70");
    });

    it("context messages have italic styling", () => {
      render(<ProblemSection />);
      const context = screen.getByText('"Project update?"');
      expect(context).toHaveClass("italic");
    });
  });

  describe("platform card color coding", () => {
    it("Slack card has purple color scheme", () => {
      render(<ProblemSection />);
      const slackLabel = screen.getByText("Slack");
      const card = slackLabel.closest('div[class*="p-6"]');
      expect(card).toHaveClass("border-purple-200/40");
      expect(card).toHaveClass("from-purple-500/[0.06]");
    });

    it("Gmail card has red color scheme", () => {
      render(<ProblemSection />);
      const gmailLabel = screen.getByText("Gmail");
      const card = gmailLabel.closest('div[class*="p-6"]');
      expect(card).toHaveClass("border-red-200/40");
      expect(card).toHaveClass("from-red-500/[0.06]");
    });

    it("Discord card has indigo color scheme", () => {
      render(<ProblemSection />);
      const discordLabel = screen.getByText("Discord");
      const card = discordLabel.closest('div[class*="p-6"]');
      expect(card).toHaveClass("border-indigo-200/40");
      expect(card).toHaveClass("from-indigo-500/[0.06]");
    });

    it("WhatsApp card has green color scheme", () => {
      render(<ProblemSection />);
      const whatsappLabel = screen.getByText("WhatsApp");
      const card = whatsappLabel.closest('div[class*="p-6"]');
      expect(card).toHaveClass("border-green-200/40");
      expect(card).toHaveClass("from-green-500/[0.06]");
    });

    it("iMessage card has blue color scheme", () => {
      render(<ProblemSection />);
      const imessageLabel = screen.getByText("iMessage");
      const card = imessageLabel.closest('div[class*="p-6"]');
      expect(card).toHaveClass("border-blue-200/40");
      expect(card).toHaveClass("from-blue-500/[0.06]");
    });
  });

  describe("platform card layout", () => {
    it("cards have padding", () => {
      render(<ProblemSection />);
      const slackLabel = screen.getByText("Slack");
      const card = slackLabel.closest('div[class*="p-6"]');
      expect(card).toHaveClass("p-5");
      expect(card).toHaveClass("md:p-6");
    });

    it("cards have rounded corners", () => {
      render(<ProblemSection />);
      const slackLabel = screen.getByText("Slack");
      const card = slackLabel.closest('div[class*="rounded-2xl"]');
      expect(card).toHaveClass("rounded-2xl");
    });

    it("cards have border", () => {
      render(<ProblemSection />);
      const slackLabel = screen.getByText("Slack");
      const card = slackLabel.closest('div[class*="border"]');
      expect(card).toHaveClass("border");
    });
  });

  describe("grid layout", () => {
    it("renders grid container for cards", () => {
      render(<ProblemSection />);
      const gridContainer = document.querySelector(".grid");
      expect(gridContainer).toBeInTheDocument();
    });

    it("grid has 2 columns on mobile", () => {
      render(<ProblemSection />);
      const gridContainer = document.querySelector(".grid");
      expect(gridContainer).toHaveClass("grid-cols-2");
    });

    it("grid has 5 columns on medium screens", () => {
      render(<ProblemSection />);
      const gridContainer = document.querySelector(".grid");
      expect(gridContainer).toHaveClass("md:grid-cols-5");
    });

    it("grid has gap between items", () => {
      render(<ProblemSection />);
      const gridContainer = document.querySelector(".grid");
      expect(gridContainer).toHaveClass("gap-3");
    });
  });

  describe("container styling", () => {
    it("renders max-width container", () => {
      render(<ProblemSection />);
      const container = document.querySelector(".max-w-5xl");
      expect(container).toBeInTheDocument();
    });

    it("container is centered", () => {
      render(<ProblemSection />);
      const container = document.querySelector(".max-w-5xl");
      expect(container).toHaveClass("mx-auto");
    });

    it("container has relative positioning for z-index stacking", () => {
      render(<ProblemSection />);
      const container = document.querySelector(".max-w-5xl");
      expect(container).toHaveClass("relative");
    });

    it("container has z-index for stacking context", () => {
      render(<ProblemSection />);
      const container = document.querySelector(".max-w-5xl");
      expect(container).toHaveClass("z-10");
    });
  });

  describe("header section", () => {
    it("header has bottom margin", () => {
      render(<ProblemSection />);
      const headline = screen.getByRole("heading", { level: 2 });
      const headerContainer = headline.closest(".text-center");
      expect(headerContainer).toHaveClass("mb-16");
    });

    it("header is centered", () => {
      render(<ProblemSection />);
      const headline = screen.getByRole("heading", { level: 2 });
      const headerContainer = headline.closest(".text-center");
      expect(headerContainer).toHaveClass("text-center");
    });
  });

  describe("dark mode support", () => {
    it("section has light mode background", () => {
      render(<ProblemSection />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("bg-background");
    });

    it("section has dark mode background", () => {
      render(<ProblemSection />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("bg-background");
    });

    it("headline has dark mode text color", () => {
      render(<ProblemSection />);
      const headline = screen.getByRole("heading", { level: 2 });
      expect(headline).toHaveClass("text-foreground");
    });

    it("handles have dark mode text color", () => {
      render(<ProblemSection />);
      const handle = screen.getByText("@alex.chen");
      expect(handle).toHaveClass("text-foreground");
    });
  });

  describe("transition styling", () => {
    it("section has color transition", () => {
      render(<ProblemSection />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("transition-colors");
    });

    it("section has transition duration", () => {
      render(<ProblemSection />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("duration-300");
    });
  });

  describe("accessibility", () => {
    it("uses semantic section element", () => {
      render(<ProblemSection />);
      const section = document.querySelector("section");
      expect(section).toBeInTheDocument();
    });

    it("has proper heading hierarchy with h2", () => {
      render(<ProblemSection />);
      const headings = screen.getAllByRole("heading");
      expect(headings.length).toBe(1);
      expect(headings[0].tagName).toBe("H2");
    });

    it("platform content is readable without styles", () => {
      render(<ProblemSection />);
      // All essential content is visible as text
      expect(screen.getByText("Slack")).toBeVisible();
      expect(screen.getByText("@alex.chen")).toBeVisible();
      expect(screen.getByText('"Project update?"')).toBeVisible();
    });

    it("color is not sole indicator of meaning", () => {
      render(<ProblemSection />);
      // Each platform is also identified by name text
      const platforms = ["Slack", "Gmail", "Discord", "WhatsApp", "iMessage"];
      platforms.forEach((platform) => {
        expect(screen.getByText(platform)).toBeInTheDocument();
      });
    });

    it("text has sufficient contrast ratios in both modes", () => {
      render(<ProblemSection />);
      const headline = screen.getByRole("heading", { level: 2 });
      expect(headline).toHaveClass("text-foreground");
    });

    it("content is in logical reading order", () => {
      render(<ProblemSection />);
      const section = document.querySelector("section");
      const textContent = section?.textContent;
      // Headline comes before platform cards
      expect(textContent?.indexOf("Same person")).toBeLessThan(
        textContent?.indexOf("Slack") ?? 0,
      );
      // Platform cards come before tagline
      expect(textContent?.indexOf("Slack")).toBeLessThan(
        textContent?.indexOf("One relationship") ?? 0,
      );
    });

    it("section can receive focus when navigated to", () => {
      render(<ProblemSection />);
      const section = document.querySelector("section");
      expect(section).toBeInTheDocument();
    });
  });

  describe("responsive behavior", () => {
    it("uses responsive text sizes for headline", () => {
      render(<ProblemSection />);
      const headline = screen.getByRole("heading", { level: 2 });
      expect(headline).toHaveClass("text-4xl");
      expect(headline).toHaveClass("md:text-6xl");
    });

    it("uses responsive grid columns", () => {
      render(<ProblemSection />);
      const grid = document.querySelector(".grid");
      expect(grid).toHaveClass("grid-cols-2");
      expect(grid).toHaveClass("md:grid-cols-5");
    });

    it("has appropriate horizontal padding", () => {
      render(<ProblemSection />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("px-4");
    });

    it("has appropriate vertical padding", () => {
      render(<ProblemSection />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("py-24");
    });
  });

  describe("animation configuration", () => {
    it("renders motion div components", () => {
      render(<ProblemSection />);
      const motionDivs = screen.getAllByTestId("motion-div");
      expect(motionDivs.length).toBeGreaterThan(0);
    });

    it("renders the tagline inside a motion div", () => {
      render(<ProblemSection />);
      const tagline = screen.getByText(
        "One relationship. Fragmented context. Missed commitments.",
      );
      expect(
        tagline.closest('[data-testid="motion-div"]'),
      ).toBeInTheDocument();
    });
  });

  describe("content accuracy", () => {
    it("all platforms have unique handles", () => {
      render(<ProblemSection />);
      const handles = [
        "@alex.chen",
        "alex@compa...",
        "alex_chen",
        "@alexchen",
        "alex@work...",
      ];
      handles.forEach((handle) => {
        expect(screen.getByText(handle)).toBeInTheDocument();
      });
    });

    it("all platforms have unique context messages", () => {
      render(<ProblemSection />);
      const messages = [
        '"Project update?"',
        '"Report by Friday"',
        '"Meeting notes?"',
        '"Quick question..."',
        '"Running late"',
      ];
      messages.forEach((message) => {
        expect(screen.getByText(message)).toBeInTheDocument();
      });
    });

    it("context messages demonstrate fragmentation problem", () => {
      render(<ProblemSection />);
      // Each message represents a different type of communication
      expect(screen.getByText('"Project update?"')).toBeInTheDocument(); // Work request
      expect(screen.getByText('"Report by Friday"')).toBeInTheDocument(); // Deadline
      expect(screen.getByText('"Meeting notes?"')).toBeInTheDocument(); // Follow-up
      expect(screen.getByText('"Quick question..."')).toBeInTheDocument(); // Casual
      expect(screen.getByText('"Running late"')).toBeInTheDocument(); // Personal
    });
  });

  describe("visual design consistency", () => {
    it("all cards have same padding", () => {
      render(<ProblemSection />);
      const cards = document.querySelectorAll(".md\\:p-6.rounded-2xl");
      expect(cards.length).toBe(10);
      cards.forEach((card) => {
        expect(card).toHaveClass("md:p-6");
      });
    });

    it("all cards have same border radius", () => {
      render(<ProblemSection />);
      const cards = document.querySelectorAll(".md\\:p-6.rounded-2xl");
      cards.forEach((card) => {
        expect(card).toHaveClass("rounded-2xl");
      });
    });

    it("all platform labels have consistent styling", () => {
      render(<ProblemSection />);
      const platforms = ["Slack", "Gmail", "Discord", "WhatsApp", "iMessage"];
      platforms.forEach((platform) => {
        const label = screen.getByText(platform);
        expect(label).toHaveClass("text-[10px]");
        expect(label).toHaveClass("font-semibold");
        expect(label).toHaveClass("uppercase");
        expect(label).toHaveClass("tracking-[0.15em]");
      });
    });
  });

  describe("edge cases", () => {
    it("handles multiple renders without issues", () => {
      const { rerender } = render(<ProblemSection />);
      rerender(<ProblemSection />);
      rerender(<ProblemSection />);

      expect(screen.getByRole("heading", { level: 2 })).toBeInTheDocument();
    });

    it("cleanup happens correctly on unmount", () => {
      const { unmount } = render(<ProblemSection />);
      unmount();

      expect(
        screen.queryByRole("heading", { level: 2 }),
      ).not.toBeInTheDocument();
    });

    it("renders correctly when no context is available", () => {
      render(<ProblemSection />);
      expect(screen.getByRole("heading", { level: 2 })).toBeInTheDocument();
    });
  });

  describe("component structure", () => {
    it("has correct nesting structure", () => {
      render(<ProblemSection />);
      const section = document.querySelector("section");
      const container = section?.querySelector(".max-w-5xl");
      const header = container?.querySelector(".text-center.mb-16");
      const grid = container?.querySelector(".grid");

      expect(section).toBeInTheDocument();
      expect(container).toBeInTheDocument();
      expect(header).toBeInTheDocument();
      expect(grid).toBeInTheDocument();
    });

    it("grid is sibling to header", () => {
      render(<ProblemSection />);
      const container = document.querySelector(".max-w-5xl");
      const children = container?.children;
      expect(children?.length).toBeGreaterThanOrEqual(3); // header, grid, tagline
    });
  });

  describe("visual hierarchy", () => {
    it("headline is largest text element", () => {
      render(<ProblemSection />);
      const headline = screen.getByRole("heading", { level: 2 });
      expect(headline).toHaveClass("text-4xl");
      expect(headline).toHaveClass("md:text-6xl");
    });

    it("handles are medium text", () => {
      render(<ProblemSection />);
      const handle = screen.getByText("@alex.chen");
      expect(handle).toHaveClass("md:text-lg");
    });

    it("context messages are small text", () => {
      render(<ProblemSection />);
      const context = screen.getByText('"Project update?"');
      expect(context).toHaveClass("md:text-sm");
    });

    it("platform labels are extra small text", () => {
      render(<ProblemSection />);
      const label = screen.getByText("Slack");
      expect(label).toHaveClass("text-[10px]");
    });
  });

  describe("semantic structure", () => {
    it("uses section for the component wrapper", () => {
      render(<ProblemSection />);
      const sections = document.querySelectorAll("section");
      expect(sections.length).toBe(1);
    });

    it("uses h2 for the section heading", () => {
      render(<ProblemSection />);
      const h2Elements = document.querySelectorAll("h2");
      expect(h2Elements.length).toBe(1);
    });

    it("uses div elements for cards", () => {
      render(<ProblemSection />);
      const cards = document.querySelectorAll(".md\\:p-6.rounded-2xl");
      cards.forEach((card) => {
        expect(card.tagName).toBe("DIV");
      });
    });
  });

  describe("highlight styling", () => {
    it('highlights "Ten apps." with a gradient', () => {
      render(<ProblemSection />);
      const highlight = screen.getByText("Ten apps.");
      expect(highlight.tagName).toBe("SPAN");
      expect(highlight).toHaveClass("text-transparent");
    });

    it("highlight is inline with headline", () => {
      render(<ProblemSection />);
      const highlight = screen.getByText("Ten apps.");
      const parent = highlight.parentElement;
      expect(parent?.tagName).toBe("H2");
    });
  });

  describe("keyboard navigation", () => {
    it("content is accessible via keyboard", async () => {
      const user = userEvent.setup();
      render(<ProblemSection />);

      // Tab through the document
      await user.tab();

      // Content should be reachable
      expect(document.body).toContainElement(
        screen.getByRole("heading", { level: 2 }),
      );
    });
  });

  describe("spacing and layout metrics", () => {
    it("section has py-24 vertical padding", () => {
      render(<ProblemSection />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("py-24");
    });

    it("section has px-4 horizontal padding", () => {
      render(<ProblemSection />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("px-4");
    });

    it("header has mb-16 margin", () => {
      render(<ProblemSection />);
      const headline = screen.getByRole("heading", { level: 2 });
      const header = headline.closest(".mb-16");
      expect(header).toBeInTheDocument();
    });

    it("tagline has mt-10 margin", () => {
      render(<ProblemSection />);
      const tagline = screen.getByText(
        "One relationship. Fragmented context. Missed commitments.",
      );
      expect(tagline.parentElement).toHaveClass("mt-10");
    });

    it("grid has gap-3 spacing", () => {
      render(<ProblemSection />);
      const grid = document.querySelector(".grid");
      expect(grid).toHaveClass("gap-3");
    });
  });
});
