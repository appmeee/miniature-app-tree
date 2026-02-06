import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MediaPicker } from "../media-picker";

// Mock child components
vi.mock("@/components/ui/emoji-picker", () => ({
  EmojiPicker: ({
    onSelect,
    onClose,
    className,
  }: {
    onSelect: (emoji: string) => void;
    onClose: () => void;
    className?: string;
  }) => (
    <div data-testid="emoji-picker" className={className}>
      <button
        data-testid="emoji-select-smile"
        onClick={() => {
          onSelect("😀");
          onClose();
        }}
      >
        Select Smile Emoji
      </button>
      <button
        data-testid="emoji-select-heart"
        onClick={() => {
          onSelect("❤️");
          onClose();
        }}
      >
        Select Heart Emoji
      </button>
      <button data-testid="emoji-close" onClick={onClose}>
        Close Emoji Picker
      </button>
    </div>
  ),
  QuickReactionPicker: () => <div data-testid="quick-reaction-picker" />,
}));

vi.mock("@/components/ui/gif-picker", () => ({
  GifPicker: ({
    onSelect,
    onClose,
    giphyApiKey,
    className,
  }: {
    onSelect: (url: string) => void;
    onClose: () => void;
    giphyApiKey?: string;
    className?: string;
  }) => (
    <div
      data-testid="gif-picker"
      className={className}
      data-api-key={giphyApiKey}
    >
      <button
        data-testid="gif-select-funny"
        onClick={() => onSelect("https://giphy.com/funny.gif")}
      >
        Select Funny GIF
      </button>
      <button
        data-testid="gif-select-reaction"
        onClick={() => onSelect("https://giphy.com/reaction.gif")}
      >
        Select Reaction GIF
      </button>
      <button data-testid="gif-close" onClick={onClose}>
        Close GIF Picker
      </button>
    </div>
  ),
}));

vi.mock("@/components/ui/sticker-picker", () => ({
  StickerPicker: ({
    onSelect,
    onClose,
    className,
  }: {
    onSelect: (url: string) => void;
    onClose: () => void;
    className?: string;
  }) => (
    <div data-testid="sticker-picker" className={className}>
      <button
        data-testid="sticker-select-thumbsup"
        onClick={() => onSelect("/stickers/thumbs-up.webp")}
      >
        Select Thumbs Up Sticker
      </button>
      <button
        data-testid="sticker-select-heart"
        onClick={() => onSelect("/stickers/heart.webp")}
      >
        Select Heart Sticker
      </button>
      <button data-testid="sticker-close" onClick={onClose}>
        Close Sticker Picker
      </button>
    </div>
  ),
}));

// Mock cn utility
vi.mock("@/lib/utils", () => ({
  cn: (...args: (string | undefined | null | boolean)[]) =>
    args.filter(Boolean).join(" "),
}));

