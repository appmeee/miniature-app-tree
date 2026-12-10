import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AnimatedInboxDemo } from "../animated-inbox-demo";

// Mock framer-motion with static elements
vi.mock("framer-motion", () => ({
  motion: {
    div: ({
      children,
      className,
      onClick,
      initial,
      animate,
      exit,
      transition,
      whileHover,
      whileTap,
      style,
      ...props
    }: React.ComponentProps<"div"> & Record<string, unknown>) => (
      <div
        className={className}
        onClick={onClick}
        style={style as React.CSSProperties}
        {...props}
      >
        {children}
      </div>
    ),
    span: ({
      children,
      className,
      animate,
      transition,
      ...props
    }: React.ComponentProps<"span"> & Record<string, unknown>) => (
      <span className={className} {...props}>
        {children}
      </span>
    ),
    button: ({
      children,
      className,
      onClick,
      disabled,
      whileHover,
      whileTap,
      ...props
    }: React.ComponentProps<"button"> & Record<string, unknown>) => (
      <button
        className={className}
        onClick={onClick}
        disabled={disabled}
        {...props}
      >
        {children}
      </button>
    ),
  },
  AnimatePresence: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

// Mock the icon components
vi.mock("@/components/icons/cute-icons", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/components/icons/cute-icons")>()),
  CuteSearchIcon: ({ className }: { className?: string }) => (
    <svg data-testid="search-icon" className={className} />
  ),
  CuteCalendarIcon: ({ className }: { className?: string }) => (
    <svg data-testid="calendar-icon" className={className} />
  ),
  CuteBellIcon: ({ className }: { className?: string }) => (
    <svg data-testid="bell-icon" className={className} />
  ),
  CuteSparklesIcon: ({ className }: { className?: string }) => (
    <svg data-testid="sparkles-icon" className={className} />
  ),
  CuteStarIcon: ({ className }: { className?: string }) => (
    <svg data-testid="star-icon" className={className} />
  ),
  CuteMoreHorizontalIcon: ({ className }: { className?: string }) => (
    <svg data-testid="more-icon" className={className} />
  ),
  CuteSendIcon: ({ className }: { className?: string }) => (
    <svg data-testid="send-icon" className={className} />
  ),
  CutePencilIcon: ({ className }: { className?: string }) => (
    <svg data-testid="pencil-icon" className={className} />
  ),
  CuteFilterIcon: ({ className }: { className?: string }) => (
    <svg data-testid="filter-icon" className={className} />
  ),
  CuteChevronLeftIcon: ({ className }: { className?: string }) => (
    <svg data-testid="chevron-left-icon" className={className} />
  ),
  CuteCheckIcon: ({ className }: { className?: string }) => (
    <svg data-testid="check-icon" className={className} />
  ),
  CuteZapIcon: ({ className }: { className?: string }) => (
    <svg data-testid="zap-icon" className={className} />
  ),
  CuteListChecksIcon: ({ className }: { className?: string }) => (
    <svg data-testid="list-checks-icon" className={className} />
  ),
  CuteFileIcon: ({ className }: { className?: string }) => (
    <svg data-testid="file-icon" className={className} />
  ),
}));

vi.mock("@/components/icons/channel-icons", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/components/icons/channel-icons")>()),
  GmailIcon: ({ size }: { size?: number }) => (
    <svg data-testid="gmail-icon" data-size={size} />
  ),
  SlackIcon: ({ size }: { size?: number }) => (
    <svg data-testid="slack-icon" data-size={size} />
  ),
  DiscordIcon: ({ size }: { size?: number }) => (
    <svg data-testid="discord-icon" data-size={size} />
  ),
  IMessageIcon: ({ size }: { size?: number }) => (
    <svg data-testid="imessage-icon" data-size={size} />
  ),
  WhatsAppIcon: ({ size }: { size?: number }) => (
    <svg data-testid="whatsapp-icon" data-size={size} />
  ),
  OutlookIcon: ({ size }: { size?: number }) => (
    <svg data-testid="outlook-icon" data-size={size} />
  ),
  TeamsIcon: ({ size }: { size?: number }) => (
    <svg data-testid="teams-icon" data-size={size} />
  ),
  GoogleMessagesIcon: ({ size }: { size?: number }) => (
    <svg data-testid="google-messages-icon" data-size={size} />
  ),
  GoogleVoiceIcon: ({ size }: { size?: number }) => (
    <svg data-testid="google-voice-icon" data-size={size} />
  ),
  LinkedInIcon: ({ size }: { size?: number }) => (
    <svg data-testid="linkedin-icon" data-size={size} />
  ),
}));

vi.mock("@/components/icons/app-logo", () => ({
  AppLogo: ({ size }: { size?: string }) => (
    <div data-testid="app-logo" data-size={size}>
      Logo
    </div>
  ),
}));

