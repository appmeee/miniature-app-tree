import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StarLightHero } from "../star-light-hero";

// Mock framer-motion to avoid animation issues in tests
vi.mock("framer-motion", () => ({
  motion: {
    div: ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
      <div {...props}>{children}</div>
    ),
    h1: ({ children, ...props }: React.HTMLAttributes<HTMLHeadingElement>) => (
      <h1 {...props}>{children}</h1>
    ),
    p: ({ children, ...props }: React.HTMLAttributes<HTMLParagraphElement>) => (
      <p {...props}>{children}</p>
    ),
  },
  AnimatePresence: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

// Mock Next.js Link component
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

// Mock cute icons
vi.mock("@/components/icons/cute-icons", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/components/icons/cute-icons")>()),
  CuteBrainIcon: ({ className }: { className?: string }) => (
    <svg data-testid="brain-icon" className={className} aria-hidden="true" />
  ),
  CuteSparklesIcon: ({ className }: { className?: string }) => (
    <svg data-testid="sparkles-icon" className={className} aria-hidden="true" />
  ),
  CuteArrowRightIcon: ({ className }: { className?: string }) => (
    <svg
      data-testid="arrow-right-icon"
      className={className}
      aria-hidden="true"
    />
  ),
}));

// Mock channel icons
vi.mock("@/components/icons/channel-icons", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/components/icons/channel-icons")>()),
  GmailIcon: ({ className, size }: { className?: string; size?: number }) => (
    <svg
      data-testid="gmail-icon"
      className={className}
      width={size}
      height={size}
    />
  ),
  SlackIcon: ({ className, size }: { className?: string; size?: number }) => (
    <svg
      data-testid="slack-icon"
      className={className}
      width={size}
      height={size}
    />
  ),
  DiscordIcon: ({ className, size }: { className?: string; size?: number }) => (
    <svg
      data-testid="discord-icon"
      className={className}
      width={size}
      height={size}
    />
  ),
  WhatsAppIcon: ({
    className,
    size,
  }: {
    className?: string;
    size?: number;
  }) => (
    <svg
      data-testid="whatsapp-icon"
      className={className}
      width={size}
      height={size}
    />
  ),
  IMessageIcon: ({
    className,
    size,
  }: {
    className?: string;
    size?: number;
  }) => (
    <svg
      data-testid="imessage-icon"
      className={className}
      width={size}
      height={size}
    />
  ),
  OutlookIcon: ({ className, size }: { className?: string; size?: number }) => (
    <svg
      data-testid="outlook-icon"
      className={className}
      width={size}
      height={size}
    />
  ),
  SignalIcon: ({ className, size }: { className?: string; size?: number }) => (
    <svg
      data-testid="signal-icon"
      className={className}
      width={size}
      height={size}
    />
  ),
  TeamsIcon: ({ className, size }: { className?: string; size?: number }) => (
    <svg
      data-testid="teams-icon"
      className={className}
      width={size}
      height={size}
    />
  ),
  LinkedInIcon: ({
    className,
    size,
  }: {
    className?: string;
    size?: number;
  }) => (
    <svg
      data-testid="linkedin-icon"
      className={className}
      width={size}
      height={size}
    />
  ),
  GoogleMessagesIcon: ({
    className,
    size,
  }: {
    className?: string;
    size?: number;
  }) => (
    <svg
      data-testid="google-messages-icon"
      className={className}
      width={size}
      height={size}
    />
  ),
  GoogleVoiceIcon: ({
    className,
    size,
  }: {
    className?: string;
    size?: number;
  }) => (
    <svg
      data-testid="google-voice-icon"
      className={className}
      width={size}
      height={size}
    />
  ),
}));

// Mock Button component
vi.mock("@/components/ui/button", () => ({
  Button: ({
    children,
    className,
    variant,
    size,
    onClick,
    ...props
  }: {
    children: React.ReactNode;
    className?: string;
    variant?: string;
    size?: string;
    onClick?: () => void;
    [key: string]: unknown;
  }) => (
    <button
      className={className}
      data-variant={variant}
      data-size={size}
      onClick={onClick}
      {...props}
    >
      {children}
    </button>
  ),
}));