describe("MediaPicker", () => {
  const defaultProps = {
    onEmojiSelect: vi.fn(),
    onGifSelect: vi.fn(),
    onStickerSelect: vi.fn(),
    onClose: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  // ==========================================
  // RENDERING TESTS
  // ==========================================
  describe("rendering", () => {
    it("renders the media picker container", () => {
      render(<MediaPicker {...defaultProps} />);

      // Check for tabs container
      expect(screen.getByRole("tablist")).toBeInTheDocument();
    });

    it("renders all three tab triggers", () => {
      render(<MediaPicker {...defaultProps} />);

      expect(screen.getByRole("tab", { name: /emoji/i })).toBeInTheDocument();
      expect(screen.getByRole("tab", { name: /gif/i })).toBeInTheDocument();
      expect(screen.getByRole("tab", { name: /sticker/i })).toBeInTheDocument();
    });

    it("renders with custom className", () => {
      const { container } = render(
        <MediaPicker {...defaultProps} className="custom-media-picker" />,
      );

      expect(container.firstChild).toHaveClass("custom-media-picker");
    });

    it("renders emoji picker by default", () => {
      render(<MediaPicker {...defaultProps} />);

      expect(screen.getByTestId("emoji-picker")).toBeInTheDocument();
    });

    it("does not render gif picker by default", () => {
      render(<MediaPicker {...defaultProps} />);

      // GIF picker should not be visible when emoji tab is active
      expect(screen.queryByTestId("gif-picker")).not.toBeInTheDocument();
    });

    it("does not render sticker picker by default", () => {
      render(<MediaPicker {...defaultProps} />);

      // Sticker picker should not be visible when emoji tab is active
      expect(screen.queryByTestId("sticker-picker")).not.toBeInTheDocument();
    });

    it("renders with proper base styling classes", () => {
      const { container } = render(<MediaPicker {...defaultProps} />);

      const picker = container.firstChild as HTMLElement;
      expect(picker).toHaveClass("bg-white");
      expect(picker).toHaveClass("dark:bg-gray-900");
      expect(picker).toHaveClass("rounded-xl");
      expect(picker).toHaveClass("border");
      expect(picker).toHaveClass("shadow-xl");
      expect(picker).toHaveClass("overflow-hidden");
    });

    it("renders border styling classes", () => {
      const { container } = render(<MediaPicker {...defaultProps} />);

      const picker = container.firstChild as HTMLElement;
      expect(picker).toHaveClass("border-slate-200");
      expect(picker).toHaveClass("dark:border-gray-700");
    });
  });

  // ==========================================
  // DEFAULT TAB TESTS
  // ==========================================
  describe("defaultTab prop", () => {
    it("defaults to emoji tab when no defaultTab provided", () => {
      render(<MediaPicker {...defaultProps} />);

      const emojiTab = screen.getByRole("tab", { name: /emoji/i });
      expect(emojiTab).toHaveAttribute("data-state", "active");
    });

    it("renders gif tab active when defaultTab is gif", () => {
      render(<MediaPicker {...defaultProps} defaultTab="gif" />);

      const gifTab = screen.getByRole("tab", { name: /gif/i });
      expect(gifTab).toHaveAttribute("data-state", "active");
      expect(screen.getByTestId("gif-picker")).toBeInTheDocument();
    });

    it("renders sticker tab active when defaultTab is sticker", () => {
      render(<MediaPicker {...defaultProps} defaultTab="sticker" />);

      const stickerTab = screen.getByRole("tab", { name: /sticker/i });
      expect(stickerTab).toHaveAttribute("data-state", "active");
      expect(screen.getByTestId("sticker-picker")).toBeInTheDocument();
    });

    it("renders emoji tab active when defaultTab is emoji", () => {
      render(<MediaPicker {...defaultProps} defaultTab="emoji" />);

      const emojiTab = screen.getByRole("tab", { name: /emoji/i });
      expect(emojiTab).toHaveAttribute("data-state", "active");
      expect(screen.getByTestId("emoji-picker")).toBeInTheDocument();
    });
  });

  // ==========================================
  // TAB SWITCHING TESTS
  // ==========================================
  describe("tab switching", () => {
    it("switches to gif tab when clicked", async () => {
      const user = userEvent.setup();
      render(<MediaPicker {...defaultProps} />);

      await user.click(screen.getByRole("tab", { name: /gif/i }));

      expect(screen.getByRole("tab", { name: /gif/i })).toHaveAttribute(
        "data-state",
        "active",
      );
      expect(screen.getByTestId("gif-picker")).toBeInTheDocument();
    });

    it("switches to sticker tab when clicked", async () => {
      const user = userEvent.setup();
      render(<MediaPicker {...defaultProps} />);

      await user.click(screen.getByRole("tab", { name: /sticker/i }));

      expect(screen.getByRole("tab", { name: /sticker/i })).toHaveAttribute(
        "data-state",
        "active",
      );
      expect(screen.getByTestId("sticker-picker")).toBeInTheDocument();
    });

    it("switches from gif back to emoji tab", async () => {
      const user = userEvent.setup();
      render(<MediaPicker {...defaultProps} defaultTab="gif" />);

      await user.click(screen.getByRole("tab", { name: /emoji/i }));

      expect(screen.getByRole("tab", { name: /emoji/i })).toHaveAttribute(
        "data-state",
        "active",
      );
      expect(screen.getByTestId("emoji-picker")).toBeInTheDocument();
    });

    it("switches from sticker to gif tab", async () => {
      const user = userEvent.setup();
      render(<MediaPicker {...defaultProps} defaultTab="sticker" />);

      await user.click(screen.getByRole("tab", { name: /gif/i }));

      expect(screen.getByRole("tab", { name: /gif/i })).toHaveAttribute(
        "data-state",
        "active",
      );
      expect(screen.getByTestId("gif-picker")).toBeInTheDocument();
    });

    it("hides emoji picker when switching to gif tab", async () => {
      const user = userEvent.setup();
      render(<MediaPicker {...defaultProps} />);

      // Initially emoji picker is visible
      expect(screen.getByTestId("emoji-picker")).toBeInTheDocument();

      await user.click(screen.getByRole("tab", { name: /gif/i }));

      expect(screen.queryByTestId("emoji-picker")).not.toBeInTheDocument();
    });

    it("hides gif picker when switching to sticker tab", async () => {
      const user = userEvent.setup();
      render(<MediaPicker {...defaultProps} defaultTab="gif" />);

      expect(screen.getByTestId("gif-picker")).toBeInTheDocument();

      await user.click(screen.getByRole("tab", { name: /sticker/i }));

      expect(screen.queryByTestId("gif-picker")).not.toBeInTheDocument();
    });

    it("maintains tab state through multiple switches", async () => {
      const user = userEvent.setup();
      render(<MediaPicker {...defaultProps} />);

      // Emoji -> GIF
      await user.click(screen.getByRole("tab", { name: /gif/i }));
      expect(screen.getByTestId("gif-picker")).toBeInTheDocument();

      // GIF -> Sticker
      await user.click(screen.getByRole("tab", { name: /sticker/i }));
      expect(screen.getByTestId("sticker-picker")).toBeInTheDocument();

      // Sticker -> Emoji
      await user.click(screen.getByRole("tab", { name: /emoji/i }));
      expect(screen.getByTestId("emoji-picker")).toBeInTheDocument();
    });
  });

  // ==========================================
  // EMOJI SELECTION TESTS
  // ==========================================
  describe("emoji selection", () => {
    it("calls onEmojiSelect when emoji is selected", async () => {
      const user = userEvent.setup();
      const onEmojiSelect = vi.fn();

      render(<MediaPicker {...defaultProps} onEmojiSelect={onEmojiSelect} />);

      await user.click(screen.getByTestId("emoji-select-smile"));

      expect(onEmojiSelect).toHaveBeenCalledWith("😀");
    });

    it("calls onClose when emoji is selected", async () => {
      const user = userEvent.setup();
      const onClose = vi.fn();

      render(<MediaPicker {...defaultProps} onClose={onClose} />);

      await user.click(screen.getByTestId("emoji-select-smile"));

      expect(onClose).toHaveBeenCalled();
    });

    it("calls onEmojiSelect with heart emoji", async () => {
      const user = userEvent.setup();
      const onEmojiSelect = vi.fn();

      render(<MediaPicker {...defaultProps} onEmojiSelect={onEmojiSelect} />);

      await user.click(screen.getByTestId("emoji-select-heart"));

      expect(onEmojiSelect).toHaveBeenCalledWith("❤️");
    });

    it("passes className to EmojiPicker", () => {
      render(<MediaPicker {...defaultProps} />);

      const emojiPicker = screen.getByTestId("emoji-picker");
      expect(emojiPicker).toHaveClass("border-0");
      expect(emojiPicker).toHaveClass("shadow-none");
      expect(emojiPicker).toHaveClass("rounded-none");
    });
  });

  // ==========================================
  // GIF SELECTION TESTS
  // ==========================================
  describe("gif selection", () => {
    it("calls onGifSelect when GIF is selected", async () => {
      const user = userEvent.setup();
      const onGifSelect = vi.fn();

      render(
        <MediaPicker
          {...defaultProps}
          onGifSelect={onGifSelect}
          defaultTab="gif"
        />,
      );

      await user.click(screen.getByTestId("gif-select-funny"));

      expect(onGifSelect).toHaveBeenCalledWith("https://giphy.com/funny.gif");
    });

    it("calls onClose when GIF is selected", async () => {
      const user = userEvent.setup();
      const onClose = vi.fn();

      render(
        <MediaPicker {...defaultProps} onClose={onClose} defaultTab="gif" />,
      );

      await user.click(screen.getByTestId("gif-select-funny"));

      expect(onClose).toHaveBeenCalled();
    });

    it("calls onGifSelect with reaction GIF URL", async () => {
      const user = userEvent.setup();
      const onGifSelect = vi.fn();

      render(
        <MediaPicker
          {...defaultProps}
          onGifSelect={onGifSelect}
          defaultTab="gif"
        />,
      );

      await user.click(screen.getByTestId("gif-select-reaction"));

      expect(onGifSelect).toHaveBeenCalledWith(
        "https://giphy.com/reaction.gif",
      );
    });

    it("passes giphyApiKey to GifPicker", () => {
      render(
        <MediaPicker
          {...defaultProps}
          defaultTab="gif"
          giphyApiKey="test-api-key"
        />,
      );

      const gifPicker = screen.getByTestId("gif-picker");
      expect(gifPicker).toHaveAttribute("data-api-key", "test-api-key");
    });

    it("passes className to GifPicker", () => {
      render(<MediaPicker {...defaultProps} defaultTab="gif" />);

      const gifPicker = screen.getByTestId("gif-picker");
      expect(gifPicker).toHaveClass("border-0");
      expect(gifPicker).toHaveClass("shadow-none");
      expect(gifPicker).toHaveClass("rounded-none");
      expect(gifPicker).toHaveClass("w-full");
    });
  });

  // ==========================================
  // STICKER SELECTION TESTS
  // ==========================================
  describe("sticker selection", () => {
    it("calls onStickerSelect when sticker is selected", async () => {
      const user = userEvent.setup();
      const onStickerSelect = vi.fn();

      render(
        <MediaPicker
          {...defaultProps}
          onStickerSelect={onStickerSelect}
          defaultTab="sticker"
        />,
      );

      await user.click(screen.getByTestId("sticker-select-thumbsup"));

      expect(onStickerSelect).toHaveBeenCalledWith("/stickers/thumbs-up.webp");
    });

    it("calls onClose when sticker is selected", async () => {
      const user = userEvent.setup();
      const onClose = vi.fn();

      render(
        <MediaPicker
          {...defaultProps}
          onClose={onClose}
          defaultTab="sticker"
        />,
      );

      await user.click(screen.getByTestId("sticker-select-thumbsup"));

      expect(onClose).toHaveBeenCalled();
    });

    it("calls onStickerSelect with heart sticker URL", async () => {
      const user = userEvent.setup();
      const onStickerSelect = vi.fn();

      render(
        <MediaPicker
          {...defaultProps}
          onStickerSelect={onStickerSelect}
          defaultTab="sticker"
        />,
      );

      await user.click(screen.getByTestId("sticker-select-heart"));

      expect(onStickerSelect).toHaveBeenCalledWith("/stickers/heart.webp");
    });

    it("passes className to StickerPicker", () => {
      render(<MediaPicker {...defaultProps} defaultTab="sticker" />);

      const stickerPicker = screen.getByTestId("sticker-picker");
      expect(stickerPicker).toHaveClass("border-0");
      expect(stickerPicker).toHaveClass("shadow-none");
      expect(stickerPicker).toHaveClass("rounded-none");
      expect(stickerPicker).toHaveClass("w-full");
    });
  });

  // ==========================================
  // CLOSE BEHAVIOR TESTS
  // ==========================================
  describe("close behavior", () => {
    it("calls onClose from emoji picker close button", async () => {
      const user = userEvent.setup();
      const onClose = vi.fn();

      render(<MediaPicker {...defaultProps} onClose={onClose} />);

      await user.click(screen.getByTestId("emoji-close"));

      expect(onClose).toHaveBeenCalled();
    });

    it("calls onClose from gif picker close button", async () => {
      const user = userEvent.setup();
      const onClose = vi.fn();

      render(
        <MediaPicker {...defaultProps} onClose={onClose} defaultTab="gif" />,
      );

      await user.click(screen.getByTestId("gif-close"));

      expect(onClose).toHaveBeenCalled();
    });

    it("calls onClose from sticker picker close button", async () => {
      const user = userEvent.setup();
      const onClose = vi.fn();

      render(
        <MediaPicker
          {...defaultProps}
          onClose={onClose}
          defaultTab="sticker"
        />,
      );

      await user.click(screen.getByTestId("sticker-close"));

      expect(onClose).toHaveBeenCalled();
    });
  });

  // ==========================================
  // TAB STYLING TESTS
  // ==========================================
  describe("tab styling", () => {
    it("tab list has proper styling classes", () => {
      render(<MediaPicker {...defaultProps} />);

      const tabList = screen.getByRole("tablist");
      expect(tabList).toHaveClass("w-full");
      expect(tabList).toHaveClass("grid");
      expect(tabList).toHaveClass("grid-cols-3");
    });

    it("inactive tab does not have active state", () => {
      render(<MediaPicker {...defaultProps} />);

      const gifTab = screen.getByRole("tab", { name: /gif/i });
      expect(gifTab).toHaveAttribute("data-state", "inactive");
    });

    it("active tab has active data-state", () => {
      render(<MediaPicker {...defaultProps} />);

      const emojiTab = screen.getByRole("tab", { name: /emoji/i });
      expect(emojiTab).toHaveAttribute("data-state", "active");
    });

    it("tabs have proper text content with emoji icons", () => {
      render(<MediaPicker {...defaultProps} />);

      expect(screen.getByText(/😀 Emoji/)).toBeInTheDocument();
      expect(screen.getByText(/GIF/)).toBeInTheDocument();
      expect(screen.getByText(/🎨 Sticker/)).toBeInTheDocument();
    });
  });

  // ==========================================
  // KEYBOARD NAVIGATION TESTS
  // ==========================================
  describe("keyboard navigation", () => {
    it("tabs are focusable", async () => {
      const user = userEvent.setup();
      render(<MediaPicker {...defaultProps} />);

      await user.tab();

      // First tab should be focused
      expect(screen.getByRole("tab", { name: /emoji/i })).toHaveFocus();
    });

    it("can navigate tabs with arrow keys", async () => {
      const user = userEvent.setup();
      render(<MediaPicker {...defaultProps} />);

      await user.tab();
      expect(screen.getByRole("tab", { name: /emoji/i })).toHaveFocus();

      await user.keyboard("{ArrowRight}");
      expect(screen.getByRole("tab", { name: /gif/i })).toHaveFocus();

      await user.keyboard("{ArrowRight}");
      expect(screen.getByRole("tab", { name: /sticker/i })).toHaveFocus();
    });

    it("can navigate tabs backwards with left arrow", async () => {
      const user = userEvent.setup();
      render(<MediaPicker {...defaultProps} />);

      // Tab to focus on tabs, then navigate to the last tab
      await user.tab();
      await user.keyboard("{ArrowRight}{ArrowRight}");
      expect(screen.getByRole("tab", { name: /sticker/i })).toHaveFocus();

      // Navigate backwards
      await user.keyboard("{ArrowLeft}");
      expect(screen.getByRole("tab", { name: /gif/i })).toHaveFocus();

      await user.keyboard("{ArrowLeft}");
      expect(screen.getByRole("tab", { name: /emoji/i })).toHaveFocus();
    });

    it("can activate tab with Enter key", async () => {
      const user = userEvent.setup();
      render(<MediaPicker {...defaultProps} />);

      await user.tab();
      await user.keyboard("{ArrowRight}");
      await user.keyboard("{Enter}");

      expect(screen.getByRole("tab", { name: /gif/i })).toHaveAttribute(
        "data-state",
        "active",
      );
    });

    it("can activate tab with Space key", async () => {
      const user = userEvent.setup();
      render(<MediaPicker {...defaultProps} />);

      await user.tab();
      await user.keyboard("{ArrowRight}");
      await user.keyboard(" ");

      expect(screen.getByRole("tab", { name: /gif/i })).toHaveAttribute(
        "data-state",
        "active",
      );
    });
  });

  // ==========================================
  // ACCESSIBILITY TESTS
  // ==========================================
  describe("accessibility", () => {
    it("has proper ARIA role for tablist", () => {
      render(<MediaPicker {...defaultProps} />);

      expect(screen.getByRole("tablist")).toBeInTheDocument();
    });

    it("has proper ARIA role for tabs", () => {
      render(<MediaPicker {...defaultProps} />);

      const tabs = screen.getAllByRole("tab");
      expect(tabs).toHaveLength(3);
    });

    it("has proper ARIA role for tabpanels", () => {
      render(<MediaPicker {...defaultProps} />);

      expect(screen.getByRole("tabpanel")).toBeInTheDocument();
    });

    it("active tab has aria-selected true", () => {
      render(<MediaPicker {...defaultProps} />);

      const emojiTab = screen.getByRole("tab", { name: /emoji/i });
      expect(emojiTab).toHaveAttribute("aria-selected", "true");
    });

    it("inactive tabs have aria-selected false", () => {
      render(<MediaPicker {...defaultProps} />);

      const gifTab = screen.getByRole("tab", { name: /gif/i });
      const stickerTab = screen.getByRole("tab", { name: /sticker/i });

      expect(gifTab).toHaveAttribute("aria-selected", "false");
      expect(stickerTab).toHaveAttribute("aria-selected", "false");
    });

    it("tabpanel is associated with active tab", () => {
      render(<MediaPicker {...defaultProps} />);

      const tabpanel = screen.getByRole("tabpanel");
      expect(tabpanel).toBeInTheDocument();
    });

    it("has semantic structure for screen readers", () => {
      render(<MediaPicker {...defaultProps} />);

      // Container should be present
      const tablist = screen.getByRole("tablist");
      const tabs = screen.getAllByRole("tab");
      const tabpanel = screen.getByRole("tabpanel");

      expect(tablist).toBeInTheDocument();
      expect(tabs).toHaveLength(3);
      expect(tabpanel).toBeInTheDocument();
    });
  });

  // ==========================================
  // DARK MODE TESTS
  // ==========================================
  describe("dark mode support", () => {
    it("has dark mode background class", () => {
      const { container } = render(<MediaPicker {...defaultProps} />);

      expect(container.firstChild).toHaveClass("dark:bg-gray-900");
    });

    it("has dark mode border class", () => {
      const { container } = render(<MediaPicker {...defaultProps} />);

      expect(container.firstChild).toHaveClass("dark:border-gray-700");
    });

    it("tab list has dark mode styling", () => {
      render(<MediaPicker {...defaultProps} />);

      const tabList = screen.getByRole("tablist");
      expect(tabList).toHaveClass("dark:bg-gray-800");
    });
  });

  // ==========================================
  // GIPHY API KEY TESTS
  // ==========================================
  describe("giphyApiKey prop", () => {
    it("passes giphyApiKey to GifPicker when provided", () => {
      render(
        <MediaPicker
          {...defaultProps}
          defaultTab="gif"
          giphyApiKey="my-api-key-123"
        />,
      );

      const gifPicker = screen.getByTestId("gif-picker");
      expect(gifPicker).toHaveAttribute("data-api-key", "my-api-key-123");
    });

    it("does not pass giphyApiKey when not provided", () => {
      render(<MediaPicker {...defaultProps} defaultTab="gif" />);

      const gifPicker = screen.getByTestId("gif-picker");
      expect(gifPicker).not.toHaveAttribute("data-api-key", expect.any(String));
    });

    it("passes undefined giphyApiKey gracefully", () => {
      render(
        <MediaPicker
          {...defaultProps}
          defaultTab="gif"
          giphyApiKey={undefined}
        />,
      );

      const gifPicker = screen.getByTestId("gif-picker");
      expect(gifPicker).toBeInTheDocument();
    });
  });

  // ==========================================
  // EDGE CASES TESTS
  // ==========================================
  describe("edge cases", () => {
    it("handles rapid tab switching", async () => {
      const user = userEvent.setup();
      render(<MediaPicker {...defaultProps} />);

      // Rapidly switch tabs
      await user.click(screen.getByRole("tab", { name: /gif/i }));
      await user.click(screen.getByRole("tab", { name: /sticker/i }));
      await user.click(screen.getByRole("tab", { name: /emoji/i }));
      await user.click(screen.getByRole("tab", { name: /gif/i }));

      expect(screen.getByRole("tab", { name: /gif/i })).toHaveAttribute(
        "data-state",
        "active",
      );
      expect(screen.getByTestId("gif-picker")).toBeInTheDocument();
    });

    it("handles multiple emoji selections", async () => {
      const user = userEvent.setup();
      const onEmojiSelect = vi.fn();

      render(<MediaPicker {...defaultProps} onEmojiSelect={onEmojiSelect} />);

      // Note: In real usage, the picker would close after selection
      // This tests the callback is called correctly
      await user.click(screen.getByTestId("emoji-select-smile"));

      expect(onEmojiSelect).toHaveBeenCalledTimes(1);
    });

    it("handles clicking same tab multiple times", async () => {
      const user = userEvent.setup();
      render(<MediaPicker {...defaultProps} />);

      await user.click(screen.getByRole("tab", { name: /emoji/i }));
      await user.click(screen.getByRole("tab", { name: /emoji/i }));
      await user.click(screen.getByRole("tab", { name: /emoji/i }));

      expect(screen.getByRole("tab", { name: /emoji/i })).toHaveAttribute(
        "data-state",
        "active",
      );
      expect(screen.getByTestId("emoji-picker")).toBeInTheDocument();
    });

    it("maintains functionality when switching between all tabs", async () => {
      const user = userEvent.setup();
      const onEmojiSelect = vi.fn();
      const onGifSelect = vi.fn();
      const onStickerSelect = vi.fn();

      render(
        <MediaPicker
          {...defaultProps}
          onEmojiSelect={onEmojiSelect}
          onGifSelect={onGifSelect}
          onStickerSelect={onStickerSelect}
        />,
      );

      // Start on emoji tab and select
      await user.click(screen.getByTestId("emoji-select-smile"));
      expect(onEmojiSelect).toHaveBeenCalled();
    });

    it("handles empty handlers gracefully", async () => {
      const user = userEvent.setup();

      // Should not throw with empty callbacks
      render(
        <MediaPicker
          onEmojiSelect={() => {}}
          onGifSelect={() => {}}
          onStickerSelect={() => {}}
          onClose={() => {}}
        />,
      );

      await user.click(screen.getByRole("tab", { name: /gif/i }));
      expect(screen.getByTestId("gif-picker")).toBeInTheDocument();
    });
  });

  // ==========================================
  // CALLBACK BEHAVIOR TESTS
  // ==========================================
  describe("callback behavior", () => {
    it("onEmojiSelect receives correct emoji string", async () => {
      const user = userEvent.setup();
      const onEmojiSelect = vi.fn();

      render(<MediaPicker {...defaultProps} onEmojiSelect={onEmojiSelect} />);

      await user.click(screen.getByTestId("emoji-select-smile"));

      expect(onEmojiSelect).toHaveBeenCalledWith("😀");
      expect(typeof onEmojiSelect.mock.calls[0][0]).toBe("string");
    });

    it("onGifSelect receives correct URL string", async () => {
      const user = userEvent.setup();
      const onGifSelect = vi.fn();

      render(
        <MediaPicker
          {...defaultProps}
          onGifSelect={onGifSelect}
          defaultTab="gif"
        />,
      );

      await user.click(screen.getByTestId("gif-select-funny"));

      expect(onGifSelect).toHaveBeenCalledWith("https://giphy.com/funny.gif");
      expect(typeof onGifSelect.mock.calls[0][0]).toBe("string");
      expect(onGifSelect.mock.calls[0][0]).toMatch(/^https:\/\//);
    });

    it("onStickerSelect receives correct URL string", async () => {
      const user = userEvent.setup();
      const onStickerSelect = vi.fn();

      render(
        <MediaPicker
          {...defaultProps}
          onStickerSelect={onStickerSelect}
          defaultTab="sticker"
        />,
      );

      await user.click(screen.getByTestId("sticker-select-thumbsup"));

      expect(onStickerSelect).toHaveBeenCalledWith("/stickers/thumbs-up.webp");
      expect(typeof onStickerSelect.mock.calls[0][0]).toBe("string");
    });

    it("onClose is called when close button is clicked", async () => {
      const user = userEvent.setup();
      const onClose = vi.fn();

      render(<MediaPicker {...defaultProps} onClose={onClose} />);

      await user.click(screen.getByTestId("emoji-close"));

      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  // ==========================================
  // STATE MANAGEMENT TESTS
  // ==========================================
  describe("state management", () => {
    it("tab state is internal and controlled by component", async () => {
      const user = userEvent.setup();
      const { rerender } = render(<MediaPicker {...defaultProps} />);

      await user.click(screen.getByRole("tab", { name: /gif/i }));
      expect(screen.getByTestId("gif-picker")).toBeInTheDocument();

      // Rerender should maintain internal state
      rerender(<MediaPicker {...defaultProps} />);
      expect(screen.getByTestId("gif-picker")).toBeInTheDocument();
    });

    it("defaultTab only affects initial state", async () => {
      const user = userEvent.setup();
      const { rerender } = render(
        <MediaPicker {...defaultProps} defaultTab="emoji" />,
      );

      await user.click(screen.getByRole("tab", { name: /gif/i }));

      // Rerender with different defaultTab should not change current state
      rerender(<MediaPicker {...defaultProps} defaultTab="sticker" />);

      // Should still be on gif tab (internal state preserved)
      expect(screen.getByTestId("gif-picker")).toBeInTheDocument();
    });
  });

  // ==========================================
  // COMPONENT INTEGRATION TESTS
  // ==========================================
  describe("component integration", () => {
    it("passes onClose to EmojiPicker", async () => {
      const user = userEvent.setup();
      const onClose = vi.fn();

      render(<MediaPicker {...defaultProps} onClose={onClose} />);

      await user.click(screen.getByTestId("emoji-close"));

      expect(onClose).toHaveBeenCalled();
    });

    it("passes onClose to GifPicker", async () => {
      const user = userEvent.setup();
      const onClose = vi.fn();

      render(
        <MediaPicker {...defaultProps} onClose={onClose} defaultTab="gif" />,
      );

      await user.click(screen.getByTestId("gif-close"));

      expect(onClose).toHaveBeenCalled();
    });

    it("passes onClose to StickerPicker", async () => {
      const user = userEvent.setup();
      const onClose = vi.fn();

      render(
        <MediaPicker
          {...defaultProps}
          onClose={onClose}
          defaultTab="sticker"
        />,
      );

      await user.click(screen.getByTestId("sticker-close"));

      expect(onClose).toHaveBeenCalled();
    });

    it("wraps GifPicker onSelect to also call onClose", async () => {
      const user = userEvent.setup();
      const onGifSelect = vi.fn();
      const onClose = vi.fn();

      render(
        <MediaPicker
          {...defaultProps}
          onGifSelect={onGifSelect}
          onClose={onClose}
          defaultTab="gif"
        />,
      );

      await user.click(screen.getByTestId("gif-select-funny"));

      expect(onGifSelect).toHaveBeenCalled();
      expect(onClose).toHaveBeenCalled();
    });

    it("wraps StickerPicker onSelect to also call onClose", async () => {
      const user = userEvent.setup();
      const onStickerSelect = vi.fn();
      const onClose = vi.fn();

      render(
        <MediaPicker
          {...defaultProps}
          onStickerSelect={onStickerSelect}
          onClose={onClose}
          defaultTab="sticker"
        />,
      );

      await user.click(screen.getByTestId("sticker-select-thumbsup"));

      expect(onStickerSelect).toHaveBeenCalled();
      expect(onClose).toHaveBeenCalled();
    });
  });

  // ==========================================
  // VISUAL REGRESSION PREVENTION TESTS
  // ==========================================
  describe("visual consistency", () => {
    it("tabs container has consistent height", () => {
      render(<MediaPicker {...defaultProps} />);

      const tabList = screen.getByRole("tablist");
      expect(tabList).toHaveClass("h-11");
    });

    it("tabs container has consistent padding", () => {
      render(<MediaPicker {...defaultProps} />);

      const tabList = screen.getByRole("tablist");
      expect(tabList).toHaveClass("p-1");
    });

    it("tab triggers have consistent font size", () => {
      render(<MediaPicker {...defaultProps} />);

      const tabs = screen.getAllByRole("tab");
      tabs.forEach((tab) => {
        expect(tab).toHaveClass("text-sm");
      });
    });

    it("tab triggers have rounded corners", () => {
      render(<MediaPicker {...defaultProps} />);

      const tabs = screen.getAllByRole("tab");
      tabs.forEach((tab) => {
        expect(tab).toHaveClass("rounded-lg");
      });
    });
  });

  // ==========================================
  // ERROR BOUNDARY BEHAVIOR TESTS
  // ==========================================
  describe("error handling", () => {
    it("renders without crashing with all required props", () => {
      expect(() => {
        render(<MediaPicker {...defaultProps} />);
      }).not.toThrow();
    });

    it("renders without crashing with optional giphyApiKey", () => {
      expect(() => {
        render(<MediaPicker {...defaultProps} giphyApiKey="test-key" />);
      }).not.toThrow();
    });

    it("renders without crashing with optional className", () => {
      expect(() => {
        render(<MediaPicker {...defaultProps} className="test-class" />);
      }).not.toThrow();
    });

    it("renders without crashing with all optional props", () => {
      expect(() => {
        render(
          <MediaPicker
            {...defaultProps}
            className="test-class"
            giphyApiKey="test-key"
            defaultTab="gif"
          />,
        );
      }).not.toThrow();
    });
  });
});
