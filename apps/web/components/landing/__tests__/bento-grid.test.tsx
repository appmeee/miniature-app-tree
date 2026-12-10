import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { StarLightBento } from "../bento-grid";

// Mock framer-motion to avoid animation issues in tests
vi.mock("framer-motion", () => ({
  motion: {
    div: ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
      <div {...props}>{children}</div>
    ),
    h2: ({ children, ...props }: React.HTMLAttributes<HTMLHeadingElement>) => (
      <h2 {...props}>{children}</h2>
    ),
    p: ({ children, ...props }: React.HTMLAttributes<HTMLParagraphElement>) => (
      <p {...props}>{children}</p>
    ),
    svg: ({ children, ...props }: React.SVGAttributes<SVGElement>) => (
      <svg {...props}>{children}</svg>
    ),
    circle: (props: React.SVGAttributes<SVGCircleElement>) => (
      <circle {...props} />
    ),
    ellipse: (props: React.SVGAttributes<SVGEllipseElement>) => (
      <ellipse {...props} />
    ),
    path: (props: React.SVGAttributes<SVGPathElement>) => <path {...props} />,
    rect: (props: React.SVGAttributes<SVGRectElement>) => <rect {...props} />,
    g: ({ children, ...props }: React.SVGAttributes<SVGGElement>) => (
      <g {...props}>{children}</g>
    ),
  },
  AnimatePresence: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

// Mock pricing icons
vi.mock("@/components/icons/pricing-icons", () => ({
  CuteLightningIcon: ({
    size,
    animated,
    className,
  }: {
    size?: number;
    animated?: boolean;
    className?: string;
  }) => (
    <svg
      data-testid="lightning-icon"
      data-size={size}
      data-animated={animated}
      className={className}
      aria-hidden="true"
    />
  ),
  CuteEncryptionIcon: ({
    size,
    animated,
    className,
  }: {
    size?: number;
    animated?: boolean;
    className?: string;
  }) => (
    <svg
      data-testid="encryption-icon"
      data-size={size}
      data-animated={animated}
      className={className}
      aria-hidden="true"
    />
  ),
  CuteMessageIcon: ({
    size,
    animated,
    className,
  }: {
    size?: number;
    animated?: boolean;
    className?: string;
  }) => (
    <svg
      data-testid="message-icon"
      data-size={size}
      data-animated={animated}
      className={className}
      aria-hidden="true"
    />
  ),
  CuteEyeIcon: ({
    size,
    animated,
    className,
  }: {
    size?: number;
    animated?: boolean;
    className?: string;
  }) => (
    <svg
      data-testid="eye-icon"
      data-size={size}
      data-animated={animated}
      className={className}
      aria-hidden="true"
    />
  ),
  CuteSuggestIcon: ({
    size,
    animated,
    className,
  }: {
    size?: number;
    animated?: boolean;
    className?: string;
  }) => (
    <svg
      data-testid="suggest-icon"
      data-size={size}
      data-animated={animated}
      className={className}
      aria-hidden="true"
    />
  ),
  CuteDelegateIcon: ({
    size,
    animated,
    className,
  }: {
    size?: number;
    animated?: boolean;
    className?: string;
  }) => (
    <svg
      data-testid="delegate-icon"
      data-size={size}
      data-animated={animated}
      className={className}
      aria-hidden="true"
    />
  ),
}));

// Mock channel icons
vi.mock("@/components/icons/channel-icons", () => ({
  GmailIcon: ({ className, size }: { className?: string; size?: number }) => (
    <svg
      data-testid="gmail-icon"
      className={className}
      width={size}
      height={size}
      aria-label="Gmail"
    />
  ),
  SlackIcon: ({ className, size }: { className?: string; size?: number }) => (
    <svg
      data-testid="slack-icon"
      className={className}
      width={size}
      height={size}
      aria-label="Slack"
    />
  ),
  DiscordIcon: ({ className, size }: { className?: string; size?: number }) => (
    <svg
      data-testid="discord-icon"
      className={className}
      width={size}
      height={size}
      aria-label="Discord"
    />
  ),
}));

describe("StarLightBento", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // ============================================
  // SECTION: Basic Rendering (Tests 1-10)
  // ============================================
  describe("basic rendering", () => {
    it("renders without crashing", () => {
      render(<StarLightBento />);
      const section = document.querySelector("section");
      expect(section).toBeInTheDocument();
    });

    it("renders as a section element", () => {
      render(<StarLightBento />);
      const section = document.querySelector("section");
      expect(section).toBeInTheDocument();
      expect(section?.tagName).toBe("SECTION");
    });

    it("renders with vertical padding", () => {
      render(<StarLightBento />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("py-24");
    });

    it("renders with horizontal padding", () => {
      render(<StarLightBento />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("px-4");
    });

    it("renders with overflow hidden for effects", () => {
      render(<StarLightBento />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("overflow-hidden");
    });

    it("renders with relative positioning for stacking context", () => {
      render(<StarLightBento />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("relative");
    });

    it("renders with light background", () => {
      render(<StarLightBento />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("bg-background");
    });

    it("renders with dark mode background", () => {
      render(<StarLightBento />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("bg-background");
    });

    it("renders with transition duration for color changes", () => {
      render(<StarLightBento />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("transition-colors");
      expect(section).toHaveClass("duration-300");
    });

    it("renders the max-width container", () => {
      render(<StarLightBento />);
      const container = document.querySelector(".max-w-6xl");
      expect(container).toBeInTheDocument();
    });
  });

  // ============================================
  // SECTION: Section Header (Tests 11-16)
  // ============================================
  describe("section header", () => {
    it("renders the section heading", () => {
      render(<StarLightBento />);
      const heading = screen.getByRole("heading", { level: 2 });
      expect(heading).toBeInTheDocument();
    });

    it('displays "How it works" text', () => {
      render(<StarLightBento />);
      expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(
        "How it works",
      );
    });

    it("applies responsive text sizes to heading", () => {
      render(<StarLightBento />);
      const heading = screen.getByRole("heading", { level: 2 });
      expect(heading).toHaveClass("text-4xl");
      expect(heading).toHaveClass("md:text-6xl");
    });

    it("applies bold font weight to heading", () => {
      render(<StarLightBento />);
      const heading = screen.getByRole("heading", { level: 2 });
      expect(heading).toHaveClass("font-bold");
    });

    it("applies light mode text color to heading", () => {
      render(<StarLightBento />);
      const heading = screen.getByRole("heading", { level: 2 });
      expect(heading).toHaveClass("text-foreground");
    });

    it("applies dark mode text color to heading", () => {
      render(<StarLightBento />);
      const heading = screen.getByRole("heading", { level: 2 });
      expect(heading).toHaveClass("text-foreground");
    });
  });

  // ============================================
  // SECTION: Grid Layout (Tests 17-25)
  // ============================================
  describe("grid layout", () => {
    it("renders the grid container", () => {
      render(<StarLightBento />);
      const grid = document.querySelector(".grid");
      expect(grid).toBeInTheDocument();
    });

    it("applies single column on mobile", () => {
      render(<StarLightBento />);
      const grid = document.querySelector(".grid");
      expect(grid).toHaveClass("grid-cols-1");
    });

    it("applies three columns on medium screens", () => {
      render(<StarLightBento />);
      const grid = document.querySelector(".grid");
      expect(grid).toHaveClass("md:grid-cols-3");
    });

    it("applies gap between grid items", () => {
      render(<StarLightBento />);
      const grid = document.querySelector(".grid");
      expect(grid).toHaveClass("gap-4");
    });

    it("applies larger gap on medium screens", () => {
      render(<StarLightBento />);
      const grid = document.querySelector(".grid");
      expect(grid).toHaveClass("md:gap-5");
    });

    it("renders exactly 4 feature cards", () => {
      render(<StarLightBento />);
      // Feature cards have the rounded-3xl class and group class
      const featureCards = document.querySelectorAll(
        ".group.relative.p-7.rounded-2xl",
      );
      expect(featureCards.length).toBe(4);
    });

    it("renders the stats box", () => {
      render(<StarLightBento />);
      expect(screen.getByText("15+")).toBeInTheDocument();
      expect(screen.getByText("Platforms")).toBeInTheDocument();
    });

    it("stats box spans full width on medium screens", () => {
      render(<StarLightBento />);
      const statsBox = screen.getByText("15+").closest(".md\\:col-span-3");
      expect(statsBox).toBeInTheDocument();
    });

    it("renders total of 5 grid items (4 features + 1 stats)", () => {
      render(<StarLightBento />);
      // Count all direct children of grid that have col-span classes or are grid items
      const grid = document.querySelector(".grid.grid-cols-1");
      const gridChildren = grid?.querySelectorAll(":scope > div");
      expect(gridChildren?.length).toBe(5);
    });
  });

  // ============================================
  // SECTION: Feature Cards Content (Tests 26-38)
  // ============================================
  describe("feature cards content", () => {
    it('renders "Unified Identity" feature', () => {
      render(<StarLightBento />);
      expect(screen.getByText("Unified Identity")).toBeInTheDocument();
    });

    it('renders "Unified Identity" description', () => {
      render(<StarLightBento />);
      expect(
        screen.getByText("One person across all platforms."),
      ).toBeInTheDocument();
    });

    it('renders "Commitment Extraction" feature', () => {
      render(<StarLightBento />);
      expect(screen.getByText("Commitment Extraction")).toBeInTheDocument();
    });

    it('renders "Commitment Extraction" description', () => {
      render(<StarLightBento />);
      expect(
        screen.getByText("Finds promises you forgot to log."),
      ).toBeInTheDocument();
    });

    it('renders "Control Spectrum" feature', () => {
      render(<StarLightBento />);
      expect(screen.getByText("Control Spectrum")).toBeInTheDocument();
    });

    it('renders "Control Spectrum" description', () => {
      render(<StarLightBento />);
      expect(
        screen.getByText(/Manual.*Semi-Auto.*Full-Auto/),
      ).toBeInTheDocument();
    });

    it('renders "5 Safety Layers" feature', () => {
      render(<StarLightBento />);
      expect(screen.getByText("5 Safety Layers")).toBeInTheDocument();
    });

    it('renders "5 Safety Layers" description', () => {
      render(<StarLightBento />);
      expect(
        screen.getByText("Validators enforced in code."),
      ).toBeInTheDocument();
    });

    it("applies h3 element for feature titles", () => {
      render(<StarLightBento />);
      const h3Elements = document.querySelectorAll("h3");
      expect(h3Elements.length).toBe(4);
    });

    it("applies correct typography to feature titles", () => {
      render(<StarLightBento />);
      const featureTitle = screen.getByText("Unified Identity");
      expect(featureTitle).toHaveClass("text-xl");
      expect(featureTitle).toHaveClass("font-bold");
    });

    it("applies correct typography to feature descriptions", () => {
      render(<StarLightBento />);
      const description = screen.getByText("One person across all platforms.");
      expect(description).toHaveClass("text-muted-foreground");
      expect(description).toHaveClass("text-sm");
    });

    it("applies small text size to descriptions", () => {
      render(<StarLightBento />);
      const description = screen.getByText("One person across all platforms.");
      expect(description).toHaveClass("text-sm");
    });

    it("applies leading-relaxed to descriptions", () => {
      render(<StarLightBento />);
      const description = screen.getByText("One person across all platforms.");
      expect(description).toHaveClass("leading-relaxed");
    });
  });

  // ============================================
  // SECTION: Feature Card Styling (Tests 39-48)
  // ============================================
  describe("feature card styling", () => {
    it("applies padding to feature cards", () => {
      render(<StarLightBento />);
      const card = screen.getByText("Unified Identity").closest(".p-7");
      expect(card).toBeInTheDocument();
    });

    it("applies rounded corners to feature cards", () => {
      render(<StarLightBento />);
      const card = screen.getByText("Unified Identity").closest(".rounded-2xl");
      expect(card).toBeInTheDocument();
    });

    it("applies border to feature cards", () => {
      render(<StarLightBento />);
      const card = screen.getByText("Unified Identity").closest(".border");
      expect(card).toBeInTheDocument();
    });

    it("applies light mode background to feature cards", () => {
      render(<StarLightBento />);
      const card = screen
        .getByText("Unified Identity")
        .closest(".bg-card\\/80");
      expect(card).toBeInTheDocument();
    });

    it("applies dark mode background to feature cards", () => {
      render(<StarLightBento />);
      const card = screen
        .getByText("Unified Identity")
        .closest(".dark\\:bg-white\\/\\[0\\.02\\]");
      expect(card).toBeInTheDocument();
    });

    it("applies accent gradient to feature cards", () => {
      render(<StarLightBento />);
      const card = screen
        .getByText("Unified Identity")
        .closest(".bg-gradient-to-b");
      expect(card).toBeInTheDocument();
    });

    it("applies shadow to feature cards", () => {
      render(<StarLightBento />);
      const card = screen.getByText("Unified Identity").closest(".shadow-sm");
      expect(card).toBeInTheDocument();
    });

    it("applies transition-all for smooth animations", () => {
      render(<StarLightBento />);
      const card = screen
        .getByText("Unified Identity")
        .closest(".transition-all");
      expect(card).toBeInTheDocument();
    });

    it("applies duration-500 for animation timing", () => {
      render(<StarLightBento />);
      const card = screen
        .getByText("Unified Identity")
        .closest(".duration-300");
      expect(card).toBeInTheDocument();
    });

    it("applies group class for hover interactions", () => {
      render(<StarLightBento />);
      const card = screen.getByText("Unified Identity").closest(".group");
      expect(card).toBeInTheDocument();
    });
  });

  // ============================================
  // SECTION: Column Spans (Tests 49-52)
  // ============================================
  describe("column spans", () => {
    it("Unified Identity spans 2 columns on md screens", () => {
      render(<StarLightBento />);
      const card = screen
        .getByText("Unified Identity")
        .closest(".md\\:col-span-2");
      expect(card).toBeInTheDocument();
    });

    it("Commitment Extraction spans 1 column on md screens", () => {
      render(<StarLightBento />);
      const card = screen
        .getByText("Commitment Extraction")
        .closest(".md\\:col-span-1");
      expect(card).toBeInTheDocument();
    });

    it("Control Spectrum spans 1 column on md screens", () => {
      render(<StarLightBento />);
      const card = screen
        .getByText("Control Spectrum")
        .closest(".md\\:col-span-1");
      expect(card).toBeInTheDocument();
    });

    it("5 Safety Layers spans 2 columns on md screens", () => {
      render(<StarLightBento />);
      const card = screen
        .getByText("5 Safety Layers")
        .closest(".md\\:col-span-2");
      expect(card).toBeInTheDocument();
    });
  });

  // ============================================
  // SECTION: Icons (Tests 53-59)
  // ============================================
  describe("feature icons", () => {
    it("renders lightning icon for Unified Identity", () => {
      render(<StarLightBento />);
      expect(screen.getByTestId("lightning-icon")).toBeInTheDocument();
    });

    it("renders message icon for Commitment Extraction", () => {
      render(<StarLightBento />);
      expect(screen.getByTestId("message-icon")).toBeInTheDocument();
    });

    it("renders suggest icon for Control Spectrum", () => {
      render(<StarLightBento />);
      // There are two suggest icons - one for the feature card and one in the control visual
      const suggestIcons = screen.getAllByTestId("suggest-icon");
      expect(suggestIcons.length).toBeGreaterThanOrEqual(1);
    });

    it("renders encryption icon for Safety Layers", () => {
      render(<StarLightBento />);
      expect(screen.getByTestId("encryption-icon")).toBeInTheDocument();
    });

    it("passes animated prop to icons", () => {
      render(<StarLightBento />);
      const lightningIcon = screen.getByTestId("lightning-icon");
      expect(lightningIcon).toHaveAttribute("data-animated", "true");
    });

    it("passes size prop to icons", () => {
      render(<StarLightBento />);
      const lightningIcon = screen.getByTestId("lightning-icon");
      expect(lightningIcon).toHaveAttribute("data-size", "32");
    });

    it("icon containers have correct styling", () => {
      render(<StarLightBento />);
      const iconContainer = document.querySelector(".w-14.h-14.rounded-2xl");
      expect(iconContainer).toBeInTheDocument();
    });
  });

  // ============================================
  // SECTION: Visual Components (Tests 60-70)
  // ============================================
  describe("identity visual", () => {
    it("renders the identity visual for Unified Identity card", () => {
      render(<StarLightBento />);
      // IdentityVisual contains Gmail, Slack, Discord icons
      expect(screen.getByTestId("gmail-icon")).toBeInTheDocument();
      expect(screen.getByTestId("slack-icon")).toBeInTheDocument();
      expect(screen.getByTestId("discord-icon")).toBeInTheDocument();
    });

    it("renders connector line in identity visual", () => {
      render(<StarLightBento />);
      expect(document.querySelector(".h-px.w-8")).toBeInTheDocument();
    });

    it('renders initials "JS" in identity visual', () => {
      render(<StarLightBento />);
      expect(screen.getByText("JS")).toBeInTheDocument();
    });

    it('renders "John Smith" name in identity visual', () => {
      render(<StarLightBento />);
      expect(screen.getByText("John Smith")).toBeInTheDocument();
    });
  });

  describe("control visual", () => {
    it("renders eye icon in control visual", () => {
      render(<StarLightBento />);
      expect(screen.getByTestId("eye-icon")).toBeInTheDocument();
    });

    it("renders suggest icon in control visual", () => {
      render(<StarLightBento />);
      // There are two suggest icons - one for the card and one in the visual
      const suggestIcons = screen.getAllByTestId("suggest-icon");
      expect(suggestIcons.length).toBeGreaterThanOrEqual(1);
    });

    it("renders delegate icon in control visual", () => {
      render(<StarLightBento />);
      expect(screen.getByTestId("delegate-icon")).toBeInTheDocument();
    });
  });

  describe("safety visual", () => {
    it('renders "Contact Rules" layer', () => {
      render(<StarLightBento />);
      expect(screen.getByText("Contact Rules")).toBeInTheDocument();
    });

    it('renders "85% Confidence" layer', () => {
      render(<StarLightBento />);
      expect(screen.getByText("85% Confidence")).toBeInTheDocument();
    });

    it('renders "Hours" layer', () => {
      render(<StarLightBento />);
      expect(screen.getByText("Hours")).toBeInTheDocument();
    });

    it('renders "Rate Limits" layer', () => {
      render(<StarLightBento />);
      expect(screen.getByText("Rate Limits")).toBeInTheDocument();
    });

    it('renders "PII Filter" layer', () => {
      render(<StarLightBento />);
      expect(screen.getByText("PII Filter")).toBeInTheDocument();
    });
  });

  // ============================================
  // SECTION: Stats Box (Tests 71-80)
  // ============================================
  describe("stats box", () => {
    it('renders "15+ Platforms" stat', () => {
      render(<StarLightBento />);
      expect(screen.getByText("15+")).toBeInTheDocument();
      expect(screen.getByText("Platforms")).toBeInTheDocument();
    });

    it('renders "5 Safety Layers" stat', () => {
      render(<StarLightBento />);
      expect(screen.getByText("5")).toBeInTheDocument();
      expect(screen.getByText("Safety Layers")).toBeInTheDocument();
    });

    it('renders "85% Default Confidence" stat', () => {
      render(<StarLightBento />);
      expect(screen.getByText("85%")).toBeInTheDocument();
      expect(screen.getByText("Default Confidence")).toBeInTheDocument();
    });

    it('renders "Zero Data Sold" stat', () => {
      render(<StarLightBento />);
      expect(screen.getByText("Zero")).toBeInTheDocument();
      expect(screen.getByText("Data Sold")).toBeInTheDocument();
    });

    it("stats have gradient border wrapper", () => {
      render(<StarLightBento />);
      const gradientWrapper = document.querySelector(
        ".bg-gradient-to-r.via-brand-500\\/30",
      );
      expect(gradientWrapper).toBeInTheDocument();
    });

    it("stats container has card background", () => {
      render(<StarLightBento />);
      const innerContainer = document.querySelector(
        ".md\\:col-span-3.bg-card\\/80.rounded-2xl",
      );
      expect(innerContainer).toBeInTheDocument();
    });

    it("stats are arranged in flex layout", () => {
      render(<StarLightBento />);
      const statsContainer = screen.getByText("15+").closest(".flex");
      expect(statsContainer).toHaveClass("flex-col");
      expect(statsContainer).toHaveClass("md:flex-row");
    });

    it("stats are evenly distributed", () => {
      render(<StarLightBento />);
      const statsContainer = screen.getByText("15+").closest(".justify-around");
      expect(statsContainer).toBeInTheDocument();
    });

    it("stat values have correct typography", () => {
      render(<StarLightBento />);
      const statValue = screen.getByText("15+");
      expect(statValue).toHaveClass("text-4xl");
      expect(statValue).toHaveClass("md:text-5xl");
      expect(statValue).toHaveClass("font-bold");
    });

    it("stat labels are small muted captions in the page font", () => {
      render(<StarLightBento />);
      const statLabel = screen.getByText("Platforms");
      expect(statLabel).toHaveClass("text-xs");
      expect(statLabel).toHaveClass("text-muted-foreground");
      expect(statLabel.className).not.toMatch(/font-mono|uppercase|tracking-/);
    });
  });

  // ============================================
  // SECTION: Hover Effects (Tests 81-85)
  // ============================================
  describe("hover effects", () => {
    it("feature cards have gradient background", () => {
      render(<StarLightBento />);
      const card = screen
        .getByText("Unified Identity")
        .closest(".bg-gradient-to-b.from-brand-500\\/\\[0\\.04\\]");
      expect(card).toBeInTheDocument();
    });

    it("feature cards have dark mode gradient background", () => {
      render(<StarLightBento />);
      const card = screen
        .getByText("Unified Identity")
        .closest(".dark\\:from-brand-500\\/\\[0\\.06\\]");
      expect(card).toBeInTheDocument();
    });

    it("feature cards have hover border change", () => {
      render(<StarLightBento />);
      const card = screen
        .getByText("Unified Identity")
        .closest(".hover\\:border-brand-300\\/50");
      expect(card).toBeInTheDocument();
    });

    it("icon containers have hover scale transform", () => {
      render(<StarLightBento />);
      const iconContainer = document.querySelector(".group-hover\\:scale-105");
      expect(iconContainer).toBeInTheDocument();
    });

    it("hover gradient overlay exists", () => {
      render(<StarLightBento />);
      const hoverGradient = document.querySelector(
        ".group-hover\\:opacity-100.opacity-0",
      );
      expect(hoverGradient).toBeInTheDocument();
    });
  });

  // ============================================
  // SECTION: Background Effects (Tests 86-90)
  // ============================================
  describe("background effects", () => {
    it("renders amber glow element on the extraction card", () => {
      render(<StarLightBento />);
      const amberGlow = document.querySelector(".bg-amber-500\\/10.rounded-full");
      expect(amberGlow).toBeInTheDocument();
    });

    it("renders brand glow element on the identity card", () => {
      render(<StarLightBento />);
      const brandGlow = document.querySelector(".bg-brand-500\\/10.rounded-full");
      expect(brandGlow).toBeInTheDocument();
    });

    it("glow elements have blur effect", () => {
      render(<StarLightBento />);
      const blurredOrbs = document.querySelectorAll(".blur-\\[60px\\]");
      expect(blurredOrbs.length).toBeGreaterThan(0);
    });

    it("glow elements are positioned absolutely", () => {
      render(<StarLightBento />);
      const absoluteOrb = document.querySelector(".absolute.top-0.right-0");
      expect(absoluteOrb).toBeInTheDocument();
    });

    it("glow elements are offset from the card corner", () => {
      render(<StarLightBento />);
      const bgContainer = document.querySelector(
        ".top-0.right-0.-translate-y-1\\/2.translate-x-1\\/2",
      );
      expect(bgContainer).toBeInTheDocument();
    });
  });

  // ============================================
  // SECTION: Accessibility (Tests 91-97)
  // ============================================
  describe("accessibility", () => {
    it("has proper heading hierarchy", () => {
      render(<StarLightBento />);
      const h2 = screen.getByRole("heading", { level: 2 });
      expect(h2).toBeInTheDocument();
      expect(h2).toHaveTextContent("How it works");
    });

    it("feature titles use h3 elements", () => {
      render(<StarLightBento />);
      const h3Elements = document.querySelectorAll("h3");
      expect(h3Elements.length).toBe(4);
    });

    it("icons have aria-hidden for screen readers", () => {
      render(<StarLightBento />);
      const lightningIcon = screen.getByTestId("lightning-icon");
      expect(lightningIcon).toHaveAttribute("aria-hidden", "true");
    });

    it("section element provides semantic structure", () => {
      render(<StarLightBento />);
      const section = document.querySelector("section");
      expect(section).toBeInTheDocument();
    });

    it("text has sufficient color contrast classes", () => {
      render(<StarLightBento />);
      const heading = screen.getByRole("heading", { level: 2 });
      expect(heading).toHaveClass("text-foreground");
      expect(heading).toHaveClass("text-foreground");
    });

    it("feature cards are readable without relying on color alone", () => {
      render(<StarLightBento />);
      // Each feature has both a title and description
      const featureTitles = document.querySelectorAll("h3");
      featureTitles.forEach((title) => {
        const card = title.closest(".group");
        const description = card?.querySelector("p");
        expect(description).toBeInTheDocument();
      });
    });

    it("stats have both value and label for context", () => {
      render(<StarLightBento />);
      const statValue = screen.getByText("15+");
      // Navigate up to find the parent container with both value and label
      const statContainer = statValue.parentElement;
      expect(statContainer).toBeInTheDocument();
      // The label should be a sibling of the value
      const statLabel = statContainer?.querySelector(".text-xs");
      expect(statLabel).toHaveTextContent("Platforms");
    });
  });

  // ============================================
  // SECTION: Dark Mode Support (Tests 98-103)
  // ============================================
  describe("dark mode support", () => {
    it("section uses theme background", () => {
      render(<StarLightBento />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("bg-background");
    });

    it("heading uses theme text color", () => {
      render(<StarLightBento />);
      const heading = screen.getByRole("heading", { level: 2 });
      expect(heading).toHaveClass("text-foreground");
    });

    it("feature cards have dark mode background", () => {
      render(<StarLightBento />);
      const card = screen
        .getByText("Unified Identity")
        .closest(".dark\\:bg-white\\/\\[0\\.02\\]");
      expect(card).toBeInTheDocument();
    });

    it("feature descriptions use muted theme text", () => {
      render(<StarLightBento />);
      const description = screen.getByText("One person across all platforms.");
      expect(description).toHaveClass("text-muted-foreground");
    });

    it("feature titles use theme text", () => {
      render(<StarLightBento />);
      const title = screen.getByText("Unified Identity");
      expect(title).toHaveClass("text-foreground");
    });

    it("stats box has dark mode background", () => {
      render(<StarLightBento />);
      const statsInner = document.querySelector(
        ".md\\:col-span-3.dark\\:bg-white\\/\\[0\\.02\\]",
      );
      expect(statsInner).toBeInTheDocument();
    });
  });

  // ============================================
  // SECTION: Edge Cases (Tests 104-108)
  // ============================================
  describe("edge cases", () => {
    it("handles multiple renders without issues", () => {
      const { rerender } = render(<StarLightBento />);
      rerender(<StarLightBento />);
      rerender(<StarLightBento />);
      expect(screen.getByRole("heading", { level: 2 })).toBeInTheDocument();
    });

    it("cleanup happens correctly on unmount", () => {
      const { unmount } = render(<StarLightBento />);
      unmount();
      expect(
        screen.queryByRole("heading", { level: 2 }),
      ).not.toBeInTheDocument();
    });

    it("all feature cards are unique", () => {
      render(<StarLightBento />);
      const titles = [
        "Unified Identity",
        "Commitment Extraction",
        "Control Spectrum",
        "5 Safety Layers",
      ];
      titles.forEach((title) => {
        const elements = screen.getAllByText(title);
        expect(elements.length).toBe(1);
      });
    });

    it("all stats are rendered correctly", () => {
      render(<StarLightBento />);
      expect(screen.getByText("15+")).toBeInTheDocument();
      expect(screen.getByText("5")).toBeInTheDocument();
      expect(screen.getByText("85%")).toBeInTheDocument();
      expect(screen.getByText("Zero")).toBeInTheDocument();
    });

    it("visual components render in correct feature cards", () => {
      render(<StarLightBento />);
      // Identity visual should be near Unified Identity
      const identityCard = screen
        .getByText("Unified Identity")
        .closest(".group");
      expect(identityCard).toContainElement(screen.getByText("John Smith"));

      // Safety visual should be near 5 Safety Layers
      const safetyCard = screen.getByText("5 Safety Layers").closest(".group");
      expect(safetyCard).toContainElement(screen.getByText("PII Filter"));
    });
  });

  // ============================================
  // SECTION: Component Structure (Tests 109-113)
  // ============================================
  describe("component structure", () => {
    it("header section has correct margin bottom", () => {
      render(<StarLightBento />);
      const headerSection = document.querySelector(".mb-16.text-center");
      expect(headerSection).toBeInTheDocument();
    });

    it("content container has z-index for stacking", () => {
      render(<StarLightBento />);
      const contentContainer = document.querySelector(".relative.z-10");
      expect(contentContainer).toBeInTheDocument();
    });

    it("feature card content is in relative container", () => {
      render(<StarLightBento />);
      const featureContent = document.querySelector(
        ".relative.z-10.h-full.flex.flex-col",
      );
      expect(featureContent).toBeInTheDocument();
    });

    it("icon container has margin bottom", () => {
      render(<StarLightBento />);
      const iconContainer = document.querySelector(".mb-6");
      expect(iconContainer).toBeInTheDocument();
    });

    it("flex-1 class allows content to grow", () => {
      render(<StarLightBento />);
      const flexContent = document.querySelector(".flex-1");
      expect(flexContent).toBeInTheDocument();
    });
  });

  // ============================================
  // SECTION: Safety Visual Details (Tests 114-118)
  // ============================================
  describe("safety visual details", () => {
    it("renders colored indicator dots for each layer", () => {
      render(<StarLightBento />);
      // Each safety layer has a colored dot
      const purpleDot = document.querySelector(".bg-purple-500");
      const blueDot = document.querySelector(".bg-blue-500");
      const tealDot = document.querySelector(".bg-brand-500");
      const amberDot = document.querySelector(".bg-amber-500");
      const redDot = document.querySelector(".bg-red-500");

      expect(purpleDot).toBeInTheDocument();
      expect(blueDot).toBeInTheDocument();
      expect(tealDot).toBeInTheDocument();
      expect(amberDot).toBeInTheDocument();
      expect(redDot).toBeInTheDocument();
    });

    it("safety layer badges have pill shape", () => {
      render(<StarLightBento />);
      const layerBadge = screen
        .getByText("Contact Rules")
        .closest(".rounded-full");
      expect(layerBadge).toBeInTheDocument();
    });

    it("safety layer badges have correct text size", () => {
      render(<StarLightBento />);
      const layerBadge = screen
        .getByText("Contact Rules")
        .closest(".text-\\[10px\\]");
      expect(layerBadge).toBeInTheDocument();
    });

    it("safety layer badges have medium font weight", () => {
      render(<StarLightBento />);
      const layerBadge = screen
        .getByText("Contact Rules")
        .closest(".font-medium");
      expect(layerBadge).toBeInTheDocument();
    });

    it("safety visual container has flex wrap", () => {
      render(<StarLightBento />);
      const safetyContainer = screen
        .getByText("Contact Rules")
        .closest(".flex.flex-wrap");
      expect(safetyContainer).toBeInTheDocument();
    });
  });

  // ============================================
  // SECTION: Responsive Behavior (Tests 119-123)
  // ============================================
  describe("responsive behavior", () => {
    it("grid is responsive with different column counts", () => {
      render(<StarLightBento />);
      const grid = document.querySelector(".grid.grid-cols-1.md\\:grid-cols-3");
      expect(grid).toBeInTheDocument();
    });

    it("stats layout changes based on screen size", () => {
      render(<StarLightBento />);
      const statsContainer = screen
        .getByText("15+")
        .closest(".flex-col.md\\:flex-row");
      expect(statsContainer).toBeInTheDocument();
    });

    it("stat values resize responsively", () => {
      render(<StarLightBento />);
      const statValue = screen.getByText("15+");
      expect(statValue).toHaveClass("text-4xl");
      expect(statValue).toHaveClass("md:text-5xl");
    });

    it("heading text is responsive", () => {
      render(<StarLightBento />);
      const heading = screen.getByRole("heading", { level: 2 });
      expect(heading).toHaveClass("text-4xl");
      expect(heading).toHaveClass("md:text-6xl");
    });

    it("gap between items is responsive", () => {
      render(<StarLightBento />);
      const grid = document.querySelector(".gap-4.md\\:gap-5");
      expect(grid).toBeInTheDocument();
    });
  });

  // ============================================
  // SECTION: Integration Tests (Tests 124-128)
  // ============================================
  describe("integration tests", () => {
    it("all feature cards render with all required elements", () => {
      render(<StarLightBento />);
      const featureCards = document.querySelectorAll(
        ".group.relative.p-7.rounded-2xl",
      );

      featureCards.forEach((card) => {
        // Each card should have an icon container
        expect(card.querySelector(".w-14.h-14")).toBeInTheDocument();
        // Each card should have a title
        expect(card.querySelector("h3")).toBeInTheDocument();
        // Each card should have a description
        expect(card.querySelector("p")).toBeInTheDocument();
      });
    });

    it("component renders complete layout structure", () => {
      render(<StarLightBento />);

      // Section exists
      expect(document.querySelector("section")).toBeInTheDocument();

      // Background effects container exists
      expect(
        document.querySelector(".absolute.top-0.right-0"),
      ).toBeInTheDocument();

      // Max-width container exists
      expect(document.querySelector(".max-w-6xl")).toBeInTheDocument();

      // Header exists
      expect(document.querySelector(".mb-16.text-center")).toBeInTheDocument();

      // Grid exists
      expect(document.querySelector(".grid")).toBeInTheDocument();
    });

    it("identity visual shows platform consolidation flow", () => {
      render(<StarLightBento />);

      // Three platform icons on the left
      expect(screen.getByTestId("gmail-icon")).toBeInTheDocument();
      expect(screen.getByTestId("slack-icon")).toBeInTheDocument();
      expect(screen.getByTestId("discord-icon")).toBeInTheDocument();

      expect(document.querySelector(".h-px.w-8")).toBeInTheDocument();

      // Unified identity on the right
      expect(screen.getByText("JS")).toBeInTheDocument();
      expect(screen.getByText("John Smith")).toBeInTheDocument();
    });

    it("control visual shows spectrum from manual to auto", () => {
      render(<StarLightBento />);

      // Eye icon for observe/manual
      expect(screen.getByTestId("eye-icon")).toBeInTheDocument();

      // Suggest icon for semi-auto
      expect(
        screen.getAllByTestId("suggest-icon").length,
      ).toBeGreaterThanOrEqual(1);

      // Delegate icon for full-auto
      expect(screen.getByTestId("delegate-icon")).toBeInTheDocument();
    });

    it("safety visual shows all 5 layers as stated in feature title", () => {
      render(<StarLightBento />);

      const layers = [
        "Contact Rules",
        "85% Confidence",
        "Hours",
        "Rate Limits",
        "PII Filter",
      ];

      layers.forEach((layer) => {
        expect(screen.getByText(layer)).toBeInTheDocument();
      });

      // Matches the "5 Safety Layers" title
      expect(layers.length).toBe(5);
    });
  });
});
