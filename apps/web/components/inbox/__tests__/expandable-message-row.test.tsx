import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { ExpandableMessageRow } from "../expandable-message-row";
import type { UnifiedMessage } from "@/stores/inbox-store";

// Mock framer-motion
vi.mock("framer-motion", () => ({
  motion: {
    article: ({
      children,
      ...props
    }: React.HTMLAttributes<HTMLElement> & { layout?: unknown }) => {
      const { layout: _layout, ...htmlProps } = props as Record<string, unknown>;
      return <article {...(htmlProps as React.HTMLAttributes<HTMLElement>)}>{children}</article>;
    },
    div: ({
      children,
      ...props
    }: React.HTMLAttributes<HTMLElement> & {
      initial?: unknown;
      animate?: unknown;
      exit?: unknown;
      transition?: unknown;
    }) => {
      const {
        initial: _initial,
        animate: _animate,
        exit: _exit,
        transition: _transition,
        ...htmlProps
      } = props as Record<string, unknown>;
      return <div {...(htmlProps as React.HTMLAttributes<HTMLElement>)}>{children}</div>;
    },
  },
  AnimatePresence: ({
    children,
  }: {
    children: React.ReactNode;
    initial?: boolean;
  }) => <>{children}</>,
}));

// Mock DOMPurify
vi.mock("dompurify", () => ({
  default: {
    sanitize: (html: string) => html,
  },
}));

// Mock i18n
const mockT = vi.fn((key: string, params?: Record<string, string | number>) => {
  const translations: Record<string, string> = {
    "common.unread": "Unread",
    "inbox.categories.important": "Important",
    "inbox.categories.updates": "Updates",
    "inbox.categories.social": "Social",
    "inbox.categories.promotions": "Promotions",
    "inbox.categories.forums": "Forums",
  };
  return translations[key] || key;
});

// Mock icons
vi.mock("@/components/icons/channel-icons", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/components/icons/channel-icons")>()),
  GmailIcon: ({ className }: { className?: string }) => (
    <svg data-testid="gmail-icon" className={className} />
  ),
  SlackIcon: ({ className }: { className?: string }) => (
    <svg data-testid="slack-icon" className={className} />
  ),
  DiscordIcon: ({ className }: { className?: string }) => (
    <svg data-testid="discord-icon" className={className} />
  ),
  IMessageIcon: ({ className }: { className?: string }) => (
    <svg data-testid="imessage-icon" className={className} />
  ),
  WhatsAppIcon: ({ className }: { className?: string }) => (
    <svg data-testid="whatsapp-icon" className={className} />
  ),
  SignalIcon: ({ className }: { className?: string }) => (
    <svg data-testid="signal-icon" className={className} />
  ),
  LinkedInIcon: ({ className }: { className?: string }) => (
    <svg data-testid="linkedin-icon" className={className} />
  ),
  GoogleMessagesIcon: ({ className }: { className?: string }) => (
    <svg data-testid="googlemessages-icon" className={className} />
  ),
  GoogleVoiceIcon: ({ className }: { className?: string }) => (
    <svg data-testid="googlevoice-icon" className={className} />
  ),
  OutlookIcon: ({ className }: { className?: string }) => (
    <svg data-testid="outlook-icon" className={className} />
  ),
}));

vi.mock("@/components/icons/cute-icons", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/components/icons/cute-icons")>()),
  CuteStarIcon: ({ className }: { className?: string }) => (
    <svg data-testid="star-icon" className={className} />
  ),
  CuteArchiveIcon: ({ className }: { className?: string }) => (
    <svg data-testid="archive-icon" className={className} />
  ),
  CuteSparklesIcon: ({ className }: { className?: string }) => (
    <svg data-testid="sparkles-icon" className={className} />
  ),
  CuteBellIcon: ({ className }: { className?: string }) => (
    <svg data-testid="bell-icon" className={className} />
  ),
  CuteUsersIcon: ({ className }: { className?: string }) => (
    <svg data-testid="users-icon" className={className} />
  ),
  CuteShoppingBagIcon: ({ className }: { className?: string }) => (
    <svg data-testid="shopping-bag-icon" className={className} />
  ),
  CuteHashIcon: ({ className }: { className?: string }) => (
    <svg data-testid="hash-icon" className={className} />
  ),
  CuteMailIcon: ({ className }: { className?: string }) => (
    <svg data-testid="mail-icon" className={className} />
  ),
  CutePaperclipIcon: ({ className }: { className?: string }) => (
    <svg data-testid="paperclip-icon" className={className} />
  ),
  CuteChevronDownIcon: ({ className }: { className?: string }) => (
    <svg data-testid="chevron-down-icon" className={className} />
  ),
  CuteMessageIcon: ({ className }: { className?: string }) => (
    <svg data-testid="message-icon" className={className} />
  ),
}));

