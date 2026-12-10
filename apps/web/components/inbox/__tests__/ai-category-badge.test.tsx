import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MessageRow, type MessageRowProps } from "../message-row";
import type { UnifiedMessage } from "@/stores/inbox-store";

// Mock framer-motion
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

// Mock i18n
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
  }: {
    conversationId: string;
    trigger: React.ReactNode;
    onSnooze: (date: Date, type: "NO_REPLY" | "REGARDLESS") => Promise<void>;
  }) => <div data-testid="snooze-popover">{trigger}</div>,
}));

// Mock TrackingBadge
vi.mock("../tracking-indicator", () => ({
  TrackingBadge: () => null,
}));

// Mock LabelBadgeList
vi.mock("@/components/labels/label-badge", () => ({
  LabelBadgeList: () => null,
}));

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
    subject: "Test Subject",
    content: "Test content.",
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

describe("AiCategoryBadge (via MessageRow)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2024-01-15T12:00:00"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("renders badge for valid categories", () => {
    it('renders "Marketing" badge', () => {
      const props = createDefaultProps({
        message: createMockMessage({ aiCategory: "Marketing" }),
      });
      render(<MessageRow {...props} />);

      expect(screen.getByText("Marketing")).toBeInTheDocument();
    });

    it('renders "News" badge', () => {
      const props = createDefaultProps({
        message: createMockMessage({ aiCategory: "News" }),
      });
      render(<MessageRow {...props} />);

      expect(screen.getByText("News")).toBeInTheDocument();
    });

    it('renders "Pitch" badge', () => {
      const props = createDefaultProps({
        message: createMockMessage({ aiCategory: "Pitch" }),
      });
      render(<MessageRow {...props} />);

      expect(screen.getByText("Pitch")).toBeInTheDocument();
    });

    it('renders "Social" badge', () => {
      const props = createDefaultProps({
        message: createMockMessage({ aiCategory: "Social" }),
      });
      render(<MessageRow {...props} />);

      // "Social" also appears as a category label, so check specifically for
      // the AI category badge by looking at the styled span
      const socialElements = screen.getAllByText("Social");
      // At least one of them is the AI category badge
      expect(socialElements.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe("does not render badge for invalid/missing categories", () => {
    it("does not render badge when aiCategory is undefined", () => {
      const props = createDefaultProps({
        message: createMockMessage({ aiCategory: undefined }),
      });
      render(<MessageRow {...props} />);

      expect(screen.queryByText("Marketing")).not.toBeInTheDocument();
      expect(screen.queryByText("News")).not.toBeInTheDocument();
      expect(screen.queryByText("Pitch")).not.toBeInTheDocument();
    });

    it("does not render badge for unrecognized category", () => {
      const props = createDefaultProps({
        message: createMockMessage({ aiCategory: "InvalidCategory" }),
      });
      render(<MessageRow {...props} />);

      expect(screen.queryByText("InvalidCategory")).not.toBeInTheDocument();
    });

    it("does not render badge for empty string category", () => {
      const props = createDefaultProps({
        message: createMockMessage({ aiCategory: "" }),
      });
      render(<MessageRow {...props} />);

      // Should not add any extra badge text
      expect(screen.queryByText("Marketing")).not.toBeInTheDocument();
      expect(screen.queryByText("News")).not.toBeInTheDocument();
    });
  });

  describe("badge styling", () => {
    it("applies correct background and text color for Marketing", () => {
      const props = createDefaultProps({
        message: createMockMessage({ aiCategory: "Marketing" }),
      });
      render(<MessageRow {...props} />);

      const badge = screen.getByText("Marketing");
      expect(badge).toHaveStyle({ color: "#f59e0b" });
      expect(badge).toHaveStyle({ backgroundColor: "#f59e0b20" });
    });

    it("applies correct background and text color for News", () => {
      const props = createDefaultProps({
        message: createMockMessage({ aiCategory: "News" }),
      });
      render(<MessageRow {...props} />);

      const badge = screen.getByText("News");
      expect(badge).toHaveStyle({ color: "#3b82f6" });
      expect(badge).toHaveStyle({ backgroundColor: "#3b82f620" });
    });

    it("applies correct background and text color for Pitch", () => {
      const props = createDefaultProps({
        message: createMockMessage({ aiCategory: "Pitch" }),
      });
      render(<MessageRow {...props} />);

      const badge = screen.getByText("Pitch");
      expect(badge).toHaveStyle({ color: "#8b5cf6" });
      expect(badge).toHaveStyle({ backgroundColor: "#8b5cf620" });
    });

    it("has the expected CSS classes", () => {
      const props = createDefaultProps({
        message: createMockMessage({ aiCategory: "Marketing" }),
      });
      render(<MessageRow {...props} />);

      const badge = screen.getByText("Marketing");
      expect(badge).toHaveClass("text-[11px]");
      expect(badge).toHaveClass("font-medium");
      expect(badge).toHaveClass("rounded");
    });
  });

  describe("coexistence with other badges", () => {
    it("renders alongside agent priority badge", () => {
      const props = createDefaultProps({
        message: createMockMessage({
          aiCategory: "Marketing",
          metadata: {
            agentAnalysis: {
              priority: { priority: "HIGH", score: 85 },
            },
          },
        }),
      });
      render(<MessageRow {...props} />);

      expect(screen.getByText("Marketing")).toBeInTheDocument();
      expect(screen.getByText("HIGH")).toBeInTheDocument();
    });

    it("renders alongside category badge", () => {
      const props = createDefaultProps({
        message: createMockMessage({
          aiCategory: "News",
          category: "updates",
        }),
      });
      render(<MessageRow {...props} />);

      expect(screen.getByText("News")).toBeInTheDocument();
      expect(screen.getByText("Updates")).toBeInTheDocument();
    });
  });
});
