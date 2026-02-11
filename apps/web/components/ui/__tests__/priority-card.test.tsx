import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PriorityCard } from "../priority-card";

// Mock the cute icons
vi.mock("@/components/icons/cute-icons", () => ({
  CuteAlertIcon: ({
    className,
    "aria-hidden": ariaHidden,
  }: {
    className?: string;
    "aria-hidden"?: boolean | "true" | "false";
  }) => (
    <svg
      data-testid="cute-alert-icon"
      className={className}
      aria-hidden={ariaHidden}
    />
  ),
  CuteClockIcon: ({
    className,
    "aria-hidden": ariaHidden,
  }: {
    className?: string;
    "aria-hidden"?: boolean | "true" | "false";
  }) => (
    <svg
      data-testid="cute-clock-icon"
      className={className}
      aria-hidden={ariaHidden}
    />
  ),
  CuteStarIcon: ({
    className,
    "aria-hidden": ariaHidden,
  }: {
    className?: string;
    "aria-hidden"?: boolean | "true" | "false";
  }) => (
    <svg
      data-testid="cute-star-icon"
      className={className}
      aria-hidden={ariaHidden}
    />
  ),
  CuteTrendingUpIcon: ({
    className,
    "aria-hidden": ariaHidden,
  }: {
    className?: string;
    "aria-hidden"?: boolean | "true" | "false";
  }) => (
    <svg
      data-testid="cute-trending-icon"
      className={className}
      aria-hidden={ariaHidden}
    />
  ),
}));

// Mock the avatar component
vi.mock("@/components/ui/avatar", () => ({
  Avatar: ({
    children,
    className,
  }: {
    children: React.ReactNode;
    className?: string;
  }) => (
    <div data-testid="avatar" className={className}>
      {children}
    </div>
  ),
  AvatarImage: ({ src, alt }: { src?: string; alt?: string }) => (
    <img data-testid="avatar-image" src={src} alt={alt} />
  ),
  AvatarFallback: ({ children }: { children: React.ReactNode }) => (
    <span data-testid="avatar-fallback">{children}</span>
  ),
}));

const defaultProps = {
  title: "Test Message Title",
  sender: "John Doe",
  senderAvatar: "https://example.com/avatar.jpg",
  preview: "This is a preview of the message content that might be longer...",
  channel: "gmail" as const,
  priority: "urgent" as const,
  timestamp: "2 hours ago",
};

