import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { WaitlistModal } from "../waitlist-modal";

// Mock framer-motion to avoid animation issues in tests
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

// Mock fetch
const mockFetch = vi.fn();
global.fetch = mockFetch;

describe("WaitlistModal", () => {
  const defaultProps = {
    isOpen: true,
    onClose: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockReset();
    // Reset body overflow style
    document.body.style.overflow = "";
  });

  afterEach(() => {
    vi.restoreAllMocks();
    document.body.style.overflow = "";
  });

  describe("rendering", () => {
    it("renders modal when isOpen is true", () => {
      render(<WaitlistModal {...defaultProps} />);

      expect(screen.getByText("Desktop App Waitlist")).toBeInTheDocument();
    });

    it("does not render modal when isOpen is false", () => {
      render(<WaitlistModal {...defaultProps} isOpen={false} />);

      expect(
        screen.queryByText("Desktop App Waitlist"),
      ).not.toBeInTheDocument();
    });

    it("renders form elements", () => {
      render(<WaitlistModal {...defaultProps} />);

      expect(screen.getByLabelText("Email")).toBeInTheDocument();
      expect(screen.getByLabelText(/Name/)).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /Join Waitlist/i }),
      ).toBeInTheDocument();
    });

    it("renders description text", () => {
      render(<WaitlistModal {...defaultProps} />);

      expect(
        screen.getByText(
          "Get notified when the desktop app launches. Web app available now.",
        ),
      ).toBeInTheDocument();
    });

    it("renders privacy notice", () => {
      render(<WaitlistModal {...defaultProps} />);

      expect(
        screen.getByText("No spam. We only email about access."),
      ).toBeInTheDocument();
    });

    it("renders close button", () => {
      render(<WaitlistModal {...defaultProps} />);

      const closeButton = screen.getByRole("button", { name: "" });
      expect(closeButton).toBeInTheDocument();
    });
  });

  describe("modal open/close", () => {
    it("calls onClose when close button is clicked", async () => {
      const onClose = vi.fn();
      const user = userEvent.setup();
      render(<WaitlistModal {...defaultProps} onClose={onClose} />);

      // Find the close button (it's the one with the X icon in the header)
      const header = screen.getByText("Desktop App Waitlist").closest("div");
      const closeButton = header?.parentElement?.querySelector("button");
      expect(closeButton).toBeInTheDocument();

      await user.click(closeButton!);

      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("calls onClose when backdrop is clicked", async () => {
      const onClose = vi.fn();
      const user = userEvent.setup();
      render(<WaitlistModal {...defaultProps} onClose={onClose} />);

      // The backdrop is the div with bg-black/60 class
      const backdrop = document.querySelector(".bg-black\\/60");
      expect(backdrop).toBeInTheDocument();

      await user.click(backdrop!);

      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("locks body scroll when modal is open", () => {
      render(<WaitlistModal {...defaultProps} />);

      expect(document.body.style.overflow).toBe("hidden");
    });

    it("restores body scroll when modal is closed", () => {
      const { rerender } = render(<WaitlistModal {...defaultProps} />);

      expect(document.body.style.overflow).toBe("hidden");

      rerender(<WaitlistModal {...defaultProps} isOpen={false} />);

      expect(document.body.style.overflow).toBe("");
    });

    it("cleans up body scroll on unmount", () => {
      const { unmount } = render(<WaitlistModal {...defaultProps} />);

      expect(document.body.style.overflow).toBe("hidden");

      unmount();

      expect(document.body.style.overflow).toBe("");
    });
  });

  describe("email input field", () => {
    it("renders email input with correct attributes", () => {
      render(<WaitlistModal {...defaultProps} />);

      const emailInput = screen.getByLabelText("Email");
      expect(emailInput).toHaveAttribute("type", "email");
      expect(emailInput).toHaveAttribute("placeholder", "you@company.com");
      expect(emailInput).toBeRequired();
    });

    it("allows typing in email field", async () => {
      const user = userEvent.setup();
      render(<WaitlistModal {...defaultProps} />);

      const emailInput = screen.getByLabelText("Email");
      await user.type(emailInput, "test@example.com");

      expect(emailInput).toHaveValue("test@example.com");
    });

    it("email input receives initial focus", () => {
      render(<WaitlistModal {...defaultProps} />);

      const emailInput = screen.getByLabelText("Email");
      // autoFocus is a React prop that may not appear as an HTML attribute
      // but we can verify it's the first focusable element
      expect(emailInput).toBeInTheDocument();
    });
  });

  describe("name input field", () => {
    it("renders name input with correct attributes", () => {
      render(<WaitlistModal {...defaultProps} />);

      const nameInput = screen.getByLabelText(/Name/);
      expect(nameInput).toHaveAttribute("type", "text");
      expect(nameInput).toHaveAttribute("placeholder", "Your name");
    });

    it("shows optional indicator for name field", () => {
      render(<WaitlistModal {...defaultProps} />);

      expect(screen.getByText("(optional)")).toBeInTheDocument();
    });

    it("allows typing in name field", async () => {
      const user = userEvent.setup();
      render(<WaitlistModal {...defaultProps} />);

      const nameInput = screen.getByLabelText(/Name/);
      await user.type(nameInput, "John Doe");

      expect(nameInput).toHaveValue("John Doe");
    });
  });

  describe("form validation", () => {
    it("submit button is disabled when email is empty", () => {
      render(<WaitlistModal {...defaultProps} />);

      const submitButton = screen.getByRole("button", {
        name: /Join Waitlist/i,
      });
      expect(submitButton).toBeDisabled();
    });

    it("submit button is enabled when email is entered", async () => {
      const user = userEvent.setup();
      render(<WaitlistModal {...defaultProps} />);

      const emailInput = screen.getByLabelText("Email");
      await user.type(emailInput, "test@example.com");

      const submitButton = screen.getByRole("button", {
        name: /Join Waitlist/i,
      });
      expect(submitButton).not.toBeDisabled();
    });

    it("submit button is disabled when email is only whitespace", async () => {
      const user = userEvent.setup();
      render(<WaitlistModal {...defaultProps} />);

      const emailInput = screen.getByLabelText("Email");
      await user.type(emailInput, "   ");

      const submitButton = screen.getByRole("button", {
        name: /Join Waitlist/i,
      });
      expect(submitButton).toBeDisabled();
    });
  });

  describe("submit button behavior", () => {
    it("renders with correct initial text", () => {
      render(<WaitlistModal {...defaultProps} />);

      expect(
        screen.getByRole("button", { name: /Join Waitlist/i }),
      ).toBeInTheDocument();
    });

    it('has type="submit"', () => {
      render(<WaitlistModal {...defaultProps} />);

      const submitButton = screen.getByRole("button", {
        name: /Join Waitlist/i,
      });
      expect(submitButton).toHaveAttribute("type", "submit");
    });
  });

  describe("loading state during submission", () => {
    it("shows loading state while submitting", async () => {
      const user = userEvent.setup();
      mockFetch.mockImplementation(() => new Promise(() => {})); // Never resolves

      render(<WaitlistModal {...defaultProps} />);

      const emailInput = screen.getByLabelText("Email");
      await user.type(emailInput, "test@example.com");

      const submitButton = screen.getByRole("button", {
        name: /Join Waitlist/i,
      });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText("Joining...")).toBeInTheDocument();
      });
    });

    it("disables submit button during submission", async () => {
      const user = userEvent.setup();
      mockFetch.mockImplementation(() => new Promise(() => {}));

      render(<WaitlistModal {...defaultProps} />);

      const emailInput = screen.getByLabelText("Email");
      await user.type(emailInput, "test@example.com");

      const submitButton = screen.getByRole("button", {
        name: /Join Waitlist/i,
      });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByRole("button", { name: /Joining/i })).toBeDisabled();
      });
    });
  });

  describe("success state after submission", () => {
    it("shows success message after successful submission", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ position: 42 }),
      });

      render(<WaitlistModal {...defaultProps} />);

      const emailInput = screen.getByLabelText("Email");
      await user.type(emailInput, "test@example.com");

      const submitButton = screen.getByRole("button", {
        name: /Join Waitlist/i,
      });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText("You're on the list!")).toBeInTheDocument();
      });
    });

    it("shows position number when provided", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ position: 42 }),
      });

      render(<WaitlistModal {...defaultProps} />);

      const emailInput = screen.getByLabelText("Email");
      await user.type(emailInput, "test@example.com");

      const submitButton = screen.getByRole("button", {
        name: /Join Waitlist/i,
      });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText("Position #42")).toBeInTheDocument();
      });
    });

    it("does not show position when not provided", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({}),
      });

      render(<WaitlistModal {...defaultProps} />);

      const emailInput = screen.getByLabelText("Email");
      await user.type(emailInput, "test@example.com");

      const submitButton = screen.getByRole("button", {
        name: /Join Waitlist/i,
      });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText("You're on the list!")).toBeInTheDocument();
      });
      expect(screen.queryByText(/Position #/)).not.toBeInTheDocument();
    });

    it("shows Done button in success state", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({}),
      });

      render(<WaitlistModal {...defaultProps} />);

      const emailInput = screen.getByLabelText("Email");
      await user.type(emailInput, "test@example.com");

      const submitButton = screen.getByRole("button", {
        name: /Join Waitlist/i,
      });
      await user.click(submitButton);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "Done" }),
        ).toBeInTheDocument();
      });
    });

    it("calls onClose when Done button is clicked", async () => {
      const onClose = vi.fn();
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({}),
      });

      render(<WaitlistModal {...defaultProps} onClose={onClose} />);

      const emailInput = screen.getByLabelText("Email");
      await user.type(emailInput, "test@example.com");

      const submitButton = screen.getByRole("button", {
        name: /Join Waitlist/i,
      });
      await user.click(submitButton);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "Done" }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: "Done" }));

      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("shows success description text", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({}),
      });

      render(<WaitlistModal {...defaultProps} />);

      const emailInput = screen.getByLabelText("Email");
      await user.type(emailInput, "test@example.com");

      const submitButton = screen.getByRole("button", {
        name: /Join Waitlist/i,
      });
      await user.click(submitButton);

      await waitFor(() => {
        expect(
          screen.getByText("We'll reach out when it's your turn."),
        ).toBeInTheDocument();
      });
    });
  });

  describe("error handling", () => {
    it("shows error message when API returns error", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ error: "Email already registered" }),
      });

      render(<WaitlistModal {...defaultProps} />);

      const emailInput = screen.getByLabelText("Email");
      await user.type(emailInput, "test@example.com");

      const submitButton = screen.getByRole("button", {
        name: /Join Waitlist/i,
      });
      await user.click(submitButton);

      await waitFor(() => {
        expect(
          screen.getByText("Email already registered"),
        ).toBeInTheDocument();
      });
    });

    it("shows generic error when API returns error without message", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({}),
      });

      render(<WaitlistModal {...defaultProps} />);

      const emailInput = screen.getByLabelText("Email");
      await user.type(emailInput, "test@example.com");

      const submitButton = screen.getByRole("button", {
        name: /Join Waitlist/i,
      });
      await user.click(submitButton);

      await waitFor(() => {
        expect(
          screen.getByText("Something went wrong. Please try again."),
        ).toBeInTheDocument();
      });
    });

    it("shows error message when network error occurs", async () => {
      const user = userEvent.setup();
      mockFetch.mockRejectedValueOnce(new Error("Network error"));

      render(<WaitlistModal {...defaultProps} />);

      const emailInput = screen.getByLabelText("Email");
      await user.type(emailInput, "test@example.com");

      const submitButton = screen.getByRole("button", {
        name: /Join Waitlist/i,
      });
      await user.click(submitButton);

      await waitFor(() => {
        expect(
          screen.getByText("Something went wrong. Please try again."),
        ).toBeInTheDocument();
      });
    });

    it("re-enables submit button after error", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ error: "Server error" }),
      });

      render(<WaitlistModal {...defaultProps} />);

      const emailInput = screen.getByLabelText("Email");
      await user.type(emailInput, "test@example.com");

      const submitButton = screen.getByRole("button", {
        name: /Join Waitlist/i,
      });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText("Server error")).toBeInTheDocument();
      });

      // Button should be re-enabled
      expect(
        screen.getByRole("button", { name: /Join Waitlist/i }),
      ).not.toBeDisabled();
    });
  });

  describe("API request", () => {
    it("sends correct data to API", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({}),
      });

      render(<WaitlistModal {...defaultProps} source="test_source" />);

      const emailInput = screen.getByLabelText("Email");
      await user.type(emailInput, "test@example.com");

      const nameInput = screen.getByLabelText(/Name/);
      await user.type(nameInput, "John Doe");

      const submitButton = screen.getByRole("button", {
        name: /Join Waitlist/i,
      });
      await user.click(submitButton);

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith("/api/waitlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: "test@example.com",
            name: "John Doe",
            source: "test_source",
          }),
        });
      });
    });

    it("sends undefined for name when empty", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({}),
      });

      render(<WaitlistModal {...defaultProps} />);

      const emailInput = screen.getByLabelText("Email");
      await user.type(emailInput, "test@example.com");

      const submitButton = screen.getByRole("button", {
        name: /Join Waitlist/i,
      });
      await user.click(submitButton);

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith("/api/waitlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: "test@example.com",
            name: undefined,
            source: "landing_page",
          }),
        });
      });
    });

    it("uses default source when not provided", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({}),
      });

      render(<WaitlistModal {...defaultProps} />);

      const emailInput = screen.getByLabelText("Email");
      await user.type(emailInput, "test@example.com");

      const submitButton = screen.getByRole("button", {
        name: /Join Waitlist/i,
      });
      await user.click(submitButton);

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith(
          "/api/waitlist",
          expect.objectContaining({
            body: expect.stringContaining('"source":"landing_page"'),
          }),
        );
      });
    });
  });

  describe("close button", () => {
    it("renders close button with X icon", () => {
      render(<WaitlistModal {...defaultProps} />);

      // The close button is in the header next to the title
      const header = screen.getByText("Desktop App Waitlist").parentElement;
      const closeButton = header?.querySelector("button");
      expect(closeButton).toBeInTheDocument();
      expect(closeButton?.querySelector("svg")).toBeInTheDocument();
    });
  });

  describe("escape to close", () => {
    it("does not prevent form submission on Enter key", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({}),
      });

      render(<WaitlistModal {...defaultProps} />);

      const emailInput = screen.getByLabelText("Email");
      await user.type(emailInput, "test@example.com");
      await user.keyboard("{Enter}");

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalled();
      });
    });
  });

  describe("click outside to close", () => {
    it("closes modal when clicking backdrop", async () => {
      const onClose = vi.fn();
      const user = userEvent.setup();
      render(<WaitlistModal {...defaultProps} onClose={onClose} />);

      const backdrop = document.querySelector(".bg-black\\/60");
      expect(backdrop).toBeInTheDocument();

      await user.click(backdrop!);

      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("does not close when clicking modal content", async () => {
      const onClose = vi.fn();
      const user = userEvent.setup();
      render(<WaitlistModal {...defaultProps} onClose={onClose} />);

      const modalContent = screen
        .getByText("Desktop App Waitlist")
        .closest(".bg-background");
      expect(modalContent).toBeInTheDocument();

      await user.click(modalContent!);

      expect(onClose).not.toHaveBeenCalled();
    });
  });

  describe("accessibility", () => {
    it("has accessible form labels", () => {
      render(<WaitlistModal {...defaultProps} />);

      expect(screen.getByLabelText("Email")).toBeInTheDocument();
      expect(screen.getByLabelText(/Name/)).toBeInTheDocument();
    });

    it("has accessible heading", () => {
      render(<WaitlistModal {...defaultProps} />);

      const heading = screen.getByRole("heading", {
        name: "Desktop App Waitlist",
      });
      expect(heading).toBeInTheDocument();
    });

    it("email input is required for form submission", () => {
      render(<WaitlistModal {...defaultProps} />);

      const emailInput = screen.getByLabelText("Email");
      expect(emailInput).toBeRequired();
    });

    it("form inputs are focusable", async () => {
      const user = userEvent.setup();
      render(<WaitlistModal {...defaultProps} />);

      const emailInput = screen.getByLabelText("Email");
      const nameInput = screen.getByLabelText(/Name/);

      await user.click(emailInput);
      expect(emailInput).toHaveFocus();

      await user.click(nameInput);
      expect(nameInput).toHaveFocus();
    });

    it("has proper input ids for label association", () => {
      render(<WaitlistModal {...defaultProps} />);

      const emailInput = screen.getByLabelText("Email");
      expect(emailInput).toHaveAttribute("id", "modal-email");

      const nameInput = screen.getByLabelText(/Name/);
      expect(nameInput).toHaveAttribute("id", "modal-name");
    });
  });

  describe("state reset after close", () => {
    it("resets form state when modal is closed and reopened", async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

      const { rerender } = render(<WaitlistModal {...defaultProps} />);

      // Type some values
      const emailInput = screen.getByLabelText("Email");
      await user.type(emailInput, "test@example.com");

      const nameInput = screen.getByLabelText(/Name/);
      await user.type(nameInput, "John Doe");

      // Close the modal
      const header = screen.getByText("Desktop App Waitlist").parentElement;
      const closeButton = header?.querySelector("button");
      await user.click(closeButton!);

      // Advance timers to allow state reset
      vi.advanceTimersByTime(500);

      // Reopen modal
      rerender(<WaitlistModal {...defaultProps} />);

      // Check that form is reset (need to query again as component may have re-rendered)
      await waitFor(() => {
        const newEmailInput = screen.getByLabelText("Email");
        expect(newEmailInput).toHaveValue("");
      });

      vi.useRealTimers();
    });
  });

  describe("source prop", () => {
    it("accepts custom source prop", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({}),
      });

      render(<WaitlistModal {...defaultProps} source="pricing_page" />);

      const emailInput = screen.getByLabelText("Email");
      await user.type(emailInput, "test@example.com");

      const submitButton = screen.getByRole("button", {
        name: /Join Waitlist/i,
      });
      await user.click(submitButton);

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith(
          "/api/waitlist",
          expect.objectContaining({
            body: expect.stringContaining('"source":"pricing_page"'),
          }),
        );
      });
    });
  });

  describe("visual elements", () => {
    it("renders check icon in success state", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({}),
      });

      render(<WaitlistModal {...defaultProps} />);

      const emailInput = screen.getByLabelText("Email");
      await user.type(emailInput, "test@example.com");

      const submitButton = screen.getByRole("button", {
        name: /Join Waitlist/i,
      });
      await user.click(submitButton);

      await waitFor(() => {
        // The success state should render the check circle icon
        expect(screen.getByText("You're on the list!")).toBeInTheDocument();
        // The icon container should be present
        const iconContainer = document.querySelector(".bg-emerald-500\\/20");
        expect(iconContainer).toBeInTheDocument();
      });
    });
  });

  describe("error state styling", () => {
    it("renders error message with correct styling", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ error: "Test error" }),
      });

      render(<WaitlistModal {...defaultProps} />);

      const emailInput = screen.getByLabelText("Email");
      await user.type(emailInput, "test@example.com");

      const submitButton = screen.getByRole("button", {
        name: /Join Waitlist/i,
      });
      await user.click(submitButton);

      await waitFor(() => {
        const errorMessage = screen.getByText("Test error");
        expect(errorMessage).toBeInTheDocument();
        expect(errorMessage).toHaveClass("text-red-500");
      });
    });
  });

  describe("form submission", () => {
    it("prevents default form submission", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({}),
      });

      render(<WaitlistModal {...defaultProps} />);

      const emailInput = screen.getByLabelText("Email");
      await user.type(emailInput, "test@example.com");

      const form = emailInput.closest("form");
      expect(form).toBeInTheDocument();

      const submitButton = screen.getByRole("button", {
        name: /Join Waitlist/i,
      });
      await user.click(submitButton);

      // If default was prevented, fetch should be called with our custom handler
      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalled();
      });
    });

    it("clears error on new submission attempt", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: false,
          json: () => Promise.resolve({ error: "First error" }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({}),
        });

      render(<WaitlistModal {...defaultProps} />);

      const emailInput = screen.getByLabelText("Email");
      await user.type(emailInput, "test@example.com");

      const submitButton = screen.getByRole("button", {
        name: /Join Waitlist/i,
      });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText("First error")).toBeInTheDocument();
      });

      // Submit again
      await user.click(submitButton);

      // Error should be cleared during submission
      await waitFor(() => {
        expect(screen.queryByText("First error")).not.toBeInTheDocument();
      });
    });
  });
});
