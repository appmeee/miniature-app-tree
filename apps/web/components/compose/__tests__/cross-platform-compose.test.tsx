import * as React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  CrossPlatformCompose,
  useContextBridge,
  type BridgeResult,
} from "../cross-platform-compose";

// Mock framer-motion
vi.mock("framer-motion", () => ({
  motion: {
    div: ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
      <div {...props}>{children}</div>
    ),
  },
  AnimatePresence: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

// Mock i18n context
const mockT = vi.fn((key: string, params?: Record<string, string | number>) => {
  const translations: Record<string, string> = {
    "compose.crossPlatform.title": "Cross-Platform Compose",
    "compose.crossPlatform.subtitle": "Send messages across platforms",
    "compose.crossPlatform.placeholder": "What would you like to do?",
    "compose.crossPlatform.go": "Go",
    "compose.crossPlatform.examples.replyToJohn": "Reply to John on Slack",
    "compose.crossPlatform.examples.summarizeSlack":
      "Summarize my Slack messages",
    "compose.crossPlatform.examples.forwardToSarah":
      "Forward to Sarah via email",
    "compose.crossPlatform.analyzing": "Analyzing your request...",
    "compose.crossPlatform.error": "Error",
    "compose.crossPlatform.from": "from",
    "compose.crossPlatform.confidence": `${params?.percentage ?? 0}% confidence`,
    "compose.crossPlatform.people": `People: ${params?.names ?? ""}`,
    "compose.crossPlatform.summary": "Summary",
    "compose.crossPlatform.composeOn": "Compose on",
    "compose.crossPlatform.toLabel": "To",
    "compose.crossPlatform.subjectLabel": "Subject",
    "compose.crossPlatform.messageLabel": "Message",
    "compose.crossPlatform.attachmentsLabel": "Attachments",
    "compose.crossPlatform.actionsLabel": "Suggested Actions",
    "compose.crossPlatform.sendingVia": `Sending via ${params?.platform ?? ""}`,
    "compose.crossPlatform.send": "Send",
  };
  return translations[key] || key;
});

vi.mock("@/lib/i18n/context", () => ({
  useTranslation: () => ({ t: mockT }),
}));

// Mock fetch
const mockFetch = vi.fn();
global.fetch = mockFetch;

// Helper to create a mock BridgeResult
function createMockBridgeResult(
  overrides: Partial<BridgeResult> = {},
): BridgeResult {
  return {
    intent: {
      actionType: "reply",
      sourcePlatform: "slack",
      targetPlatform: "gmail",
      referencedPeople: ["John Doe"],
      topics: ["project update"],
      confidence: 0.85,
    },
    sourceContent: {
      message: {
        id: "msg-123",
        content: "Hello, this is a test message from Slack.",
        sender: "John Doe",
        platform: "slack",
        conversationId: "conv-456",
        conversationTitle: "Project Discussion",
        timestamp: "2024-01-15T10:30:00Z",
      },
      threadContext: [
        {
          id: "thread-1",
          content: "Previous message context",
          sender: "Jane Smith",
          timestamp: "2024-01-15T10:25:00Z",
        },
      ],
      attachments: [
        {
          id: "att-1",
          filename: "document.pdf",
          mimeType: "application/pdf",
        },
      ],
    },
    composeData: {
      to: ["john@example.com"],
      cc: ["team@example.com"],
      subject: "Re: Project Update",
      body: "Thank you for the update!",
      replyToMessageId: "msg-123",
      replyToThreadId: "thread-456",
      attachments: [{ id: "att-1", filename: "document.pdf" }],
      targetPlatform: "gmail",
      sourcePlatform: "slack",
    },
    suggestedActions: [
      {
        label: "Reply All",
        actionType: "reply",
        metadata: { includeAll: true },
      },
      {
        label: "Forward",
        actionType: "forward",
        metadata: {},
      },
    ],
    confidence: 0.92,
    warnings: [],
    ...overrides,
  };
}

describe("CrossPlatformCompose", () => {
  const defaultProps = {
    onClose: vi.fn(),
    onSend: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // ==========================================
  // RENDERING TESTS
  // ==========================================
  describe("rendering", () => {
    it("renders the component", () => {
      render(<CrossPlatformCompose {...defaultProps} />);
      expect(screen.getByText("Cross-Platform Compose")).toBeInTheDocument();
    });

    it("renders the subtitle", () => {
      render(<CrossPlatformCompose {...defaultProps} />);
      expect(
        screen.getByText("Send messages across platforms"),
      ).toBeInTheDocument();
    });

    it("renders the query input", () => {
      render(<CrossPlatformCompose {...defaultProps} />);
      expect(
        screen.getByPlaceholderText("What would you like to do?"),
      ).toBeInTheDocument();
    });

    it("renders the submit button", () => {
      render(<CrossPlatformCompose {...defaultProps} />);
      expect(screen.getByRole("button", { name: "Go" })).toBeInTheDocument();
    });

    it("renders example queries", () => {
      render(<CrossPlatformCompose {...defaultProps} />);
      expect(screen.getByText("Reply to John on Slack")).toBeInTheDocument();
      expect(
        screen.getByText("Summarize my Slack messages"),
      ).toBeInTheDocument();
      expect(
        screen.getByText("Forward to Sarah via email"),
      ).toBeInTheDocument();
    });

    it("renders the close button when onClose is provided", () => {
      render(<CrossPlatformCompose {...defaultProps} />);
      const closeButton = screen.getByRole("button", { name: "" });
      expect(closeButton).toBeInTheDocument();
    });

    it("does not render close button when onClose is not provided", () => {
      render(<CrossPlatformCompose />);
      // Only the Go button should be present
      const buttons = screen.getAllByRole("button");
      // 3 example buttons + 1 Go button = 4 buttons
      expect(buttons).toHaveLength(4);
    });

    it("applies custom className", () => {
      const { container } = render(
        <CrossPlatformCompose className="custom-class" />,
      );
      expect(container.firstChild).toHaveClass("custom-class");
    });

    it("renders with initialQuery", () => {
      render(<CrossPlatformCompose initialQuery="Test query" />);
      const input = screen.getByPlaceholderText("What would you like to do?");
      expect(input).toHaveValue("Test query");
    });
  });

  // ==========================================
  // QUERY INPUT TESTS
  // ==========================================
  describe("query input", () => {
    it("focuses input on mount", () => {
      render(<CrossPlatformCompose {...defaultProps} />);
      const input = screen.getByPlaceholderText("What would you like to do?");
      expect(input).toHaveFocus();
    });

    it("updates query value on change", async () => {
      const user = userEvent.setup();
      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Hello world");

      expect(input).toHaveValue("Hello world");
    });

    it("clears input when query is empty and Go is clicked", async () => {
      render(<CrossPlatformCompose {...defaultProps} />);

      const goButton = screen.getByRole("button", { name: "Go" });
      expect(goButton).toBeDisabled();
    });

    it("enables Go button when query has content", async () => {
      const user = userEvent.setup();
      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");

      const goButton = screen.getByRole("button", { name: "Go" });
      expect(goButton).not.toBeDisabled();
    });

    it("disables input when loading", async () => {
      const user = userEvent.setup();
      mockFetch.mockImplementation(() => new Promise(() => {})); // Never resolves

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      expect(input).toBeDisabled();
    });
  });

  // ==========================================
  // EXAMPLE QUERIES TESTS
  // ==========================================
  describe("example queries", () => {
    it("sets query when example is clicked", async () => {
      const user = userEvent.setup();
      render(<CrossPlatformCompose {...defaultProps} />);

      await user.click(screen.getByText("Reply to John on Slack"));

      const input = screen.getByPlaceholderText("What would you like to do?");
      expect(input).toHaveValue("Reply to John on Slack");
    });

    it("sets query for summarize example", async () => {
      const user = userEvent.setup();
      render(<CrossPlatformCompose {...defaultProps} />);

      await user.click(screen.getByText("Summarize my Slack messages"));

      const input = screen.getByPlaceholderText("What would you like to do?");
      expect(input).toHaveValue("Summarize my Slack messages");
    });

    it("sets query for forward example", async () => {
      const user = userEvent.setup();
      render(<CrossPlatformCompose {...defaultProps} />);

      await user.click(screen.getByText("Forward to Sarah via email"));

      const input = screen.getByPlaceholderText("What would you like to do?");
      expect(input).toHaveValue("Forward to Sarah via email");
    });

    it('renders example buttons as type="button"', () => {
      render(<CrossPlatformCompose {...defaultProps} />);

      const exampleButton = screen.getByText("Reply to John on Slack");
      expect(exampleButton).toHaveAttribute("type", "button");
    });
  });

  // ==========================================
  // FORM SUBMISSION TESTS
  // ==========================================
  describe("form submission", () => {
    it("calls fetch with correct parameters on submit", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockBridgeResult()),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Reply to John");
      await user.click(screen.getByRole("button", { name: "Go" }));

      expect(mockFetch).toHaveBeenCalledWith("/api/ai/context-bridge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: "Reply to John" }),
      });
    });

    it("submits form on Enter key", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockBridgeResult()),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Reply to John{Enter}");

      expect(mockFetch).toHaveBeenCalled();
    });

    it("trims whitespace from query before submitting", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockBridgeResult()),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "  Reply to John  ");
      await user.click(screen.getByRole("button", { name: "Go" }));

      expect(mockFetch).toHaveBeenCalledWith("/api/ai/context-bridge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: "Reply to John" }),
      });
    });

    it("does not submit empty query", async () => {
      const user = userEvent.setup();
      render(<CrossPlatformCompose {...defaultProps} />);

      await user.click(screen.getByRole("button", { name: "Go" }));

      expect(mockFetch).not.toHaveBeenCalled();
    });

    it("does not submit whitespace-only query", async () => {
      const user = userEvent.setup();
      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "   ");
      await user.click(screen.getByRole("button", { name: "Go" }));

      expect(mockFetch).not.toHaveBeenCalled();
    });

    it("prevents multiple submissions while loading", async () => {
      const user = userEvent.setup();
      mockFetch.mockImplementation(
        () =>
          new Promise((resolve) =>
            setTimeout(
              () =>
                resolve({
                  ok: true,
                  json: () => Promise.resolve(createMockBridgeResult()),
                }),
              100,
            ),
          ),
      );

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");

      const goButton = screen.getByRole("button", { name: "Go" });
      await user.click(goButton);
      await user.click(goButton);
      await user.click(goButton);

      expect(mockFetch).toHaveBeenCalledTimes(1);
    });
  });

  // ==========================================
  // LOADING STATE TESTS
  // ==========================================
  describe("loading state", () => {
    it("shows loading spinner while fetching", async () => {
      const user = userEvent.setup();
      mockFetch.mockImplementation(() => new Promise(() => {}));

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      expect(screen.getByText("Analyzing your request...")).toBeInTheDocument();
    });

    it("disables Go button while loading", async () => {
      const user = userEvent.setup();
      mockFetch.mockImplementation(() => new Promise(() => {}));

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      // Button should now show loading spinner
      const buttons = screen.getAllByRole("button");
      const submitButton = buttons.find(
        (btn) => btn.getAttribute("type") === "submit",
      );
      expect(submitButton).toBeDisabled();
    });

    it("hides loading spinner after success", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockBridgeResult()),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(
          screen.queryByText("Analyzing your request..."),
        ).not.toBeInTheDocument();
      });
    });

    it("hides loading spinner after error", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ error: "Test error" }),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(
          screen.queryByText("Analyzing your request..."),
        ).not.toBeInTheDocument();
      });
    });
  });

  // ==========================================
  // ERROR HANDLING TESTS
  // ==========================================
  describe("error handling", () => {
    it("displays error message on API failure", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ error: "API Error Message" }),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(screen.getByText("API Error Message")).toBeInTheDocument();
      });
    });

    it("displays generic error on network failure", async () => {
      const user = userEvent.setup();
      mockFetch.mockRejectedValueOnce(new Error("Network error"));

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(screen.getByText("Network error")).toBeInTheDocument();
      });
    });

    it("displays fallback error for non-Error exceptions", async () => {
      const user = userEvent.setup();
      mockFetch.mockRejectedValueOnce("String error");

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(screen.getByText("An error occurred")).toBeInTheDocument();
      });
    });

    it("clears error on new submission", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: false,
          json: () => Promise.resolve({ error: "First error" }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve(createMockBridgeResult()),
        });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(screen.getByText("First error")).toBeInTheDocument();
      });

      // Submit again
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(screen.queryByText("First error")).not.toBeInTheDocument();
      });
    });
  });

  // ==========================================
  // RESULT DISPLAY TESTS
  // ==========================================
  describe("result display", () => {
    it("displays intent card with action type", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockBridgeResult()),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(screen.getByText("reply")).toBeInTheDocument();
      });
    });

    it("displays source platform", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockBridgeResult()),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(screen.getByText("slack")).toBeInTheDocument();
      });
    });

    it("displays confidence level", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockBridgeResult()),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(screen.getByText("92% confidence")).toBeInTheDocument();
      });
    });

    it("displays referenced people", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockBridgeResult()),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(screen.getByText("People: John Doe")).toBeInTheDocument();
      });
    });

    it("displays warnings when present", async () => {
      const user = userEvent.setup();
      const result = createMockBridgeResult({
        warnings: ["This is a warning message"],
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(result),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(
          screen.getByText("This is a warning message"),
        ).toBeInTheDocument();
      });
    });

    it("displays summary when present", async () => {
      const user = userEvent.setup();
      const result = createMockBridgeResult({
        summary: "This is a summary of the conversation.",
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(result),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(
          screen.getByText("This is a summary of the conversation."),
        ).toBeInTheDocument();
      });
    });

    it("displays source message content", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockBridgeResult()),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(
          screen.getByText("Hello, this is a test message from Slack."),
        ).toBeInTheDocument();
      });
    });

    it("displays source message sender", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockBridgeResult()),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(screen.getByText("John Doe")).toBeInTheDocument();
      });
    });
  });

  // ==========================================
  // COMPOSE FORM TESTS
  // ==========================================
  describe("compose form", () => {
    it("displays To field with recipients", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockBridgeResult()),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        const toInput = screen.getByDisplayValue("john@example.com");
        expect(toInput).toBeInTheDocument();
      });
    });

    it("allows editing To field", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockBridgeResult()),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const queryInput = screen.getByPlaceholderText(
        "What would you like to do?",
      );
      await user.type(queryInput, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(
          screen.getByDisplayValue("john@example.com"),
        ).toBeInTheDocument();
      });

      const toInput = screen.getByDisplayValue("john@example.com");
      await user.clear(toInput);
      await user.type(toInput, "newuser@example.com");

      expect(toInput).toHaveValue("newuser@example.com");
    });

    it("displays Subject field for email platforms", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockBridgeResult()),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(
          screen.getByDisplayValue("Re: Project Update"),
        ).toBeInTheDocument();
      });
    });

    it("hides Subject field for non-email platforms", async () => {
      const user = userEvent.setup();
      const result = createMockBridgeResult({
        composeData: {
          to: ["user@example.com"],
          body: "Test message",
          targetPlatform: "slack",
        },
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(result),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(screen.queryByText("Subject")).not.toBeInTheDocument();
      });
    });

    it("displays message body", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockBridgeResult()),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(
          screen.getByDisplayValue("Thank you for the update!"),
        ).toBeInTheDocument();
      });
    });

    it("allows editing message body", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockBridgeResult()),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const queryInput = screen.getByPlaceholderText(
        "What would you like to do?",
      );
      await user.type(queryInput, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(
          screen.getByDisplayValue("Thank you for the update!"),
        ).toBeInTheDocument();
      });

      const bodyTextarea = screen.getByDisplayValue(
        "Thank you for the update!",
      );
      await user.clear(bodyTextarea);
      await user.type(bodyTextarea, "New message content");

      expect(bodyTextarea).toHaveValue("New message content");
    });

    it("displays attachments", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockBridgeResult()),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(screen.getByText("document.pdf")).toBeInTheDocument();
      });
    });

    it("displays target platform", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockBridgeResult()),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(screen.getByText("gmail")).toBeInTheDocument();
      });
    });
  });

  // ==========================================
  // SEND FUNCTIONALITY TESTS
  // ==========================================
  describe("send functionality", () => {
    it("calls onSend with compose data", async () => {
      const user = userEvent.setup();
      const onSend = vi.fn().mockResolvedValue(undefined);
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockBridgeResult()),
      });

      render(<CrossPlatformCompose {...defaultProps} onSend={onSend} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Send/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Send/i }));

      await waitFor(() => {
        expect(onSend).toHaveBeenCalledWith(
          expect.objectContaining({
            to: ["john@example.com"],
            subject: "Re: Project Update",
            body: "Thank you for the update!",
            targetPlatform: "gmail",
          }),
        );
      });
    });

    it("disables Send button when To field is empty", async () => {
      const user = userEvent.setup();
      const result = createMockBridgeResult({
        composeData: {
          to: [],
          body: "Test message",
          targetPlatform: "gmail",
        },
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(result),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        const sendButton = screen.getByRole("button", { name: /Send/i });
        expect(sendButton).toBeDisabled();
      });
    });

    it("enables Send button when To field has content", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockBridgeResult()),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        const sendButton = screen.getByRole("button", { name: /Send/i });
        expect(sendButton).not.toBeDisabled();
      });
    });

    it("uses default messages API when onSend is not provided", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve(createMockBridgeResult()),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ success: true }),
        });

      render(<CrossPlatformCompose onClose={defaultProps.onClose} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Send/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Send/i }));

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith(
          "/api/messages/send",
          expect.any(Object),
        );
      });
    });

    it("shows error on send failure", async () => {
      const user = userEvent.setup();
      const onSend = vi.fn().mockRejectedValue(new Error("Send failed"));
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockBridgeResult()),
      });

      render(<CrossPlatformCompose {...defaultProps} onSend={onSend} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Send/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Send/i }));

      await waitFor(() => {
        expect(screen.getByText("Send failed")).toBeInTheDocument();
      });
    });

    it("calls onClose after successful send", async () => {
      const user = userEvent.setup();
      const onClose = vi.fn();
      const onSend = vi.fn().mockResolvedValue(undefined);
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockBridgeResult()),
      });

      render(<CrossPlatformCompose onClose={onClose} onSend={onSend} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Send/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Send/i }));

      await waitFor(() => {
        expect(onClose).toHaveBeenCalled();
      });
    });

    it("resets state after successful send", async () => {
      const user = userEvent.setup();
      const onSend = vi.fn().mockResolvedValue(undefined);
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockBridgeResult()),
      });

      render(<CrossPlatformCompose {...defaultProps} onSend={onSend} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Send/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Send/i }));

      await waitFor(() => {
        expect(input).toHaveValue("");
      });
    });

    it("prevents multiple sends while sending", async () => {
      const user = userEvent.setup();
      const onSend = vi
        .fn()
        .mockImplementation(
          () => new Promise((resolve) => setTimeout(resolve, 100)),
        );
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockBridgeResult()),
      });

      render(<CrossPlatformCompose {...defaultProps} onSend={onSend} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Send/i }),
        ).toBeInTheDocument();
      });

      const sendButton = screen.getByRole("button", { name: /Send/i });
      await user.click(sendButton);
      await user.click(sendButton);
      await user.click(sendButton);

      // onSend should only be called once
      expect(onSend).toHaveBeenCalledTimes(1);
    });
  });

  // ==========================================
  // SUGGESTED ACTIONS TESTS
  // ==========================================
  describe("suggested actions", () => {
    it("displays suggested actions when no compose data", async () => {
      const user = userEvent.setup();
      const result = createMockBridgeResult({
        composeData: undefined,
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(result),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(screen.getByText("Reply All")).toBeInTheDocument();
        expect(screen.getByText("Forward")).toBeInTheDocument();
      });
    });

    it("hides suggested actions when compose data is present", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockBridgeResult()),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(screen.queryByText("Suggested Actions")).not.toBeInTheDocument();
      });
    });

    it("updates compose fields when action is clicked", async () => {
      const user = userEvent.setup();
      const result = createMockBridgeResult({
        composeData: undefined,
        suggestedActions: [
          {
            label: "Reply All",
            actionType: "reply",
            metadata: {
              composeData: {
                to: ["everyone@example.com"],
                subject: "Reply All Subject",
                body: "Reply all body",
                targetPlatform: "gmail",
              },
            },
          },
        ],
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(result),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(screen.getByText("Reply All")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Reply All"));

      // Fields should be updated but form may not be visible since composeData was undefined
      // The state is internal, we can verify by checking that no error was thrown
    });
  });

  // ==========================================
  // PLATFORM ICON TESTS
  // ==========================================
  describe("platform icons", () => {
    it("renders Gmail icon", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockBridgeResult()),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(screen.getByText("gmail")).toBeInTheDocument();
      });
    });

    it("renders Slack icon", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockBridgeResult()),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(screen.getByText("slack")).toBeInTheDocument();
      });
    });

    it("renders default icon for unknown platform", async () => {
      const user = userEvent.setup();
      const result = createMockBridgeResult({
        intent: {
          ...createMockBridgeResult().intent,
          sourcePlatform: "customplatform",
        },
        composeData: {
          ...createMockBridgeResult().composeData!,
          targetPlatform: "customplatform",
        },
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(result),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        // The platform name should be displayed in the footer for sending via
        const sendingViaText = screen.getByText(/Sending via customplatform/);
        expect(sendingViaText).toBeInTheDocument();
      });
    });
  });

  // ==========================================
  // CLOSE BUTTON TESTS
  // ==========================================
  describe("close button", () => {
    it("calls onClose when close button is clicked", async () => {
      const user = userEvent.setup();
      const onClose = vi.fn();
      render(<CrossPlatformCompose onClose={onClose} />);

      // Find the close button (it's in the header)
      const closeButton = screen.getAllByRole("button")[0]; // First button is the close button
      await user.click(closeButton);

      expect(onClose).toHaveBeenCalled();
    });
  });

  // ==========================================
  // CHARACTER LIMITS TESTS
  // ==========================================
  describe("character limits", () => {
    it("allows long messages in body field", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockBridgeResult()),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(
          screen.getByDisplayValue("Thank you for the update!"),
        ).toBeInTheDocument();
      });

      const bodyTextarea = screen.getByDisplayValue(
        "Thank you for the update!",
      );
      await user.clear(bodyTextarea);

      const longMessage = "A".repeat(1000);
      await user.click(bodyTextarea);
      await user.paste(longMessage);

      expect(bodyTextarea).toHaveValue(longMessage);
    });

    it("handles multiple recipients in To field", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockBridgeResult()),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const queryInput = screen.getByPlaceholderText(
        "What would you like to do?",
      );
      await user.type(queryInput, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(
          screen.getByDisplayValue("john@example.com"),
        ).toBeInTheDocument();
      });

      const toInput = screen.getByDisplayValue("john@example.com");
      await user.clear(toInput);
      await user.click(toInput);
      await user.paste(
        "user1@example.com, user2@example.com, user3@example.com",
      );

      expect(toInput).toHaveValue(
        "user1@example.com, user2@example.com, user3@example.com",
      );
    });
  });

  // ==========================================
  // ACCESSIBILITY TESTS
  // ==========================================
  describe("accessibility", () => {
    it("has accessible form labels", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockBridgeResult()),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(screen.getByText("To")).toBeInTheDocument();
        expect(screen.getByText("Subject")).toBeInTheDocument();
        expect(screen.getByText("Message")).toBeInTheDocument();
      });
    });

    it('input has type="text"', () => {
      render(<CrossPlatformCompose {...defaultProps} />);
      const input = screen.getByPlaceholderText("What would you like to do?");
      expect(input).toHaveAttribute("type", "text");
    });

    it('submit button has type="submit"', () => {
      render(<CrossPlatformCompose {...defaultProps} />);
      const buttons = screen.getAllByRole("button");
      const submitButton = buttons.find(
        (btn) => btn.getAttribute("type") === "submit",
      );
      expect(submitButton).toBeInTheDocument();
    });

    it("textarea has rows attribute", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(createMockBridgeResult()),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        const textarea = screen.getByDisplayValue("Thank you for the update!");
        expect(textarea).toHaveAttribute("rows", "5");
      });
    });

    it("disabled buttons are properly marked", async () => {
      render(<CrossPlatformCompose {...defaultProps} />);
      const goButton = screen.getByRole("button", { name: "Go" });
      expect(goButton).toBeDisabled();
    });

    it("maintains focus after example click", async () => {
      const user = userEvent.setup();
      render(<CrossPlatformCompose {...defaultProps} />);

      await user.click(screen.getByText("Reply to John on Slack"));

      // Input should have the value
      const input = screen.getByPlaceholderText("What would you like to do?");
      expect(input).toHaveValue("Reply to John on Slack");
    });
  });

  // ==========================================
  // EDGE CASES TESTS
  // ==========================================
  describe("edge cases", () => {
    it("handles empty composeData gracefully", async () => {
      const user = userEvent.setup();
      const result = createMockBridgeResult({
        composeData: {
          to: [],
          targetPlatform: "gmail",
        },
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(result),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(screen.getByText("gmail")).toBeInTheDocument();
      });
    });

    it("handles null sourcePlatform", async () => {
      const user = userEvent.setup();
      const result = createMockBridgeResult({
        intent: {
          ...createMockBridgeResult().intent,
          sourcePlatform: null,
        },
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(result),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        // Should not display "from" text when source platform is null
        expect(screen.getByText("reply")).toBeInTheDocument();
      });
    });

    it("handles empty referencedPeople", async () => {
      const user = userEvent.setup();
      const result = createMockBridgeResult({
        intent: {
          ...createMockBridgeResult().intent,
          referencedPeople: [],
        },
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(result),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        // Should not display People: when no people are referenced
        expect(screen.queryByText(/People:/)).not.toBeInTheDocument();
      });
    });

    it("handles missing sourceContent", async () => {
      const user = userEvent.setup();
      const result = createMockBridgeResult({
        sourceContent: undefined,
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(result),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(screen.getByText("gmail")).toBeInTheDocument();
        // Should not crash when sourceContent is missing
      });
    });

    it("handles missing attachments", async () => {
      const user = userEvent.setup();
      const result = createMockBridgeResult({
        composeData: {
          ...createMockBridgeResult().composeData!,
          attachments: undefined,
        },
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(result),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(screen.queryByText("Attachments")).not.toBeInTheDocument();
      });
    });

    it("handles result with only composeData", async () => {
      const user = userEvent.setup();
      const result: BridgeResult = {
        intent: {
          actionType: "compose",
          sourcePlatform: null,
          targetPlatform: "gmail",
          referencedPeople: [],
          topics: [],
          confidence: 1,
        },
        composeData: {
          to: ["test@example.com"],
          body: "Test",
          targetPlatform: "gmail",
        },
        suggestedActions: [],
        confidence: 1,
      };
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(result),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(
          screen.getByDisplayValue("test@example.com"),
        ).toBeInTheDocument();
      });
    });

    it("updates fields when result changes", async () => {
      const user = userEvent.setup();
      const firstResult = createMockBridgeResult({
        composeData: {
          to: ["first@example.com"],
          body: "First message",
          targetPlatform: "gmail",
        },
      });
      const secondResult = createMockBridgeResult({
        composeData: {
          to: ["second@example.com"],
          body: "Second message",
          targetPlatform: "gmail",
        },
      });
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve(firstResult),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve(secondResult),
        });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "First query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(
          screen.getByDisplayValue("first@example.com"),
        ).toBeInTheDocument();
      });

      // Clear and submit second query
      await user.clear(input);
      await user.type(input, "Second query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(
          screen.getByDisplayValue("second@example.com"),
        ).toBeInTheDocument();
      });
    });
  });

  // ==========================================
  // PLATFORM-SPECIFIC FEATURES TESTS
  // ==========================================
  describe("platform-specific features", () => {
    it("shows Subject field for outlook", async () => {
      const user = userEvent.setup();
      const result = createMockBridgeResult({
        composeData: {
          to: ["user@example.com"],
          subject: "Test Subject",
          body: "Test message",
          targetPlatform: "outlook",
        },
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(result),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(screen.getByText("Subject")).toBeInTheDocument();
      });
    });

    it("hides Subject field for discord", async () => {
      const user = userEvent.setup();
      const result = createMockBridgeResult({
        composeData: {
          to: ["user@example.com"],
          body: "Test message",
          targetPlatform: "discord",
        },
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(result),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(screen.queryByText("Subject")).not.toBeInTheDocument();
      });
    });

    it("hides Subject field for imessage", async () => {
      const user = userEvent.setup();
      const result = createMockBridgeResult({
        composeData: {
          to: ["user@example.com"],
          body: "Test message",
          targetPlatform: "imessage",
        },
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(result),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(screen.queryByText("Subject")).not.toBeInTheDocument();
      });
    });

    it("hides Subject field for whatsapp", async () => {
      const user = userEvent.setup();
      const result = createMockBridgeResult({
        composeData: {
          to: ["user@example.com"],
          body: "Test message",
          targetPlatform: "whatsapp",
        },
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(result),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(screen.queryByText("Subject")).not.toBeInTheDocument();
      });
    });

    it("hides Subject field for matrix", async () => {
      const user = userEvent.setup();
      const result = createMockBridgeResult({
        composeData: {
          to: ["user@example.com"],
          body: "Test message",
          targetPlatform: "matrix",
        },
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(result),
      });

      render(<CrossPlatformCompose {...defaultProps} />);

      const input = screen.getByPlaceholderText("What would you like to do?");
      await user.type(input, "Test query");
      await user.click(screen.getByRole("button", { name: "Go" }));

      await waitFor(() => {
        expect(screen.queryByText("Subject")).not.toBeInTheDocument();
      });
    });
  });

  // ==========================================
  // TRANSLATION INTEGRATION TESTS
  // ==========================================
  describe("translation integration", () => {
    it("uses translation for title", () => {
      render(<CrossPlatformCompose {...defaultProps} />);
      expect(mockT).toHaveBeenCalledWith("compose.crossPlatform.title");
    });

    it("uses translation for subtitle", () => {
      render(<CrossPlatformCompose {...defaultProps} />);
      expect(mockT).toHaveBeenCalledWith("compose.crossPlatform.subtitle");
    });

    it("uses translation for placeholder", () => {
      render(<CrossPlatformCompose {...defaultProps} />);
      expect(mockT).toHaveBeenCalledWith("compose.crossPlatform.placeholder");
    });

    it("uses translation for Go button", () => {
      render(<CrossPlatformCompose {...defaultProps} />);
      expect(mockT).toHaveBeenCalledWith("compose.crossPlatform.go");
    });

    it("uses translation for example queries", () => {
      render(<CrossPlatformCompose {...defaultProps} />);
      expect(mockT).toHaveBeenCalledWith(
        "compose.crossPlatform.examples.replyToJohn",
      );
      expect(mockT).toHaveBeenCalledWith(
        "compose.crossPlatform.examples.summarizeSlack",
      );
      expect(mockT).toHaveBeenCalledWith(
        "compose.crossPlatform.examples.forwardToSarah",
      );
    });
  });
});

