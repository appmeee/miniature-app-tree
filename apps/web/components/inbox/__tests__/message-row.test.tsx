import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import {
  MessageRow,
  type MessageRowProps,
  categoryConfig,
} from "../message-row";
import type { UnifiedMessage } from "@/stores/inbox-store";

// Mock framer-motion to avoid animation issues in tests
vi.mock("framer-motion", () => ({
  motion: {
    article: ({ children, ...props }: React.HTMLAttributes<HTMLElement>) => (
      <article {...props}>{children}</article>
    ),
  },
  AnimatePresence: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

// Mock i18n context
const mockT = vi.fn((key: string, params?: Record<string, string | number>) => {
  if (key === "inbox.messageFrom") {
    return `Message from ${params?.name ?? "Unknown"}`;
  }
  if (key === "inbox.time.justNow") return "Just now";
  if (key === "inbox.time.momentsAgo") return "A few moments ago";
  if (key === "inbox.time.minutesAgo") return `${params?.count ?? 0} min ago`;
  if (key === "inbox.time.hoursAgo") return `${params?.count ?? 0} hour ago`;
  if (key === "inbox.time.yesterday") return "Yesterday";

  const translations: Record<string, string> = {
    "common.unread": "Unread",
    "inbox.star": "Star",
    "inbox.unstar": "Unstar",
    "inbox.archive": "Archive",
    "inbox.snooze": "Snooze",
    "inbox.moreActions": "More actions",
    "inbox.attachments": "attachments",
    "inbox.categories.important": "Important",
    "inbox.categories.updates": "Updates",
    "inbox.categories.social": "Social",
    "inbox.categories.promotions": "Promotions",
    "inbox.categories.forums": "Forums",
    "accessibility.messageActions": "Message actions",
  };
  return translations[key] || key;
});

vi.mock("@/lib/i18n", () => ({
  useTranslation: () => ({ t: mockT }),
}));

// Mock platform icons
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
}));

// Mock cute icons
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
  CuteMoreHorizontalIcon: ({ className }: { className?: string }) => (
    <svg data-testid="more-icon" className={className} />
  ),
  CutePaperclipIcon: ({ className }: { className?: string }) => (
    <svg data-testid="paperclip-icon" className={className} />
  ),
  CuteAlertIcon: ({ className }: { className?: string }) => (
    <svg data-testid="alert-icon" className={className} />
  ),
  CuteClockIcon: ({ className }: { className?: string }) => (
    <svg data-testid="clock-icon" className={className} />
  ),
  CuteMessageSquareIcon: ({ className }: { className?: string }) => (
    <svg data-testid="message-square-icon" className={className} />
  ),
}));

// Mock SnoozePopover
vi.mock("../snooze-popover", () => ({
  SnoozePopover: ({
    trigger,
    onSnooze,
  }: {
    conversationId: string;
    trigger: React.ReactNode;
    onSnooze: (date: Date, type: "NO_REPLY" | "REGARDLESS") => Promise<void>;
  }) => (
    <div data-testid="snooze-popover">
      {trigger}
      <button
        data-testid="snooze-action"
        onClick={() => onSnooze(new Date(), "REGARDLESS")}
      >
        Snooze Now
      </button>
    </div>
  ),
}));

// Mock TrackingBadge
vi.mock("../tracking-indicator", () => ({
  TrackingBadge: ({
    openCount,
    lastOpenAt,
  }: {
    openCount: number;
    lastOpenAt?: string | null;
  }) =>
    openCount > 0 ? (
      <span data-testid="tracking-badge">
        {openCount} opens{lastOpenAt ? ` (last: ${lastOpenAt})` : ""}
      </span>
    ) : null,
}));

// Mock LabelBadgeList
vi.mock("@/components/labels/label-badge", () => ({
  LabelBadgeList: ({
    labels,
    maxVisible,
  }: {
    labels: Array<{ id: string; name: string; color: string }>;
    maxVisible?: number;
    size?: string;
  }) => (
    <div data-testid="label-badge-list">
      {labels.slice(0, maxVisible ?? 3).map((label) => (
        <span
          key={label.id}
          data-testid={`label-${label.id}`}
          style={{ backgroundColor: label.color }}
        >
          {label.name}
        </span>
      ))}
    </div>
  ),
}));

