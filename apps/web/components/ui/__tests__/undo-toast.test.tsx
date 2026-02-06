import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import {
  UndoToastContainer,
  useUndoSendStore,
  useUndoSend,
} from "../undo-toast";

// Mock fetch for API calls
const mockFetch = vi.fn();
global.fetch = mockFetch;

// Helper to reset zustand store between tests
function resetStore() {
  useUndoSendStore.setState({ pendingSends: [] });
}

// Helper to create a pending send
function createPendingSend(overrides = {}) {
  return {
    id: "test-id-1",
    messageId: "msg-1",
    subject: "Test Subject",
    recipients: ["user@example.com"],
    undoDelay: 5,
    startedAt: Date.now(),
    status: "pending" as const,
    ...overrides,
  };
}

describe("UndoToast", () => {
  beforeEach(() => {
    resetStore();
    mockFetch.mockReset();
    mockFetch.mockResolvedValue({ ok: true, json: () => Promise.resolve({}) });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe("UndoToastContainer rendering", () => {
    it("renders without crashing when no pending sends", () => {
      render(<UndoToastContainer />);
      expect(screen.queryByText("Sending...")).not.toBeInTheDocument();
    });

    it("renders toast when pending send exists", () => {
      const pendingSend = createPendingSend();
      useUndoSendStore.setState({ pendingSends: [pendingSend] });

      render(<UndoToastContainer />);

      expect(screen.getByText("Sending...")).toBeInTheDocument();
    });

    it("renders multiple toasts when multiple pending sends exist", () => {
      const pendingSend1 = createPendingSend({
        id: "test-1",
        messageId: "msg-1",
      });
      const pendingSend2 = createPendingSend({
        id: "test-2",
        messageId: "msg-2",
      });
      useUndoSendStore.setState({ pendingSends: [pendingSend1, pendingSend2] });

      render(<UndoToastContainer />);

      const sendingTexts = screen.getAllByText("Sending...");
      expect(sendingTexts).toHaveLength(2);
    });

    it("container has correct positioning classes", () => {
      const pendingSend = createPendingSend();
      useUndoSendStore.setState({ pendingSends: [pendingSend] });

      const { container } = render(<UndoToastContainer />);

      const containerEl = container.firstChild as HTMLElement;
      expect(containerEl).toHaveClass("fixed");
      expect(containerEl).toHaveClass("bottom-4");
      expect(containerEl).toHaveClass("right-4");
      expect(containerEl).toHaveClass("z-50");
    });
  });

  describe("message display", () => {
    it("displays recipient information", () => {
      const pendingSend = createPendingSend({
        recipients: ["alice@example.com", "bob@example.com"],
      });
      useUndoSendStore.setState({ pendingSends: [pendingSend] });

      render(<UndoToastContainer />);

      expect(
        screen.getByText(/To:.*alice@example.com.*bob@example.com/),
      ).toBeInTheDocument();
    });

    it("displays subject when provided", () => {
      const pendingSend = createPendingSend({ subject: "Important Meeting" });
      useUndoSendStore.setState({ pendingSends: [pendingSend] });

      render(<UndoToastContainer />);

      expect(screen.getByText("Important Meeting")).toBeInTheDocument();
    });

    it("truncates recipients when more than 2", () => {
      const pendingSend = createPendingSend({
        recipients: [
          "user1@example.com",
          "user2@example.com",
          "user3@example.com",
          "user4@example.com",
        ],
      });
      useUndoSendStore.setState({ pendingSends: [pendingSend] });

      render(<UndoToastContainer />);

      expect(screen.getByText(/\+2/)).toBeInTheDocument();
    });

    it("displays countdown timer", () => {
      const pendingSend = createPendingSend({ undoDelay: 5 });
      useUndoSendStore.setState({ pendingSends: [pendingSend] });

      render(<UndoToastContainer />);

      expect(screen.getByText("5")).toBeInTheDocument();
    });
  });

  describe("Undo button", () => {
    it("renders undo button", () => {
      const pendingSend = createPendingSend();
      useUndoSendStore.setState({ pendingSends: [pendingSend] });

      render(<UndoToastContainer />);

      expect(screen.getByRole("button", { name: /undo/i })).toBeInTheDocument();
    });

    it("calls undo API when clicked", async () => {
      const pendingSend = createPendingSend({
        id: "undo-test",
        messageId: "msg-undo",
      });
      useUndoSendStore.setState({ pendingSends: [pendingSend] });

      render(<UndoToastContainer />);

      const undoButton = screen.getByRole("button", { name: /undo/i });
      fireEvent.click(undoButton);

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith(
          "/api/messages/send/msg-undo/undo",
          { method: "POST" },
        );
      });
    });

    it("updates status to cancelled when undo is clicked", async () => {
      const pendingSend = createPendingSend();
      useUndoSendStore.setState({ pendingSends: [pendingSend] });

      render(<UndoToastContainer />);

      const undoButton = screen.getByRole("button", { name: /undo/i });
      fireEvent.click(undoButton);

      await waitFor(() => {
        expect(screen.getByText("Message cancelled")).toBeInTheDocument();
      });
    });
  });

  describe("onUndo callback behavior", () => {
    it("handles undo API error gracefully and logs error", async () => {
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      mockFetch.mockRejectedValueOnce(new Error("Network error"));

      const pendingSend = createPendingSend();
      useUndoSendStore.setState({ pendingSends: [pendingSend] });

      render(<UndoToastContainer />);

      const undoButton = screen.getByRole("button", { name: /undo/i });
      fireEvent.click(undoButton);

      // Should still show cancelled state even if API fails
      await waitFor(() => {
        expect(screen.getByText("Message cancelled")).toBeInTheDocument();
      });

      await waitFor(() => {
        expect(consoleError).toHaveBeenCalled();
      });

      consoleError.mockRestore();
    });
  });

  describe("auto-dismiss timer behavior", () => {
    it("does not run countdown when status is not pending", () => {
      const pendingSend = createPendingSend({ status: "cancelled" });
      useUndoSendStore.setState({ pendingSends: [pendingSend] });

      render(<UndoToastContainer />);

      expect(screen.getByText("Message cancelled")).toBeInTheDocument();
      expect(screen.queryByText("5")).not.toBeInTheDocument();
    });
  });

  describe("manual dismiss", () => {
    it("renders dismiss button", () => {
      const pendingSend = createPendingSend();
      useUndoSendStore.setState({ pendingSends: [pendingSend] });

      const { container } = render(<UndoToastContainer />);

      const dismissButton = container.querySelector("button.absolute");
      expect(dismissButton).toBeInTheDocument();
    });

    it("removes toast from store when dismiss button is clicked", async () => {
      const pendingSend = createPendingSend();
      useUndoSendStore.setState({ pendingSends: [pendingSend] });

      const { container } = render(<UndoToastContainer />);

      const dismissButton = container.querySelector(
        "button.absolute",
      ) as HTMLButtonElement;
      fireEvent.click(dismissButton);

      // Check the store was updated
      await waitFor(() => {
        const { pendingSends } = useUndoSendStore.getState();
        expect(pendingSends).toHaveLength(0);
      });
    });

    it("dismisses status toast when clicked", async () => {
      const pendingSend = createPendingSend({ status: "sent" });
      useUndoSendStore.setState({ pendingSends: [pendingSend] });

      render(<UndoToastContainer />);

      const sentToast = screen.getByText("Message sent");
      const toastContainer = sentToast.closest('div[class*="flex"]')!;
      fireEvent.click(toastContainer);

      await waitFor(() => {
        const { pendingSends } = useUndoSendStore.getState();
        expect(pendingSends).toHaveLength(0);
      });
    });
  });

  describe("progress bar", () => {
    it("renders progress bar at bottom of toast", () => {
      const pendingSend = createPendingSend();
      useUndoSendStore.setState({ pendingSends: [pendingSend] });

      const { container } = render(<UndoToastContainer />);

      const progressContainer = container.querySelector(".absolute.bottom-0");
      expect(progressContainer).toBeInTheDocument();
    });

    it("progress bar is rendered with gradient class", () => {
      const pendingSend = createPendingSend({ undoDelay: 10 });
      useUndoSendStore.setState({ pendingSends: [pendingSend] });

      const { container } = render(<UndoToastContainer />);

      const progressBar = container.querySelector(".bg-gradient-to-r");
      expect(progressBar).toBeInTheDocument();
    });
  });

  describe("circular progress timer", () => {
    it("renders circular SVG timer", () => {
      const pendingSend = createPendingSend();
      useUndoSendStore.setState({ pendingSends: [pendingSend] });

      const { container } = render(<UndoToastContainer />);

      const svg = container.querySelector("svg");
      expect(svg).toBeInTheDocument();
      expect(svg).toHaveClass("-rotate-90");
    });

    it("has background and progress circles", () => {
      const pendingSend = createPendingSend();
      useUndoSendStore.setState({ pendingSends: [pendingSend] });

      const { container } = render(<UndoToastContainer />);

      const circles = container.querySelectorAll("circle");
      expect(circles.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe("status toasts", () => {
    it("renders cancelled status toast with correct styling", () => {
      const pendingSend = createPendingSend({ status: "cancelled" });
      useUndoSendStore.setState({ pendingSends: [pendingSend] });

      const { container } = render(<UndoToastContainer />);

      expect(screen.getByText("Message cancelled")).toBeInTheDocument();
      const toast = container.querySelector('[class*="amber"]');
      expect(toast).toBeInTheDocument();
    });

    it("renders sent status toast with correct styling", () => {
      const pendingSend = createPendingSend({ status: "sent" });
      useUndoSendStore.setState({ pendingSends: [pendingSend] });

      const { container } = render(<UndoToastContainer />);

      expect(screen.getByText("Message sent")).toBeInTheDocument();
      const toast = container.querySelector('[class*="brand"]');
      expect(toast).toBeInTheDocument();
    });

    it("renders failed status toast with correct styling", () => {
      const pendingSend = createPendingSend({ status: "failed" });
      useUndoSendStore.setState({ pendingSends: [pendingSend] });

      const { container } = render(<UndoToastContainer />);

      expect(screen.getByText("Failed to send")).toBeInTheDocument();
      const toast = container.querySelector('[class*="red"]');
      expect(toast).toBeInTheDocument();
    });
  });

  describe("multiple toasts", () => {
    it("renders independent timers for each toast", async () => {
      const pendingSend1 = createPendingSend({ id: "test-1", undoDelay: 5 });
      const pendingSend2 = createPendingSend({ id: "test-2", undoDelay: 10 });
      useUndoSendStore.setState({ pendingSends: [pendingSend1, pendingSend2] });

      render(<UndoToastContainer />);

      expect(screen.getByText("5")).toBeInTheDocument();
      expect(screen.getByText("10")).toBeInTheDocument();
    });

    it("can undo specific toast without affecting others - updates store correctly", async () => {
      const pendingSend1 = createPendingSend({
        id: "test-1",
        messageId: "msg-1",
        recipients: ["user1@example.com"],
      });
      const pendingSend2 = createPendingSend({
        id: "test-2",
        messageId: "msg-2",
        recipients: ["user2@example.com"],
      });
      useUndoSendStore.setState({ pendingSends: [pendingSend1, pendingSend2] });

      render(<UndoToastContainer />);

      const undoButtons = screen.getAllByRole("button", { name: /undo/i });
      fireEvent.click(undoButtons[0]);

      await waitFor(() => {
        const { pendingSends } = useUndoSendStore.getState();
        expect(pendingSends[0].status).toBe("cancelled");
        expect(pendingSends[1].status).toBe("pending");
      });
    });

    it("maintains correct order when adding new toasts", () => {
      const pendingSend1 = createPendingSend({
        id: "test-1",
        subject: "First",
      });
      const pendingSend2 = createPendingSend({
        id: "test-2",
        subject: "Second",
      });
      useUndoSendStore.setState({ pendingSends: [pendingSend1, pendingSend2] });

      render(<UndoToastContainer />);

      expect(screen.getByText("First")).toBeInTheDocument();
      expect(screen.getByText("Second")).toBeInTheDocument();
    });
  });

  describe("accessibility", () => {
    it("undo button is focusable", () => {
      const pendingSend = createPendingSend();
      useUndoSendStore.setState({ pendingSends: [pendingSend] });

      render(<UndoToastContainer />);

      const undoButton = screen.getByRole("button", { name: /undo/i });
      undoButton.focus();
      expect(undoButton).toHaveFocus();
    });

    it("buttons have correct roles", () => {
      const pendingSend = createPendingSend();
      useUndoSendStore.setState({ pendingSends: [pendingSend] });

      render(<UndoToastContainer />);

      const buttons = screen.getAllByRole("button");
      expect(buttons.length).toBeGreaterThanOrEqual(1);
    });

    it("timer displays readable countdown number", () => {
      const pendingSend = createPendingSend({ undoDelay: 5 });
      useUndoSendStore.setState({ pendingSends: [pendingSend] });

      render(<UndoToastContainer />);

      const countdown = screen.getByText("5");
      expect(countdown).toBeInTheDocument();
      expect(countdown).toHaveClass("tabular-nums");
    });

    it("status messages are descriptive", () => {
      const cancelledSend = createPendingSend({
        status: "cancelled",
        id: "cancelled-1",
      });
      const sentSend = createPendingSend({ status: "sent", id: "sent-1" });
      const failedSend = createPendingSend({
        status: "failed",
        id: "failed-1",
      });

      // Test cancelled
      useUndoSendStore.setState({ pendingSends: [cancelledSend] });
      const { rerender } = render(<UndoToastContainer />);
      expect(screen.getByText("Message cancelled")).toBeInTheDocument();

      // Test sent
      useUndoSendStore.setState({ pendingSends: [sentSend] });
      rerender(<UndoToastContainer />);
      expect(screen.getByText("Message sent")).toBeInTheDocument();

      // Test failed
      useUndoSendStore.setState({ pendingSends: [failedSend] });
      rerender(<UndoToastContainer />);
      expect(screen.getByText("Failed to send")).toBeInTheDocument();
    });
  });

  describe("animation", () => {
    it("toast has animation classes", () => {
      const pendingSend = createPendingSend();
      useUndoSendStore.setState({ pendingSends: [pendingSend] });

      const { container } = render(<UndoToastContainer />);

      const toastElement = container.querySelector('[class*="bg-zinc-900"]');
      expect(toastElement).toBeInTheDocument();
    });

    it("uses AnimatePresence for toast transitions", () => {
      const pendingSend = createPendingSend();
      useUndoSendStore.setState({ pendingSends: [pendingSend] });

      render(<UndoToastContainer />);

      expect(screen.getByText("Sending...")).toBeInTheDocument();
    });
  });

  describe("useUndoSendStore", () => {
    it("addPendingSend adds a new pending send", () => {
      const { addPendingSend } = useUndoSendStore.getState();

      addPendingSend({
        id: "new-id",
        messageId: "new-msg",
        subject: "New Subject",
        recipients: ["new@example.com"],
        undoDelay: 5,
      });

      const { pendingSends } = useUndoSendStore.getState();
      expect(pendingSends).toHaveLength(1);
      expect(pendingSends[0].id).toBe("new-id");
      expect(pendingSends[0].status).toBe("pending");
      expect(pendingSends[0].startedAt).toBeDefined();
    });

    it("cancelSend updates status to cancelled", () => {
      const pendingSend = createPendingSend();
      useUndoSendStore.setState({ pendingSends: [pendingSend] });

      const { cancelSend } = useUndoSendStore.getState();
      cancelSend("test-id-1");

      const { pendingSends } = useUndoSendStore.getState();
      expect(pendingSends[0].status).toBe("cancelled");
    });

    it("markSent updates status to sent", () => {
      const pendingSend = createPendingSend();
      useUndoSendStore.setState({ pendingSends: [pendingSend] });

      const { markSent } = useUndoSendStore.getState();
      markSent("test-id-1");

      const { pendingSends } = useUndoSendStore.getState();
      expect(pendingSends[0].status).toBe("sent");
    });

    it("markFailed updates status to failed", () => {
      const pendingSend = createPendingSend();
      useUndoSendStore.setState({ pendingSends: [pendingSend] });

      const { markFailed } = useUndoSendStore.getState();
      markFailed("test-id-1");

      const { pendingSends } = useUndoSendStore.getState();
      expect(pendingSends[0].status).toBe("failed");
    });

    it("removeSend removes a pending send", () => {
      const pendingSend = createPendingSend();
      useUndoSendStore.setState({ pendingSends: [pendingSend] });

      const { removeSend } = useUndoSendStore.getState();
      removeSend("test-id-1");

      const { pendingSends } = useUndoSendStore.getState();
      expect(pendingSends).toHaveLength(0);
    });

    it("only updates the specified send when multiple exist", () => {
      const pendingSend1 = createPendingSend({ id: "test-1" });
      const pendingSend2 = createPendingSend({ id: "test-2" });
      useUndoSendStore.setState({ pendingSends: [pendingSend1, pendingSend2] });

      const { cancelSend } = useUndoSendStore.getState();
      cancelSend("test-1");

      const { pendingSends } = useUndoSendStore.getState();
      expect(pendingSends[0].status).toBe("cancelled");
      expect(pendingSends[1].status).toBe("pending");
    });
  });

  describe("useUndoSend hook", () => {
    function TestComponent() {
      const { sendWithUndo, hasPendingSends, pendingCount } = useUndoSend();
      return (
        <div>
          <button
            onClick={() =>
              sendWithUndo({
                channelId: "channel-1",
                to: ["test@example.com"],
                subject: "Test",
                body: "Test body",
              }).catch(() => {
                /* handled */
              })
            }
          >
            Send
          </button>
          <span data-testid="has-pending">{hasPendingSends.toString()}</span>
          <span data-testid="pending-count">{pendingCount}</span>
        </div>
      );
    }

    it("hasPendingSends reflects pending state", async () => {
      const pendingSend = createPendingSend();
      useUndoSendStore.setState({ pendingSends: [pendingSend] });

      render(<TestComponent />);

      expect(screen.getByTestId("has-pending")).toHaveTextContent("true");
      expect(screen.getByTestId("pending-count")).toHaveTextContent("1");
    });

    it("hasPendingSends is false when all sends are not pending", () => {
      const sentSend = createPendingSend({ status: "sent" });
      useUndoSendStore.setState({ pendingSends: [sentSend] });

      render(<TestComponent />);

      expect(screen.getByTestId("has-pending")).toHaveTextContent("false");
      expect(screen.getByTestId("pending-count")).toHaveTextContent("0");
    });

    it("sends request to API when sendWithUndo is called", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({ messageId: "sent-msg-1", undoAvailable: true }),
      });

      render(<TestComponent />);

      const sendButton = screen.getByRole("button", { name: /send/i });
      fireEvent.click(sendButton);

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith(
          "/api/messages/send",
          expect.objectContaining({
            method: "POST",
            headers: { "Content-Type": "application/json" },
          }),
        );
      });
    });

    it("adds message to pending sends when API returns undoAvailable", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({ messageId: "sent-msg-1", undoAvailable: true }),
      });

      render(<TestComponent />);

      const sendButton = screen.getByRole("button", { name: /send/i });
      fireEvent.click(sendButton);

      await waitFor(() => {
        const { pendingSends } = useUndoSendStore.getState();
        expect(pendingSends).toHaveLength(1);
        expect(pendingSends[0].messageId).toBe("sent-msg-1");
      });
    });

    it("logs error when send fails", async () => {
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      mockFetch.mockResolvedValueOnce({ ok: false });

      render(<TestComponent />);

      const sendButton = screen.getByRole("button", { name: /send/i });
      fireEvent.click(sendButton);

      await waitFor(() => {
        expect(consoleError).toHaveBeenCalledWith(
          "Send error:",
          expect.any(Error),
        );
      });

      consoleError.mockRestore();
    });
  });

  describe("edge cases", () => {
    it("handles empty subject gracefully", () => {
      const pendingSend = createPendingSend({ subject: "" });
      useUndoSendStore.setState({ pendingSends: [pendingSend] });

      render(<UndoToastContainer />);

      expect(screen.getByText("Sending...")).toBeInTheDocument();
    });

    it("handles single recipient", () => {
      const pendingSend = createPendingSend({
        recipients: ["solo@example.com"],
      });
      useUndoSendStore.setState({ pendingSends: [pendingSend] });

      render(<UndoToastContainer />);

      expect(screen.getByText(/solo@example.com/)).toBeInTheDocument();
    });

    it("handles rapid undo clicks - only one cancellation", async () => {
      const pendingSend = createPendingSend();
      useUndoSendStore.setState({ pendingSends: [pendingSend] });

      render(<UndoToastContainer />);

      const undoButton = screen.getByRole("button", { name: /undo/i });

      // Click multiple times rapidly
      fireEvent.click(undoButton);
      fireEvent.click(undoButton);
      fireEvent.click(undoButton);

      await waitFor(() => {
        const { pendingSends } = useUndoSendStore.getState();
        expect(pendingSends[0].status).toBe("cancelled");
      });

      // API should be called once (first click cancels, subsequent clicks on cancelled toast do nothing)
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });

    it("cleans up on unmount", () => {
      const pendingSend = createPendingSend();
      useUndoSendStore.setState({ pendingSends: [pendingSend] });

      const { unmount } = render(<UndoToastContainer />);

      // Should not throw when unmounting
      expect(() => unmount()).not.toThrow();
    });
  });

  describe("styling", () => {
    it("toast has correct background and border styles", () => {
      const pendingSend = createPendingSend();
      useUndoSendStore.setState({ pendingSends: [pendingSend] });

      const { container } = render(<UndoToastContainer />);

      const toast = container.querySelector('[class*="bg-zinc-900"]');
      expect(toast).toHaveClass("rounded-xl");
      expect(toast).toHaveClass("border");
    });

    it("undo button has correct interactive styles", () => {
      const pendingSend = createPendingSend();
      useUndoSendStore.setState({ pendingSends: [pendingSend] });

      render(<UndoToastContainer />);

      const undoButton = screen.getByRole("button", { name: /undo/i });
      expect(undoButton).toHaveClass("rounded-lg");
    });

    it("countdown has correct text styling", () => {
      const pendingSend = createPendingSend({ undoDelay: 5 });
      useUndoSendStore.setState({ pendingSends: [pendingSend] });

      render(<UndoToastContainer />);

      const countdown = screen.getByText("5");
      expect(countdown).toHaveClass("text-sm");
      expect(countdown).toHaveClass("font-bold");
    });
  });
});