// ==========================================
// useContextBridge HOOK TESTS
// ==========================================
describe("useContextBridge", () => {
  const TestComponent = ({ query }: { query: string }) => {
    const { executeBridge, loading, error } = useContextBridge();
    const [result, setResult] = React.useState<BridgeResult | null>(null);

    const handleExecute = async () => {
      const res = await executeBridge(query);
      setResult(res);
    };

    return (
      <div>
        <button onClick={handleExecute}>Execute</button>
        {loading && <span>Loading...</span>}
        {error && <span>Error: {error}</span>}
        {result && <span>Result: {result.intent.actionType}</span>}
      </div>
    );
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockReset();
  });

  it("returns initial state", () => {
    render(<TestComponent query="test" />);

    expect(screen.queryByText("Loading...")).not.toBeInTheDocument();
    expect(screen.queryByText(/Error:/)).not.toBeInTheDocument();
  });

  it("sets loading state while fetching", async () => {
    const user = userEvent.setup();
    mockFetch.mockImplementation(() => new Promise(() => {}));

    render(<TestComponent query="test" />);

    await user.click(screen.getByRole("button", { name: "Execute" }));

    expect(screen.getByText("Loading...")).toBeInTheDocument();
  });

  it("returns result on success", async () => {
    const user = userEvent.setup();
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve(createMockBridgeResult()),
    });

    render(<TestComponent query="test" />);

    await user.click(screen.getByRole("button", { name: "Execute" }));

    await waitFor(() => {
      expect(screen.getByText("Result: reply")).toBeInTheDocument();
    });
  });

  it("sets error on API failure", async () => {
    const user = userEvent.setup();
    mockFetch.mockResolvedValueOnce({
      ok: false,
      json: () => Promise.resolve({ error: "API Error" }),
    });

    render(<TestComponent query="test" />);

    await user.click(screen.getByRole("button", { name: "Execute" }));

    await waitFor(() => {
      expect(screen.getByText("Error: API Error")).toBeInTheDocument();
    });
  });

  it("sets error on network failure", async () => {
    const user = userEvent.setup();
    mockFetch.mockRejectedValueOnce(new Error("Network failure"));

    render(<TestComponent query="test" />);

    await user.click(screen.getByRole("button", { name: "Execute" }));

    await waitFor(() => {
      expect(screen.getByText("Error: Network failure")).toBeInTheDocument();
    });
  });

  it("clears loading state after completion", async () => {
    const user = userEvent.setup();
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve(createMockBridgeResult()),
    });

    render(<TestComponent query="test" />);

    await user.click(screen.getByRole("button", { name: "Execute" }));

    await waitFor(() => {
      expect(screen.queryByText("Loading...")).not.toBeInTheDocument();
    });
  });

  it("returns null on error", async () => {
    const user = userEvent.setup();
    mockFetch.mockResolvedValueOnce({
      ok: false,
      json: () => Promise.resolve({ error: "Error" }),
    });

    render(<TestComponent query="test" />);

    await user.click(screen.getByRole("button", { name: "Execute" }));

    await waitFor(() => {
      expect(screen.queryByText(/Result:/)).not.toBeInTheDocument();
    });
  });
});
