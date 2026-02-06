import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act } from "@testing-library/react";
import {
  GhostText,
  useGhostText,
  type GhostTextEvent,
  type GhostTextProps,
} from "../ghost-text";
import type {
  ValidatedCandidate,
  CompletionCandidateWithLLMReported,
} from "@/lib/autocomplete";

// =============================================================================
// MOCKS
// =============================================================================

// Mock framer-motion
vi.mock("framer-motion", () => ({
  motion: {
    div: ({
      children,
      ...props
    }: React.PropsWithChildren<Record<string, unknown>>) => (
      <div {...props}>{children}</div>
    ),
    span: ({
      children,
      ...props
    }: React.PropsWithChildren<Record<string, unknown>>) => (
      <span {...props}>{children}</span>
    ),
  },
  AnimatePresence: ({ children }: React.PropsWithChildren) => <>{children}</>,
}));

// =============================================================================
// TEST UTILITIES
// =============================================================================

/**
 * Creates a mock validated candidate for testing
 */
function createMockCandidate(
  text: string,
  options: {
    candidateId?: string;
    isContinuation?: boolean;
    confidence?: number;
    needsUserInput?: boolean;
  } = {},
): ValidatedCandidate {
  const {
    candidateId = `candidate-${Math.random().toString(36).slice(2, 9)}`,
    isContinuation = true,
    confidence = 0.9,
    needsUserInput = false,
  } = options;

  const original: CompletionCandidateWithLLMReported = {
    text,
    confidence,
    tokenCount: text.split(/\s+/).length,
    finishReason: "stop",
  };

  return {
    original,
    candidateId,
    candidateHash: `hash-${candidateId}`,
    _validated: {
      isContinuation,
      confidence,
      elementsPresent: [],
      forbiddenContentFound: [],
      needsUserInput,
      userInputNeeded: [],
    },
  };
}

/**
 * Default props for GhostText component
 */
function createDefaultProps(
  overrides: Partial<GhostTextProps> = {},
): GhostTextProps {
  return {
    candidate: null,
    precedingText: "",
    isFocused: true,
    onAccept: vi.fn(),
    onDismiss: vi.fn(),
    ...overrides,
  };
}

/**
 * Wrapper component for testing the useGhostText hook
 */
function HookTestComponent({
  onAccept,
  onDismiss,
  onShowDropdown,
  onTelemetry,
  config,
}: {
  onAccept: (text: string) => void;
  onDismiss: (reason: "escape" | "typing" | "arrow_down") => void;
  onShowDropdown?: () => void;
  onTelemetry?: (event: GhostTextEvent) => void;
  config?: Partial<{
    debounceMs: number;
    maxTokens: number;
    enabled: boolean;
    autoHideMs: number;
  }>;
}) {
  const hook = useGhostText({
    onAccept,
    onDismiss,
    onShowDropdown,
    onTelemetry,
    config,
  });

  return (
    <div>
      <span data-testid="ghost-text">{hook.ghostText}</span>
      <span data-testid="is-visible">{String(hook.isVisible)}</span>
      <span data-testid="candidate-id">{hook.candidateId || "null"}</span>
      <button
        data-testid="show-btn"
        onClick={() =>
          hook.show(createMockCandidate("test completion"), "preceding text ")
        }
      >
        Show
      </button>
      <button data-testid="hide-btn" onClick={() => hook.hide()}>
        Hide
      </button>
      <button data-testid="accept-tab-btn" onClick={() => hook.accept("tab")}>
        Accept Tab
      </button>
      <button
        data-testid="accept-arrow-btn"
        onClick={() => hook.accept("arrow_right")}
      >
        Accept Arrow
      </button>
      <button
        data-testid="dismiss-escape-btn"
        onClick={() => hook.dismiss("escape")}
      >
        Dismiss Escape
      </button>
      <button
        data-testid="dismiss-typing-btn"
        onClick={() => hook.dismiss("typing")}
      >
        Dismiss Typing
      </button>
      <button
        data-testid="dismiss-arrow-btn"
        onClick={() => hook.dismiss("arrow_down")}
      >
        Dismiss Arrow
      </button>
      <input
        data-testid="input"
        onKeyDown={(e) => {
          const handled = hook.handleKeyDown(e);
          if (handled) {
            e.preventDefault();
          }
        }}
      />
    </div>
  );
}

// =============================================================================
// TESTS
// =============================================================================

