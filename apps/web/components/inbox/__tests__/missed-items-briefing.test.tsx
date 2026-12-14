import { describe, it, expect, vi, beforeEach } from "vitest";
import type { ReactElement, ReactNode } from "react";
import {
  render as renderInDom,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/react";
import { MissedItemsBriefing } from "../missed-items-briefing";
import type { UnifiedMessage } from "@/stores/inbox-store";
import { I18nProvider } from "@/lib/i18n";
import en from "@/lib/i18n/dictionaries/en.json";
import { useAppStore } from "@/stores/app-store";

const WithI18n = ({ children }: { children: ReactNode }) => (
  <I18nProvider locale="en" dictionary={en}>
    {children}
  </I18nProvider>
);

const render = (ui: ReactElement) => renderInDom(ui, { wrapper: WithI18n });

// Mock framer-motion
vi.mock("framer-motion", () => ({
  motion: {
    div: ({
      children,
      ...props
    }: React.HTMLAttributes<HTMLDivElement> & Record<string, unknown>) => {
      const filteredProps = Object.fromEntries(
        Object.entries(props).filter(
          ([k]) =>
            !["initial", "animate", "exit", "transition", "layout"].includes(k),
        ),
      );
      return <div {...filteredProps}>{children}</div>;
    },
  },
  AnimatePresence: ({
    children,
  }: {
    children: React.ReactNode;
    initial?: boolean;
  }) => <>{children}</>,
}));

// Mock icons
vi.mock("@/components/icons/cute-icons", () => ({
  CuteSparklesIcon: ({ className }: { className?: string }) => (
    <svg data-testid="sparkles-icon" className={className} />
  ),
  CuteChevronDownIcon: ({ className }: { className?: string }) => (
    <svg data-testid="chevron-icon" className={className} />
  ),
  CuteAlertIcon: ({ className }: { className?: string }) => (
    <svg data-testid="alert-icon" className={className} />
  ),
  CuteCheckIcon: ({ className }: { className?: string }) => (
    <svg data-testid="check-icon" className={className} />
  ),
}));

// Mock fetch
const mockFetch = vi.fn();
global.fetch = mockFetch;

// Mock sessionStorage
const mockSessionStorage: Record<string, string> = {};
const sessionStorageMock = {
  getItem: vi.fn((key: string) => mockSessionStorage[key] ?? null),
  setItem: vi.fn((key: string, value: string) => {
    mockSessionStorage[key] = value;
  }),
  removeItem: vi.fn((key: string) => {
    delete mockSessionStorage[key];
  }),
  clear: vi.fn(() => {
    Object.keys(mockSessionStorage).forEach((k) => delete mockSessionStorage[k]);
  }),
  get length() {
    return Object.keys(mockSessionStorage).length;
  },
  key: vi.fn(),
};
Object.defineProperty(window, "sessionStorage", { value: sessionStorageMock });

function createUnreadMessage(overrides: Partial<UnifiedMessage> = {}): UnifiedMessage {
  return {
    id: `msg-${Math.random().toString(36).slice(2)}`,
    conversationId: "conv-1",
    platform: "gmail",
    from: { name: "Alice", email: "alice@example.com" },
    subject: "Test Subject",
    content: "Test message content",
    timestamp: new Date().toISOString(),
    isRead: false,
    isStarred: false,
    isArchived: false,
    category: "important",
    priority: 3,
    ...overrides,
  };
}

const mockBriefingResponse = {
  greeting: "You have 3 unread messages across Gmail and Discord.",
  items: [
    { messageId: "msg-1", summary: "Alice asked about the project deadline", priority: "action_required" },
    { messageId: "msg-2", summary: "Bob shared meeting notes", priority: "important" },
    { messageId: "msg-3", summary: "Newsletter from TechCo", priority: "fyi" },
  ],
  actionCount: 1,
};

describe("MissedItemsBriefing", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorageMock.clear();
    mockFetch.mockReset();
  });

  describe("rendering conditions", () => {
    it("does not render with fewer than 3 unread messages", () => {
      const messages = [createUnreadMessage(), createUnreadMessage()];
      const { container } = render(
        <MissedItemsBriefing unreadMessages={messages} />,
      );
      expect(container.innerHTML).toBe("");
    });

    it("does not render when dismissed via sessionStorage", () => {
      mockSessionStorage["appmeee-briefing-dismissed"] = "true";
      const messages = Array.from({ length: 5 }, () => createUnreadMessage());
      const { container } = render(
        <MissedItemsBriefing unreadMessages={messages} />,
      );
      expect(container.innerHTML).toBe("");
    });

    it("renders when there are 3+ unread messages and not dismissed", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockBriefingResponse,
      });

      const messages = Array.from({ length: 3 }, () => createUnreadMessage());
      render(<MissedItemsBriefing unreadMessages={messages} />);

      expect(screen.getByText("While you were away...")).toBeInTheDocument();
    });
  });

  describe("loading state", () => {
    it("shows loading spinner while fetching briefing", async () => {
      let resolvePromise: (value: unknown) => void;
      const promise = new Promise((resolve) => {
        resolvePromise = resolve;
      });

      mockFetch.mockReturnValueOnce(promise);

      const messages = Array.from({ length: 4 }, () => createUnreadMessage());
      render(<MissedItemsBriefing unreadMessages={messages} />);

      await waitFor(() => {
        expect(screen.getByText("Analyzing your messages...")).toBeInTheDocument();
      });

      // Clean up
      resolvePromise!({
        ok: true,
        json: async () => mockBriefingResponse,
      });
    });
  });

  describe("briefing content", () => {
    it("displays greeting from AI response", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockBriefingResponse,
      });

      const messages = Array.from({ length: 3 }, () => createUnreadMessage());
      render(<MissedItemsBriefing unreadMessages={messages} />);

      await waitFor(() => {
        expect(
          screen.getByText(mockBriefingResponse.greeting),
        ).toBeInTheDocument();
      });
    });

    it("displays action count badge when there are action items", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockBriefingResponse,
      });

      const messages = Array.from({ length: 3 }, () => createUnreadMessage());
      render(<MissedItemsBriefing unreadMessages={messages} />);

      await waitFor(() => {
        expect(screen.getByText(/1 item need your attention/)).toBeInTheDocument();
      });
    });

    it("displays individual briefing items", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockBriefingResponse,
      });

      const messages = Array.from({ length: 3 }, () => createUnreadMessage());
      render(<MissedItemsBriefing unreadMessages={messages} />);

      await waitFor(() => {
        expect(screen.getByText("Alice asked about the project deadline")).toBeInTheDocument();
        expect(screen.getByText("Bob shared meeting notes")).toBeInTheDocument();
        expect(screen.getByText("Newsletter from TechCo")).toBeInTheDocument();
      });
    });

    it("hides action count badge when no action items", async () => {
      const noActionResponse = {
        greeting: "You have 3 messages to review.",
        actionCount: 0,
        items: mockBriefingResponse.items.map((i) => ({
          ...i,
          priority: "fyi" as const,
        })),
      };
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => noActionResponse,
      });

      const messages = Array.from({ length: 3 }, () => createUnreadMessage());
      render(<MissedItemsBriefing unreadMessages={messages} />);

      await waitFor(() => {
        expect(screen.getByText(noActionResponse.greeting)).toBeInTheDocument();
      });

      // The action count badge element should not be present
      expect(screen.queryByTestId("alert-icon")).not.toBeInTheDocument();
    });
  });

  describe("interactions", () => {
    it("calls onScrollToMessage when clicking a briefing item", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockBriefingResponse,
      });

      const onScroll = vi.fn();
      const messages = Array.from({ length: 3 }, () => createUnreadMessage());
      render(
        <MissedItemsBriefing
          unreadMessages={messages}
          onScrollToMessage={onScroll}
        />,
      );

      await waitFor(() => {
        expect(screen.getByText("Alice asked about the project deadline")).toBeInTheDocument();
      });

      fireEvent.click(screen.getByText("Alice asked about the project deadline"));
      expect(onScroll).toHaveBeenCalledWith("msg-1");
    });

    it("dismisses briefing and saves to sessionStorage", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockBriefingResponse,
      });

      const messages = Array.from({ length: 3 }, () => createUnreadMessage());
      render(<MissedItemsBriefing unreadMessages={messages} />);

      await waitFor(() => {
        expect(screen.getByText(mockBriefingResponse.greeting)).toBeInTheDocument();
      });

      fireEvent.click(screen.getByText("Dismiss"));

      expect(sessionStorageMock.setItem).toHaveBeenCalledWith(
        "appmeee-briefing-dismissed",
        "true",
      );
    });

    it("dismisses via 'Got it, thanks' button", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockBriefingResponse,
      });

      const messages = Array.from({ length: 3 }, () => createUnreadMessage());
      render(<MissedItemsBriefing unreadMessages={messages} />);

      await waitFor(() => {
        expect(screen.getByText(mockBriefingResponse.greeting)).toBeInTheDocument();
      });

      fireEvent.click(screen.getByText("Got it, thanks"));

      expect(sessionStorageMock.setItem).toHaveBeenCalledWith(
        "appmeee-briefing-dismissed",
        "true",
      );
    });
  });

  describe("error handling", () => {
    it("shows error state and retry button on fetch failure", async () => {
      mockFetch.mockResolvedValueOnce({ ok: false, status: 500 });

      const messages = Array.from({ length: 3 }, () => createUnreadMessage());
      render(<MissedItemsBriefing unreadMessages={messages} />);

      await waitFor(() => {
        expect(screen.getByText("Couldn't generate briefing.")).toBeInTheDocument();
      });

      expect(screen.getByText("Retry")).toBeInTheDocument();
    });

    it("says why when the person's own AI connection fails, with a way to the AI settings", async () => {
      useAppStore.getState().closeModal();
      mockFetch.mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: "The key was not accepted.",
            reason: "invalid_key",
            aiConnection: true,
          }),
          { status: 422 },
        ),
      );

      const messages = Array.from({ length: 3 }, () => createUnreadMessage());
      render(<MissedItemsBriefing unreadMessages={messages} />);

      expect(
        await screen.findByText(en.settings.ai.errors.invalid_key),
      ).toBeInTheDocument();
      expect(
        screen.queryByText("Couldn't generate briefing."),
      ).not.toBeInTheDocument();
      expect(screen.getByText("Retry")).toBeInTheDocument();

      fireEvent.click(screen.getByText("Go to AI settings"));

      expect(useAppStore.getState().activeModal).toBe("settings");
      expect(useAppStore.getState().modalData).toEqual({ tab: "ai" });
      useAppStore.getState().closeModal();
    });

    it.each(["empty_reply", "refused"] as const)(
      "says why for %s without a way to the AI settings, which cannot fix it",
      async (reason) => {
        mockFetch.mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              error: "The AI could not answer.",
              reason,
              aiConnection: true,
            }),
            { status: 422 },
          ),
        );

        const messages = Array.from({ length: 3 }, () =>
          createUnreadMessage(),
        );
        render(<MissedItemsBriefing unreadMessages={messages} />);

        expect(
          await screen.findByText(en.settings.ai.errors[reason]),
        ).toBeInTheDocument();
        expect(
          screen.queryByText("Go to AI settings"),
        ).not.toBeInTheDocument();
        expect(screen.getByText("Retry")).toBeInTheDocument();
      },
    );

    it("retries fetch when retry button is clicked", async () => {
      mockFetch
        .mockResolvedValueOnce({ ok: false, status: 500 })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => mockBriefingResponse,
        });

      const messages = Array.from({ length: 3 }, () => createUnreadMessage());
      render(<MissedItemsBriefing unreadMessages={messages} />);

      await waitFor(() => {
        expect(screen.getByText("Retry")).toBeInTheDocument();
      });

      fireEvent.click(screen.getByText("Retry"));

      await waitFor(() => {
        expect(screen.getByText(mockBriefingResponse.greeting)).toBeInTheDocument();
      });

      // At least 2 calls (initial failure + retry), could be more due to React effects
      expect(mockFetch).toHaveBeenCalledTimes(2);
    });
  });

  describe("API request", () => {
    it("sends correct payload structure to the API", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockBriefingResponse,
      });

      const messages = [
        createUnreadMessage({
          id: "msg-1",
          platform: "gmail",
          from: { name: "Alice", email: "alice@example.com" },
          subject: "Project Update",
          content: "Here is the latest...",
        }),
        createUnreadMessage({
          id: "msg-2",
          platform: "discord",
          from: { name: "Bob" },
          content: "Hey, check this out",
        }),
        createUnreadMessage({
          id: "msg-3",
          platform: "slack",
          from: { name: "Carol" },
          content: "Meeting at 3pm",
        }),
      ];

      render(<MissedItemsBriefing unreadMessages={messages} />);

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith("/api/ai/briefing", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: expect.any(String),
        });
      });

      const body = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(body.messages).toHaveLength(3);
      expect(body.messages[0]).toMatchObject({
        id: "msg-1",
        platform: "gmail",
        from: "Alice",
        subject: "Project Update",
      });
    });
  });

  describe("collapse/expand", () => {
    it("toggles collapse when clicking collapse button", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockBriefingResponse,
      });

      const messages = Array.from({ length: 3 }, () => createUnreadMessage());
      render(<MissedItemsBriefing unreadMessages={messages} />);

      await waitFor(() => {
        expect(screen.getByText(mockBriefingResponse.greeting)).toBeInTheDocument();
      });

      // Find the collapse button (the one with the chevron, not "Dismiss")
      const buttons = screen.getAllByRole("button");
      const collapseButton = buttons.find(
        (btn) => btn.querySelector("[data-testid='chevron-icon']"),
      );
      expect(collapseButton).toBeDefined();

      fireEvent.click(collapseButton!);

      // After collapsing, the greeting should not be visible
      expect(screen.queryByText(mockBriefingResponse.greeting)).not.toBeInTheDocument();
    });
  });
});