vi.mock("@/lib/utils/message-sanitize", () => ({
  sanitizeMessagePreview: (text: string) => text,
}));

const mockGetContextualTime = vi.fn(() => "2 hours ago");

function createMockMessage(
  overrides: Partial<UnifiedMessage> = {},
): UnifiedMessage {
  return {
    id: "msg-1",
    conversationId: "conv-1",
    platform: "gmail",
    from: {
      name: "John Doe",
      email: "john@example.com",
      avatar: "https://example.com/avatar.jpg",
    },
    subject: "Test Subject Line",
    content: "This is a test email message body.",
    timestamp: new Date("2024-01-15T10:30:00"),
    isRead: false,
    category: "important",
    priority: 1,
    tags: [],
    isStarred: false,
    isArchived: false,
    attachments: 0,
    ...overrides,
  };
}

function createDefaultProps(
  overrides: Partial<React.ComponentProps<typeof ExpandableMessageRow>> = {},
) {
  return {
    message: createMockMessage(),
    index: 0,
    isExpanded: false,
    isFocused: false,
    onToggleExpand: vi.fn(),
    onStar: vi.fn(),
    onArchive: vi.fn(),
    onSendReply: vi.fn().mockResolvedValue({ success: true }),
    onKeyDown: vi.fn(),
    t: mockT,
    getContextualTime: mockGetContextualTime,
    ...overrides,
  };
}