describe("GhostText Component", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  // ===========================================================================
  // SUGGESTION DISPLAY TESTS
  // ===========================================================================

  describe("Suggestion Display", () => {
    it("should not render when candidate is null", () => {
      const props = createDefaultProps({ candidate: null });
      const { container } = render(<GhostText {...props} />);
      expect(container.querySelector("[data-ghost-text]")).toBeNull();
    });

    it("should not render when candidate is undefined", () => {
      const props = createDefaultProps({ candidate: undefined });
      const { container } = render(<GhostText {...props} />);
      expect(container.querySelector("[data-ghost-text]")).toBeNull();
    });

    it("should render ghost text after debounce delay with valid candidate", async () => {
      const candidate = createMockCandidate("completion text");
      const props = createDefaultProps({
        candidate,
        precedingText: "Hello ",
        isFocused: true,
      });

      const { container } = render(<GhostText {...props} />);

      // Should not be visible immediately
      expect(container.querySelector("[data-ghost-text]")).toBeNull();

      // Advance timers past debounce
      act(() => {
        vi.advanceTimersByTime(350);
      });

      // Should now be visible
      const ghostText = container.querySelector("[data-ghost-text]");
      expect(ghostText).toBeInTheDocument();
      expect(ghostText).toHaveTextContent("completion text");
    });

    it("should display the candidate text content correctly", async () => {
      const candidate = createMockCandidate("world! How are you?");
      const props = createDefaultProps({
        candidate,
        precedingText: "Hello ",
        isFocused: true,
      });

      const { container } = render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      expect(container.querySelector("[data-ghost-text]")).toHaveTextContent(
        "world! How are you?",
      );
    });

    it("should include candidate ID as data attribute", async () => {
      const candidate = createMockCandidate("test", {
        candidateId: "test-candidate-123",
      });
      const props = createDefaultProps({
        candidate,
        precedingText: "Hello ",
        isFocused: true,
      });

      const { container } = render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      const ghostText = container.querySelector("[data-ghost-text]");
      expect(ghostText).toHaveAttribute(
        "data-candidate-id",
        "test-candidate-123",
      );
    });

    it("should not render when input is not focused", () => {
      const candidate = createMockCandidate("completion text");
      const props = createDefaultProps({
        candidate,
        precedingText: "Hello ",
        isFocused: false,
      });

      const { container } = render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      expect(container.querySelector("[data-ghost-text]")).toBeNull();
    });

    it("should hide when focus is lost", async () => {
      const candidate = createMockCandidate("completion text");
      const props = createDefaultProps({
        candidate,
        precedingText: "Hello ",
        isFocused: true,
      });

      const { container, rerender } = render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      expect(container.querySelector("[data-ghost-text]")).toBeInTheDocument();

      // Lose focus
      rerender(<GhostText {...props} isFocused={false} />);

      expect(container.querySelector("[data-ghost-text]")).toBeNull();
    });

    it("should not render when candidate is not a continuation", () => {
      const candidate = createMockCandidate("completion text", {
        isContinuation: false,
      });
      const props = createDefaultProps({
        candidate,
        precedingText: "Hello ",
        isFocused: true,
      });

      const { container } = render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      expect(container.querySelector("[data-ghost-text]")).toBeNull();
    });

    it("should not render when completion text is empty", () => {
      const candidate = createMockCandidate("");
      const props = createDefaultProps({
        candidate,
        precedingText: "Hello ",
        isFocused: true,
      });

      const { container } = render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      expect(container.querySelector("[data-ghost-text]")).toBeNull();
    });

    it("should update display when candidate changes", async () => {
      const candidate1 = createMockCandidate("first completion", {
        candidateId: "id-1",
      });
      const candidate2 = createMockCandidate("second completion", {
        candidateId: "id-2",
      });

      const props = createDefaultProps({
        candidate: candidate1,
        precedingText: "Hello ",
        isFocused: true,
      });

      const { container, rerender } = render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      expect(container.querySelector("[data-ghost-text]")).toHaveTextContent(
        "first completion",
      );

      // Change candidate
      rerender(<GhostText {...props} candidate={candidate2} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      expect(container.querySelector("[data-ghost-text]")).toHaveTextContent(
        "second completion",
      );
    });
  });

  // ===========================================================================
  // TAB TO ACCEPT TESTS
  // ===========================================================================

  describe("Tab to Accept", () => {
    it("should accept ghost text when Tab is pressed", async () => {
      const onAccept = vi.fn();
      const candidate = createMockCandidate("completion text");
      const props = createDefaultProps({
        candidate,
        precedingText: "Hello ",
        isFocused: true,
        onAccept,
      });

      render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      // Simulate Tab key
      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "Tab",
          bubbles: true,
          cancelable: true,
        });
        document.dispatchEvent(event);
      });

      expect(onAccept).toHaveBeenCalledWith("completion text");
    });

    it("should call onAccept with the displayed text", async () => {
      const onAccept = vi.fn();
      const candidate = createMockCandidate("the quick brown fox");
      const props = createDefaultProps({
        candidate,
        precedingText: "Hello ",
        isFocused: true,
        onAccept,
      });

      render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "Tab",
          bubbles: true,
          cancelable: true,
        });
        document.dispatchEvent(event);
      });

      expect(onAccept).toHaveBeenCalledWith("the quick brown fox");
    });

    it("should hide ghost text after accepting with Tab", async () => {
      const candidate = createMockCandidate("completion text");
      const props = createDefaultProps({
        candidate,
        precedingText: "Hello ",
        isFocused: true,
      });

      const { container } = render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      expect(container.querySelector("[data-ghost-text]")).toBeInTheDocument();

      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "Tab",
          bubbles: true,
          cancelable: true,
        });
        document.dispatchEvent(event);
      });

      expect(container.querySelector("[data-ghost-text]")).toBeNull();
    });

    it("should emit telemetry event on Tab acceptance", async () => {
      const onTelemetry = vi.fn();
      const candidate = createMockCandidate("completion text", {
        candidateId: "test-123",
      });
      const props = createDefaultProps({
        candidate,
        precedingText: "Hello ",
        isFocused: true,
        onTelemetry,
      });

      render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "Tab",
          bubbles: true,
          cancelable: true,
        });
        document.dispatchEvent(event);
      });

      expect(onTelemetry).toHaveBeenCalledWith(
        expect.objectContaining({
          type: "accepted",
          candidateId: "test-123",
          method: "tab",
        }),
      );
    });

    it("should not accept when ghost text is not visible", async () => {
      const onAccept = vi.fn();
      const props = createDefaultProps({
        candidate: null,
        precedingText: "Hello ",
        isFocused: true,
        onAccept,
      });

      render(<GhostText {...props} />);

      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "Tab",
          bubbles: true,
          cancelable: true,
        });
        document.dispatchEvent(event);
      });

      expect(onAccept).not.toHaveBeenCalled();
    });
  });

  // ===========================================================================
  // ARROW RIGHT TO ACCEPT TESTS
  // ===========================================================================

  describe("Arrow Right to Accept", () => {
    it("should accept ghost text when ArrowRight is pressed", async () => {
      const onAccept = vi.fn();
      const candidate = createMockCandidate("completion text");
      const props = createDefaultProps({
        candidate,
        precedingText: "Hello ",
        isFocused: true,
        onAccept,
      });

      render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "ArrowRight",
          bubbles: true,
          cancelable: true,
        });
        document.dispatchEvent(event);
      });

      expect(onAccept).toHaveBeenCalledWith("completion text");
    });

    it("should emit telemetry event with arrow_right method", async () => {
      const onTelemetry = vi.fn();
      const candidate = createMockCandidate("completion text", {
        candidateId: "arrow-test",
      });
      const props = createDefaultProps({
        candidate,
        precedingText: "Hello ",
        isFocused: true,
        onTelemetry,
      });

      render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "ArrowRight",
          bubbles: true,
          cancelable: true,
        });
        document.dispatchEvent(event);
      });

      expect(onTelemetry).toHaveBeenCalledWith(
        expect.objectContaining({
          type: "accepted",
          method: "arrow_right",
        }),
      );
    });

    it("should hide ghost text after accepting with ArrowRight", async () => {
      const candidate = createMockCandidate("completion text");
      const props = createDefaultProps({
        candidate,
        precedingText: "Hello ",
        isFocused: true,
      });

      const { container } = render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      expect(container.querySelector("[data-ghost-text]")).toBeInTheDocument();

      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "ArrowRight",
          bubbles: true,
          cancelable: true,
        });
        document.dispatchEvent(event);
      });

      expect(container.querySelector("[data-ghost-text]")).toBeNull();
    });
  });

  // ===========================================================================
  // DISMISS BEHAVIOR TESTS
  // ===========================================================================

  describe("Dismiss Behavior", () => {
    it("should dismiss on Escape key press", async () => {
      const onDismiss = vi.fn();
      const candidate = createMockCandidate("completion text");
      const props = createDefaultProps({
        candidate,
        precedingText: "Hello ",
        isFocused: true,
        onDismiss,
      });

      const { container } = render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      expect(container.querySelector("[data-ghost-text]")).toBeInTheDocument();

      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "Escape",
          bubbles: true,
          cancelable: true,
        });
        document.dispatchEvent(event);
      });

      expect(onDismiss).toHaveBeenCalledWith("escape");
      expect(container.querySelector("[data-ghost-text]")).toBeNull();
    });

    it("should emit telemetry event on Escape dismissal", async () => {
      const onTelemetry = vi.fn();
      const candidate = createMockCandidate("completion text", {
        candidateId: "dismiss-test",
      });
      const props = createDefaultProps({
        candidate,
        precedingText: "Hello ",
        isFocused: true,
        onTelemetry,
      });

      render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "Escape",
          bubbles: true,
          cancelable: true,
        });
        document.dispatchEvent(event);
      });

      expect(onTelemetry).toHaveBeenCalledWith(
        expect.objectContaining({
          type: "dismissed",
          candidateId: "dismiss-test",
          reason: "escape",
        }),
      );
    });

    it("should dismiss and show dropdown on ArrowDown when onShowDropdown is provided", async () => {
      const onDismiss = vi.fn();
      const onShowDropdown = vi.fn();
      const candidate = createMockCandidate("completion text");
      const props = createDefaultProps({
        candidate,
        precedingText: "Hello ",
        isFocused: true,
        onDismiss,
        onShowDropdown,
      });

      render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "ArrowDown",
          bubbles: true,
          cancelable: true,
        });
        document.dispatchEvent(event);
      });

      expect(onDismiss).toHaveBeenCalledWith("arrow_down");
      expect(onShowDropdown).toHaveBeenCalled();
    });

    it("should emit dropdown_requested telemetry on ArrowDown", async () => {
      const onTelemetry = vi.fn();
      const onShowDropdown = vi.fn();
      const candidate = createMockCandidate("completion text", {
        candidateId: "dropdown-test",
      });
      const props = createDefaultProps({
        candidate,
        precedingText: "Hello ",
        isFocused: true,
        onTelemetry,
        onShowDropdown,
      });

      render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "ArrowDown",
          bubbles: true,
          cancelable: true,
        });
        document.dispatchEvent(event);
      });

      expect(onTelemetry).toHaveBeenCalledWith(
        expect.objectContaining({
          type: "dropdown_requested",
          candidateId: "dropdown-test",
        }),
      );
    });

    it("should not handle ArrowDown when onShowDropdown is not provided", async () => {
      const onDismiss = vi.fn();
      const candidate = createMockCandidate("completion text");
      const props = createDefaultProps({
        candidate,
        precedingText: "Hello ",
        isFocused: true,
        onDismiss,
        onShowDropdown: undefined,
      });

      const { container } = render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "ArrowDown",
          bubbles: true,
          cancelable: true,
        });
        document.dispatchEvent(event);
      });

      // Should not dismiss since onShowDropdown is not provided
      expect(onDismiss).not.toHaveBeenCalled();
      expect(container.querySelector("[data-ghost-text]")).toBeInTheDocument();
    });

    it("should dismiss when typing continues (by invalidating candidate)", async () => {
      const onDismiss = vi.fn();
      const candidateId = `dismiss-typing-${Date.now()}`;
      const candidate = createMockCandidate("completion text", { candidateId });
      const props = createDefaultProps({
        candidate,
        precedingText: "Hello ",
        isFocused: true,
        onDismiss,
      });

      const { container, rerender } = render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      expect(container.querySelector("[data-ghost-text]")).toBeInTheDocument();

      // Simulate typing by setting candidate to null - the component hides but
      // the telemetry dismissal requires a valid candidateId which is null after rerender
      act(() => {
        rerender(<GhostText {...props} candidate={null} />);
      });

      // Ghost text should no longer be visible
      expect(container.querySelector("[data-ghost-text]")).toBeNull();
    });
  });

  // ===========================================================================
  // STYLING TESTS
  // ===========================================================================

  describe("Styling", () => {
    it("should apply muted text color styling", async () => {
      const candidate = createMockCandidate("completion text");
      const props = createDefaultProps({
        candidate,
        precedingText: "Hello ",
        isFocused: true,
      });

      const { container } = render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      const ghostText = container.querySelector("[data-ghost-text]");
      expect(ghostText).toHaveClass("text-muted-foreground/50");
    });

    it("should apply select-none to prevent selection", async () => {
      const candidate = createMockCandidate("completion text");
      const props = createDefaultProps({
        candidate,
        precedingText: "Hello ",
        isFocused: true,
      });

      const { container } = render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      const ghostText = container.querySelector("[data-ghost-text]");
      expect(ghostText).toHaveClass("select-none");
    });

    it("should apply pointer-events-none styling", async () => {
      const candidate = createMockCandidate("completion text");
      const props = createDefaultProps({
        candidate,
        precedingText: "Hello ",
        isFocused: true,
      });

      const { container } = render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      const ghostText = container.querySelector("[data-ghost-text]");
      expect(ghostText).toHaveClass("pointer-events-none");
    });

    it("should apply custom className when provided", async () => {
      const candidate = createMockCandidate("completion text");
      const props = createDefaultProps({
        candidate,
        precedingText: "Hello ",
        isFocused: true,
        className: "custom-ghost-class",
      });

      const { container } = render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      const ghostText = container.querySelector("[data-ghost-text]");
      expect(ghostText).toHaveClass("custom-ghost-class");
    });

    it("should merge custom className with default styles", async () => {
      const candidate = createMockCandidate("completion text");
      const props = createDefaultProps({
        candidate,
        precedingText: "Hello ",
        isFocused: true,
        className: "my-custom-class",
      });

      const { container } = render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      const ghostText = container.querySelector("[data-ghost-text]");
      expect(ghostText).toHaveClass("text-muted-foreground/50");
      expect(ghostText).toHaveClass("my-custom-class");
    });
  });

  // ===========================================================================
  // LOADING STATES AND CONFIG TESTS
  // ===========================================================================

  describe("Loading States and Configuration", () => {
    it("should respect custom debounce delay", async () => {
      const candidate = createMockCandidate("completion text");
      const props = createDefaultProps({
        candidate,
        precedingText: "Hello ",
        isFocused: true,
        config: { debounceMs: 500 },
      });

      const { container } = render(<GhostText {...props} />);

      // Should not be visible at 350ms
      act(() => {
        vi.advanceTimersByTime(350);
      });
      expect(container.querySelector("[data-ghost-text]")).toBeNull();

      // Should be visible after 500ms
      act(() => {
        vi.advanceTimersByTime(200);
      });
      expect(container.querySelector("[data-ghost-text]")).toBeInTheDocument();
    });

    it("should respect enabled config option", async () => {
      const candidate = createMockCandidate("completion text");
      const props = createDefaultProps({
        candidate,
        precedingText: "Hello ",
        isFocused: true,
        config: { enabled: false },
      });

      const { container } = render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      expect(container.querySelector("[data-ghost-text]")).toBeNull();
    });

    it("should truncate text based on maxTokens config", async () => {
      // Create a long text that will exceed token limit
      const longText = "word ".repeat(100);
      const candidate = createMockCandidate(longText);
      const props = createDefaultProps({
        candidate,
        precedingText: "Hello ",
        isFocused: true,
        config: { maxTokens: 10 },
      });

      const { container } = render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      const ghostText = container.querySelector("[data-ghost-text]");
      expect(ghostText).toBeInTheDocument();
      // Should be truncated with ellipsis
      expect(ghostText?.textContent).toContain("...");
      // Should be shorter than original
      expect(ghostText?.textContent?.length).toBeLessThan(longText.length);
    });

    it("should auto-hide after autoHideMs when configured", async () => {
      const onTelemetry = vi.fn();
      const candidate = createMockCandidate("completion text");
      const props = createDefaultProps({
        candidate,
        precedingText: "Hello ",
        isFocused: true,
        config: { autoHideMs: 3000 },
        onTelemetry,
      });

      const { container } = render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      expect(container.querySelector("[data-ghost-text]")).toBeInTheDocument();

      // Advance past auto-hide timeout
      act(() => {
        vi.advanceTimersByTime(3100);
      });

      expect(container.querySelector("[data-ghost-text]")).toBeNull();
      expect(onTelemetry).toHaveBeenCalledWith(
        expect.objectContaining({
          type: "dismissed",
          reason: "timeout",
        }),
      );
    });

    it("should not auto-hide when autoHideMs is 0", async () => {
      const candidate = createMockCandidate("completion text");
      const props = createDefaultProps({
        candidate,
        precedingText: "Hello ",
        isFocused: true,
        config: { autoHideMs: 0 },
      });

      const { container } = render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      expect(container.querySelector("[data-ghost-text]")).toBeInTheDocument();

      // Advance a long time
      act(() => {
        vi.advanceTimersByTime(10000);
      });

      // Should still be visible
      expect(container.querySelector("[data-ghost-text]")).toBeInTheDocument();
    });

    it("should emit shown telemetry event with token count", async () => {
      const onTelemetry = vi.fn();
      const candidate = createMockCandidate("hello world test", {
        candidateId: "shown-test",
      });
      const props = createDefaultProps({
        candidate,
        precedingText: "Hello ",
        isFocused: true,
        onTelemetry,
      });

      render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      expect(onTelemetry).toHaveBeenCalledWith(
        expect.objectContaining({
          type: "shown",
          candidateId: "shown-test",
          tokenCount: expect.any(Number),
        }),
      );
    });

    it("should only emit shown telemetry once per candidate", async () => {
      const onTelemetry = vi.fn();
      const candidate = createMockCandidate("completion text", {
        candidateId: "once-test",
      });
      const props = createDefaultProps({
        candidate,
        precedingText: "Hello ",
        isFocused: true,
        onTelemetry,
      });

      const { rerender } = render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      // Trigger a re-render with same candidate
      rerender(<GhostText {...props} precedingText="Hello world " />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      const shownEvents = onTelemetry.mock.calls.filter(
        (call) =>
          call[0].type === "shown" && call[0].candidateId === "once-test",
      );
      expect(shownEvents.length).toBe(1);
    });
  });

  // ===========================================================================
  // ACCESSIBILITY TESTS
  // ===========================================================================

  describe("Accessibility", () => {
    it('should have aria-hidden="true" to hide from screen readers', async () => {
      const candidate = createMockCandidate("completion text");
      const props = createDefaultProps({
        candidate,
        precedingText: "Hello ",
        isFocused: true,
      });

      const { container } = render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      const ghostText = container.querySelector("[data-ghost-text]");
      expect(ghostText).toHaveAttribute("aria-hidden", "true");
    });

    it("should have data-ghost-text attribute for testing", async () => {
      const candidate = createMockCandidate("completion text");
      const props = createDefaultProps({
        candidate,
        precedingText: "Hello ",
        isFocused: true,
      });

      const { container } = render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      expect(container.querySelector("[data-ghost-text]")).toBeInTheDocument();
    });

    it("should prevent event propagation on keyboard handling", async () => {
      const candidate = createMockCandidate("completion text");
      const props = createDefaultProps({
        candidate,
        precedingText: "Hello ",
        isFocused: true,
      });

      render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      const event = new KeyboardEvent("keydown", {
        key: "Tab",
        bubbles: true,
        cancelable: true,
      });
      const preventDefaultSpy = vi.spyOn(event, "preventDefault");
      const stopPropagationSpy = vi.spyOn(event, "stopPropagation");

      act(() => {
        document.dispatchEvent(event);
      });

      expect(preventDefaultSpy).toHaveBeenCalled();
      expect(stopPropagationSpy).toHaveBeenCalled();
    });
  });

  // ===========================================================================
  // GRAMMATICAL CONTINUITY TESTS
  // ===========================================================================

  describe("Grammatical Continuity", () => {
    it("should not show ghost text when preceding ends with space and completion starts with space", async () => {
      const candidate = createMockCandidate(" completion text");
      const props = createDefaultProps({
        candidate,
        precedingText: "Hello ",
        isFocused: true,
      });

      const { container } = render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      expect(container.querySelector("[data-ghost-text]")).toBeNull();
    });

    it("should show ghost text when grammatically continuous", async () => {
      const candidate = createMockCandidate("world!");
      const props = createDefaultProps({
        candidate,
        precedingText: "Hello ",
        isFocused: true,
      });

      const { container } = render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      expect(container.querySelector("[data-ghost-text]")).toBeInTheDocument();
    });

    it("should allow completion starting with punctuation after letter", async () => {
      const candidate = createMockCandidate(", how are you?");
      const props = createDefaultProps({
        candidate,
        precedingText: "Hello",
        isFocused: true,
      });

      const { container } = render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      expect(container.querySelector("[data-ghost-text]")).toBeInTheDocument();
    });
  });

  // ===========================================================================
  // CLEANUP AND LIFECYCLE TESTS
  // ===========================================================================

  describe("Cleanup and Lifecycle", () => {
    it("should cleanup timeouts on unmount", async () => {
      const candidate = createMockCandidate("completion text");
      const props = createDefaultProps({
        candidate,
        precedingText: "Hello ",
        isFocused: true,
      });

      const { unmount } = render(<GhostText {...props} />);

      unmount();

      // Advance timers - should not cause errors
      act(() => {
        vi.advanceTimersByTime(1000);
      });

      // No error thrown means cleanup worked
      expect(true).toBe(true);
    });

    it("should remove keyboard event listener on unmount", async () => {
      const candidate = createMockCandidate("completion text");
      const props = createDefaultProps({
        candidate,
        precedingText: "Hello ",
        isFocused: true,
      });

      const removeEventListenerSpy = vi.spyOn(document, "removeEventListener");

      const { unmount } = render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      unmount();

      expect(removeEventListenerSpy).toHaveBeenCalledWith(
        "keydown",
        expect.any(Function),
        true,
      );

      removeEventListenerSpy.mockRestore();
    });

    it("should cleanup debounce timeout when candidate changes", async () => {
      const candidate1 = createMockCandidate("first", { candidateId: "first" });
      const candidate2 = createMockCandidate("second", {
        candidateId: "second",
      });

      const props = createDefaultProps({
        candidate: candidate1,
        precedingText: "Hello ",
        isFocused: true,
      });

      const { rerender, container } = render(<GhostText {...props} />);

      // Partially advance (not enough for debounce)
      act(() => {
        vi.advanceTimersByTime(100);
      });

      // Change candidate
      rerender(<GhostText {...props} candidate={candidate2} />);

      // Complete the new debounce
      act(() => {
        vi.advanceTimersByTime(350);
      });

      // Should show second candidate, not first
      expect(container.querySelector("[data-ghost-text]")).toHaveTextContent(
        "second",
      );
    });
  });

  // ===========================================================================
  // EDGE CASES TESTS
  // ===========================================================================

  describe("Edge Cases", () => {
    it("should handle rapid candidate changes gracefully", async () => {
      const props = createDefaultProps({
        candidate: createMockCandidate("first", { candidateId: "c1" }),
        precedingText: "Hello ",
        isFocused: true,
      });

      const { rerender, container } = render(<GhostText {...props} />);

      // Rapidly change candidates
      for (let i = 0; i < 10; i++) {
        rerender(
          <GhostText
            {...props}
            candidate={createMockCandidate(`candidate-${i}`, {
              candidateId: `c${i}`,
            })}
          />,
        );
        act(() => {
          vi.advanceTimersByTime(50);
        });
      }

      // Complete final debounce
      act(() => {
        vi.advanceTimersByTime(350);
      });

      // Should show the last candidate
      expect(container.querySelector("[data-ghost-text]")).toHaveTextContent(
        "candidate-9",
      );
    });

    it("should handle special characters in completion text", async () => {
      const specialText = 'Hello <world> & "friends"!';
      const candidate = createMockCandidate(specialText);
      const props = createDefaultProps({
        candidate,
        precedingText: "Say ",
        isFocused: true,
      });

      const { container } = render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      expect(container.querySelector("[data-ghost-text]")).toHaveTextContent(
        specialText,
      );
    });

    it("should handle unicode characters in completion text", async () => {
      const unicodeText = "Hello World!";
      const candidate = createMockCandidate(unicodeText);
      const props = createDefaultProps({
        candidate,
        precedingText: "Say ",
        isFocused: true,
      });

      const { container } = render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      expect(container.querySelector("[data-ghost-text]")).toHaveTextContent(
        unicodeText,
      );
    });

    it("should handle very long preceding text", async () => {
      const longPrecedingText = "word ".repeat(1000);
      const candidate = createMockCandidate("completion");
      const props = createDefaultProps({
        candidate,
        precedingText: longPrecedingText,
        isFocused: true,
      });

      const { container } = render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      expect(container.querySelector("[data-ghost-text]")).toBeInTheDocument();
    });

    it("should handle empty preceding text", async () => {
      const candidate = createMockCandidate("Start of message");
      const props = createDefaultProps({
        candidate,
        precedingText: "",
        isFocused: true,
      });

      const { container } = render(<GhostText {...props} />);

      act(() => {
        vi.advanceTimersByTime(350);
      });

      expect(container.querySelector("[data-ghost-text]")).toBeInTheDocument();
    });
  });
});