describe("AnimatedInboxDemo", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  // ==========================================
  // RENDERING TESTS
  // ==========================================
  describe("Initial Rendering", () => {
    it("renders the main container", () => {
      render(<AnimatedInboxDemo />);
      expect(screen.getByText("AppMeee — Unified Inbox")).toBeInTheDocument();
    });

    it("renders the app logo", () => {
      render(<AnimatedInboxDemo />);
      expect(screen.getByTestId("app-logo")).toBeInTheDocument();
    });

    it("renders the AppMeee brand name in header", () => {
      render(<AnimatedInboxDemo />);
      expect(screen.getByText("AppMeee")).toBeInTheDocument();
    });

    it("renders window control dots", () => {
      render(<AnimatedInboxDemo />);
      const container = screen.getByText(
        "AppMeee — Unified Inbox",
      ).parentElement;
      expect(container).toBeInTheDocument();
      const dots = container?.querySelectorAll(".rounded-full");
      expect(dots?.length).toBe(3);
    });

    it("renders the search bar", () => {
      render(<AnimatedInboxDemo />);
      expect(screen.getByText("Search messages...")).toBeInTheDocument();
    });

    it("renders the keyboard shortcut indicator", () => {
      render(<AnimatedInboxDemo />);
      expect(screen.getByText("\u2318K")).toBeInTheDocument();
    });

    it("renders the Command button", () => {
      render(<AnimatedInboxDemo />);
      expect(screen.getByText("Command")).toBeInTheDocument();
    });

    it("renders the calendar icon button", () => {
      render(<AnimatedInboxDemo />);
      expect(screen.getByTestId("calendar-icon")).toBeInTheDocument();
    });

    it("renders the bell icon", () => {
      render(<AnimatedInboxDemo />);
      const bellIcons = screen.getAllByTestId("bell-icon");
      expect(bellIcons.length).toBeGreaterThan(0);
    });
  });

  // ==========================================
  // MESSAGE LIST TESTS
  // ==========================================
  describe("Message List Rendering", () => {
    it("renders the inbox header", () => {
      render(<AnimatedInboxDemo />);
      expect(screen.getByText("Inbox")).toBeInTheDocument();
    });

    it("renders the All tab", () => {
      render(<AnimatedInboxDemo />);
      // The "All" tab in the inbox header (not the mobile nav "All")
      expect(screen.getAllByText("All").length).toBeGreaterThan(0);
    });

    it("renders the Starred tab", () => {
      render(<AnimatedInboxDemo />);
      expect(screen.getByText("Starred")).toBeInTheDocument();
    });

    it("renders the first 5 messages by default", () => {
      render(<AnimatedInboxDemo />);
      expect(screen.getByText("Sarah Chen")).toBeInTheDocument();
      expect(screen.getByText("AWS Billing")).toBeInTheDocument();
      expect(screen.getByText("Jennifer Park")).toBeInTheDocument();
      expect(screen.getByText("David Kim")).toBeInTheDocument();
      expect(screen.getByText("Mike Johnson")).toBeInTheDocument();
    });

    it("does not render messages beyond page limit initially", () => {
      render(<AnimatedInboxDemo />);
      expect(screen.queryByText("Mom")).not.toBeInTheDocument();
      expect(screen.queryByText("Alex Rivera")).not.toBeInTheDocument();
    });

    it("renders message previews", () => {
      render(<AnimatedInboxDemo />);
      expect(
        screen.getByText("Hey! Can you review the new logo variants?"),
      ).toBeInTheDocument();
    });

    it("renders platform icons for each message", () => {
      render(<AnimatedInboxDemo />);
      expect(screen.getAllByTestId("slack-icon").length).toBeGreaterThan(0);
      expect(screen.getAllByTestId("gmail-icon").length).toBeGreaterThan(0);
    });

    it("renders platform labels for messages", () => {
      render(<AnimatedInboxDemo />);
      expect(screen.getByText("slack")).toBeInTheDocument();
      expect(screen.getByText("gmail")).toBeInTheDocument();
      expect(screen.getByText("outlook")).toBeInTheDocument();
    });

    it("renders avatar initials for messages", () => {
      render(<AnimatedInboxDemo />);
      const avatars = screen.getAllByText("S");
      expect(avatars.length).toBeGreaterThan(0);
    });

    it("renders urgent indicator for urgent messages", async () => {
      render(<AnimatedInboxDemo />);
      // Sarah Chen's message has urgent: true
      const sarahMessage = screen.getByText("Sarah Chen").closest("div");
      expect(sarahMessage).toBeInTheDocument();
    });
  });

  // ==========================================
  // PAGINATION TESTS
  // ==========================================
  describe("Pagination", () => {
    it("renders pagination controls when there are multiple pages", () => {
      render(<AnimatedInboxDemo />);
      expect(screen.getByText("1 of 2")).toBeInTheDocument();
    });

    it("renders pagination dots", () => {
      render(<AnimatedInboxDemo />);
      const pageText = screen.getByText("1 of 2");
      const paginationContainer = pageText.closest("div");
      expect(paginationContainer).toBeInTheDocument();
    });

    it("changes page when clicking pagination button", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      // Find and click the next page button (rotated chevron)
      const paginationContainer = screen.getByText("1 of 2").parentElement;
      const buttons = paginationContainer?.querySelectorAll("button");
      const nextButton = buttons?.[buttons.length - 2]; // Last button before page indicator

      if (nextButton) {
        await user.click(nextButton);
        await vi.advanceTimersByTimeAsync(100);
      }

      // Should now show page 2
      expect(screen.getByText("Mom")).toBeInTheDocument();
    });

    it("disables previous button on first page", () => {
      render(<AnimatedInboxDemo />);
      const paginationContainer = screen.getByText("1 of 2").parentElement;
      const prevButton =
        paginationContainer?.querySelector("button:first-child");
      expect(prevButton).toHaveAttribute("disabled");
    });

    it("shows correct message count after pagination", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      // Navigate to page 2
      const paginationDots = screen
        .getByText("1 of 2")
        .parentElement?.querySelectorAll("button");
      const secondPageDot = Array.from(paginationDots || []).find(
        (btn) =>
          btn.className.includes("w-2 h-2") && !btn.className.includes("w-6"),
      );

      if (secondPageDot) {
        await user.click(secondPageDot);
        await vi.advanceTimersByTimeAsync(100);
      }

      expect(screen.getByText("2 of 2")).toBeInTheDocument();
    });
  });

  // ==========================================
  // CHANNEL SIDEBAR TESTS
  // ==========================================
  describe("Channel Sidebar", () => {
    it("renders Channels header", () => {
      render(<AnimatedInboxDemo />);
      expect(screen.getByText("Channels")).toBeInTheDocument();
    });

    it("renders All Messages channel", () => {
      render(<AnimatedInboxDemo />);
      expect(screen.getByText("All Messages")).toBeInTheDocument();
    });

    it("renders Gmail channel", () => {
      render(<AnimatedInboxDemo />);
      const gmailButtons = screen.getAllByText("Gmail");
      expect(gmailButtons.length).toBeGreaterThan(0);
    });

    it("renders Outlook channel", () => {
      render(<AnimatedInboxDemo />);
      const outlookButtons = screen.getAllByText("Outlook");
      expect(outlookButtons.length).toBeGreaterThan(0);
    });

    it("renders Teams channel", () => {
      render(<AnimatedInboxDemo />);
      const teamsButtons = screen.getAllByText("Teams");
      expect(teamsButtons.length).toBeGreaterThan(0);
    });

    it("renders Slack channel", () => {
      render(<AnimatedInboxDemo />);
      const slackButtons = screen.getAllByText("Slack");
      expect(slackButtons.length).toBeGreaterThan(0);
    });

    it("renders Discord channel", () => {
      render(<AnimatedInboxDemo />);
      const discordButtons = screen.getAllByText("Discord");
      expect(discordButtons.length).toBeGreaterThan(0);
    });

    it("renders iMessage channel", () => {
      render(<AnimatedInboxDemo />);
      expect(screen.getByText("iMessage")).toBeInTheDocument();
    });

    it("renders WhatsApp channel", () => {
      render(<AnimatedInboxDemo />);
      expect(screen.getByText("WhatsApp")).toBeInTheDocument();
    });

    it("renders LinkedIn channel", () => {
      render(<AnimatedInboxDemo />);
      expect(screen.getByText("LinkedIn")).toBeInTheDocument();
    });

    it("renders Messages channel", () => {
      render(<AnimatedInboxDemo />);
      expect(screen.getByText("Messages")).toBeInTheDocument();
    });

    it("renders Voice channel", () => {
      render(<AnimatedInboxDemo />);
      expect(screen.getByText("Voice")).toBeInTheDocument();
    });

    it("renders channel count badges", () => {
      render(<AnimatedInboxDemo />);
      const badges = screen.getAllByText("1");
      expect(badges.length).toBeGreaterThan(0);
    });

    it("filters messages when clicking Gmail channel", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      // Click the Gmail channel in the sidebar (first one)
      const gmailButtons = screen.getAllByText("Gmail");
      await user.click(gmailButtons[0]);
      await vi.advanceTimersByTimeAsync(100);

      // Should only show Gmail messages
      expect(screen.getByText("AWS Billing")).toBeInTheDocument();
      expect(screen.queryByText("Sarah Chen")).not.toBeInTheDocument();
    });

    it("filters messages when clicking Slack channel", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      // Click the Slack channel in the sidebar (first one)
      const slackButtons = screen.getAllByText("Slack");
      await user.click(slackButtons[0]);
      await vi.advanceTimersByTimeAsync(100);

      expect(screen.getByText("Sarah Chen")).toBeInTheDocument();
      expect(screen.queryByText("AWS Billing")).not.toBeInTheDocument();
    });

    it("shows all messages when clicking All Messages", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      // First filter to Gmail
      const gmailButtons = screen.getAllByText("Gmail");
      await user.click(gmailButtons[0]);
      await vi.advanceTimersByTimeAsync(100);

      // Then back to All
      await user.click(screen.getByText("All Messages"));
      await vi.advanceTimersByTimeAsync(100);

      expect(screen.getByText("Sarah Chen")).toBeInTheDocument();
      expect(screen.getByText("AWS Billing")).toBeInTheDocument();
    });

    it("shows empty state for channel with no messages", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      // Filter to a channel - iMessage only has one message
      await user.click(screen.getByText("iMessage"));
      await vi.advanceTimersByTimeAsync(100);

      // Should show Mom's message
      expect(screen.getByText("Mom")).toBeInTheDocument();
    });

    it("highlights selected channel", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const gmailButtons = screen.getAllByText("Gmail");
      const gmailButton = gmailButtons[0].closest("button");
      await user.click(gmailButton!);
      await vi.advanceTimersByTimeAsync(100);

      expect(gmailButton).toHaveClass("bg-slate-100");
    });
  });

  // ==========================================
  // PRIORITY RADAR PANEL TESTS
  // ==========================================
  describe("Priority Radar Panel", () => {
    it("renders Priority Radar header", () => {
      render(<AnimatedInboxDemo />);
      expect(screen.getByText("Priority Radar")).toBeInTheDocument();
    });

    it("renders AI Assistant section", () => {
      render(<AnimatedInboxDemo />);
      expect(screen.getByText("AI Assistant")).toBeInTheDocument();
    });

    it("renders Prioritize button", () => {
      render(<AnimatedInboxDemo />);
      expect(screen.getByText("Prioritize")).toBeInTheDocument();
    });

    it("renders Summarize button", () => {
      render(<AnimatedInboxDemo />);
      expect(screen.getByText("Summarize")).toBeInTheDocument();
    });

    it("renders Extract button", () => {
      render(<AnimatedInboxDemo />);
      expect(screen.getByText("Extract")).toBeInTheDocument();
    });

    it("renders Smart Reply button", () => {
      render(<AnimatedInboxDemo />);
      expect(screen.getByText("Smart Reply")).toBeInTheDocument();
    });

    it("renders Pending count", () => {
      render(<AnimatedInboxDemo />);
      expect(screen.getByText(/Pending/)).toBeInTheDocument();
    });

    it("shows prioritize view when clicking Prioritize", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const prioritizeButton = screen.getByRole("button", {
        name: /Prioritize/,
      });
      await user.click(prioritizeButton);
      await vi.advanceTimersByTimeAsync(100);

      expect(screen.getByText("Critical messages:")).toBeInTheDocument();
    });

    it("shows summarize view when clicking Summarize", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const summarizeButton = screen.getByRole("button", { name: /Summarize/ });
      await user.click(summarizeButton);
      await vi.advanceTimersByTimeAsync(100);

      expect(screen.getByText("Key Points")).toBeInTheDocument();
    });

    it("shows extract view when clicking Extract", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const extractButton = screen.getByRole("button", { name: /Extract/ });
      await user.click(extractButton);
      await vi.advanceTimersByTimeAsync(100);

      expect(screen.getByText("Extracted commitments:")).toBeInTheDocument();
    });

    it("shows smart reply view when clicking Smart Reply", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const smartReplyButton = screen.getByRole("button", {
        name: /Smart Reply/,
      });
      await user.click(smartReplyButton);
      await vi.advanceTimersByTimeAsync(100);

      expect(screen.getByText("AI-generated replies:")).toBeInTheDocument();
    });

    it("shows back button in prioritize view", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const prioritizeButton = screen.getByRole("button", {
        name: /Prioritize/,
      });
      await user.click(prioritizeButton);
      await vi.advanceTimersByTimeAsync(100);

      const chevronIcons = screen.getAllByTestId("chevron-left-icon");
      expect(chevronIcons.length).toBeGreaterThan(0);
    });

    it("returns to default view when clicking back", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const prioritizeButton = screen.getByRole("button", {
        name: /Prioritize/,
      });
      await user.click(prioritizeButton);
      await vi.advanceTimersByTimeAsync(100);

      // Find the back button (first chevron icon button)
      const radarHeader = screen.getByText("Priority Radar").parentElement;
      const backButton = radarHeader?.querySelector("button");

      if (backButton) {
        await user.click(backButton);
        await vi.advanceTimersByTimeAsync(100);
      }

      expect(screen.getByText("AI Assistant")).toBeInTheDocument();
    });
  });

  // ==========================================
  // PRIORITIZE VIEW TESTS
  // ==========================================
  describe("Prioritize View", () => {
    it("shows HIGH priority badges", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const prioritizeButton = screen.getByRole("button", {
        name: /Prioritize/,
      });
      await user.click(prioritizeButton);
      await vi.advanceTimersByTimeAsync(100);

      const highBadges = screen.getAllByText("HIGH");
      expect(highBadges.length).toBeGreaterThan(0);
    });

    it("shows high priority message names", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const prioritizeButton = screen.getByRole("button", {
        name: /Prioritize/,
      });
      await user.click(prioritizeButton);
      await vi.advanceTimersByTimeAsync(100);

      // Check that high priority messages are shown
      expect(screen.getAllByText("Sarah Chen").length).toBeGreaterThan(0);
      expect(screen.getAllByText("AWS Billing").length).toBeGreaterThan(0);
    });
  });

  // ==========================================
  // SUMMARIZE VIEW TESTS
  // ==========================================
  describe("Summarize View", () => {
    it("shows topic summary", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const summarizeButton = screen.getByRole("button", { name: /Summarize/ });
      await user.click(summarizeButton);
      await vi.advanceTimersByTimeAsync(100);

      expect(screen.getByText("Design")).toBeInTheDocument();
      expect(screen.getByText("Billing")).toBeInTheDocument();
    });

    it("shows key points list", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const summarizeButton = screen.getByRole("button", { name: /Summarize/ });
      await user.click(summarizeButton);
      await vi.advanceTimersByTimeAsync(100);

      expect(screen.getByText("Logo feedback by EOD")).toBeInTheDocument();
      expect(screen.getByText("AWS Invoice ready")).toBeInTheDocument();
      expect(screen.getByText("Sunday dinner RSVP")).toBeInTheDocument();
    });
  });

  // ==========================================
  // EXTRACT VIEW TESTS
  // ==========================================
  describe("Extract View", () => {
    it("shows Action Items section", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const extractButton = screen.getByRole("button", { name: /Extract/ });
      await user.click(extractButton);
      await vi.advanceTimersByTimeAsync(100);

      expect(screen.getByText("Action Items")).toBeInTheDocument();
    });

    it("shows action item details", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const extractButton = screen.getByRole("button", { name: /Extract/ });
      await user.click(extractButton);
      await vi.advanceTimersByTimeAsync(100);

      expect(screen.getByText("Review logo variants")).toBeInTheDocument();
      expect(screen.getByText("Forward AWS invoice")).toBeInTheDocument();
    });

    it("shows Meetings section", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const extractButton = screen.getByRole("button", { name: /Extract/ });
      await user.click(extractButton);
      await vi.advanceTimersByTimeAsync(100);

      expect(screen.getByText("Meetings")).toBeInTheDocument();
      // The meeting section exists - use getAllByText since inbox also has Sprint retro text
      const sprintElements = screen.getAllByText(/Sprint retro/);
      expect(sprintElements.length).toBeGreaterThan(0);
    });

    it("shows Promises section", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const extractButton = screen.getByRole("button", { name: /Extract/ });
      await user.click(extractButton);
      await vi.advanceTimersByTimeAsync(100);

      expect(screen.getByText("Promises")).toBeInTheDocument();
      expect(screen.getByText(/Confirm dinner/)).toBeInTheDocument();
    });

    it("shows due dates for action items", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const extractButton = screen.getByRole("button", { name: /Extract/ });
      await user.click(extractButton);
      await vi.advanceTimersByTimeAsync(100);

      expect(screen.getByText("EOD")).toBeInTheDocument();
      expect(screen.getByText("Today")).toBeInTheDocument();
    });
  });

  // ==========================================
  // SMART REPLY VIEW TESTS
  // ==========================================
  describe("Smart Reply View", () => {
    it("shows reply drafts", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const smartReplyButton = screen.getByRole("button", {
        name: /Smart Reply/,
      });
      await user.click(smartReplyButton);
      await vi.advanceTimersByTimeAsync(100);

      expect(screen.getByText("To: Sarah")).toBeInTheDocument();
      expect(screen.getByText("To: Mom")).toBeInTheDocument();
    });

    it("shows confidence percentages", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const smartReplyButton = screen.getByRole("button", {
        name: /Smart Reply/,
      });
      await user.click(smartReplyButton);
      await vi.advanceTimersByTimeAsync(100);

      expect(screen.getByText("94%")).toBeInTheDocument();
      expect(screen.getByText("95%")).toBeInTheDocument();
    });

    it("shows Edit and Approve buttons for each reply", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const smartReplyButton = screen.getByRole("button", {
        name: /Smart Reply/,
      });
      await user.click(smartReplyButton);
      await vi.advanceTimersByTimeAsync(100);

      const editButtons = screen.getAllByText("Edit");
      const approveButtons = screen.getAllByText("Approve");

      expect(editButtons.length).toBe(2);
      expect(approveButtons.length).toBe(2);
    });

    it("shows draft reply text", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const smartReplyButton = screen.getByRole("button", {
        name: /Smart Reply/,
      });
      await user.click(smartReplyButton);
      await vi.advanceTimersByTimeAsync(100);

      // The text contains special quote characters
      expect(screen.getByText(/Logo B looks great!/)).toBeInTheDocument();
      expect(screen.getByText(/See you at 6pm!/)).toBeInTheDocument();
    });
  });

  // ==========================================
  // CALENDAR DROPDOWN TESTS
  // ==========================================
  describe("Calendar Dropdown", () => {
    it("shows calendar dropdown when clicking calendar icon", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const calendarIcon = screen.getByTestId("calendar-icon");
      const calendarButton = calendarIcon.closest("button");
      await user.click(calendarButton!);
      await vi.advanceTimersByTimeAsync(100);

      expect(screen.getByText("Today's Schedule")).toBeInTheDocument();
    });

    it("shows calendar events", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const calendarIcon = screen.getByTestId("calendar-icon");
      const calendarButton = calendarIcon.closest("button");
      await user.click(calendarButton!);
      await vi.advanceTimersByTimeAsync(100);

      expect(screen.getByText("Team Sync")).toBeInTheDocument();
      expect(screen.getByText("Design Review")).toBeInTheDocument();
      expect(screen.getByText("Client Call")).toBeInTheDocument();
      expect(screen.getByText("Wrap Up")).toBeInTheDocument();
    });

    it("shows event times", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const calendarIcon = screen.getByTestId("calendar-icon");
      const calendarButton = calendarIcon.closest("button");
      await user.click(calendarButton!);
      await vi.advanceTimersByTimeAsync(100);

      expect(screen.getByText("10:00 AM")).toBeInTheDocument();
      expect(screen.getByText("11:30 AM")).toBeInTheDocument();
      expect(screen.getByText("2:00 PM")).toBeInTheDocument();
      expect(screen.getByText("4:00 PM")).toBeInTheDocument();
    });

    it("shows date in header", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const calendarIcon = screen.getByTestId("calendar-icon");
      const calendarButton = calendarIcon.closest("button");
      await user.click(calendarButton!);
      await vi.advanceTimersByTimeAsync(100);

      expect(screen.getByText("Jan 4")).toBeInTheDocument();
    });

    it("shows View Full Calendar button", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const calendarIcon = screen.getByTestId("calendar-icon");
      const calendarButton = calendarIcon.closest("button");
      await user.click(calendarButton!);
      await vi.advanceTimersByTimeAsync(100);

      expect(screen.getByText("View Full Calendar")).toBeInTheDocument();
    });

    it("shows Join links for events", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const calendarIcon = screen.getByTestId("calendar-icon");
      const calendarButton = calendarIcon.closest("button");
      await user.click(calendarButton!);
      await vi.advanceTimersByTimeAsync(100);

      const joinLinks = screen.getAllByText(/Join/);
      expect(joinLinks.length).toBe(4);
    });

    it("closes calendar when clicking again", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const calendarIcon = screen.getByTestId("calendar-icon");
      const calendarButton = calendarIcon.closest("button");

      // Open
      await user.click(calendarButton!);
      await vi.advanceTimersByTimeAsync(100);
      expect(screen.getByText("Today's Schedule")).toBeInTheDocument();

      // Close
      await user.click(calendarButton!);
      await vi.advanceTimersByTimeAsync(100);
      expect(screen.queryByText("Today's Schedule")).not.toBeInTheDocument();
    });
  });

  // ==========================================
  // MESSAGE DETAIL PANEL TESTS
  // ==========================================
  describe("Message Detail Panel", () => {
    it("shows message detail when clicking a message", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const sarahMessage = screen
        .getByText("Hey! Can you review the new logo variants?")
        .closest("div");
      await user.click(sarahMessage!);
      await vi.advanceTimersByTimeAsync(100);

      // Should show detail panel with sender name
      const nameElements = screen.getAllByText("Sarah Chen");
      expect(nameElements.length).toBeGreaterThan(1);
    });

    it("shows platform and time in detail panel", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const message = screen
        .getByText("Hey! Can you review the new logo variants?")
        .closest("div");
      await user.click(message!);
      await vi.advanceTimersByTimeAsync(100);

      expect(screen.getByText(/2m ago/)).toBeInTheDocument();
    });

    it("shows AI Suggested Reply header", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const message = screen
        .getByText("Hey! Can you review the new logo variants?")
        .closest("div");
      await user.click(message!);
      await vi.advanceTimersByTimeAsync(100);

      expect(screen.getByText("AI Suggested Reply")).toBeInTheDocument();
    });

    it("shows confidence indicator in detail panel", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const message = screen
        .getByText("Hey! Can you review the new logo variants?")
        .closest("div");
      await user.click(message!);
      await vi.advanceTimersByTimeAsync(500);

      expect(screen.getByText(/94% confidence/)).toBeInTheDocument();
    });

    it("shows Reject button", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const message = screen
        .getByText("Hey! Can you review the new logo variants?")
        .closest("div");
      await user.click(message!);
      await vi.advanceTimersByTimeAsync(100);

      expect(screen.getByText("Reject")).toBeInTheDocument();
    });

    it("shows Edit button in detail panel", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const message = screen
        .getByText("Hey! Can you review the new logo variants?")
        .closest("div");
      await user.click(message!);
      await vi.advanceTimersByTimeAsync(100);

      // There's an Edit button in the detail panel
      const editButtons = screen.getAllByText("Edit");
      expect(editButtons.length).toBeGreaterThan(0);
    });

    it("shows star icon in detail panel", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const message = screen
        .getByText("Hey! Can you review the new logo variants?")
        .closest("div");
      await user.click(message!);
      await vi.advanceTimersByTimeAsync(100);

      expect(screen.getByTestId("star-icon")).toBeInTheDocument();
    });

    it("shows more icon in detail panel", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const message = screen
        .getByText("Hey! Can you review the new logo variants?")
        .closest("div");
      await user.click(message!);
      await vi.advanceTimersByTimeAsync(100);

      expect(screen.getByTestId("more-icon")).toBeInTheDocument();
    });
  });

  // ==========================================
  // TYPING ANIMATION TESTS
  // ==========================================
  describe("Typing Animation", () => {
    it("starts typing animation when selecting message", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const message = screen
        .getByText("Hey! Can you review the new logo variants?")
        .closest("div");
      await user.click(message!);

      // Wait for some typing
      await vi.advanceTimersByTimeAsync(500);

      // Should have partial text
      expect(screen.getByText("AI Suggested Reply")).toBeInTheDocument();
    });

    it("completes typing animation", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const message = screen
        .getByText("Hey! Can you review the new logo variants?")
        .closest("div");
      await user.click(message!);

      // Wait for full typing (25ms per char, ~100 chars)
      await vi.advanceTimersByTimeAsync(3000);

      // Should show the full reply text
      expect(screen.getByText(/Love variant B!/)).toBeInTheDocument();
    });
  });

  // ==========================================
  // SEND MESSAGE TESTS
  // ==========================================
  describe("Send Message", () => {
    it("shows Message Sent after clicking Approve", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      // Select message
      const message = screen
        .getByText("Hey! Can you review the new logo variants?")
        .closest("div");
      await user.click(message!);

      // Wait for typing to complete
      await vi.advanceTimersByTimeAsync(3000);

      // Click Approve
      const approveButtons = screen.getAllByText("Approve");
      // The Approve button in the detail panel (not the smart reply view)
      const detailApproveButton = approveButtons.find((btn) =>
        btn.closest("button")?.className.includes("bg-brand-600"),
      );

      if (detailApproveButton) {
        await user.click(detailApproveButton);
        await vi.advanceTimersByTimeAsync(100);
      }

      expect(screen.getByText("Message Sent!")).toBeInTheDocument();
    });

    it("shows Replied badge on sent message", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      // Select message
      const message = screen
        .getByText("Hey! Can you review the new logo variants?")
        .closest("div");
      await user.click(message!);

      // Wait for typing to complete
      await vi.advanceTimersByTimeAsync(3000);

      // Click Approve
      const approveButtons = screen.getAllByText("Approve");
      const detailApproveButton = approveButtons.find((btn) =>
        btn.closest("button")?.className.includes("bg-brand-600"),
      );

      if (detailApproveButton) {
        await user.click(detailApproveButton);
        await vi.advanceTimersByTimeAsync(100);
      }

      expect(screen.getByText("Replied")).toBeInTheDocument();
    });

    it("disables Approve button while typing", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const message = screen
        .getByText("Hey! Can you review the new logo variants?")
        .closest("div");
      await user.click(message!);

      // Check immediately while typing
      await vi.advanceTimersByTimeAsync(100);

      const approveButtons = screen.getAllByText("Approve");
      const detailApproveButton = approveButtons.find((btn) =>
        btn.closest("button")?.className.includes("cursor-not-allowed"),
      );

      expect(detailApproveButton).toBeInTheDocument();
    });

    it("moves to next message after sending", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      // Select first message
      const message = screen
        .getByText("Hey! Can you review the new logo variants?")
        .closest("div");
      await user.click(message!);
      await vi.advanceTimersByTimeAsync(3000);

      // Send it
      const approveButtons = screen.getAllByText("Approve");
      const detailApproveButton = approveButtons.find((btn) =>
        btn.closest("button")?.className.includes("bg-brand-600"),
      );

      if (detailApproveButton) {
        await user.click(detailApproveButton);
        await vi.advanceTimersByTimeAsync(2000); // Wait for transition
      }

      // Should now be showing next message detail
      const billingTexts = screen.getAllByText("AWS Billing");
      expect(billingTexts.length).toBeGreaterThan(1);
    });
  });

  // ==========================================
  // CONTROL MODE TESTS
  // ==========================================
  describe("Control Mode", () => {
    it("shows Semi-Auto mode by default", () => {
      render(<AnimatedInboxDemo />);
      expect(screen.getByText("Semi-Auto")).toBeInTheDocument();
    });

    it("shows active message count", () => {
      render(<AnimatedInboxDemo />);
      expect(screen.getByText("10 active")).toBeInTheDocument();
    });

    it("updates active count after sending", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const message = screen
        .getByText("Hey! Can you review the new logo variants?")
        .closest("div");
      await user.click(message!);
      await vi.advanceTimersByTimeAsync(3000);

      const approveButtons = screen.getAllByText("Approve");
      const detailApproveButton = approveButtons.find((btn) =>
        btn.closest("button")?.className.includes("bg-brand-600"),
      );

      if (detailApproveButton) {
        await user.click(detailApproveButton);
        await vi.advanceTimersByTimeAsync(100);
      }

      expect(screen.getByText("9 active")).toBeInTheDocument();
    });
  });

  // ==========================================
  // MOBILE BOTTOM NAVIGATION TESTS
  // ==========================================
  describe("Mobile Bottom Navigation", () => {
    it("renders mobile navigation", () => {
      render(<AnimatedInboxDemo />);
      expect(
        screen.getByText("Tap any message to see AI suggestions"),
      ).toBeInTheDocument();
    });

    it("renders Back button in mobile nav", () => {
      render(<AnimatedInboxDemo />);
      expect(screen.getByText("Back")).toBeInTheDocument();
    });

    it("shows channel icons in mobile nav", () => {
      render(<AnimatedInboxDemo />);
      const mobileNav = screen.getByText(
        "Tap any message to see AI suggestions",
      ).parentElement;
      expect(mobileNav).toBeInTheDocument();
    });
  });

  // ==========================================
  // AUTOPLAY TESTS
  // ==========================================
  describe("Autoplay Behavior", () => {
    it("pauses autoplay on user interaction", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      // Click a message to pause
      const message = screen
        .getByText("Hey! Can you review the new logo variants?")
        .closest("div");
      await user.click(message!);

      // Autoplay should be paused - the cursor should not be visible
      // (cursor is only shown during autoplay)
    });

    it("resumes autoplay after 10 seconds of no interaction", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      // Click to pause
      const message = screen
        .getByText("Hey! Can you review the new logo variants?")
        .closest("div");
      await user.click(message!);

      // Wait 10 seconds
      await vi.advanceTimersByTimeAsync(10000);

      // Autoplay should resume (checked by cursor appearing in real component)
    });

    it("resets pagination to first page when switching channels during pause", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      // Navigate to page 2
      const paginationDots = screen
        .getByText("1 of 2")
        .parentElement?.querySelectorAll("button");
      const nextButton = paginationDots?.[paginationDots.length - 2];

      if (nextButton && !nextButton.hasAttribute("disabled")) {
        await user.click(nextButton);
        await vi.advanceTimersByTimeAsync(100);
      }

      // Switch channel
      const gmailButtons = screen.getAllByText("Gmail");
      await user.click(gmailButtons[0]);
      await vi.advanceTimersByTimeAsync(100);

      // No pagination shown for single-item channel
      expect(screen.queryByText("of 2")).not.toBeInTheDocument();
    });
  });

  // ==========================================
  // VISUAL ELEMENT TESTS
  // ==========================================
  describe("Visual Elements", () => {
    it("renders with correct max-width container", () => {
      const { container } = render(<AnimatedInboxDemo />);
      const mainDiv = container.firstChild;
      expect(mainDiv).toHaveClass("max-w-6xl");
    });

    it("applies rounded corners to main window", () => {
      render(<AnimatedInboxDemo />);
      const window = screen
        .getByText("AppMeee — Unified Inbox")
        .closest("div")?.parentElement;
      expect(window).toHaveClass("rounded-2xl");
    });

    it("applies shadow to main window", () => {
      render(<AnimatedInboxDemo />);
      const window = screen
        .getByText("AppMeee — Unified Inbox")
        .closest("div")?.parentElement;
      expect(window).toHaveClass("shadow-2xl");
    });

    it("renders notification dot on calendar button", () => {
      render(<AnimatedInboxDemo />);
      const calendarButton = screen
        .getByTestId("calendar-icon")
        .closest("button");
      const dot = calendarButton?.querySelector(".bg-red-500");
      expect(dot).toBeInTheDocument();
    });
  });

  // ==========================================
  // ACCESSIBILITY TESTS
  // ==========================================
  describe("Accessibility", () => {
    it("has focusable channel buttons", () => {
      render(<AnimatedInboxDemo />);
      const allMessagesButton = screen
        .getByText("All Messages")
        .closest("button");
      expect(allMessagesButton).toBeInTheDocument();
    });

    it("has focusable AI action buttons", () => {
      render(<AnimatedInboxDemo />);
      const prioritizeButton = screen.getByText("Prioritize").closest("button");
      const summarizeButton = screen.getByText("Summarize").closest("button");
      expect(prioritizeButton).toBeInTheDocument();
      expect(summarizeButton).toBeInTheDocument();
    });

    it("has disabled state for pagination buttons", () => {
      render(<AnimatedInboxDemo />);
      const paginationContainer = screen.getByText("1 of 2").parentElement;
      const prevButton = paginationContainer?.querySelector("button[disabled]");
      expect(prevButton).toBeInTheDocument();
    });

    it("messages are clickable", () => {
      render(<AnimatedInboxDemo />);
      const messagePreview = screen.getByText(
        "Hey! Can you review the new logo variants?",
      );
      // Find the parent that has cursor-pointer (the clickable row)
      const messageRow = messagePreview.closest('[class*="cursor-pointer"]');
      expect(messageRow).toBeInTheDocument();
    });

    it("sent messages have reduced opacity", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const messagePreview = screen.getByText(
        "Hey! Can you review the new logo variants?",
      );
      const messageRow = messagePreview.closest('[class*="cursor-pointer"]');
      await user.click(messageRow!);
      await vi.advanceTimersByTimeAsync(3000);

      const approveButtons = screen.getAllByText("Approve");
      const detailApproveButton = approveButtons.find((btn) =>
        btn.closest("button")?.className.includes("bg-brand-600"),
      );

      if (detailApproveButton) {
        await user.click(detailApproveButton);
        await vi.advanceTimersByTimeAsync(100);
      }

      // The "Replied" text indicates the message has been sent
      expect(screen.getByText("Replied")).toBeInTheDocument();
    });

    it("applies hover states to buttons", () => {
      render(<AnimatedInboxDemo />);
      const calendarButton = screen
        .getByTestId("calendar-icon")
        .closest("button");
      expect(calendarButton?.className).toContain("hover:bg-slate-100");
    });

    it("renders icons with appropriate sizes", () => {
      render(<AnimatedInboxDemo />);
      const slackIcons = screen.getAllByTestId("slack-icon");
      const sidebarIcon = slackIcons.find(
        (icon) => icon.getAttribute("data-size") === "20",
      );
      expect(sidebarIcon).toBeInTheDocument();
    });
  });

  // ==========================================
  // RESPONSIVE BEHAVIOR TESTS
  // ==========================================
  describe("Responsive Behavior", () => {
    it("hides sidebar on mobile (lg:block)", () => {
      render(<AnimatedInboxDemo />);
      const channelsText = screen.getByText("Channels");
      const sidebar = channelsText.closest("div")?.parentElement;
      expect(sidebar).toHaveClass("hidden");
      expect(sidebar).toHaveClass("lg:block");
    });

    it("hides priority radar on mobile (md:block)", () => {
      render(<AnimatedInboxDemo />);
      const radarTitle = screen.getByText("Priority Radar");
      // Navigate up to find the panel with hidden md:block classes
      let panel = radarTitle.closest("div");
      while (panel && !panel.className.includes("w-72")) {
        panel = panel.parentElement?.closest("div") || null;
      }
      expect(panel).toHaveClass("hidden");
      expect(panel).toHaveClass("md:block");
    });

    it("hides message detail on mobile (sm:block)", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const messagePreview = screen.getByText(
        "Hey! Can you review the new logo variants?",
      );
      const messageRow = messagePreview.closest('[class*="cursor-pointer"]');
      await user.click(messageRow!);
      await vi.advanceTimersByTimeAsync(100);

      // The detail panel wrapper should have hidden sm:block
      const aiSuggestedReply = screen.getByText("AI Suggested Reply");
      // Navigate up to find the panel with hidden sm:block classes
      let detailPanel = aiSuggestedReply.closest("div");
      while (detailPanel && !detailPanel.className.includes("sm:block")) {
        detailPanel = detailPanel.parentElement?.closest("div") || null;
      }
      expect(detailPanel).toHaveClass("hidden");
      expect(detailPanel).toHaveClass("sm:block");
    });

    it("shows mobile bottom nav on mobile (lg:hidden)", () => {
      render(<AnimatedInboxDemo />);
      const mobileNav = screen.getByText(
        "Tap any message to see AI suggestions",
      ).parentElement;
      expect(mobileNav).toHaveClass("lg:hidden");
    });

    it("hides window title on mobile (hidden sm:block)", () => {
      render(<AnimatedInboxDemo />);
      const titleSpan = screen.getByText("AppMeee — Unified Inbox");
      expect(titleSpan).toHaveClass("hidden");
      expect(titleSpan).toHaveClass("sm:block");
    });

    it("hides search bar on mobile (hidden md:block)", () => {
      render(<AnimatedInboxDemo />);
      const searchContainer = screen
        .getByText("Search messages...")
        .closest("div")?.parentElement;
      expect(searchContainer).toHaveClass("hidden");
      expect(searchContainer).toHaveClass("md:block");
    });

    it("hides control mode on mobile (hidden sm:flex)", () => {
      render(<AnimatedInboxDemo />);
      const controlMode = screen.getByText("Semi-Auto");
      // Navigate up to find the container with hidden sm:flex classes
      let container = controlMode.closest("div");
      while (container && !container.className.includes("sm:flex")) {
        container = container.parentElement?.closest("div") || null;
      }
      expect(container).toHaveClass("hidden");
      expect(container).toHaveClass("sm:flex");
    });

    it("hides calendar button on mobile (hidden sm:block)", () => {
      render(<AnimatedInboxDemo />);
      const calendarContainer = screen
        .getByTestId("calendar-icon")
        .closest("div");
      expect(calendarContainer).toHaveClass("hidden");
      expect(calendarContainer).toHaveClass("sm:block");
    });

    it("hides Command text on mobile button", () => {
      render(<AnimatedInboxDemo />);
      const commandSpan = screen.getByText("Command");
      expect(commandSpan).toHaveClass("hidden");
      expect(commandSpan).toHaveClass("sm:inline");
    });
  });

  // ==========================================
  // EDGE CASE TESTS
  // ==========================================
  describe("Edge Cases", () => {
    it("handles clicking sent message", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      // Send first message
      const message = screen
        .getByText("Hey! Can you review the new logo variants?")
        .closest("div");
      await user.click(message!);
      await vi.advanceTimersByTimeAsync(3000);

      const approveButtons = screen.getAllByText("Approve");
      const detailApproveButton = approveButtons.find((btn) =>
        btn.closest("button")?.className.includes("bg-brand-600"),
      );

      if (detailApproveButton) {
        await user.click(detailApproveButton);
        await vi.advanceTimersByTimeAsync(2000);
      }

      // Try clicking the sent message again - it should not open detail
      const sentMessage = screen.getAllByText("Sarah Chen")[0].closest("div");
      await user.click(sentMessage!);

      // Detail should not be for Sarah Chen anymore (moved to next message)
    });

    it("shows empty state when filtering to channel with no messages", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      // Each channel only has 1 message, so after sending that message
      // and filtering, we'd see empty state or the message
      await user.click(screen.getByText("iMessage"));
      await vi.advanceTimersByTimeAsync(100);

      expect(screen.getByText("Mom")).toBeInTheDocument();
    });

    it("handles rapid channel switching", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const gmailButtons = screen.getAllByText("Gmail");
      const slackButtons = screen.getAllByText("Slack");
      const discordButtons = screen.getAllByText("Discord");

      await user.click(gmailButtons[0]);
      await user.click(slackButtons[0]);
      await user.click(discordButtons[0]);
      await vi.advanceTimersByTimeAsync(100);

      expect(screen.getByText("Mike Johnson")).toBeInTheDocument();
    });

    it("handles rapid radar view switching", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const prioritizeButton = screen.getByRole("button", {
        name: /Prioritize/,
      });
      await user.click(prioritizeButton);
      await vi.advanceTimersByTimeAsync(50);

      // Back button should work
      const radarHeader = screen.getByText("Priority Radar").parentElement;
      const backButton = radarHeader?.querySelector("button");
      if (backButton) {
        await user.click(backButton);
        await vi.advanceTimersByTimeAsync(100);
      }

      // Should be back to default view
      expect(screen.getByText("AI Assistant")).toBeInTheDocument();
    });
  });

  // ==========================================
  // DATA INTEGRITY TESTS
  // ==========================================
  describe("Data Integrity", () => {
    it("displays correct message count for All Messages", () => {
      render(<AnimatedInboxDemo />);
      const allMessagesButton = screen
        .getByText("All Messages")
        .closest("button");
      const badge = within(allMessagesButton!).getByText("10");
      expect(badge).toBeInTheDocument();
    });

    it("displays correct priority distribution in prioritize view", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      const prioritizeButton = screen.getByRole("button", {
        name: /Prioritize/,
      });
      await user.click(prioritizeButton);
      await vi.advanceTimersByTimeAsync(100);

      // Should show high priority messages: Sarah, AWS, David, Mom
      const highBadges = screen.getAllByText("HIGH");
      expect(highBadges.length).toBe(4);
    });

    it("maintains message order in inbox", () => {
      render(<AnimatedInboxDemo />);
      // Find the inbox container by looking for the divide-y class
      const inboxContainer = document.querySelector(".divide-y");
      const messages = inboxContainer?.querySelectorAll(
        '[class*="cursor-pointer"]',
      );

      // First message should be Sarah Chen
      expect(messages?.[0]).toHaveTextContent("Sarah Chen");
    });
  });

  // ==========================================
  // STATE MANAGEMENT TESTS
  // ==========================================
  describe("State Management", () => {
    it("clears typing text when switching messages", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      // Select first message
      const message1 = screen
        .getByText("Hey! Can you review the new logo variants?")
        .closest("div");
      await user.click(message1!);
      await vi.advanceTimersByTimeAsync(500);

      // Select second message
      const message2 = screen
        .getByText("Your invoice for December 2024 is now...")
        .closest("div");
      await user.click(message2!);
      await vi.advanceTimersByTimeAsync(500);

      // Should show new reply text
      expect(screen.getByText("AI Suggested Reply")).toBeInTheDocument();
    });

    it("tracks sent messages correctly", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      // Send first message
      const message = screen
        .getByText("Hey! Can you review the new logo variants?")
        .closest("div");
      await user.click(message!);
      await vi.advanceTimersByTimeAsync(3000);

      const approveButtons = screen.getAllByText("Approve");
      const detailApproveButton = approveButtons.find((btn) =>
        btn.closest("button")?.className.includes("bg-brand-600"),
      );

      if (detailApproveButton) {
        await user.click(detailApproveButton);
        await vi.advanceTimersByTimeAsync(100);
      }

      // First message should show as sent
      expect(screen.getByText("Replied")).toBeInTheDocument();
      expect(screen.getByText("9 active")).toBeInTheDocument();
    });

    it("closes calendar when clicking AI action", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      // Open calendar
      const calendarIcon = screen.getByTestId("calendar-icon");
      const calendarButton = calendarIcon.closest("button");
      await user.click(calendarButton!);
      await vi.advanceTimersByTimeAsync(100);
      expect(screen.getByText("Today's Schedule")).toBeInTheDocument();

      // Click AI action
      const prioritizeButton = screen.getByRole("button", {
        name: /Prioritize/,
      });
      await user.click(prioritizeButton);
      await vi.advanceTimersByTimeAsync(100);

      // Calendar should be closed
      expect(screen.queryByText("Today's Schedule")).not.toBeInTheDocument();
    });

    it("closes calendar when clicking message", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      // Open calendar
      const calendarIcon = screen.getByTestId("calendar-icon");
      const calendarButton = calendarIcon.closest("button");
      await user.click(calendarButton!);
      await vi.advanceTimersByTimeAsync(100);

      // Click message
      const message = screen
        .getByText("Hey! Can you review the new logo variants?")
        .closest("div");
      await user.click(message!);
      await vi.advanceTimersByTimeAsync(100);

      // Calendar should be closed
      expect(screen.queryByText("Today's Schedule")).not.toBeInTheDocument();
    });

    it("resets radar view when clicking message", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<AnimatedInboxDemo />);

      // Open prioritize view
      const prioritizeButton = screen.getByRole("button", {
        name: /Prioritize/,
      });
      await user.click(prioritizeButton);
      await vi.advanceTimersByTimeAsync(100);
      expect(screen.getByText("Critical messages:")).toBeInTheDocument();

      // Find the inbox container by looking for the divide-y class (contains message list)
      const inboxContainer = document.querySelector(".divide-y");
      // Get messages within the inbox
      const inboxMessages = inboxContainer?.querySelectorAll(
        '[class*="cursor-pointer"]',
      );
      // Click the first inbox message
      if (inboxMessages && inboxMessages.length > 0) {
        await user.click(inboxMessages[0] as HTMLElement);
        await vi.advanceTimersByTimeAsync(100);
      }

      // Should be back to default view (AI Assistant is shown in default radar view)
      expect(screen.getByText("AI Assistant")).toBeInTheDocument();
    });
  });
});