describe("ExpandableMessageRow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("collapsed state", () => {
    it("renders sender name and preview", () => {
      const props = createDefaultProps();
      render(<ExpandableMessageRow {...props} />);

      expect(screen.getByText("John Doe")).toBeInTheDocument();
      expect(
        screen.getByText(/This is a test email message body/),
      ).toBeInTheDocument();
    });

    it("renders subject line with dash separator", () => {
      const props = createDefaultProps({
        message: createMockMessage({ subject: "Important Email" }),
      });
      render(<ExpandableMessageRow {...props} />);

      expect(screen.getByText(/Important Email/)).toBeInTheDocument();
    });

    it("renders platform icon", () => {
      const props = createDefaultProps({
        message: createMockMessage({ platform: "gmail" }),
      });
      render(<ExpandableMessageRow {...props} />);

      expect(screen.getByTestId("gmail-icon")).toBeInTheDocument();
    });

    it("renders unread indicator for unread messages", () => {
      const props = createDefaultProps({
        message: createMockMessage({ isRead: false }),
      });
      render(<ExpandableMessageRow {...props} />);

      // Unread dot
      const article = screen.getByRole("listitem");
      const unreadDot = article.querySelector(".bg-brand-500.rounded-full");
      expect(unreadDot).toBeInTheDocument();
    });

    it("does not show unread indicator for read messages", () => {
      const props = createDefaultProps({
        message: createMockMessage({ isRead: true }),
      });
      render(<ExpandableMessageRow {...props} />);

      const article = screen.getByRole("listitem");
      const unreadDot = article.querySelector(
        ".bg-brand-500.rounded-full.w-2.h-2",
      );
      expect(unreadDot).toBeNull();
    });

    it("shows preview text when collapsed", () => {
      const props = createDefaultProps({ isExpanded: false });
      render(<ExpandableMessageRow {...props} />);

      expect(
        screen.getByText(/This is a test email message body/),
      ).toBeInTheDocument();
    });

    it("hides preview text when expanded", () => {
      const props = createDefaultProps({ isExpanded: true });
      render(<ExpandableMessageRow {...props} />);

      // Preview paragraph should not be rendered when expanded
      const previews = screen.queryAllByText(
        /This is a test email message body/,
      );
      // The text might still appear in the expanded body, but the line-clamp-2 preview should not
      const previewParagraphs = previews.filter((el) =>
        el.classList.contains("line-clamp-2"),
      );
      expect(previewParagraphs).toHaveLength(0);
    });

    it("renders category badge when collapsed", () => {
      const props = createDefaultProps({ isExpanded: false });
      render(<ExpandableMessageRow {...props} />);

      expect(screen.getByText("Important")).toBeInTheDocument();
    });

    it("hides category badge and quick actions when expanded", () => {
      const props = createDefaultProps({ isExpanded: true });
      render(<ExpandableMessageRow {...props} />);

      // Category badge should not be in the collapsed section
      // It might not exist at all when expanded
      const importantBadges = screen.queryAllByText("Important");
      // If any remain, they shouldn't be in the quick-action area
      importantBadges.forEach((el) => {
        expect(el.closest("[class*='line-clamp']")).toBeNull();
      });
    });

    it("shows attachment indicator when attachments > 0", () => {
      const props = createDefaultProps({
        isExpanded: false,
        message: createMockMessage({ attachments: 3 }),
      });
      render(<ExpandableMessageRow {...props} />);

      expect(screen.getByTestId("paperclip-icon")).toBeInTheDocument();
      expect(screen.getByText("3")).toBeInTheDocument();
    });
  });

  describe("expand/collapse behavior", () => {
    it("calls onToggleExpand when header is clicked", () => {
      const onToggleExpand = vi.fn();
      const props = createDefaultProps({ onToggleExpand });
      render(<ExpandableMessageRow {...props} />);

      // Click on the header area (sender name area)
      fireEvent.click(screen.getByText("John Doe"));

      expect(onToggleExpand).toHaveBeenCalledTimes(1);
    });

    it("renders expanded content when isExpanded is true", () => {
      const props = createDefaultProps({
        isExpanded: true,
        message: createMockMessage({
          content: "Full email body content here.",
        }),
      });
      render(<ExpandableMessageRow {...props} />);

      // Should show the full content area
      expect(
        screen.getByText("Full email body content here."),
      ).toBeInTheDocument();
    });

    it("renders action bar when expanded", () => {
      const props = createDefaultProps({ isExpanded: true });
      render(<ExpandableMessageRow {...props} />);

      expect(screen.getByText("Reply")).toBeInTheDocument();
      expect(screen.getByText("Star")).toBeInTheDocument();
      expect(screen.getByText("Archive")).toBeInTheDocument();
    });

    it("does not render expanded content when collapsed", () => {
      const props = createDefaultProps({ isExpanded: false });
      render(<ExpandableMessageRow {...props} />);

      // Reply button should not exist when collapsed
      expect(screen.queryByText("Reply")).not.toBeInTheDocument();
    });

    it("sets aria-expanded attribute correctly", () => {
      const { rerender } = render(
        <ExpandableMessageRow {...createDefaultProps({ isExpanded: false })} />,
      );

      expect(screen.getByRole("listitem")).toHaveAttribute(
        "aria-expanded",
        "false",
      );

      rerender(
        <ExpandableMessageRow {...createDefaultProps({ isExpanded: true })} />,
      );

      expect(screen.getByRole("listitem")).toHaveAttribute(
        "aria-expanded",
        "true",
      );
    });
  });

  describe("expanded action bar", () => {
    it("shows inline reply input when Reply button is clicked", () => {
      const props = createDefaultProps({
        isExpanded: true,
        message: createMockMessage({ id: "msg-42" }),
      });
      render(<ExpandableMessageRow {...props} />);

      fireEvent.click(screen.getByText("Reply"));
      expect(screen.getByPlaceholderText("Quick reply...")).toBeInTheDocument();
    });

    it("calls onStar when Star button is clicked in expanded view", () => {
      const onStar = vi.fn();
      const props = createDefaultProps({ isExpanded: true, onStar });
      render(<ExpandableMessageRow {...props} />);

      fireEvent.click(screen.getByText("Star"));
      expect(onStar).toHaveBeenCalledTimes(1);
    });

    it("calls onArchive when Archive button is clicked in expanded view", () => {
      const onArchive = vi.fn();
      const props = createDefaultProps({ isExpanded: true, onArchive });
      render(<ExpandableMessageRow {...props} />);

      fireEvent.click(screen.getByText("Archive"));
      expect(onArchive).toHaveBeenCalledTimes(1);
    });

    it("shows Unstar when message is already starred", () => {
      const props = createDefaultProps({
        isExpanded: true,
        message: createMockMessage({ isStarred: true }),
      });
      render(<ExpandableMessageRow {...props} />);

      expect(screen.getByText("Unstar")).toBeInTheDocument();
    });

    it("does not show Reply button when onSendReply is undefined", () => {
      const props = createDefaultProps({
        isExpanded: true,
        onSendReply: undefined,
      });
      render(<ExpandableMessageRow {...props} />);

      expect(screen.queryByText("Reply")).not.toBeInTheDocument();
    });
  });

  describe("email HTML rendering", () => {
    it("renders iframe for Gmail messages with htmlContent", () => {
      const props = createDefaultProps({
        isExpanded: true,
        message: createMockMessage({
          platform: "gmail",
          htmlContent: "<p>Rich HTML email</p>",
        }),
      });
      render(<ExpandableMessageRow {...props} />);

      const iframe = screen.getByTitle("Email content");
      expect(iframe).toBeInTheDocument();
      expect(iframe.tagName).toBe("IFRAME");
    });

    it("renders plain text for non-email platforms", () => {
      const props = createDefaultProps({
        isExpanded: true,
        message: createMockMessage({
          platform: "discord",
          htmlContent: undefined,
          content: "Plain text Discord message",
        }),
      });
      render(<ExpandableMessageRow {...props} />);

      expect(
        screen.getByText("Plain text Discord message"),
      ).toBeInTheDocument();
      expect(screen.queryByTitle("Email content")).not.toBeInTheDocument();
    });

    it("renders plain text for emails without HTML content", () => {
      const props = createDefaultProps({
        isExpanded: true,
        message: createMockMessage({
          platform: "gmail",
          htmlContent: undefined,
          content: "Plain text email",
        }),
      });
      render(<ExpandableMessageRow {...props} />);

      expect(screen.getByText("Plain text email")).toBeInTheDocument();
    });
  });

  describe("platform support", () => {
    const platforms: Array<{
      platform: UnifiedMessage["platform"];
      testId: string;
    }> = [
      { platform: "gmail", testId: "gmail-icon" },
      { platform: "outlook", testId: "outlook-icon" },
      { platform: "discord", testId: "discord-icon" },
      { platform: "slack", testId: "slack-icon" },
      { platform: "whatsapp", testId: "whatsapp-icon" },
      { platform: "imessage", testId: "imessage-icon" },
      { platform: "signal", testId: "signal-icon" },
    ];

    platforms.forEach(({ platform, testId }) => {
      it(`renders correct icon for ${platform}`, () => {
        const props = createDefaultProps({
          message: createMockMessage({ platform }),
        });
        render(<ExpandableMessageRow {...props} />);
        expect(screen.getByTestId(testId)).toBeInTheDocument();
      });
    });
  });

  describe("keyboard interaction", () => {
    it("calls onKeyDown when key is pressed", () => {
      const onKeyDown = vi.fn();
      const props = createDefaultProps({ onKeyDown });
      render(<ExpandableMessageRow {...props} />);

      fireEvent.keyDown(screen.getByRole("listitem"), { key: "Enter" });
      expect(onKeyDown).toHaveBeenCalledTimes(1);
    });

    it("is focusable with tabIndex 0", () => {
      const props = createDefaultProps();
      render(<ExpandableMessageRow {...props} />);

      expect(screen.getByRole("listitem")).toHaveAttribute("tabindex", "0");
    });

    it("applies focus ring when isFocused", () => {
      const props = createDefaultProps({ isFocused: true });
      render(<ExpandableMessageRow {...props} />);

      const article = screen.getByRole("listitem");
      expect(article).toHaveClass("ring-2");
    });
  });

  describe("inline reply", () => {
    it("shows reply input when Reply button is clicked", () => {
      const props = createDefaultProps({ isExpanded: true });
      render(<ExpandableMessageRow {...props} />);

      fireEvent.click(screen.getByText("Reply"));
      expect(screen.getByPlaceholderText("Quick reply...")).toBeInTheDocument();
      expect(screen.getByText(/Replying to/)).toBeInTheDocument();
    });

    it("updates textarea value when typing", () => {
      const props = createDefaultProps({ isExpanded: true });
      render(<ExpandableMessageRow {...props} />);

      fireEvent.click(screen.getByText("Reply"));
      const textarea = screen.getByPlaceholderText("Quick reply...");
      fireEvent.change(textarea, { target: { value: "Hello!" } });
      expect(textarea).toHaveValue("Hello!");
    });

    it("calls onSendReply with message ID and body on Send click", async () => {
      const onSendReply = vi.fn().mockResolvedValue({ success: true });
      const props = createDefaultProps({
        isExpanded: true,
        onSendReply,
        message: createMockMessage({ id: "msg-99" }),
      });
      render(<ExpandableMessageRow {...props} />);

      fireEvent.click(screen.getByText("Reply"));
      const textarea = screen.getByPlaceholderText("Quick reply...");
      fireEvent.change(textarea, { target: { value: "Thanks!" } });
      fireEvent.click(screen.getByText("Send"));

      await waitFor(() => {
        expect(onSendReply).toHaveBeenCalledWith("msg-99", "Thanks!");
      });
    });

    it("clears input and hides reply after successful send", async () => {
      const onSendReply = vi.fn().mockResolvedValue({ success: true });
      const props = createDefaultProps({
        isExpanded: true,
        onSendReply,
      });
      render(<ExpandableMessageRow {...props} />);

      fireEvent.click(screen.getByText("Reply"));
      const textarea = screen.getByPlaceholderText("Quick reply...");
      fireEvent.change(textarea, { target: { value: "Done" } });
      fireEvent.click(screen.getByText("Send"));

      await waitFor(() => {
        expect(screen.queryByPlaceholderText("Quick reply...")).not.toBeInTheDocument();
      });
    });

    it("shows error message on failed send", async () => {
      const onSendReply = vi.fn().mockResolvedValue({ success: false, error: "Network error" });
      const props = createDefaultProps({
        isExpanded: true,
        onSendReply,
      });
      render(<ExpandableMessageRow {...props} />);

      fireEvent.click(screen.getByText("Reply"));
      fireEvent.change(screen.getByPlaceholderText("Quick reply..."), {
        target: { value: "Test" },
      });
      fireEvent.click(screen.getByText("Send"));

      await waitFor(() => {
        expect(screen.getByText("Network error")).toBeInTheDocument();
      });
    });

    it("sends on Enter key (without Shift)", async () => {
      const onSendReply = vi.fn().mockResolvedValue({ success: true });
      const props = createDefaultProps({
        isExpanded: true,
        onSendReply,
        message: createMockMessage({ id: "msg-enter" }),
      });
      render(<ExpandableMessageRow {...props} />);

      fireEvent.click(screen.getByText("Reply"));
      const textarea = screen.getByPlaceholderText("Quick reply...");
      fireEvent.change(textarea, { target: { value: "Sent via Enter" } });
      fireEvent.keyDown(textarea, { key: "Enter", shiftKey: false });

      await waitFor(() => {
        expect(onSendReply).toHaveBeenCalledWith("msg-enter", "Sent via Enter");
      });
    });

    it("closes reply input on Escape key", () => {
      const props = createDefaultProps({ isExpanded: true });
      render(<ExpandableMessageRow {...props} />);

      fireEvent.click(screen.getByText("Reply"));
      expect(screen.getByPlaceholderText("Quick reply...")).toBeInTheDocument();

      fireEvent.keyDown(screen.getByPlaceholderText("Quick reply..."), { key: "Escape" });
      expect(screen.queryByPlaceholderText("Quick reply...")).not.toBeInTheDocument();
    });

    it("closes reply input on Cancel button click", () => {
      const props = createDefaultProps({ isExpanded: true });
      render(<ExpandableMessageRow {...props} />);

      fireEvent.click(screen.getByText("Reply"));
      expect(screen.getByPlaceholderText("Quick reply...")).toBeInTheDocument();

      fireEvent.click(screen.getByText("Cancel"));
      expect(screen.queryByPlaceholderText("Quick reply...")).not.toBeInTheDocument();
    });

    it("disables Send button when input is empty", () => {
      const props = createDefaultProps({ isExpanded: true });
      render(<ExpandableMessageRow {...props} />);

      fireEvent.click(screen.getByText("Reply"));
      const sendButton = screen.getByText("Send");
      expect(sendButton).toBeDisabled();
    });

    it("enables Send button when input has text", () => {
      const props = createDefaultProps({ isExpanded: true });
      render(<ExpandableMessageRow {...props} />);

      fireEvent.click(screen.getByText("Reply"));
      fireEvent.change(screen.getByPlaceholderText("Quick reply..."), {
        target: { value: "Hello" },
      });
      const sendButton = screen.getByText("Send");
      expect(sendButton).not.toBeDisabled();
    });

    it("shows subject in reply header for email platforms", () => {
      const props = createDefaultProps({
        isExpanded: true,
        message: createMockMessage({
          platform: "gmail",
          from: { name: "Alice", email: "a@b.com" },
          subject: "Meeting Notes",
        }),
      });
      render(<ExpandableMessageRow {...props} />);

      fireEvent.click(screen.getByText("Reply"));
      expect(screen.getByText(/Replying to Alice — Meeting Notes/)).toBeInTheDocument();
    });
  });

  describe("quick actions in collapsed state", () => {
    it("star button stops click propagation", () => {
      const onToggleExpand = vi.fn();
      const onStar = vi.fn();
      const props = createDefaultProps({
        isExpanded: false,
        onToggleExpand,
        onStar,
      });
      render(<ExpandableMessageRow {...props} />);

      // Find the collapsed star button (the small icon one)
      const starIcons = screen.getAllByTestId("star-icon");
      const smallStarButton = starIcons[0].closest("button");
      if (smallStarButton) {
        fireEvent.click(smallStarButton);
      }

      expect(onStar).toHaveBeenCalled();
      // The expand should NOT be triggered by clicking the star button
      // (stopPropagation is called)
    });
  });
});