// =============================================================================
// useGhostText HOOK TESTS
// =============================================================================

describe("useGhostText Hook", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  describe("Initial State", () => {
    it("should initialize with empty ghost text", () => {
      const onAccept = vi.fn();
      const onDismiss = vi.fn();

      render(<HookTestComponent onAccept={onAccept} onDismiss={onDismiss} />);

      expect(screen.getByTestId("ghost-text")).toHaveTextContent("");
    });

    it("should initialize with isVisible false", () => {
      const onAccept = vi.fn();
      const onDismiss = vi.fn();

      render(<HookTestComponent onAccept={onAccept} onDismiss={onDismiss} />);

      expect(screen.getByTestId("is-visible")).toHaveTextContent("false");
    });

    it("should initialize with null candidate ID", () => {
      const onAccept = vi.fn();
      const onDismiss = vi.fn();

      render(<HookTestComponent onAccept={onAccept} onDismiss={onDismiss} />);

      expect(screen.getByTestId("candidate-id")).toHaveTextContent("null");
    });
  });

  describe("show() method", () => {
    it("should show ghost text after debounce", async () => {
      const onAccept = vi.fn();
      const onDismiss = vi.fn();

      render(<HookTestComponent onAccept={onAccept} onDismiss={onDismiss} />);

      // Click show button using fireEvent (works with fake timers)
      act(() => {
        screen.getByTestId("show-btn").click();
      });

      act(() => {
        vi.advanceTimersByTime(350);
      });

      expect(screen.getByTestId("is-visible")).toHaveTextContent("true");
      expect(screen.getByTestId("ghost-text")).toHaveTextContent(
        "test completion",
      );
    });

    it("should update candidate ID when showing", async () => {
      const onAccept = vi.fn();
      const onDismiss = vi.fn();

      render(<HookTestComponent onAccept={onAccept} onDismiss={onDismiss} />);

      act(() => {
        screen.getByTestId("show-btn").click();
      });

      act(() => {
        vi.advanceTimersByTime(350);
      });

      expect(screen.getByTestId("candidate-id")).not.toHaveTextContent("null");
    });

    it("should emit shown telemetry event", async () => {
      const onAccept = vi.fn();
      const onDismiss = vi.fn();
      const onTelemetry = vi.fn();

      render(
        <HookTestComponent
          onAccept={onAccept}
          onDismiss={onDismiss}
          onTelemetry={onTelemetry}
        />,
      );

      act(() => {
        screen.getByTestId("show-btn").click();
      });

      act(() => {
        vi.advanceTimersByTime(350);
      });

      expect(onTelemetry).toHaveBeenCalledWith(
        expect.objectContaining({
          type: "shown",
          tokenCount: expect.any(Number),
        }),
      );
    });
  });

  describe("hide() method", () => {
    it("should hide ghost text", async () => {
      const onAccept = vi.fn();
      const onDismiss = vi.fn();

      render(<HookTestComponent onAccept={onAccept} onDismiss={onDismiss} />);

      // Show first
      act(() => {
        screen.getByTestId("show-btn").click();
      });
      act(() => {
        vi.advanceTimersByTime(350);
      });

      expect(screen.getByTestId("is-visible")).toHaveTextContent("true");

      // Then hide
      act(() => {
        screen.getByTestId("hide-btn").click();
      });

      expect(screen.getByTestId("is-visible")).toHaveTextContent("false");
      expect(screen.getByTestId("ghost-text")).toHaveTextContent("");
    });
  });

  describe("accept() method", () => {
    it("should call onAccept with ghost text and hide", async () => {
      const onAccept = vi.fn();
      const onDismiss = vi.fn();

      render(<HookTestComponent onAccept={onAccept} onDismiss={onDismiss} />);

      // Show first
      act(() => {
        screen.getByTestId("show-btn").click();
      });
      act(() => {
        vi.advanceTimersByTime(350);
      });

      // Accept with tab
      act(() => {
        screen.getByTestId("accept-tab-btn").click();
      });

      expect(onAccept).toHaveBeenCalledWith("test completion");
      expect(screen.getByTestId("is-visible")).toHaveTextContent("false");
    });

    it("should emit accepted telemetry with correct method", async () => {
      const onAccept = vi.fn();
      const onDismiss = vi.fn();
      const onTelemetry = vi.fn();

      render(
        <HookTestComponent
          onAccept={onAccept}
          onDismiss={onDismiss}
          onTelemetry={onTelemetry}
        />,
      );

      // Show first
      act(() => {
        screen.getByTestId("show-btn").click();
      });
      act(() => {
        vi.advanceTimersByTime(350);
      });

      // Accept with arrow
      act(() => {
        screen.getByTestId("accept-arrow-btn").click();
      });

      expect(onTelemetry).toHaveBeenCalledWith(
        expect.objectContaining({
          type: "accepted",
          method: "arrow_right",
        }),
      );
    });

    it("should not accept when not visible", async () => {
      const onAccept = vi.fn();
      const onDismiss = vi.fn();

      render(<HookTestComponent onAccept={onAccept} onDismiss={onDismiss} />);

      // Try to accept without showing
      act(() => {
        screen.getByTestId("accept-tab-btn").click();
      });

      expect(onAccept).not.toHaveBeenCalled();
    });
  });

  describe("dismiss() method", () => {
    it("should call onDismiss with escape reason", async () => {
      const onAccept = vi.fn();
      const onDismiss = vi.fn();

      render(<HookTestComponent onAccept={onAccept} onDismiss={onDismiss} />);

      // Show first
      act(() => {
        screen.getByTestId("show-btn").click();
      });
      act(() => {
        vi.advanceTimersByTime(350);
      });

      // Dismiss with escape
      act(() => {
        screen.getByTestId("dismiss-escape-btn").click();
      });

      expect(onDismiss).toHaveBeenCalledWith("escape");
      expect(screen.getByTestId("is-visible")).toHaveTextContent("false");
    });

    it("should call onDismiss with typing reason", async () => {
      const onAccept = vi.fn();
      const onDismiss = vi.fn();

      render(<HookTestComponent onAccept={onAccept} onDismiss={onDismiss} />);

      // Show first
      act(() => {
        screen.getByTestId("show-btn").click();
      });
      act(() => {
        vi.advanceTimersByTime(350);
      });

      // Dismiss with typing
      act(() => {
        screen.getByTestId("dismiss-typing-btn").click();
      });

      expect(onDismiss).toHaveBeenCalledWith("typing");
    });

    it("should call onShowDropdown when dismissing with arrow_down", async () => {
      const onAccept = vi.fn();
      const onDismiss = vi.fn();
      const onShowDropdown = vi.fn();

      render(
        <HookTestComponent
          onAccept={onAccept}
          onDismiss={onDismiss}
          onShowDropdown={onShowDropdown}
        />,
      );

      // Show first
      act(() => {
        screen.getByTestId("show-btn").click();
      });
      act(() => {
        vi.advanceTimersByTime(350);
      });

      // Dismiss with arrow down
      act(() => {
        screen.getByTestId("dismiss-arrow-btn").click();
      });

      expect(onDismiss).toHaveBeenCalledWith("arrow_down");
      expect(onShowDropdown).toHaveBeenCalled();
    });

    it("should emit dropdown_requested telemetry on arrow_down dismiss", async () => {
      const onAccept = vi.fn();
      const onDismiss = vi.fn();
      const onShowDropdown = vi.fn();
      const onTelemetry = vi.fn();

      render(
        <HookTestComponent
          onAccept={onAccept}
          onDismiss={onDismiss}
          onShowDropdown={onShowDropdown}
          onTelemetry={onTelemetry}
        />,
      );

      // Show first
      act(() => {
        screen.getByTestId("show-btn").click();
      });
      act(() => {
        vi.advanceTimersByTime(350);
      });

      // Dismiss with arrow down
      act(() => {
        screen.getByTestId("dismiss-arrow-btn").click();
      });

      expect(onTelemetry).toHaveBeenCalledWith(
        expect.objectContaining({
          type: "dropdown_requested",
        }),
      );
    });
  });

  describe("handleKeyDown()", () => {
    it("should handle Tab key via simulated keydown event", async () => {
      const onAccept = vi.fn();
      const onDismiss = vi.fn();

      render(<HookTestComponent onAccept={onAccept} onDismiss={onDismiss} />);

      // Show first
      act(() => {
        screen.getByTestId("show-btn").click();
      });
      act(() => {
        vi.advanceTimersByTime(350);
      });

      // Simulate Tab keydown on input
      const input = screen.getByTestId("input");
      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "Tab",
          bubbles: true,
          cancelable: true,
        });
        input.dispatchEvent(event);
      });

      expect(onAccept).toHaveBeenCalledWith("test completion");
    });

    it("should handle Escape key via simulated keydown event", async () => {
      const onAccept = vi.fn();
      const onDismiss = vi.fn();

      render(<HookTestComponent onAccept={onAccept} onDismiss={onDismiss} />);

      // Show first
      act(() => {
        screen.getByTestId("show-btn").click();
      });
      act(() => {
        vi.advanceTimersByTime(350);
      });

      // Simulate Escape keydown on input
      const input = screen.getByTestId("input");
      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "Escape",
          bubbles: true,
          cancelable: true,
        });
        input.dispatchEvent(event);
      });

      expect(onDismiss).toHaveBeenCalledWith("escape");
    });

    it("should handle ArrowRight key via simulated keydown event", async () => {
      const onAccept = vi.fn();
      const onDismiss = vi.fn();

      render(<HookTestComponent onAccept={onAccept} onDismiss={onDismiss} />);

      // Show first
      act(() => {
        screen.getByTestId("show-btn").click();
      });
      act(() => {
        vi.advanceTimersByTime(350);
      });

      // Simulate ArrowRight keydown on input
      const input = screen.getByTestId("input");
      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "ArrowRight",
          bubbles: true,
          cancelable: true,
        });
        input.dispatchEvent(event);
      });

      expect(onAccept).toHaveBeenCalled();
    });

    it("should handle ArrowDown key when onShowDropdown is provided", async () => {
      const onAccept = vi.fn();
      const onDismiss = vi.fn();
      const onShowDropdown = vi.fn();

      render(
        <HookTestComponent
          onAccept={onAccept}
          onDismiss={onDismiss}
          onShowDropdown={onShowDropdown}
        />,
      );

      // Show first
      act(() => {
        screen.getByTestId("show-btn").click();
      });
      act(() => {
        vi.advanceTimersByTime(350);
      });

      // Simulate ArrowDown keydown on input
      const input = screen.getByTestId("input");
      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "ArrowDown",
          bubbles: true,
          cancelable: true,
        });
        input.dispatchEvent(event);
      });

      expect(onShowDropdown).toHaveBeenCalled();
      expect(onDismiss).toHaveBeenCalledWith("arrow_down");
    });

    it("should dismiss on character key press", async () => {
      const onAccept = vi.fn();
      const onDismiss = vi.fn();

      render(<HookTestComponent onAccept={onAccept} onDismiss={onDismiss} />);

      // Show first
      act(() => {
        screen.getByTestId("show-btn").click();
      });
      act(() => {
        vi.advanceTimersByTime(350);
      });

      // Simulate 'a' keydown on input
      const input = screen.getByTestId("input");
      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "a",
          bubbles: true,
          cancelable: true,
        });
        input.dispatchEvent(event);
      });

      expect(onDismiss).toHaveBeenCalledWith("typing");
    });

    it("should dismiss on Backspace key press", async () => {
      const onAccept = vi.fn();
      const onDismiss = vi.fn();

      render(<HookTestComponent onAccept={onAccept} onDismiss={onDismiss} />);

      // Show first
      act(() => {
        screen.getByTestId("show-btn").click();
      });
      act(() => {
        vi.advanceTimersByTime(350);
      });

      // Simulate Backspace keydown on input
      const input = screen.getByTestId("input");
      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "Backspace",
          bubbles: true,
          cancelable: true,
        });
        input.dispatchEvent(event);
      });

      expect(onDismiss).toHaveBeenCalledWith("typing");
    });

    it("should dismiss on Delete key press", async () => {
      const onAccept = vi.fn();
      const onDismiss = vi.fn();

      render(<HookTestComponent onAccept={onAccept} onDismiss={onDismiss} />);

      // Show first
      act(() => {
        screen.getByTestId("show-btn").click();
      });
      act(() => {
        vi.advanceTimersByTime(350);
      });

      // Simulate Delete keydown on input
      const input = screen.getByTestId("input");
      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "Delete",
          bubbles: true,
          cancelable: true,
        });
        input.dispatchEvent(event);
      });

      expect(onDismiss).toHaveBeenCalledWith("typing");
    });

    it("should not handle keys when not visible", async () => {
      const onAccept = vi.fn();
      const onDismiss = vi.fn();

      render(<HookTestComponent onAccept={onAccept} onDismiss={onDismiss} />);

      // Don't show ghost text, just try keyboard
      const input = screen.getByTestId("input");
      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "Tab",
          bubbles: true,
          cancelable: true,
        });
        input.dispatchEvent(event);
      });

      expect(onAccept).not.toHaveBeenCalled();
    });
  });

  describe("Configuration", () => {
    it("should respect custom debounce config", async () => {
      const onAccept = vi.fn();
      const onDismiss = vi.fn();

      render(
        <HookTestComponent
          onAccept={onAccept}
          onDismiss={onDismiss}
          config={{ debounceMs: 500 }}
        />,
      );

      act(() => {
        screen.getByTestId("show-btn").click();
      });

      // Should not be visible at 350ms
      act(() => {
        vi.advanceTimersByTime(350);
      });
      expect(screen.getByTestId("is-visible")).toHaveTextContent("false");

      // Should be visible after 500ms
      act(() => {
        vi.advanceTimersByTime(200);
      });
      expect(screen.getByTestId("is-visible")).toHaveTextContent("true");
    });
  });

  describe("Cleanup", () => {
    it("should cleanup timeouts on unmount", async () => {
      const onAccept = vi.fn();
      const onDismiss = vi.fn();

      const { unmount } = render(
        <HookTestComponent onAccept={onAccept} onDismiss={onDismiss} />,
      );

      act(() => {
        screen.getByTestId("show-btn").click();
      });

      // Unmount before debounce completes
      unmount();

      // Advance timers - should not cause errors
      act(() => {
        vi.advanceTimersByTime(1000);
      });

      // No error means cleanup worked
      expect(true).toBe(true);
    });
  });
});