describe("PriorityCard", () => {
  describe("rendering", () => {
    it("renders with required props", () => {
      render(<PriorityCard {...defaultProps} />);
      expect(screen.getByRole("article")).toBeInTheDocument();
    });

    it("renders as a button element", () => {
      render(<PriorityCard {...defaultProps} />);
      expect(screen.getByRole("article").tagName).toBe("BUTTON");
    });

    it("renders the sender name", () => {
      render(<PriorityCard {...defaultProps} />);
      expect(screen.getByText("John Doe")).toBeInTheDocument();
    });

    it("renders the message title", () => {
      render(<PriorityCard {...defaultProps} />);
      expect(screen.getByText("Test Message Title")).toBeInTheDocument();
    });

    it("renders the message preview", () => {
      render(<PriorityCard {...defaultProps} />);
      expect(screen.getByText(defaultProps.preview)).toBeInTheDocument();
    });

    it("renders the timestamp", () => {
      render(<PriorityCard {...defaultProps} />);
      expect(screen.getByText("2 hours ago")).toBeInTheDocument();
    });

    it("renders the channel name", () => {
      render(<PriorityCard {...defaultProps} />);
      expect(screen.getByText(/gmail/i)).toBeInTheDocument();
    });

    it("renders with custom className", () => {
      render(<PriorityCard {...defaultProps} className="custom-class" />);
      const card = screen.getByRole("article");
      expect(card).toHaveClass("custom-class");
    });

    it("renders avatar with image when senderAvatar is provided", () => {
      render(<PriorityCard {...defaultProps} />);
      const avatarImage = screen.getByTestId("avatar-image");
      expect(avatarImage).toHaveAttribute("src", defaultProps.senderAvatar);
      expect(avatarImage).toHaveAttribute("alt", "John Doe");
    });

    it("renders avatar fallback with first letter of sender", () => {
      render(<PriorityCard {...defaultProps} />);
      const fallback = screen.getByTestId("avatar-fallback");
      expect(fallback).toHaveTextContent("J");
    });

    it("renders without senderAvatar prop", () => {
      const { senderAvatar, ...propsWithoutAvatar } = defaultProps;
      render(<PriorityCard {...propsWithoutAvatar} />);
      expect(screen.getByRole("article")).toBeInTheDocument();
    });

    it("renders the time element with dateTime attribute", () => {
      render(<PriorityCard {...defaultProps} />);
      const timeElement = screen.getByText("2 hours ago");
      expect(timeElement.tagName).toBe("TIME");
      expect(timeElement).toHaveAttribute("dateTime", "2 hours ago");
    });
  });

  describe("priority levels", () => {
    describe("urgent priority", () => {
      it("renders urgent icon", () => {
        render(<PriorityCard {...defaultProps} priority="urgent" />);
        expect(screen.getByTestId("cute-alert-icon")).toBeInTheDocument();
      });

      it("displays urgent label", () => {
        render(<PriorityCard {...defaultProps} priority="urgent" />);
        expect(screen.getByText(/Urgent/)).toBeInTheDocument();
      });

      it("has teal color classes", () => {
        render(<PriorityCard {...defaultProps} priority="urgent" />);
        const card = screen.getByRole("article");
        expect(card).toHaveClass("bg-brand-500/10");
        expect(card).toHaveClass("border-brand-500/20");
      });

      it("has hover border color class", () => {
        render(<PriorityCard {...defaultProps} priority="urgent" />);
        const card = screen.getByRole("article");
        expect(card).toHaveClass("hover:border-brand-500/40");
      });

      it("applies teal icon color", () => {
        render(<PriorityCard {...defaultProps} priority="urgent" />);
        const icon = screen.getByTestId("cute-alert-icon");
        expect(icon).toHaveClass("text-brand-500");
      });
    });

    describe("high priority", () => {
      it("renders clock icon", () => {
        render(<PriorityCard {...defaultProps} priority="high" />);
        expect(screen.getByTestId("cute-clock-icon")).toBeInTheDocument();
      });

      it("displays high priority label", () => {
        render(<PriorityCard {...defaultProps} priority="high" />);
        expect(screen.getByText(/High Priority/)).toBeInTheDocument();
      });

      it("has cyan color classes", () => {
        render(<PriorityCard {...defaultProps} priority="high" />);
        const card = screen.getByRole("article");
        expect(card).toHaveClass("bg-cyan-500/10");
        expect(card).toHaveClass("border-cyan-500/20");
      });

      it("has hover border color class", () => {
        render(<PriorityCard {...defaultProps} priority="high" />);
        const card = screen.getByRole("article");
        expect(card).toHaveClass("hover:border-cyan-500/40");
      });

      it("applies cyan icon color", () => {
        render(<PriorityCard {...defaultProps} priority="high" />);
        const icon = screen.getByTestId("cute-clock-icon");
        expect(icon).toHaveClass("text-cyan-500");
      });
    });

    describe("trending priority", () => {
      it("renders trending icon", () => {
        render(<PriorityCard {...defaultProps} priority="trending" />);
        expect(screen.getByTestId("cute-trending-icon")).toBeInTheDocument();
      });

      it("displays trending label", () => {
        render(<PriorityCard {...defaultProps} priority="trending" />);
        expect(screen.getByText(/Trending/)).toBeInTheDocument();
      });

      it("has emerald color classes", () => {
        render(<PriorityCard {...defaultProps} priority="trending" />);
        const card = screen.getByRole("article");
        expect(card).toHaveClass("bg-emerald-500/10");
        expect(card).toHaveClass("border-emerald-500/20");
      });

      it("has hover border color class", () => {
        render(<PriorityCard {...defaultProps} priority="trending" />);
        const card = screen.getByRole("article");
        expect(card).toHaveClass("hover:border-emerald-500/40");
      });

      it("applies emerald icon color", () => {
        render(<PriorityCard {...defaultProps} priority="trending" />);
        const icon = screen.getByTestId("cute-trending-icon");
        expect(icon).toHaveClass("text-emerald-500");
      });
    });

    describe("starred priority", () => {
      it("renders star icon", () => {
        render(<PriorityCard {...defaultProps} priority="starred" />);
        expect(screen.getByTestId("cute-star-icon")).toBeInTheDocument();
      });

      it("displays starred label", () => {
        render(<PriorityCard {...defaultProps} priority="starred" />);
        expect(screen.getByText(/Starred/)).toBeInTheDocument();
      });

      it("has teal-400 color classes", () => {
        render(<PriorityCard {...defaultProps} priority="starred" />);
        const card = screen.getByRole("article");
        expect(card).toHaveClass("bg-brand-400/10");
        expect(card).toHaveClass("border-brand-400/20");
      });

      it("has hover border color class", () => {
        render(<PriorityCard {...defaultProps} priority="starred" />);
        const card = screen.getByRole("article");
        expect(card).toHaveClass("hover:border-brand-400/40");
      });

      it("applies teal-400 icon color", () => {
        render(<PriorityCard {...defaultProps} priority="starred" />);
        const icon = screen.getByTestId("cute-star-icon");
        expect(icon).toHaveClass("text-brand-400");
      });
    });
  });

  describe("channel types", () => {
    it("renders gmail channel", () => {
      render(<PriorityCard {...defaultProps} channel="gmail" />);
      expect(screen.getByText(/gmail/i)).toBeInTheDocument();
    });

    it("renders slack channel", () => {
      render(<PriorityCard {...defaultProps} channel="slack" />);
      expect(screen.getByText(/slack/i)).toBeInTheDocument();
    });

    it("renders discord channel", () => {
      render(<PriorityCard {...defaultProps} channel="discord" />);
      expect(screen.getByText(/discord/i)).toBeInTheDocument();
    });
  });

  describe("click interactions", () => {
    it("calls onClick handler when clicked", async () => {
      const handleClick = vi.fn();
      const user = userEvent.setup();
      render(<PriorityCard {...defaultProps} onClick={handleClick} />);
      const card = screen.getByRole("article");
      await user.click(card);
      expect(handleClick).toHaveBeenCalledTimes(1);
    });

    it("receives event object in onClick handler", async () => {
      const handleClick = vi.fn();
      const user = userEvent.setup();
      render(<PriorityCard {...defaultProps} onClick={handleClick} />);
      await user.click(screen.getByRole("article"));
      expect(handleClick).toHaveBeenCalledWith(
        expect.objectContaining({
          type: "click",
        }),
      );
    });

    it("handles multiple clicks correctly", async () => {
      const handleClick = vi.fn();
      const user = userEvent.setup();
      render(<PriorityCard {...defaultProps} onClick={handleClick} />);
      const card = screen.getByRole("article");
      await user.click(card);
      await user.click(card);
      await user.click(card);
      expect(handleClick).toHaveBeenCalledTimes(3);
    });

    it("renders without onClick prop", () => {
      render(<PriorityCard {...defaultProps} onClick={undefined} />);
      expect(screen.getByRole("article")).toBeInTheDocument();
    });

    it("does not throw when clicked without onClick handler", async () => {
      const user = userEvent.setup();
      render(<PriorityCard {...defaultProps} onClick={undefined} />);
      const card = screen.getByRole("article");
      await expect(user.click(card)).resolves.not.toThrow();
    });
  });

  describe("keyboard interactions", () => {
    it("is focusable", async () => {
      const user = userEvent.setup();
      render(<PriorityCard {...defaultProps} />);
      await user.tab();
      expect(screen.getByRole("article")).toHaveFocus();
    });

    it("triggers click on Enter key", async () => {
      const handleClick = vi.fn();
      const user = userEvent.setup();
      render(<PriorityCard {...defaultProps} onClick={handleClick} />);
      const card = screen.getByRole("article");
      card.focus();
      await user.keyboard("{Enter}");
      expect(handleClick).toHaveBeenCalledTimes(1);
    });

    it("triggers click on Space key", async () => {
      const handleClick = vi.fn();
      const user = userEvent.setup();
      render(<PriorityCard {...defaultProps} onClick={handleClick} />);
      const card = screen.getByRole("article");
      card.focus();
      await user.keyboard(" ");
      expect(handleClick).toHaveBeenCalledTimes(1);
    });
  });

  describe("accessibility", () => {
    it('has role="article"', () => {
      render(<PriorityCard {...defaultProps} />);
      expect(screen.getByRole("article")).toBeInTheDocument();
    });

    it("has descriptive aria-label for urgent priority", () => {
      render(<PriorityCard {...defaultProps} priority="urgent" />);
      const card = screen.getByRole("article");
      expect(card).toHaveAttribute(
        "aria-label",
        "Urgent message from John Doe: Test Message Title",
      );
    });

    it("has descriptive aria-label for high priority", () => {
      render(<PriorityCard {...defaultProps} priority="high" />);
      const card = screen.getByRole("article");
      expect(card).toHaveAttribute(
        "aria-label",
        "High Priority message from John Doe: Test Message Title",
      );
    });

    it("has descriptive aria-label for trending priority", () => {
      render(<PriorityCard {...defaultProps} priority="trending" />);
      const card = screen.getByRole("article");
      expect(card).toHaveAttribute(
        "aria-label",
        "Trending message from John Doe: Test Message Title",
      );
    });

    it("has descriptive aria-label for starred priority", () => {
      render(<PriorityCard {...defaultProps} priority="starred" />);
      const card = screen.getByRole("article");
      expect(card).toHaveAttribute(
        "aria-label",
        "Starred message from John Doe: Test Message Title",
      );
    });

    it("has aria-hidden on decorative background element", () => {
      const { container } = render(<PriorityCard {...defaultProps} />);
      const decorativeBg = container.querySelector('[aria-hidden="true"]');
      expect(decorativeBg).toBeInTheDocument();
    });

    it("has aria-hidden on priority icon", () => {
      render(<PriorityCard {...defaultProps} priority="urgent" />);
      const icon = screen.getByTestId("cute-alert-icon");
      expect(icon).toHaveAttribute("aria-hidden", "true");
    });

    it("has focus styles", () => {
      render(<PriorityCard {...defaultProps} />);
      const card = screen.getByRole("article");
      expect(card).toHaveClass("focus:outline-none");
      expect(card).toHaveClass("focus:ring-2");
      expect(card).toHaveClass("focus:ring-primary");
      expect(card).toHaveClass("focus:ring-offset-2");
    });
  });

  describe("visual styles", () => {
    it("has full width", () => {
      render(<PriorityCard {...defaultProps} />);
      const card = screen.getByRole("article");
      expect(card).toHaveClass("w-full");
    });

    it("has padding", () => {
      render(<PriorityCard {...defaultProps} />);
      const card = screen.getByRole("article");
      expect(card).toHaveClass("p-4");
    });

    it("has rounded corners", () => {
      render(<PriorityCard {...defaultProps} />);
      const card = screen.getByRole("article");
      expect(card).toHaveClass("rounded-xl");
    });

    it("has border", () => {
      render(<PriorityCard {...defaultProps} />);
      const card = screen.getByRole("article");
      expect(card).toHaveClass("border-2");
    });

    it("has transition styles", () => {
      render(<PriorityCard {...defaultProps} />);
      const card = screen.getByRole("article");
      expect(card).toHaveClass("transition-all");
      expect(card).toHaveClass("duration-300");
    });

    it("has hover shadow effect", () => {
      render(<PriorityCard {...defaultProps} />);
      const card = screen.getByRole("article");
      expect(card).toHaveClass("hover:shadow-lg");
    });

    it("has hover translate effect", () => {
      render(<PriorityCard {...defaultProps} />);
      const card = screen.getByRole("article");
      expect(card).toHaveClass("hover:-translate-y-0.5");
    });

    it("has active translate effect", () => {
      render(<PriorityCard {...defaultProps} />);
      const card = screen.getByRole("article");
      expect(card).toHaveClass("active:translate-y-0");
    });

    it("has text-left alignment", () => {
      render(<PriorityCard {...defaultProps} />);
      const card = screen.getByRole("article");
      expect(card).toHaveClass("text-left");
    });

    it("has group class for hover effects", () => {
      render(<PriorityCard {...defaultProps} />);
      const card = screen.getByRole("article");
      expect(card).toHaveClass("group");
    });

    it("has relative positioning", () => {
      render(<PriorityCard {...defaultProps} />);
      const card = screen.getByRole("article");
      expect(card).toHaveClass("relative");
    });

    it("has overflow hidden", () => {
      render(<PriorityCard {...defaultProps} />);
      const card = screen.getByRole("article");
      expect(card).toHaveClass("overflow-hidden");
    });
  });

  describe("avatar styles", () => {
    it("avatar has correct size classes", () => {
      render(<PriorityCard {...defaultProps} />);
      const avatar = screen.getByTestId("avatar");
      expect(avatar).toHaveClass("h-10");
      expect(avatar).toHaveClass("w-10");
    });

    it("avatar has ring styling", () => {
      render(<PriorityCard {...defaultProps} />);
      const avatar = screen.getByTestId("avatar");
      expect(avatar).toHaveClass("ring-2");
      expect(avatar).toHaveClass("ring-background");
    });
  });

  describe("typography", () => {
    it("sender name has semibold font", () => {
      render(<PriorityCard {...defaultProps} />);
      const senderName = screen.getByText("John Doe");
      expect(senderName).toHaveClass("font-semibold");
      expect(senderName).toHaveClass("text-sm");
    });

    it("title has medium font", () => {
      render(<PriorityCard {...defaultProps} />);
      const title = screen.getByText("Test Message Title");
      expect(title).toHaveClass("font-medium");
      expect(title).toHaveClass("text-sm");
    });

    it("title has line-clamp-1", () => {
      render(<PriorityCard {...defaultProps} />);
      const title = screen.getByText("Test Message Title");
      expect(title).toHaveClass("line-clamp-1");
    });

    it("preview has muted color", () => {
      render(<PriorityCard {...defaultProps} />);
      const preview = screen.getByText(defaultProps.preview);
      expect(preview).toHaveClass("text-muted-foreground");
      expect(preview).toHaveClass("text-sm");
    });

    it("preview has line-clamp-2", () => {
      render(<PriorityCard {...defaultProps} />);
      const preview = screen.getByText(defaultProps.preview);
      expect(preview).toHaveClass("line-clamp-2");
    });

    it("timestamp has muted color and small text", () => {
      render(<PriorityCard {...defaultProps} />);
      const timestamp = screen.getByText("2 hours ago");
      expect(timestamp).toHaveClass("text-xs");
      expect(timestamp).toHaveClass("text-muted-foreground");
    });
  });

  describe("icon styles", () => {
    it("icon has correct size", () => {
      render(<PriorityCard {...defaultProps} priority="urgent" />);
      const icon = screen.getByTestId("cute-alert-icon");
      expect(icon).toHaveClass("h-3");
      expect(icon).toHaveClass("w-3");
    });
  });

  describe("edge cases", () => {
    it("renders with very long sender name", () => {
      render(
        <PriorityCard
          {...defaultProps}
          sender="Very Long Sender Name That Might Overflow"
        />,
      );
      expect(
        screen.getByText("Very Long Sender Name That Might Overflow"),
      ).toBeInTheDocument();
    });

    it("renders with very long title", () => {
      const longTitle = "A".repeat(200);
      render(<PriorityCard {...defaultProps} title={longTitle} />);
      expect(screen.getByText(longTitle)).toBeInTheDocument();
    });

    it("renders with very long preview", () => {
      const longPreview = "B".repeat(500);
      render(<PriorityCard {...defaultProps} preview={longPreview} />);
      expect(screen.getByText(longPreview)).toBeInTheDocument();
    });

    it("renders with single character sender", () => {
      render(<PriorityCard {...defaultProps} sender="A" />);
      // Both the sender name (h3) and avatar fallback contain "A"
      expect(screen.getAllByText("A")).toHaveLength(2);
      expect(screen.getByTestId("avatar-fallback")).toHaveTextContent("A");
    });

    it("renders with empty preview", () => {
      render(<PriorityCard {...defaultProps} preview="" />);
      expect(screen.getByRole("article")).toBeInTheDocument();
    });

    it("renders with special characters in title", () => {
      render(
        <PriorityCard
          {...defaultProps}
          title="<script>alert('xss')</script>"
        />,
      );
      expect(
        screen.getByText("<script>alert('xss')</script>"),
      ).toBeInTheDocument();
    });

    it("renders with unicode characters in sender", () => {
      render(<PriorityCard {...defaultProps} sender="User" />);
      expect(screen.getByTestId("avatar-fallback")).toHaveTextContent("U");
    });

    it("renders with emoji in preview", () => {
      render(
        <PriorityCard {...defaultProps} preview="Hello! Have a great day!" />,
      );
      expect(screen.getByText("Hello! Have a great day!")).toBeInTheDocument();
    });

    it("renders with numeric timestamp", () => {
      render(<PriorityCard {...defaultProps} timestamp="123456789" />);
      expect(screen.getByText("123456789")).toBeInTheDocument();
    });

    it("renders with ISO timestamp", () => {
      render(
        <PriorityCard {...defaultProps} timestamp="2024-01-15T10:30:00Z" />,
      );
      expect(screen.getByText("2024-01-15T10:30:00Z")).toBeInTheDocument();
    });
  });

  describe("memo behavior", () => {
    it("component is memoized", () => {
      // React.memo wraps the component, check that it's defined
      expect(PriorityCard).toBeDefined();
      // The component should be callable/renderable
      expect(typeof PriorityCard).toBe("object"); // React.memo returns an object
    });
  });

  describe("layout structure", () => {
    it("header section has flex layout", () => {
      const { container } = render(<PriorityCard {...defaultProps} />);
      const headerSection = container.querySelector(
        ".flex.items-start.justify-between",
      );
      expect(headerSection).toBeInTheDocument();
    });

    it("sender info has flex layout with gap", () => {
      const { container } = render(<PriorityCard {...defaultProps} />);
      const senderSection = container.querySelector(".flex.items-center.gap-3");
      expect(senderSection).toBeInTheDocument();
    });

    it("renders priority label and channel with separator", () => {
      render(
        <PriorityCard {...defaultProps} priority="urgent" channel="slack" />,
      );
      const labelElement = screen.getByText(/Urgent/);
      expect(labelElement.textContent).toContain("Urgent");
      expect(labelElement.textContent).toContain("slack");
    });
  });

  describe("hover indicator", () => {
    it("has bottom hover indicator element", () => {
      const { container } = render(<PriorityCard {...defaultProps} />);
      const hoverIndicator = container.querySelector(
        ".absolute.bottom-0.left-0.right-0.h-1",
      );
      expect(hoverIndicator).toBeInTheDocument();
    });

    it("hover indicator has gradient background", () => {
      const { container } = render(<PriorityCard {...defaultProps} />);
      const hoverIndicator = container.querySelector(".bg-gradient-to-r");
      expect(hoverIndicator).toBeInTheDocument();
    });

    it("hover indicator has scale transform", () => {
      const { container } = render(<PriorityCard {...defaultProps} />);
      const hoverIndicator = container.querySelector(".scale-x-0");
      expect(hoverIndicator).toBeInTheDocument();
    });

    it("hover indicator has group-hover scale effect", () => {
      const { container } = render(<PriorityCard {...defaultProps} />);
      const hoverIndicator = container.querySelector(
        ".group-hover\\:scale-x-100",
      );
      expect(hoverIndicator).toBeInTheDocument();
    });

    it("hover indicator has transition", () => {
      const { container } = render(<PriorityCard {...defaultProps} />);
      const hoverIndicator = container.querySelector(".transition-transform");
      expect(hoverIndicator).toBeInTheDocument();
    });
  });

  describe("animated background", () => {
    it("has animated background element", () => {
      const { container } = render(<PriorityCard {...defaultProps} />);
      const animatedBg = container.querySelector(".absolute.inset-0.opacity-0");
      expect(animatedBg).toBeInTheDocument();
    });

    it("animated background has group-hover opacity effect", () => {
      const { container } = render(<PriorityCard {...defaultProps} />);
      const animatedBg = container.querySelector(".group-hover\\:opacity-100");
      expect(animatedBg).toBeInTheDocument();
    });

    it("animated background has transition-opacity", () => {
      const { container } = render(<PriorityCard {...defaultProps} />);
      const animatedBg = container.querySelector(".transition-opacity");
      expect(animatedBg).toBeInTheDocument();
    });
  });

  describe("content z-index", () => {
    it("main content has relative z-index", () => {
      const { container } = render(<PriorityCard {...defaultProps} />);
      const contentWrapper = container.querySelector(".relative.z-10");
      expect(contentWrapper).toBeInTheDocument();
    });
  });

  describe("different priority and channel combinations", () => {
    it("renders urgent gmail message", () => {
      render(
        <PriorityCard {...defaultProps} priority="urgent" channel="gmail" />,
      );
      expect(screen.getByTestId("cute-alert-icon")).toBeInTheDocument();
      expect(screen.getByText(/gmail/i)).toBeInTheDocument();
    });

    it("renders high priority slack message", () => {
      render(
        <PriorityCard {...defaultProps} priority="high" channel="slack" />,
      );
      expect(screen.getByTestId("cute-clock-icon")).toBeInTheDocument();
      expect(screen.getByText(/slack/i)).toBeInTheDocument();
    });

    it("renders trending discord message", () => {
      render(
        <PriorityCard
          {...defaultProps}
          priority="trending"
          channel="discord"
        />,
      );
      expect(screen.getByTestId("cute-trending-icon")).toBeInTheDocument();
      expect(screen.getByText(/discord/i)).toBeInTheDocument();
    });

    it("renders starred gmail message", () => {
      render(
        <PriorityCard {...defaultProps} priority="starred" channel="gmail" />,
      );
      expect(screen.getByTestId("cute-star-icon")).toBeInTheDocument();
      expect(screen.getByText(/gmail/i)).toBeInTheDocument();
    });
  });
});