describe("StarLightHero", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("rendering", () => {
    it("renders without crashing", () => {
      render(<StarLightHero />);
      const section = document.querySelector("section");
      expect(section).toBeInTheDocument();
    });

    it("renders as a section element", () => {
      render(<StarLightHero />);
      const section = document.querySelector("section");
      expect(section).toBeInTheDocument();
    });

    it("renders with minimum height style", () => {
      render(<StarLightHero />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("min-h-[90vh]");
    });

    it("renders with flex layout centering content", () => {
      render(<StarLightHero />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("flex");
      expect(section).toHaveClass("items-center");
      expect(section).toHaveClass("justify-center");
    });

    it("renders with overflow hidden for background effects", () => {
      render(<StarLightHero />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("overflow-hidden");
    });
  });

  describe("headline text", () => {
    it("renders the main headline", () => {
      render(<StarLightHero />);
      const headline = screen.getByRole("heading", { level: 1 });
      expect(headline).toBeInTheDocument();
    });

    it('displays "All your messages." text', () => {
      render(<StarLightHero />);
      expect(screen.getByText(/All your messages\./)).toBeInTheDocument();
    });

    it('displays "Under your rules." text', () => {
      render(<StarLightHero />);
      expect(screen.getByText(/Under your rules\./)).toBeInTheDocument();
    });

    it("applies gradient styling to highlight text", () => {
      render(<StarLightHero />);
      const gradientText = screen.getByText(/Under your rules\./);
      expect(gradientText).toHaveClass("text-transparent");
      expect(gradientText).toHaveClass("bg-clip-text");
      expect(gradientText).toHaveClass("bg-gradient-to-r");
    });

    it("applies correct font size classes for responsive design", () => {
      render(<StarLightHero />);
      const headline = screen.getByRole("heading", { level: 1 });
      expect(headline).toHaveClass("text-5xl");
      expect(headline).toHaveClass("md:text-8xl");
    });

    it("applies bold font weight to headline", () => {
      render(<StarLightHero />);
      const headline = screen.getByRole("heading", { level: 1 });
      expect(headline).toHaveClass("font-bold");
    });

    it("keeps the base heading tracking, nothing tighter", () => {
      render(<StarLightHero />);
      const headline = screen.getByRole("heading", { level: 1 });
      expect(headline.className).not.toMatch(/tracking-/);
    });
  });

  describe("subheadline/description", () => {
    it("renders the subheadline text", () => {
      render(<StarLightHero />);
      expect(
        screen.getByText(/15\+ platforms\. One inbox\. AI with safety rails\./),
      ).toBeInTheDocument();
    });

    it("applies correct text size for responsive design", () => {
      render(<StarLightHero />);
      const subheadline = screen.getByText(
        /15\+ platforms\. One inbox\. AI with safety rails\./,
      );
      expect(subheadline).toHaveClass("text-lg");
      expect(subheadline).toHaveClass("md:text-xl");
    });

    it("applies muted text color", () => {
      render(<StarLightHero />);
      const subheadline = screen.getByText(
        /15\+ platforms\. One inbox\. AI with safety rails\./,
      );
      expect(subheadline).toHaveClass("text-muted-foreground");
    });

    it("constrains max width for readability", () => {
      render(<StarLightHero />);
      const subheadline = screen.getByText(
        /15\+ platforms\. One inbox\. AI with safety rails\./,
      );
      expect(subheadline).toHaveClass("max-w-xl");
    });
  });

  describe("badge", () => {
    it('renders the badge with "Power. Governed." text', () => {
      render(<StarLightHero />);
      expect(screen.getByText("Power. Governed.")).toBeInTheDocument();
    });

    it("renders sparkles icon in badge", () => {
      render(<StarLightHero />);
      expect(screen.getByTestId("sparkles-icon")).toBeInTheDocument();
    });

    it("applies rounded-full for pill shape", () => {
      render(<StarLightHero />);
      const badgeText = screen.getByText("Power. Governed.");
      const badge = badgeText.closest("div");
      expect(badge).toHaveClass("rounded-full");
    });

    it("applies border and background styling", () => {
      render(<StarLightHero />);
      const badgeText = screen.getByText("Power. Governed.");
      const badge = badgeText.closest("div");
      expect(badge).toHaveClass("border");
      expect(badge).toHaveClass("backdrop-blur-sm");
    });

    it("applies uppercase tracking for badge text", () => {
      render(<StarLightHero />);
      const badgeText = screen.getByText("Power. Governed.");
      const badge = badgeText.closest("span");
      expect(badge).toHaveClass("tracking-widest");
    });
  });

  describe("call-to-action buttons", () => {
    it('renders "Get Started" button', () => {
      render(<StarLightHero />);
      const getStartedButton = screen.getByRole("button", {
        name: /Get Started/i,
      });
      expect(getStartedButton).toBeInTheDocument();
    });

    it('renders "See How It Works" button', () => {
      render(<StarLightHero />);
      const howItWorksButton = screen.getByRole("button", {
        name: /See How It Works/i,
      });
      expect(howItWorksButton).toBeInTheDocument();
    });

    it("renders arrow icon in Get Started button", () => {
      render(<StarLightHero />);
      expect(screen.getByTestId("arrow-right-icon")).toBeInTheDocument();
    });

    it("applies lg size to buttons", () => {
      render(<StarLightHero />);
      const getStartedButton = screen.getByRole("button", {
        name: /Get Started/i,
      });
      expect(getStartedButton).toHaveAttribute("data-size", "lg");
    });

    it("applies outline variant to secondary button", () => {
      render(<StarLightHero />);
      const howItWorksButton = screen.getByRole("button", {
        name: /See How It Works/i,
      });
      expect(howItWorksButton).toHaveAttribute("data-variant", "outline");
    });

    it("takes button height from the lg size, not an override", () => {
      render(<StarLightHero />);
      const getStartedButton = screen.getByRole("button", {
        name: /Get Started/i,
      });
      expect(getStartedButton).toHaveAttribute("data-size", "lg");
      expect(getStartedButton.className).not.toMatch(/(^|\s)h-\d/);
      expect(getStartedButton.className).not.toMatch(/rounded-full|bg-foreground|shadow-/);
    });

    it("buttons are responsive - stack on mobile, row on desktop", () => {
      render(<StarLightHero />);
      const getStartedButton = screen.getByRole("button", {
        name: /Get Started/i,
      });
      const buttonContainer = getStartedButton.closest("div");
      expect(buttonContainer).toHaveClass("flex-col");
      expect(buttonContainer).toHaveClass("sm:flex-row");
    });
  });

  describe("link navigation", () => {
    it("wraps Get Started button in link to /auth/signup", () => {
      render(<StarLightHero />);
      const link = screen.getByRole("link");
      expect(link).toHaveAttribute("href", "/auth/signup");
    });

    it("Get Started link contains the button", () => {
      render(<StarLightHero />);
      const link = screen.getByRole("link");
      expect(link).toContainElement(
        screen.getByRole("button", { name: /Get Started/i }),
      );
    });
  });

  describe("See How It Works scroll behavior", () => {
    it('calls scrollIntoView when "See How It Works" is clicked', async () => {
      const mockScrollIntoView = vi.fn();
      const mockElement = { scrollIntoView: mockScrollIntoView };
      vi.spyOn(document, "getElementById").mockReturnValue(
        mockElement as unknown as HTMLElement,
      );

      const user = userEvent.setup();
      render(<StarLightHero />);

      const howItWorksButton = screen.getByRole("button", {
        name: /See How It Works/i,
      });
      await user.click(howItWorksButton);

      expect(document.getElementById).toHaveBeenCalledWith("how-it-works");
      expect(mockScrollIntoView).toHaveBeenCalledWith({ behavior: "smooth" });
    });

    it("handles missing how-it-works element gracefully", async () => {
      vi.spyOn(document, "getElementById").mockReturnValue(null);

      const user = userEvent.setup();
      render(<StarLightHero />);

      const howItWorksButton = screen.getByRole("button", {
        name: /See How It Works/i,
      });

      // Should not throw
      await expect(user.click(howItWorksButton)).resolves.not.toThrow();
    });
  });

  describe("visual demo section", () => {
    it("renders the visual demo container", () => {
      render(<StarLightHero />);
      // The glass container has specific styling
      const demoContainer = document.querySelector(".rounded-2xl.border");
      expect(demoContainer).toBeInTheDocument();
    });

    it("renders all 11 platform icons", () => {
      render(<StarLightHero />);
      expect(screen.getByTestId("gmail-icon")).toBeInTheDocument();
      expect(screen.getByTestId("slack-icon")).toBeInTheDocument();
      expect(screen.getByTestId("discord-icon")).toBeInTheDocument();
      expect(screen.getByTestId("whatsapp-icon")).toBeInTheDocument();
      expect(screen.getByTestId("imessage-icon")).toBeInTheDocument();
      expect(screen.getByTestId("outlook-icon")).toBeInTheDocument();
      expect(screen.getByTestId("signal-icon")).toBeInTheDocument();
      expect(screen.getByTestId("teams-icon")).toBeInTheDocument();
      expect(screen.getByTestId("linkedin-icon")).toBeInTheDocument();
      expect(screen.getByTestId("google-messages-icon")).toBeInTheDocument();
      expect(screen.getByTestId("google-voice-icon")).toBeInTheDocument();
    });

    it('renders "15+ Platforms" label', () => {
      render(<StarLightHero />);
      expect(screen.getByText("15+ Platforms")).toBeInTheDocument();
    });

    it('renders "Your Rules" label', () => {
      render(<StarLightHero />);
      expect(screen.getByText("Your Rules")).toBeInTheDocument();
    });

    it("renders processor graphic in center", () => {
      render(<StarLightHero />);
      expect(document.querySelector('svg[viewBox="0 0 48 48"]')).toBeInTheDocument();
    });

    it("processor graphic sits in a gradient circle", () => {
      render(<StarLightHero />);
      const circle = document
        .querySelector('svg[viewBox="0 0 48 48"]')
        ?.closest(".rounded-full");
      expect(circle).toHaveClass("bg-gradient-to-br");
    });

    it("renders three order items on right side", () => {
      render(<StarLightHero />);
      // Each order item has a teal indicator dot
      const indicatorDots = document.querySelectorAll(
        ".p-3.rounded-xl.bg-muted\\/50",
      );
      expect(indicatorDots.length).toBe(3);
    });

    it("demo container has responsive aspect ratio", () => {
      render(<StarLightHero />);
      const demoContainer = document.querySelector(".md\\:aspect-\\[21\\/9\\]");
      expect(demoContainer).toBeInTheDocument();
      expect(demoContainer?.firstElementChild?.nextElementSibling).toHaveClass(
        "flex-col",
        "md:flex-row",
      );
    });
  });

  describe("background effects", () => {
    it("renders background with radial gradient", () => {
      render(<StarLightHero />);
      // The radial gradient class is complex, search by class pattern
      const bgElement = document.querySelector('[class*="radial-gradient"]');
      expect(bgElement).toBeInTheDocument();
    });

    it("renders glow effects", () => {
      render(<StarLightHero />);
      const orb1 = document.querySelector(".blur-xl.rounded-3xl");
      const orb2 = document.querySelector(".blur-xl.rounded-full");
      expect(orb1).toBeInTheDocument();
      expect(orb2).toBeInTheDocument();
    });

    it("renders grid pattern overlay", () => {
      render(<StarLightHero />);
      const gridOverlay = document.querySelector('[class*="bg-\\[linear-gradient"]');
      expect(gridOverlay).toBeInTheDocument();
    });
  });

  describe("responsive layout", () => {
    it("applies padding for different screen sizes", () => {
      render(<StarLightHero />);
      const contentContainer = document.querySelector(
        ".px-4.sm\\:px-6.lg\\:px-8",
      );
      expect(contentContainer).toBeInTheDocument();
    });

    it("has max-width container for content", () => {
      render(<StarLightHero />);
      const maxWidthContainer = document.querySelector(".max-w-7xl");
      expect(maxWidthContainer).toBeInTheDocument();
    });

    it("centers content with mx-auto", () => {
      render(<StarLightHero />);
      const centeredContainer = document.querySelector(".mx-auto");
      expect(centeredContainer).toBeInTheDocument();
    });

    it("applies flex-col for vertical stacking of main content", () => {
      render(<StarLightHero />);
      const flexColContainer = document.querySelector(
        ".flex-col.items-center.text-center",
      );
      expect(flexColContainer).toBeInTheDocument();
    });

    it("buttons have full width on mobile", () => {
      render(<StarLightHero />);
      const getStartedButton = screen.getByRole("button", {
        name: /Get Started/i,
      });
      expect(getStartedButton).toHaveClass("w-full");
      expect(getStartedButton).toHaveClass("sm:w-auto");
    });
  });

  describe("accessibility", () => {
    it("has proper heading hierarchy with h1", () => {
      render(<StarLightHero />);
      const headings = screen.getAllByRole("heading");
      const h1Count = headings.filter((h) => h.tagName === "H1").length;
      expect(h1Count).toBe(1);
    });

    it("buttons are focusable", async () => {
      const user = userEvent.setup();
      render(<StarLightHero />);

      // Verify buttons exist
      expect(
        screen.getByRole("button", { name: /Get Started/i }),
      ).toBeInTheDocument();

      await user.tab();
      await user.tab(); // Tab through the link to the button

      // Check that buttons can receive focus
      expect(document.activeElement?.tagName).toBe("BUTTON");
    });

    it("link has accessible name from button content", () => {
      render(<StarLightHero />);
      const link = screen.getByRole("link");
      expect(link).toHaveAccessibleName(/Get Started/i);
    });

    it("decorative icons have aria-hidden", () => {
      render(<StarLightHero />);
      const sparklesIcon = screen.getByTestId("sparkles-icon");
      expect(sparklesIcon).toHaveAttribute("aria-hidden", "true");

    });

    it("section has implicit region role", () => {
      render(<StarLightHero />);
      const section = document.querySelector("section");
      expect(section).toBeInTheDocument();
    });

    it("maintains readable color contrast with dark mode support", () => {
      render(<StarLightHero />);
      const headline = screen.getByRole("heading", { level: 1 });
      expect(headline.closest("section")).toHaveClass("text-foreground");
      expect(headline.closest("section")).toHaveClass("bg-background");
    });
  });

  describe("dark mode support", () => {
    it("has dark mode background classes", () => {
      render(<StarLightHero />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("bg-background");
    });

    it("has dark mode text classes", () => {
      render(<StarLightHero />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("text-foreground");
    });

    it("badge has dark mode styling", () => {
      render(<StarLightHero />);
      const badgeText = screen.getByText("Power. Governed.");
      expect(badgeText).toHaveClass("text-brand-600");
      expect(badgeText).toHaveClass("dark:text-brand-300/90");
    });

    it("subheadline has dark mode styling", () => {
      render(<StarLightHero />);
      const subheadline = screen.getByText(
        /15\+ platforms\. One inbox\. AI with safety rails\./,
      );
      expect(subheadline).toHaveClass("text-muted-foreground");
    });
  });

  describe("animation effects", () => {
    it("applies shimmer animation to gradient text", () => {
      render(<StarLightHero />);
      const gradientText = screen.getByText(/Under your rules\./);
      expect(gradientText).toHaveClass("animate-shimmer");
    });

    it("has glow behind the demo container", () => {
      render(<StarLightHero />);
      const pulseOrb = document.querySelector(".blur-xl.bg-gradient-to-b");
      expect(pulseOrb).toBeInTheDocument();
    });

    it("has glow behind the processor graphic", () => {
      render(<StarLightHero />);
      const floatOrb = document.querySelector(".blur-xl.bg-brand-500\\/10");
      expect(floatOrb).toBeInTheDocument();
    });

    it("floating platform icons are absolutely positioned", () => {
      render(<StarLightHero />);
      const floating = document.querySelector(".absolute.p-1\\.5");
      expect(floating).toBeInTheDocument();
    });
  });

  describe("glass morphism effects", () => {
    it("applies backdrop-blur to demo container", () => {
      render(<StarLightHero />);
      const glassContainer = document.querySelector(".backdrop-blur-xl");
      expect(glassContainer).toBeInTheDocument();
    });

    it("applies semi-transparent background", () => {
      render(<StarLightHero />);
      const glassContainer = document.querySelector(".backdrop-blur-xl.bg-card\\/70");
      expect(glassContainer).toBeInTheDocument();
    });

    it("applies shadow to demo container", () => {
      render(<StarLightHero />);
      const shadowContainer = document.querySelector(".shadow-2xl");
      expect(shadowContainer).toBeInTheDocument();
    });
  });

  describe("platform icon positioning", () => {
    it("positions platform icons absolutely within container", () => {
      render(<StarLightHero />);
      const iconContainers = document.querySelectorAll(".absolute.p-1\\.5");
      expect(iconContainers.length).toBeGreaterThan(0);
    });

    it("icon containers have border and shadow styling", () => {
      render(<StarLightHero />);
      const iconContainer = document.querySelector(
        ".absolute.p-1\\.5.rounded-xl.bg-muted\\/80",
      );
      expect(iconContainer).toBeInTheDocument();
      expect(iconContainer).toHaveClass("shadow-lg");
      expect(iconContainer).toHaveClass("border");
    });
  });

  describe("text selection", () => {
    it("applies custom selection color", () => {
      render(<StarLightHero />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("selection:bg-brand-500/30");
    });
  });

  describe("edge cases", () => {
    it("handles multiple renders without issues", () => {
      const { rerender } = render(<StarLightHero />);
      rerender(<StarLightHero />);
      rerender(<StarLightHero />);

      expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    });

    it("cleanup happens correctly on unmount", () => {
      const { unmount } = render(<StarLightHero />);
      unmount();

      expect(
        screen.queryByRole("heading", { level: 1 }),
      ).not.toBeInTheDocument();
    });
  });
});