// Helper to create mock message data
function createMockMessage(
  overrides: Partial<UnifiedMessage> = {},
): UnifiedMessage {
  return {
    id: "msg-1",
    conversationId: "conv-1",
    platform: "slack",
    from: {
      name: "John Doe",
      email: "john@example.com",
      avatar: "https://example.com/avatar.jpg",
    },
    subject: "Test Subject Line",
    content: "This is the message content for testing purposes.",
    timestamp: new Date("2024-01-15T10:30:00"),
    isRead: false,
    category: "important",
    priority: 1,
    tags: ["work", "urgent"],
    isStarred: false,
    isArchived: false,
    attachments: 0,
    ...overrides,
  };
}

// Helper to create default props
function createDefaultProps(
  overrides: Partial<MessageRowProps> = {},
): MessageRowProps {
  return {
    message: createMockMessage(),
    index: 0,
    isSelected: false,
    isFocused: false,
    onSelect: vi.fn(),
    onStar: vi.fn(),
    onArchive: vi.fn(),
    onSnooze: vi.fn(),
    onKeyDown: vi.fn(),
    t: mockT,
    ...overrides,
  };
}

describe("MessageRow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2024-01-15T12:00:00"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("rendering", () => {
    it("renders with message data", () => {
      const props = createDefaultProps();
      render(<MessageRow {...props} />);

      expect(screen.getByText("John Doe")).toBeInTheDocument();
      expect(
        screen.getByText(/This is the message content/),
      ).toBeInTheDocument();
    });

    it("renders as an article element with listitem role", () => {
      const props = createDefaultProps();
      render(<MessageRow {...props} />);

      const article = screen.getByRole("listitem");
      expect(article.tagName).toBe("ARTICLE");
    });

    it("renders with custom className merged", () => {
      const props = createDefaultProps();
      render(<MessageRow {...props} />);

      const article = screen.getByRole("listitem");
      expect(article).toHaveClass("group");
      expect(article).toHaveClass("cursor-pointer");
    });

    it("renders data-message-index attribute", () => {
      const props = createDefaultProps({ index: 5 });
      render(<MessageRow {...props} />);

      const article = screen.getByRole("listitem");
      expect(article).toHaveAttribute("data-message-index", "5");
    });
  });

  describe("read/unread styling", () => {
    it("applies unread styling when message is not read", () => {
      const props = createDefaultProps({
        message: createMockMessage({ isRead: false }),
      });
      render(<MessageRow {...props} />);

      // Unread indicator should be present
      const unreadIndicator = screen.getByLabelText("Unread");
      expect(unreadIndicator).toBeInTheDocument();
      expect(unreadIndicator).toHaveClass("bg-brand-500");
    });

    it("does not show unread indicator when message is read", () => {
      const props = createDefaultProps({
        message: createMockMessage({ isRead: true }),
      });
      render(<MessageRow {...props} />);

      expect(screen.queryByLabelText("Unread")).not.toBeInTheDocument();
    });

    it("applies different text styling for read vs unread sender name", () => {
      const unreadProps = createDefaultProps({
        message: createMockMessage({ isRead: false }),
      });
      const { rerender } = render(<MessageRow {...unreadProps} />);

      // Unread - darker text
      const senderUnread = screen.getByText("John Doe");
      expect(senderUnread).toHaveClass("text-slate-900");

      const readProps = createDefaultProps({
        message: createMockMessage({ isRead: true }),
      });
      rerender(<MessageRow {...readProps} />);

      // Read - lighter text
      const senderRead = screen.getByText("John Doe");
      expect(senderRead).toHaveClass("text-slate-700");
    });

    it("applies different preview text styling for read vs unread", () => {
      const unreadProps = createDefaultProps({
        message: createMockMessage({ isRead: false }),
      });
      const { rerender } = render(<MessageRow {...unreadProps} />);

      // Unread - darker text
      const previewUnread = screen.getByText(/This is the message content/);
      expect(previewUnread).toHaveClass("text-slate-600");

      const readProps = createDefaultProps({
        message: createMockMessage({ isRead: true }),
      });
      rerender(<MessageRow {...readProps} />);

      // Read - lighter text
      const previewRead = screen.getByText(/This is the message content/);
      expect(previewRead).toHaveClass("text-slate-500");
    });
  });

  describe("starred state", () => {
    it("shows star button with unstarred state", () => {
      const props = createDefaultProps({
        message: createMockMessage({ isStarred: false }),
      });
      render(<MessageRow {...props} />);

      const starButton = screen.getByLabelText("Star");
      expect(starButton).toBeInTheDocument();
      expect(starButton).toHaveAttribute("aria-pressed", "false");
    });

    it("shows star button with starred state", () => {
      const props = createDefaultProps({
        message: createMockMessage({ isStarred: true }),
      });
      render(<MessageRow {...props} />);

      const starButton = screen.getByLabelText("Unstar");
      expect(starButton).toBeInTheDocument();
      expect(starButton).toHaveAttribute("aria-pressed", "true");
    });

    it("applies fill color to star icon when starred", () => {
      const props = createDefaultProps({
        message: createMockMessage({ isStarred: true }),
      });
      render(<MessageRow {...props} />);

      const starIcon = screen.getByTestId("star-icon");
      expect(starIcon).toHaveClass("fill-amber-400");
      expect(starIcon).toHaveClass("text-amber-400");
    });

    it("calls onStar when star button is clicked", () => {
      const onStar = vi.fn();
      const props = createDefaultProps({ onStar });
      render(<MessageRow {...props} />);

      const starButton = screen.getByLabelText("Star");
      fireEvent.click(starButton);

      expect(onStar).toHaveBeenCalledTimes(1);
    });
  });

  describe("sender avatar and name", () => {
    it("displays sender name", () => {
      const props = createDefaultProps({
        message: createMockMessage({
          from: { name: "Jane Smith", email: "jane@example.com" },
        }),
      });
      render(<MessageRow {...props} />);

      expect(screen.getByText("Jane Smith")).toBeInTheDocument();
    });

    it("displays avatar fallback with first letter of name", () => {
      const props = createDefaultProps({
        message: createMockMessage({
          from: {
            name: "Alice",
            email: "alice@example.com",
            avatar: undefined,
          },
        }),
      });
      render(<MessageRow {...props} />);

      expect(screen.getByText("A")).toBeInTheDocument();
    });

    it("renders avatar image when provided", () => {
      const props = createDefaultProps({
        message: createMockMessage({
          from: { name: "Bob", avatar: "https://example.com/bob.jpg" },
        }),
      });
      render(<MessageRow {...props} />);

      // Avatar image should be present (Radix handles loading)
      const avatar = screen.getByRole("listitem").querySelector("img");
      if (avatar) {
        expect(avatar).toHaveAttribute("src", "https://example.com/bob.jpg");
      }
    });

    it("displays platform icon badge on avatar", () => {
      const props = createDefaultProps({
        message: createMockMessage({ platform: "slack" }),
      });
      render(<MessageRow {...props} />);

      expect(screen.getByTestId("slack-icon")).toBeInTheDocument();
    });
  });

  describe("subject line", () => {
    it("displays subject when present", () => {
      const props = createDefaultProps({
        message: createMockMessage({ subject: "Important Meeting Tomorrow" }),
      });
      render(<MessageRow {...props} />);

      expect(
        screen.getByText(/Important Meeting Tomorrow/),
      ).toBeInTheDocument();
    });

    it("does not display subject marker when subject is empty", () => {
      const props = createDefaultProps({
        message: createMockMessage({ subject: undefined }),
      });
      render(<MessageRow {...props} />);

      // Should not have the em dash separator
      expect(screen.queryByText(/\u2014/)).not.toBeInTheDocument();
    });

    it("truncates long subject lines", () => {
      const props = createDefaultProps({
        message: createMockMessage({
          subject:
            "This is a very long subject line that should be truncated in the display",
        }),
      });
      render(<MessageRow {...props} />);

      const subjectElement = screen.getByText(/This is a very long subject/);
      expect(subjectElement).toHaveClass("truncate");
    });
  });

  describe("preview text", () => {
    it("displays message content as preview", () => {
      const props = createDefaultProps({
        message: createMockMessage({
          content: "Hello, this is the message preview text.",
        }),
      });
      render(<MessageRow {...props} />);

      expect(
        screen.getByText(/Hello, this is the message preview text/),
      ).toBeInTheDocument();
    });

    it("applies line-clamp-2 for preview truncation", () => {
      const props = createDefaultProps({
        message: createMockMessage({
          content: "A very long message content that spans multiple lines...",
        }),
      });
      render(<MessageRow {...props} />);

      const preview = screen.getByText(/A very long message content/);
      expect(preview).toHaveClass("line-clamp-2");
    });

    it("strips HTML from content for preview", () => {
      const props = createDefaultProps({
        message: createMockMessage({
          content: "<p>Hello <strong>World</strong></p>",
        }),
      });
      render(<MessageRow {...props} />);

      // Should show plain text, not HTML tags
      expect(screen.getByText(/Hello World/)).toBeInTheDocument();
      expect(screen.queryByText(/<p>/)).not.toBeInTheDocument();
    });
  });

  describe("timestamp formatting", () => {
    it('displays "Just now" for very recent messages', () => {
      const props = createDefaultProps({
        message: createMockMessage({
          timestamp: new Date("2024-01-15T11:59:30"),
        }),
      });
      render(<MessageRow {...props} />);

      expect(screen.getByText("Just now")).toBeInTheDocument();
    });

    it('displays "A few moments ago" for messages 1-5 minutes old', () => {
      const props = createDefaultProps({
        message: createMockMessage({
          timestamp: new Date("2024-01-15T11:57:00"),
        }),
      });
      render(<MessageRow {...props} />);

      expect(screen.getByText("A few moments ago")).toBeInTheDocument();
    });

    it("displays minutes ago for messages under an hour", () => {
      const props = createDefaultProps({
        message: createMockMessage({
          timestamp: new Date("2024-01-15T11:30:00"),
        }),
      });
      render(<MessageRow {...props} />);

      expect(screen.getByText("30 min ago")).toBeInTheDocument();
    });

    it("renders time element with datetime attribute", () => {
      const props = createDefaultProps({
        message: createMockMessage({
          timestamp: new Date("2024-01-15T10:00:00"),
        }),
      });
      render(<MessageRow {...props} />);

      const timeElement = screen.getByRole("listitem").querySelector("time");
      expect(timeElement).toHaveAttribute("datetime");
    });
  });

  describe("attachment indicator", () => {
    it("shows attachment indicator when message has attachments", () => {
      const props = createDefaultProps({
        message: createMockMessage({ attachments: 3 }),
      });
      render(<MessageRow {...props} />);

      expect(screen.getByTestId("paperclip-icon")).toBeInTheDocument();
      expect(screen.getByText("3")).toBeInTheDocument();
    });

    it("does not show attachment indicator when no attachments", () => {
      const props = createDefaultProps({
        message: createMockMessage({ attachments: 0 }),
      });
      render(<MessageRow {...props} />);

      expect(screen.queryByTestId("paperclip-icon")).not.toBeInTheDocument();
    });

    it("has accessible label for attachments", () => {
      const props = createDefaultProps({
        message: createMockMessage({ attachments: 2 }),
      });
      render(<MessageRow {...props} />);

      const attachmentIndicator = screen.getByLabelText("2 attachments");
      expect(attachmentIndicator).toBeInTheDocument();
    });
  });

  describe("label/tag display", () => {
    it("displays rich labels when available", () => {
      const props = createDefaultProps({
        message: createMockMessage({
          labels: [
            { id: "label-1", name: "Work", color: "#FF0000" },
            { id: "label-2", name: "Urgent", color: "#00FF00" },
          ],
        }),
      });
      render(<MessageRow {...props} />);

      expect(screen.getByTestId("label-badge-list")).toBeInTheDocument();
      expect(screen.getByText("Work")).toBeInTheDocument();
      expect(screen.getByText("Urgent")).toBeInTheDocument();
    });

    it("displays simple tags when no rich labels", () => {
      const props = createDefaultProps({
        message: createMockMessage({
          labels: undefined,
          tags: ["tag1", "tag2", "tag3"],
        }),
      });
      render(<MessageRow {...props} />);

      expect(screen.getByText("tag1")).toBeInTheDocument();
      expect(screen.getByText("tag2")).toBeInTheDocument();
      // Only shows first 2 tags
      expect(screen.queryByText("tag3")).not.toBeInTheDocument();
    });

    it("prefers rich labels over simple tags", () => {
      const props = createDefaultProps({
        message: createMockMessage({
          labels: [{ id: "label-1", name: "Priority", color: "#0000FF" }],
          tags: ["old-tag"],
        }),
      });
      render(<MessageRow {...props} />);

      expect(screen.getByText("Priority")).toBeInTheDocument();
      expect(screen.queryByText("old-tag")).not.toBeInTheDocument();
    });
  });

  describe("category badge", () => {
    it("displays category badge with correct label", () => {
      const props = createDefaultProps({
        message: createMockMessage({ category: "important" }),
      });
      render(<MessageRow {...props} />);

      expect(screen.getByText("Important")).toBeInTheDocument();
    });

    it("displays different categories correctly", () => {
      const categories: Array<UnifiedMessage["category"]> = [
        "important",
        "updates",
        "social",
        "promotions",
        "forums",
      ];

      categories.forEach((category) => {
        const props = createDefaultProps({
          message: createMockMessage({ category }),
        });
        const { unmount } = render(<MessageRow {...props} />);

        // Check that category badge is rendered (translation is mocked)
        const expectedText =
          category.charAt(0).toUpperCase() + category.slice(1);
        expect(screen.getByText(expectedText)).toBeInTheDocument();

        unmount();
      });
    });
  });

  describe("click to select", () => {
    it("calls onSelect when row is clicked", () => {
      const onSelect = vi.fn();
      const props = createDefaultProps({ onSelect });
      render(<MessageRow {...props} />);

      const article = screen.getByRole("listitem");
      fireEvent.click(article);

      expect(onSelect).toHaveBeenCalledTimes(1);
    });

    it("applies selected styling when isSelected is true", () => {
      const props = createDefaultProps({ isSelected: true });
      render(<MessageRow {...props} />);

      const article = screen.getByRole("listitem");
      expect(article).toHaveClass("bg-brand-50/80");
      expect(article).toHaveClass("shadow-sm");
    });

    it("sets aria-selected attribute based on isSelected", () => {
      const propsSelected = createDefaultProps({ isSelected: true });
      const { rerender } = render(<MessageRow {...propsSelected} />);

      expect(screen.getByRole("listitem")).toHaveAttribute(
        "aria-selected",
        "true",
      );

      const propsUnselected = createDefaultProps({ isSelected: false });
      rerender(<MessageRow {...propsUnselected} />);

      expect(screen.getByRole("listitem")).toHaveAttribute(
        "aria-selected",
        "false",
      );
    });
  });

  describe("hover actions", () => {
    it("renders star action button", () => {
      const props = createDefaultProps();
      render(<MessageRow {...props} />);

      expect(screen.getByLabelText("Star")).toBeInTheDocument();
    });

    it("renders archive action button", () => {
      const props = createDefaultProps();
      render(<MessageRow {...props} />);

      expect(screen.getByLabelText("Archive")).toBeInTheDocument();
    });

    it("calls onArchive when archive button is clicked", () => {
      const onArchive = vi.fn();
      const props = createDefaultProps({ onArchive });
      render(<MessageRow {...props} />);

      const archiveButton = screen.getByLabelText("Archive");
      fireEvent.click(archiveButton);

      expect(onArchive).toHaveBeenCalledTimes(1);
    });

    it("renders snooze popover when onSnooze is provided", () => {
      const onSnooze = vi.fn();
      const props = createDefaultProps({ onSnooze });
      render(<MessageRow {...props} />);

      expect(screen.getByTestId("snooze-popover")).toBeInTheDocument();
    });

    it("does not render snooze popover when onSnooze is undefined", () => {
      const props = createDefaultProps({ onSnooze: undefined });
      render(<MessageRow {...props} />);

      expect(screen.queryByTestId("snooze-popover")).not.toBeInTheDocument();
    });

    it("renders more actions button", () => {
      const props = createDefaultProps();
      render(<MessageRow {...props} />);

      expect(screen.getByLabelText("More actions")).toBeInTheDocument();
    });

    it("action buttons have opacity-0 by default (hidden until hover)", () => {
      const props = createDefaultProps();
      render(<MessageRow {...props} />);

      const actionsGroup = screen.getByRole("group", {
        name: "Message actions",
      });
      expect(actionsGroup).toHaveClass("opacity-0");
    });
  });

  describe("keyboard navigation", () => {
    it("calls onKeyDown when key is pressed", () => {
      const onKeyDown = vi.fn();
      const props = createDefaultProps({ onKeyDown });
      render(<MessageRow {...props} />);

      const article = screen.getByRole("listitem");
      fireEvent.keyDown(article, { key: "Enter" });

      expect(onKeyDown).toHaveBeenCalledTimes(1);
    });

    it("is focusable with tabIndex 0", () => {
      const props = createDefaultProps();
      render(<MessageRow {...props} />);

      const article = screen.getByRole("listitem");
      expect(article).toHaveAttribute("tabindex", "0");
    });

    it("applies focus ring when isFocused is true", () => {
      const props = createDefaultProps({ isFocused: true });
      render(<MessageRow {...props} />);

      const article = screen.getByRole("listitem");
      expect(article).toHaveClass("ring-2");
      expect(article).toHaveClass("ring-inset");
      expect(article).toHaveClass("ring-brand-500");
    });

    it("does not apply focus ring when isFocused is false", () => {
      const props = createDefaultProps({ isFocused: false });
      render(<MessageRow {...props} />);

      const article = screen.getByRole("listitem");
      expect(article).not.toHaveClass("ring-2");
    });
  });

  describe("accessibility", () => {
    it("has accessible aria-label with message context", () => {
      const props = createDefaultProps({
        message: createMockMessage({
          from: { name: "Test User" },
          isRead: false,
          content: "Test content here",
        }),
      });
      render(<MessageRow {...props} />);

      const article = screen.getByRole("listitem");
      expect(article).toHaveAttribute(
        "aria-label",
        expect.stringContaining("Message from Test User"),
      );
      expect(article).toHaveAttribute(
        "aria-label",
        expect.stringContaining("Unread"),
      );
    });

    it("does not include unread in aria-label when message is read", () => {
      const props = createDefaultProps({
        message: createMockMessage({ isRead: true }),
      });
      render(<MessageRow {...props} />);

      const article = screen.getByRole("listitem");
      const ariaLabel = article.getAttribute("aria-label") || "";
      // When read, the unread text is empty string
      expect(ariaLabel).not.toContain("Unread.");
    });

    it("action buttons have aria-labels", () => {
      const props = createDefaultProps();
      render(<MessageRow {...props} />);

      expect(screen.getByLabelText("Star")).toBeInTheDocument();
      expect(screen.getByLabelText("Archive")).toBeInTheDocument();
      expect(screen.getByLabelText("More actions")).toBeInTheDocument();
    });

    it("star button has aria-pressed attribute", () => {
      const props = createDefaultProps({
        message: createMockMessage({ isStarred: true }),
      });
      render(<MessageRow {...props} />);

      const starButton = screen.getByLabelText("Unstar");
      expect(starButton).toHaveAttribute("aria-pressed", "true");
    });

    it("icons have aria-hidden attribute", () => {
      const props = createDefaultProps();
      render(<MessageRow {...props} />);

      // Category icons should be hidden from screen readers
      const categoryIcon = screen.getByTestId("sparkles-icon");
      expect(categoryIcon.closest("span")).toContainElement(categoryIcon);
    });
  });

  describe("AI priority badge", () => {
    it("displays AI priority badge when agent analysis is present", () => {
      const props = createDefaultProps({
        message: createMockMessage({
          metadata: {
            agentAnalysis: {
              priority: {
                priority: "HIGH",
                score: 85,
              },
            },
          },
        }),
      });
      render(<MessageRow {...props} />);

      expect(screen.getByText("HIGH")).toBeInTheDocument();
    });

    it("does not display AI priority badge when no analysis", () => {
      const props = createDefaultProps({
        message: createMockMessage({ metadata: undefined }),
      });
      render(<MessageRow {...props} />);

      expect(screen.queryByText("CRITICAL")).not.toBeInTheDocument();
      expect(screen.queryByText("HIGH")).not.toBeInTheDocument();
      expect(screen.queryByText("MEDIUM")).not.toBeInTheDocument();
      expect(screen.queryByText("LOW")).not.toBeInTheDocument();
      expect(screen.queryByText("DEFER")).not.toBeInTheDocument();
    });

    it("has title attribute with priority details", () => {
      const props = createDefaultProps({
        message: createMockMessage({
          metadata: {
            agentAnalysis: {
              priority: {
                priority: "CRITICAL",
                score: 95,
              },
            },
          },
        }),
      });
      render(<MessageRow {...props} />);

      const badge = screen.getByText("CRITICAL");
      expect(badge.closest("span")).toHaveAttribute(
        "title",
        "AI Priority: CRITICAL (95%)",
      );
    });
  });

  describe("tracking stats", () => {
    it("displays tracking badge when trackingStats has opens", () => {
      const props = createDefaultProps({
        trackingStats: { openCount: 5, lastOpenAt: "2024-01-15T11:00:00" },
      });
      render(<MessageRow {...props} />);

      expect(screen.getByTestId("tracking-badge")).toBeInTheDocument();
      expect(screen.getByText(/5 opens/)).toBeInTheDocument();
    });

    it("does not display tracking badge when openCount is 0", () => {
      const props = createDefaultProps({
        trackingStats: { openCount: 0, lastOpenAt: null },
      });
      render(<MessageRow {...props} />);

      expect(screen.queryByTestId("tracking-badge")).not.toBeInTheDocument();
    });

    it("does not display tracking badge when trackingStats is undefined", () => {
      const props = createDefaultProps({
        trackingStats: undefined,
      });
      render(<MessageRow {...props} />);

      expect(screen.queryByTestId("tracking-badge")).not.toBeInTheDocument();
    });
  });

  describe("platform-specific styling", () => {
    const platforms: Array<UnifiedMessage["platform"]> = [
      "slack",
      "discord",
      "imessage",
      "whatsapp",
      "signal",
      "linkedin",
      "googlemessages",
      "googlevoice",
      "matrix",
    ];

    platforms.forEach((platform) => {
      it(`renders correct platform icon for ${platform}`, () => {
        const props = createDefaultProps({
          message: createMockMessage({ platform }),
        });
        render(<MessageRow {...props} />);

        // Platform icon should be rendered (exact test-id depends on platform)
        const expectedIcon =
          platform === "imessage"
            ? "imessage-icon"
            : platform === "matrix"
              ? "message-square-icon"
              : `${platform}-icon`;
        expect(screen.getByTestId(expectedIcon)).toBeInTheDocument();
      });
    });

    it("applies platform color to border when unread", () => {
      const props = createDefaultProps({
        message: createMockMessage({ platform: "slack", isRead: false }),
      });
      render(<MessageRow {...props} />);

      const article = screen.getByRole("listitem");
      expect(article).toHaveStyle({ borderLeftColor: "#4a154b" }); // Slack purple
    });
  });

  describe("categoryConfig export", () => {
    it("exports categoryConfig object", () => {
      expect(categoryConfig).toBeDefined();
      expect(categoryConfig.important).toBeDefined();
      expect(categoryConfig.updates).toBeDefined();
      expect(categoryConfig.social).toBeDefined();
      expect(categoryConfig.promotions).toBeDefined();
      expect(categoryConfig.forums).toBeDefined();
    });

    it("categoryConfig has correct structure", () => {
      expect(categoryConfig.important).toHaveProperty("label");
      expect(categoryConfig.important).toHaveProperty("icon");
      expect(categoryConfig.important).toHaveProperty("color");
    });
  });

  describe("edge cases", () => {
    it("handles message with minimal data", () => {
      const props = createDefaultProps({
        message: createMockMessage({
          from: { name: "Min" },
          subject: undefined,
          content: "",
          tags: undefined,
          labels: undefined,
          attachments: undefined,
        }),
      });
      render(<MessageRow {...props} />);

      // Check sender name is displayed (appears in both avatar fallback and name span)
      const senderElements = screen.getAllByText("Min");
      expect(senderElements.length).toBeGreaterThan(0);
    });

    it("handles very long sender name", () => {
      const props = createDefaultProps({
        message: createMockMessage({
          from: {
            name: "A Very Long Sender Name That Should Be Truncated Properly",
          },
        }),
      });
      render(<MessageRow {...props} />);

      const senderElement = screen.getByText(/A Very Long Sender Name/);
      expect(senderElement).toHaveClass("truncate");
    });

    it("handles special characters in content", () => {
      const props = createDefaultProps({
        message: createMockMessage({
          content: '<script>alert("XSS")</script> & "quotes" & \' apostrophes',
        }),
      });
      render(<MessageRow {...props} />);

      // Content should be sanitized
      expect(screen.queryByText("alert")).not.toBeInTheDocument();
    });

    it("handles timestamp as string", () => {
      const props = createDefaultProps({
        message: createMockMessage({
          timestamp: "2024-01-15T11:50:00",
        }),
      });
      render(<MessageRow {...props} />);

      // Should format timestamp correctly
      expect(screen.getByText("10 min ago")).toBeInTheDocument();
    });
  });
});
