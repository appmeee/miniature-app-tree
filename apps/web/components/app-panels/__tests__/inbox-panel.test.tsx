import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { InboxPanel } from "../inbox-panel";

// =============================================================================
// Mocks
// =============================================================================

vi.mock("framer-motion", () => ({
  motion: {
    div: ({
      children,
      className,
      ...props
    }: React.PropsWithChildren<{ className?: string }>) => (
      <div className={className} data-testid="inbox-motion" {...props}>
        {children}
      </div>
    ),
  },
  AnimatePresence: ({ children }: React.PropsWithChildren) => <>{children}</>,
}));

vi.mock("@/components/inbox/inbox", () => ({
  Inbox: () => <div data-testid="inbox-component">Inbox</div>,
}));

vi.mock("@/components/icons/cute-icons", () => ({
  CuteChevronLeftIcon: () => <span>←</span>,
  CuteChevronRightIcon: () => <span>→</span>,
}));

vi.mock("@/components/ui/button", () => ({
  Button: ({
    children,
    onClick,
    ...props
  }: React.PropsWithChildren<{ onClick?: () => void }>) => (
    <button onClick={onClick} {...props}>
      {children}
    </button>
  ),
}));

vi.mock("@/components/ui/tooltip", () => ({
  Tooltip: ({ children }: React.PropsWithChildren) => <>{children}</>,
  TooltipContent: ({ children }: React.PropsWithChildren) => (
    <span>{children}</span>
  ),
  TooltipTrigger: ({
    children,
  }: React.PropsWithChildren<{ asChild?: boolean }>) => <>{children}</>,
}));

// =============================================================================
// Default props
// =============================================================================

const defaultProps: React.ComponentProps<typeof InboxPanel> = {
  isDark: true,
  isMobile: false,
  inboxCollapsed: false,
  conversationMaximized: false,
  sidebarCollapsed: false,
  viewMode: "default" as const,
  selectedConversation: undefined,
  selectedChannel: "discord",
  onSetInboxCollapsed: vi.fn(),
  onSelectConversation: vi.fn(),
  onChannelCountsChange: vi.fn(),
  onClearSmartReplies: vi.fn(),
};

// =============================================================================
// Tests
// =============================================================================

describe("InboxPanel", () => {
  describe("tokens", () => {
    const rawPalette = /\b(?:gray|slate|zinc)-\d/;
    const rawClasses = (root: HTMLElement) =>
      [root, ...Array.from(root.querySelectorAll("*"))]
        .map((element) => element.getAttribute("class") ?? "")
        .filter((name) => rawPalette.test(name));

    it.each([true, false])(
      "uses the border token and no raw palette classes when isDark is %s",
      (isDark) => {
        const { container } = render(
          <InboxPanel {...defaultProps} isDark={isDark} />,
        );
        const panel = screen.getByTestId("inbox-motion");
        expect(panel).toHaveClass("border-r", "border-border");
        expect(rawClasses(container)).toEqual([]);
      },
    );

    it("uses a class instead of an inline style for will-change", () => {
      render(<InboxPanel {...defaultProps} />);
      const panel = screen.getByTestId("inbox-motion");
      expect(panel).toHaveClass("will-change-[width,opacity]");
      expect(panel).not.toHaveAttribute("style");
    });

    it("uses tokens on the collapsed inbox rail", () => {
      const { container } = render(
        <InboxPanel {...defaultProps} inboxCollapsed={true} />,
      );
      const expand = screen.getByText("→").closest("button");
      expect(expand).toHaveClass("text-muted-foreground", "hover:text-foreground");
      expect(expand?.parentElement).toHaveClass("border-border");
      expect(rawClasses(container)).toEqual([]);
    });
  });

  describe("fullscreen inbox visibility fix", () => {
    it("should show inbox when conversationMaximized but no conversation selected", () => {
      render(
        <InboxPanel
          {...defaultProps}
          conversationMaximized={true}
          selectedConversation={undefined}
        />,
      );

      expect(screen.getByTestId("inbox-component")).toBeTruthy();
    });

    it("should hide inbox when conversationMaximized AND conversation selected", () => {
      render(
        <InboxPanel
          {...defaultProps}
          conversationMaximized={true}
          selectedConversation="!room:server"
        />,
      );

      expect(screen.queryByTestId("inbox-component")).toBeNull();
    });

    it("should show inbox when not maximized and no conversation selected", () => {
      render(
        <InboxPanel
          {...defaultProps}
          conversationMaximized={false}
          selectedConversation={undefined}
        />,
      );

      expect(screen.getByTestId("inbox-component")).toBeTruthy();
    });

    it("should show inbox when not maximized and conversation selected (desktop)", () => {
      render(
        <InboxPanel
          {...defaultProps}
          conversationMaximized={false}
          selectedConversation="!room:server"
          isMobile={false}
        />,
      );

      expect(screen.getByTestId("inbox-component")).toBeTruthy();
    });
  });

  describe("mobile behavior", () => {
    it("should hide inbox on mobile when conversation is selected", () => {
      render(
        <InboxPanel
          {...defaultProps}
          isMobile={true}
          selectedConversation="!room:server"
        />,
      );

      expect(screen.queryByTestId("inbox-component")).toBeNull();
    });

    it("should show inbox on mobile when no conversation selected", () => {
      render(
        <InboxPanel
          {...defaultProps}
          isMobile={true}
          selectedConversation={undefined}
        />,
      );

      expect(screen.getByTestId("inbox-component")).toBeTruthy();
    });
  });

  describe("collapsed state", () => {
    it("should hide inbox when collapsed", () => {
      render(<InboxPanel {...defaultProps} inboxCollapsed={true} />);

      expect(screen.queryByTestId("inbox-component")).toBeNull();
    });

    it("should show expand button when collapsed on desktop", () => {
      render(
        <InboxPanel
          {...defaultProps}
          inboxCollapsed={true}
          isMobile={false}
        />,
      );

      expect(screen.getByText("Expand inbox")).toBeTruthy();
    });
  });
});
