import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StarLightTrust } from "../trust-section";

// Mock framer-motion to avoid animation issues in tests
vi.mock("framer-motion", () => ({
  motion: {
    div: ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
      <div {...props}>{children}</div>
    ),
    p: ({ children, ...props }: React.HTMLAttributes<HTMLParagraphElement>) => (
      <p {...props}>{children}</p>
    ),
    h2: ({ children, ...props }: React.HTMLAttributes<HTMLHeadingElement>) => (
      <h2 {...props}>{children}</h2>
    ),
    button: ({
      children,
      ...props
    }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
      <button {...props}>{children}</button>
    ),
  },
  AnimatePresence: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

// Mock cute icons
vi.mock("@/components/icons/cute-icons", () => ({
  CuteCheckCircleIcon: ({ className }: { className?: string }) => (
    <svg
      data-testid="check-circle-icon"
      className={className}
      aria-hidden="true"
    />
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
  SlackIcon: ({ size }: { size?: number }) => (
    <svg
      data-testid="slack-icon"
      width={size}
      height={size}
      aria-label="Slack"
    />
  ),
  GmailIcon: ({ size }: { size?: number }) => (
    <svg
      data-testid="gmail-icon"
      width={size}
      height={size}
      aria-label="Gmail"
    />
  ),
  DiscordIcon: ({ size }: { size?: number }) => (
    <svg
      data-testid="discord-icon"
      width={size}
      height={size}
      aria-label="Discord"
    />
  ),
  WhatsAppIcon: ({ size }: { size?: number }) => (
    <svg
      data-testid="whatsapp-icon"
      width={size}
      height={size}
      aria-label="WhatsApp"
    />
  ),
  IMessageIcon: ({ size }: { size?: number }) => (
    <svg
      data-testid="imessage-icon"
      width={size}
      height={size}
      aria-label="iMessage"
    />
  ),
  SignalIcon: ({ size }: { size?: number }) => (
    <svg
      data-testid="signal-icon"
      width={size}
      height={size}
      aria-label="Signal"
    />
  ),
  OutlookIcon: ({ size }: { size?: number }) => (
    <svg
      data-testid="outlook-icon"
      width={size}
      height={size}
      aria-label="Outlook"
    />
  ),
  TeamsIcon: ({ size }: { size?: number }) => (
    <svg
      data-testid="teams-icon"
      width={size}
      height={size}
      aria-label="Teams"
    />
  ),
  GoogleMessagesIcon: ({ size }: { size?: number }) => (
    <svg
      data-testid="google-messages-icon"
      width={size}
      height={size}
      aria-label="Google Messages"
    />
  ),
  LinkedInIcon: ({ size }: { size?: number }) => (
    <svg
      data-testid="linkedin-icon"
      width={size}
      height={size}
      aria-label="LinkedIn"
    />
  ),
  GoogleCalendarIcon: ({ size }: { size?: number }) => (
    <svg
      data-testid="google-calendar-icon"
      width={size}
      height={size}
      aria-label="Google Calendar"
    />
  ),
}));

// Mock pricing icons
vi.mock("@/components/icons/pricing-icons", () => ({
  CuteEyeIcon: ({ size, animated }: { size?: number; animated?: boolean }) => (
    <svg
      data-testid="eye-icon"
      width={size}
      height={size}
      data-animated={animated}
      aria-label="Manual mode"
    />
  ),
  CuteSuggestIcon: ({
    size,
    animated,
  }: {
    size?: number;
    animated?: boolean;
  }) => (
    <svg
      data-testid="suggest-icon"
      width={size}
      height={size}
      data-animated={animated}
      aria-label="Semi-Auto mode"
    />
  ),
  CuteDelegateIcon: ({
    size,
    animated,
  }: {
    size?: number;
    animated?: boolean;
  }) => (
    <svg
      data-testid="delegate-icon"
      width={size}
      height={size}
      data-animated={animated}
      aria-label="Full-Auto mode"
    />
  ),
}));

// Mock WaitlistModal
const mockOnClose = vi.fn();
vi.mock("../waitlist-modal", () => ({
  WaitlistModal: ({
    isOpen,
    onClose,
    source,
  }: {
    isOpen: boolean;
    onClose: () => void;
    source?: string;
  }) => {
    // Store onClose for testing
    mockOnClose.mockImplementation(onClose);
    return isOpen ? (
      <div data-testid="waitlist-modal" data-source={source}>
        <button onClick={onClose} data-testid="modal-close">
          Close
        </button>
      </div>
    ) : null;
  },
}));

// Mock Button component
vi.mock("@/components/ui/button", () => ({
  Button: ({
    children,
    className,
    size,
    onClick,
    ...props
  }: {
    children: React.ReactNode;
    className?: string;
    size?: string;
    onClick?: () => void;
    [key: string]: unknown;
  }) => (
    <button className={className} data-size={size} onClick={onClick} {...props}>
      {children}
    </button>
  ),
}));

describe("StarLightTrust", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("rendering", () => {
    it("renders without crashing", () => {
      render(<StarLightTrust />);
      const section = document.querySelector("section");
      expect(section).toBeInTheDocument();
    });

    it("renders as a section element with correct id", () => {
      render(<StarLightTrust />);
      const section = document.querySelector("section#control-spectrum");
      expect(section).toBeInTheDocument();
    });

    it("renders with vertical padding", () => {
      render(<StarLightTrust />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("py-24");
    });

    it("renders with horizontal padding", () => {
      render(<StarLightTrust />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("px-4");
    });

    it("renders with scroll margin for navigation", () => {
      render(<StarLightTrust />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("scroll-mt-16");
    });

    it("renders with proper background colors", () => {
      render(<StarLightTrust />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("bg-background");
    });

    it("renders with proper text colors", () => {
      render(<StarLightTrust />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("text-foreground");
    });

    it("renders with transition for color changes", () => {
      render(<StarLightTrust />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("transition-colors");
      expect(section).toHaveClass("duration-300");
    });
  });

  describe("headline", () => {
    it("renders the main headline", () => {
      render(<StarLightTrust />);
      const headline = screen.getByRole("heading", { level: 2 });
      expect(headline).toBeInTheDocument();
    });

    it('displays "You control the spectrum." text', () => {
      render(<StarLightTrust />);
      expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(
        "You control the spectrum.",
      );
    });

    it("applies correct font size classes for responsive design", () => {
      render(<StarLightTrust />);
      const headline = screen.getByRole("heading", { level: 2 });
      expect(headline).toHaveClass("text-4xl");
      expect(headline).toHaveClass("md:text-6xl");
    });

    it("applies bold font weight to headline", () => {
      render(<StarLightTrust />);
      const headline = screen.getByRole("heading", { level: 2 });
      expect(headline).toHaveClass("font-bold");
    });

    it("headline container has centered text", () => {
      render(<StarLightTrust />);
      const headlineContainer = screen.getByRole("heading", {
        level: 2,
      }).parentElement;
      expect(headlineContainer).toHaveClass("text-center");
    });

    it("headline container has max width constraint", () => {
      render(<StarLightTrust />);
      const headlineContainer = screen.getByRole("heading", {
        level: 2,
      }).parentElement;
      expect(headlineContainer).toHaveClass("max-w-4xl");
    });
  });

  describe("control levels / interactive slider", () => {
    it("renders three control level buttons", () => {
      render(<StarLightTrust />);
      const buttons = screen
        .getAllByRole("button")
        .filter(
          (btn) =>
            btn.textContent?.includes("Manual") ||
            btn.textContent?.includes("Semi-Auto") ||
            btn.textContent?.includes("Full-Auto"),
        );
      expect(buttons).toHaveLength(3);
    });

    it("renders Manual control level", () => {
      render(<StarLightTrust />);
      expect(screen.getByText("Manual")).toBeInTheDocument();
    });

    it("renders Semi-Auto control level", () => {
      render(<StarLightTrust />);
      expect(screen.getByText("Semi-Auto")).toBeInTheDocument();
    });

    it("renders Full-Auto control level", () => {
      render(<StarLightTrust />);
      expect(screen.getByText("Full-Auto")).toBeInTheDocument();
    });

    it("renders Manual description", () => {
      render(<StarLightTrust />);
      expect(screen.getByText("/ai commands only")).toBeInTheDocument();
    });

    it("renders Semi-Auto description", () => {
      render(<StarLightTrust />);
      expect(screen.getByText("Approval gates")).toBeInTheDocument();
    });

    it("renders Full-Auto description", () => {
      render(<StarLightTrust />);
      expect(screen.getByText("Confidence thresholds")).toBeInTheDocument();
    });

    it("renders eye icon for Manual level", () => {
      render(<StarLightTrust />);
      expect(screen.getByTestId("eye-icon")).toBeInTheDocument();
    });

    it("renders suggest icon for Semi-Auto level", () => {
      render(<StarLightTrust />);
      expect(screen.getByTestId("suggest-icon")).toBeInTheDocument();
    });

    it("renders delegate icon for Full-Auto level", () => {
      render(<StarLightTrust />);
      expect(screen.getByTestId("delegate-icon")).toBeInTheDocument();
    });

    it("Semi-Auto is selected by default (index 1)", () => {
      render(<StarLightTrust />);
      // Check that Semi-Auto icon has animated prop true
      const suggestIcon = screen.getByTestId("suggest-icon");
      expect(suggestIcon).toHaveAttribute("data-animated", "true");
    });

    it("Manual icon is not animated by default", () => {
      render(<StarLightTrust />);
      const eyeIcon = screen.getByTestId("eye-icon");
      expect(eyeIcon).toHaveAttribute("data-animated", "false");
    });

    it("Full-Auto icon is not animated by default", () => {
      render(<StarLightTrust />);
      const delegateIcon = screen.getByTestId("delegate-icon");
      expect(delegateIcon).toHaveAttribute("data-animated", "false");
    });

    it("shows check mark for active level", () => {
      render(<StarLightTrust />);
      // Semi-Auto is active by default, should show check icon
      expect(screen.getByTestId("check-circle-icon")).toBeInTheDocument();
    });
  });

  describe("control level interactions", () => {
    it("clicking Manual level selects it", async () => {
      const user = userEvent.setup();
      render(<StarLightTrust />);

      const manualButton = screen.getByText("Manual").closest("button");
      expect(manualButton).toBeInTheDocument();

      await user.click(manualButton!);

      // Manual icon should now be animated
      const eyeIcon = screen.getByTestId("eye-icon");
      expect(eyeIcon).toHaveAttribute("data-animated", "true");
    });

    it("clicking Full-Auto level selects it", async () => {
      const user = userEvent.setup();
      render(<StarLightTrust />);

      const fullAutoButton = screen.getByText("Full-Auto").closest("button");
      expect(fullAutoButton).toBeInTheDocument();

      await user.click(fullAutoButton!);

      // Full-Auto icon should now be animated
      const delegateIcon = screen.getByTestId("delegate-icon");
      expect(delegateIcon).toHaveAttribute("data-animated", "true");
    });

    it("selecting Manual shows correct preview text", async () => {
      const user = userEvent.setup();
      render(<StarLightTrust />);

      const manualButton = screen.getByText("Manual").closest("button");
      await user.click(manualButton!);

      expect(
        screen.getByText(/\/ai draft a reply to Sarah's message/),
      ).toBeInTheDocument();
    });

    it("Semi-Auto shows approval preview text by default", () => {
      render(<StarLightTrust />);
      expect(
        screen.getByText(/AI proposal:.*\[Approve\].*\[Edit\].*\[Reject\]/),
      ).toBeInTheDocument();
    });

    it("selecting Full-Auto shows auto-sent preview text", async () => {
      const user = userEvent.setup();
      render(<StarLightTrust />);

      const fullAutoButton = screen.getByText("Full-Auto").closest("button");
      await user.click(fullAutoButton!);

      expect(screen.getByText(/Auto-sent.*92% confidence/)).toBeInTheDocument();
    });
  });

  describe("preview box", () => {
    it("renders preview box container", () => {
      render(<StarLightTrust />);
      const previewBox = document.querySelector(".min-h-\\[100px\\]");
      expect(previewBox).toBeInTheDocument();
    });

    it("preview box has rounded corners", () => {
      render(<StarLightTrust />);
      const previewBox = document.querySelector(
        ".rounded-2xl.bg-muted\\/20.dark\\:bg-white\\/\\[0\\.02\\]",
      );
      expect(previewBox).toBeInTheDocument();
    });

    it("preview box has border", () => {
      render(<StarLightTrust />);
      const previewBox = document.querySelector(".mt-6.border.border-border\\/50");
      expect(previewBox).toBeInTheDocument();
    });

    it("preview box has muted surface in light mode", () => {
      render(<StarLightTrust />);
      const previewBox = document.querySelector(".mt-6.bg-muted\\/20");
      expect(previewBox).toBeInTheDocument();
    });
  });

  describe("CTA button", () => {
    it('renders "Join Desktop Waitlist" button', () => {
      render(<StarLightTrust />);
      const ctaButton = screen.getByRole("button", {
        name: /Join Desktop Waitlist/i,
      });
      expect(ctaButton).toBeInTheDocument();
    });

    it("CTA button has lg size", () => {
      render(<StarLightTrust />);
      const ctaButton = screen.getByRole("button", {
        name: /Join Desktop Waitlist/i,
      });
      expect(ctaButton).toHaveAttribute("data-size", "lg");
    });

    it("CTA button has arrow icon", () => {
      render(<StarLightTrust />);
      expect(screen.getByTestId("arrow-right-icon")).toBeInTheDocument();
    });

    it("clicking CTA button opens waitlist modal", async () => {
      const user = userEvent.setup();
      render(<StarLightTrust />);

      const ctaButton = screen.getByRole("button", {
        name: /Join Desktop Waitlist/i,
      });
      await user.click(ctaButton);

      expect(screen.getByTestId("waitlist-modal")).toBeInTheDocument();
    });

    it("waitlist modal has correct source", async () => {
      const user = userEvent.setup();
      render(<StarLightTrust />);

      const ctaButton = screen.getByRole("button", {
        name: /Join Desktop Waitlist/i,
      });
      await user.click(ctaButton);

      const modal = screen.getByTestId("waitlist-modal");
      expect(modal).toHaveAttribute("data-source", "trust_section");
    });

    it("closing modal hides it", async () => {
      const user = userEvent.setup();
      render(<StarLightTrust />);

      const ctaButton = screen.getByRole("button", {
        name: /Join Desktop Waitlist/i,
      });
      await user.click(ctaButton);

      expect(screen.getByTestId("waitlist-modal")).toBeInTheDocument();

      const closeButton = screen.getByTestId("modal-close");
      await user.click(closeButton);

      expect(screen.queryByTestId("waitlist-modal")).not.toBeInTheDocument();
    });
  });

  describe("platform icons / social proof", () => {
    it("renders all 11 platform icons", () => {
      render(<StarLightTrust />);
      expect(screen.getByTestId("slack-icon")).toBeInTheDocument();
      expect(screen.getByTestId("gmail-icon")).toBeInTheDocument();
      expect(screen.getByTestId("discord-icon")).toBeInTheDocument();
      expect(screen.getByTestId("whatsapp-icon")).toBeInTheDocument();
      expect(screen.getByTestId("imessage-icon")).toBeInTheDocument();
      expect(screen.getByTestId("signal-icon")).toBeInTheDocument();
      expect(screen.getByTestId("outlook-icon")).toBeInTheDocument();
      expect(screen.getByTestId("teams-icon")).toBeInTheDocument();
      expect(screen.getByTestId("google-messages-icon")).toBeInTheDocument();
      expect(screen.getByTestId("linkedin-icon")).toBeInTheDocument();
      expect(screen.getByTestId("google-calendar-icon")).toBeInTheDocument();
    });

    it("icons have proper size (20)", () => {
      render(<StarLightTrust />);
      const slackIcon = screen.getByTestId("slack-icon");
      expect(slackIcon).toHaveAttribute("width", "20");
      expect(slackIcon).toHaveAttribute("height", "20");
    });

    it("icons container has opacity for subtle appearance", () => {
      render(<StarLightTrust />);
      const iconContainer = document.querySelector(".flex-wrap.mb-8 > .opacity-30");
      expect(iconContainer).toBeInTheDocument();
    });

    it("icons container uses flexbox for layout", () => {
      render(<StarLightTrust />);
      const iconContainer = screen
        .getByTestId("slack-icon")
        .closest(".opacity-30")?.parentElement;
      expect(iconContainer).toHaveClass("flex");
      expect(iconContainer).toHaveClass("flex-wrap");
      expect(iconContainer).toHaveClass("justify-center");
    });

    it("icons have gap between them", () => {
      render(<StarLightTrust />);
      const iconContainer = screen
        .getByTestId("slack-icon")
        .closest(".opacity-30")?.parentElement;
      expect(iconContainer).toHaveClass("gap-5");
    });
  });

  describe("social proof text", () => {
    it('renders "15+ platforms" text', () => {
      render(<StarLightTrust />);
      expect(screen.getByText(/15\+ platforms/)).toBeInTheDocument();
    });

    it('renders "5 safety layers" text', () => {
      render(<StarLightTrust />);
      expect(screen.getByText(/5 safety layers/)).toBeInTheDocument();
    });

    it('renders "Free to start" text', () => {
      render(<StarLightTrust />);
      expect(screen.getByText(/Free to start/)).toBeInTheDocument();
    });

    it("social proof text has muted color", () => {
      render(<StarLightTrust />);
      const proofText = screen.getByText(
        /15\+ platforms.*5 safety layers.*Free to start/,
      );
      expect(proofText).toHaveClass("text-muted-foreground");
    });

    it("social proof text uses the page font", () => {
      render(<StarLightTrust />);
      const proofText = screen.getByText(
        /15\+ platforms.*5 safety layers.*Free to start/,
      );
      expect(proofText.className).not.toMatch(/font-mono|tracking-/);
    });

    it("social proof text is small", () => {
      render(<StarLightTrust />);
      const proofText = screen.getByText(
        /15\+ platforms.*5 safety layers.*Free to start/,
      );
      expect(proofText).toHaveClass("text-xs");
    });
  });

  describe("responsive layout", () => {
    it("slider track uses grid layout", () => {
      render(<StarLightTrust />);
      const grid = document.querySelector(".grid.grid-cols-1.md\\:grid-cols-3");
      expect(grid).toBeInTheDocument();
    });

    it("slider track has gap between items", () => {
      render(<StarLightTrust />);
      const grid = document.querySelector(".grid.gap-3");
      expect(grid).toBeInTheDocument();
    });

    it("slider container has max width", () => {
      render(<StarLightTrust />);
      const container = document.querySelector(".max-w-5xl.mx-auto");
      expect(container).toBeInTheDocument();
    });

    it("footer area has max width", () => {
      render(<StarLightTrust />);
      const footer = document.querySelector(".max-w-4xl.mx-auto.text-center");
      expect(footer).toBeInTheDocument();
    });

    it("control level cards have responsive padding", () => {
      render(<StarLightTrust />);
      const sliderContainer = document.querySelector(".p-3.md\\:p-4");
      expect(sliderContainer).toBeInTheDocument();
    });

    it("preview box has responsive padding", () => {
      render(<StarLightTrust />);
      const previewBox = document.querySelector(".p-6.md\\:p-8");
      expect(previewBox).toBeInTheDocument();
    });
  });

  describe("accessibility", () => {
    it("has proper heading hierarchy with h2", () => {
      render(<StarLightTrust />);
      const h2 = screen.getByRole("heading", { level: 2 });
      expect(h2).toBeInTheDocument();
    });

    it("control level buttons are focusable", async () => {
      const user = userEvent.setup();
      render(<StarLightTrust />);

      await user.tab();

      // First tab should focus on a button
      expect(document.activeElement?.tagName).toBe("BUTTON");
    });

    it("control level buttons can be activated via keyboard", async () => {
      const user = userEvent.setup();
      render(<StarLightTrust />);

      const manualButton = screen.getByText("Manual").closest("button");
      manualButton?.focus();

      await user.keyboard("{Enter}");

      const eyeIcon = screen.getByTestId("eye-icon");
      expect(eyeIcon).toHaveAttribute("data-animated", "true");
    });

    it("section is a landmark", () => {
      render(<StarLightTrust />);
      const section = document.querySelector("section");
      expect(section).toBeInTheDocument();
    });

    it("platform icons have aria-label for screen readers", () => {
      render(<StarLightTrust />);
      const slackIcon = screen.getByTestId("slack-icon");
      expect(slackIcon).toHaveAttribute("aria-label", "Slack");
    });

    it("control icons have aria-label for screen readers", () => {
      render(<StarLightTrust />);
      const eyeIcon = screen.getByTestId("eye-icon");
      expect(eyeIcon).toHaveAttribute("aria-label", "Manual mode");
    });

    it("CTA button is accessible by name", () => {
      render(<StarLightTrust />);
      const ctaButton = screen.getByRole("button", {
        name: /Join Desktop Waitlist/i,
      });
      expect(ctaButton).toBeInTheDocument();
    });
  });

  describe("dark mode support", () => {
    it("section has dark mode background class", () => {
      render(<StarLightTrust />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("bg-background");
    });

    it("section has dark mode text class", () => {
      render(<StarLightTrust />);
      const section = document.querySelector("section");
      expect(section).toHaveClass("text-foreground");
    });

    it("headline has dark mode text class", () => {
      render(<StarLightTrust />);
      const headline = screen.getByRole("heading", { level: 2 });
      expect(headline.querySelector("span")).toHaveClass("dark:from-brand-400");
    });

    it("slider container has dark mode background", () => {
      render(<StarLightTrust />);
      const container = document.querySelector(".rounded-2xl.dark\\:bg-white\\/\\[0\\.02\\].p-3");
      expect(container).toBeInTheDocument();
    });

    it("preview box has dark mode background", () => {
      render(<StarLightTrust />);
      const previewBox = document.querySelector(
        ".mt-6.dark\\:bg-white\\/\\[0\\.02\\]",
      );
      expect(previewBox).toBeInTheDocument();
    });

    it("slider container has dark mode border", () => {
      render(<StarLightTrust />);
      const container = document.querySelector(".dark\\:border-white\\/\\[0\\.06\\]");
      expect(container).toBeInTheDocument();
    });
  });

  describe("visual styling", () => {
    it("slider container has rounded corners", () => {
      render(<StarLightTrust />);
      const container = document.querySelector(".rounded-2xl.p-3");
      expect(container).toBeInTheDocument();
    });

    it("slider container has card background", () => {
      render(<StarLightTrust />);
      const container = document.querySelector(".bg-card\\/80");
      expect(container).toBeInTheDocument();
    });

    it("slider container has subtle border", () => {
      render(<StarLightTrust />);
      const container = document.querySelector(".p-3.border-border\\/50");
      expect(container).toBeInTheDocument();
    });

    it("control level buttons have rounded corners", () => {
      render(<StarLightTrust />);
      const button = screen.getByText("Manual").closest("button");
      expect(button).toHaveClass("rounded-xl");
    });

    it("control level buttons have transition effects", () => {
      render(<StarLightTrust />);
      const button = screen.getByText("Manual").closest("button");
      expect(button).toHaveClass("transition-all");
      expect(button).toHaveClass("duration-300");
    });

    it("control level icons have rounded background", () => {
      render(<StarLightTrust />);
      const iconContainer = screen
        .getByTestId("eye-icon")
        .closest(".rounded-xl");
      expect(iconContainer).toBeInTheDocument();
    });

    it("footer has divider line", () => {
      render(<StarLightTrust />);
      const footer = document.querySelector(".h-px.w-24");
      expect(footer).toBeInTheDocument();
    });

    it("CTA button uses the primitive's lg main action look", () => {
      render(<StarLightTrust />);
      const ctaButton = screen.getByRole("button", {
        name: /Join Desktop Waitlist/i,
      });
      expect(ctaButton).toHaveAttribute("data-size", "lg");
      expect(ctaButton.className).not.toMatch(/shadow-\[|rounded-full|bg-foreground|h-14/);
    });
  });

  describe("control level state management", () => {
    it("only one level is active at a time", async () => {
      const user = userEvent.setup();
      render(<StarLightTrust />);

      // Initially Semi-Auto is active
      let checkIcons = screen.getAllByTestId("check-circle-icon");
      expect(checkIcons).toHaveLength(1);

      // Click Manual
      const manualButton = screen.getByText("Manual").closest("button");
      await user.click(manualButton!);

      // Still only one check icon
      checkIcons = screen.getAllByTestId("check-circle-icon");
      expect(checkIcons).toHaveLength(1);
    });

    it("switching levels updates preview immediately", async () => {
      const user = userEvent.setup();
      render(<StarLightTrust />);

      // Default shows Semi-Auto preview
      expect(screen.getByText(/\[Approve\]/)).toBeInTheDocument();

      // Click Manual
      const manualButton = screen.getByText("Manual").closest("button");
      await user.click(manualButton!);

      // Now shows Manual preview
      expect(screen.queryByText(/\[Approve\]/)).not.toBeInTheDocument();
      expect(screen.getByText(/\/ai draft a reply/)).toBeInTheDocument();
    });

    it("clicking same level does not change state", async () => {
      const user = userEvent.setup();
      render(<StarLightTrust />);

      const semiAutoButton = screen.getByText("Semi-Auto").closest("button");
      await user.click(semiAutoButton!);

      // Still shows Semi-Auto preview
      expect(screen.getByText(/\[Approve\]/)).toBeInTheDocument();

      const suggestIcon = screen.getByTestId("suggest-icon");
      expect(suggestIcon).toHaveAttribute("data-animated", "true");
    });
  });

  describe("edge cases", () => {
    it("handles multiple renders without issues", () => {
      const { rerender } = render(<StarLightTrust />);
      rerender(<StarLightTrust />);
      rerender(<StarLightTrust />);

      expect(screen.getByRole("heading", { level: 2 })).toBeInTheDocument();
    });

    it("cleanup happens correctly on unmount", () => {
      const { unmount } = render(<StarLightTrust />);
      unmount();

      expect(
        screen.queryByRole("heading", { level: 2 }),
      ).not.toBeInTheDocument();
    });

    it("modal state is independent across instances", () => {
      const { unmount } = render(<StarLightTrust />);

      // Modal should not be open initially
      expect(screen.queryByTestId("waitlist-modal")).not.toBeInTheDocument();

      unmount();

      // Render again, modal should still not be open
      render(<StarLightTrust />);
      expect(screen.queryByTestId("waitlist-modal")).not.toBeInTheDocument();
    });

    it("control level state resets on remount", () => {
      const { unmount } = render(<StarLightTrust />);

      // Default is Semi-Auto
      const suggestIcon = screen.getByTestId("suggest-icon");
      expect(suggestIcon).toHaveAttribute("data-animated", "true");

      unmount();
      render(<StarLightTrust />);

      // Should be back to default
      const newSuggestIcon = screen.getByTestId("suggest-icon");
      expect(newSuggestIcon).toHaveAttribute("data-animated", "true");
    });
  });

  describe("control level text styling", () => {
    it("control level titles have proper heading styling", () => {
      render(<StarLightTrust />);
      const manualTitle = screen.getByText("Manual");
      expect(manualTitle).toHaveClass("text-lg");
      expect(manualTitle).toHaveClass("font-bold");
    });

    it("control level descriptions have muted styling", () => {
      render(<StarLightTrust />);
      const description = screen.getByText("/ai commands only");
      expect(description).toHaveClass("text-sm");
      expect(description).toHaveClass("text-muted-foreground");
    });

    it("inactive level titles are muted", () => {
      render(<StarLightTrust />);
      // Manual is inactive by default
      const manualTitle = screen.getByText("Manual");
      expect(manualTitle).toHaveClass("text-muted-foreground");
    });

    it("active level title has full color", async () => {
      const user = userEvent.setup();
      render(<StarLightTrust />);

      const manualButton = screen.getByText("Manual").closest("button");
      await user.click(manualButton!);

      const manualTitle = screen.getByText("Manual");
      expect(manualTitle).toHaveClass("text-foreground");
    });
  });

  describe("spacing and margins", () => {
    it("headline section has bottom margin", () => {
      render(<StarLightTrust />);
      const headlineContainer = screen.getByRole("heading", {
        level: 2,
      }).parentElement;
      expect(headlineContainer).toHaveClass("mb-14");
    });

    it("slider section has bottom margin", () => {
      render(<StarLightTrust />);
      const sliderSection = document.querySelector(".max-w-5xl.mx-auto.mb-20");
      expect(sliderSection).toBeInTheDocument();
    });

    it("preview box has top margin", () => {
      render(<StarLightTrust />);
      const previewBox = document.querySelector(".mt-6");
      expect(previewBox).toBeInTheDocument();
    });

    it("CTA button container has bottom margin", () => {
      render(<StarLightTrust />);
      const ctaContainer = screen.getByRole("button", {
        name: /Join Desktop Waitlist/i,
      }).parentElement;
      expect(ctaContainer).toHaveClass("mb-10");
    });

    it("footer divider has bottom margin", () => {
      render(<StarLightTrust />);
      const footer = document.querySelector(".h-px.w-24")?.parentElement;
      expect(footer).toHaveClass("mb-12");
      expect(footer).toBeInTheDocument();
    });
  });
});
