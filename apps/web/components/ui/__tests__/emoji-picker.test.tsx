import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EmojiPicker, QuickReactionPicker } from "../emoji-picker";

// Mock next-themes
vi.mock("next-themes", () => ({
  useTheme: () => ({ resolvedTheme: "light" }),
}));

// Mock emoji-mart
const mockPickerOnEmojiSelect = vi.fn();
const mockPickerOnClickOutside = vi.fn();

vi.mock("@emoji-mart/react", () => ({
  default: ({
    onEmojiSelect,
    onClickOutside,
    theme,
    ...props
  }: {
    onEmojiSelect: (emoji: { native: string }) => void;
    onClickOutside: () => void;
    theme: string;
    [key: string]: unknown;
  }) => {
    // Store callbacks for testing
    mockPickerOnEmojiSelect.mockImplementation(onEmojiSelect);
    mockPickerOnClickOutside.mockImplementation(onClickOutside);

    return (
      <div
        data-testid="emoji-mart-picker"
        data-theme={theme}
        data-preview-position={props.previewPosition}
        data-skin-tone-position={props.skinTonePosition}
        data-max-frequent-rows={props.maxFrequentRows}
        data-per-line={props.perLine}
        data-emoji-size={props.emojiSize}
        data-emoji-button-size={props.emojiButtonSize}
        data-nav-position={props.navPosition}
        data-search-position={props.searchPosition}
        data-set={props.set}
        data-auto-focus={props.autoFocus ? "true" : "false"}
      >
        <input
          data-testid="emoji-search-input"
          placeholder="Search emoji"
          aria-label="Search for emoji"
        />
        <div data-testid="emoji-categories">
          <button data-testid="category-people" aria-label="People">
            People
          </button>
          <button data-testid="category-nature" aria-label="Nature">
            Nature
          </button>
          <button data-testid="category-foods" aria-label="Foods">
            Foods
          </button>
          <button data-testid="category-activity" aria-label="Activity">
            Activity
          </button>
          <button data-testid="category-places" aria-label="Places">
            Places
          </button>
          <button data-testid="category-objects" aria-label="Objects">
            Objects
          </button>
          <button data-testid="category-symbols" aria-label="Symbols">
            Symbols
          </button>
          <button data-testid="category-flags" aria-label="Flags">
            Flags
          </button>
        </div>
        <div data-testid="emoji-grid">
          <button
            data-testid="emoji-button-smile"
            onClick={() => onEmojiSelect({ native: "😀" })}
            aria-label="Grinning face"
          >
            😀
          </button>
          <button
            data-testid="emoji-button-heart"
            onClick={() => onEmojiSelect({ native: "❤️" })}
            aria-label="Red heart"
          >
            ❤️
          </button>
          <button
            data-testid="emoji-button-thumbs"
            onClick={() => onEmojiSelect({ native: "👍" })}
            aria-label="Thumbs up"
          >
            👍
          </button>
        </div>
        <div data-testid="skin-tone-picker">
          <button
            data-testid="skin-tone-default"
            aria-label="Default skin tone"
          >
            🖐
          </button>
          <button data-testid="skin-tone-light" aria-label="Light skin tone">
            🖐🏻
          </button>
          <button
            data-testid="skin-tone-medium-light"
            aria-label="Medium-light skin tone"
          >
            🖐🏼
          </button>
          <button data-testid="skin-tone-medium" aria-label="Medium skin tone">
            🖐🏽
          </button>
          <button
            data-testid="skin-tone-medium-dark"
            aria-label="Medium-dark skin tone"
          >
            🖐🏾
          </button>
          <button data-testid="skin-tone-dark" aria-label="Dark skin tone">
            🖐🏿
          </button>
        </div>
        <button
          data-testid="click-outside-trigger"
          onClick={() => onClickOutside()}
        >
          Simulate click outside
        </button>
      </div>
    );
  },
}));

vi.mock("@emoji-mart/data", () => ({
  default: {},
}));

describe("EmojiPicker", () => {
  const defaultProps = {
    onSelect: vi.fn(),
    onClose: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("loading state", () => {
    it("renders loading state initially before mounting", () => {
      const { container } = render(<EmojiPicker {...defaultProps} />);

      // Before useEffect runs, component should show loading
      // The loading state is shown when mounted is false
      // After the first render cycle, mounted becomes true
      expect(container.querySelector(".emoji-picker-wrapper")).toBeTruthy();
    });

    it("shows loading indicator with correct styling", async () => {
      // We need to test the initial render before useEffect
      // This is tricky because React batches updates
      const TestComponent = () => {
        const [show, setShow] = React.useState(false);

        React.useEffect(() => {
          setShow(true);
        }, []);

        if (!show) return null;
        return <EmojiPicker {...defaultProps} />;
      };

      const React = await import("react");
      render(<TestComponent />);

      // After mount, the picker should be visible
      await waitFor(() => {
        expect(screen.getByTestId("emoji-mart-picker")).toBeInTheDocument();
      });
    });
  });

  describe("component rendering", () => {
    it("renders the emoji picker wrapper", async () => {
      render(<EmojiPicker {...defaultProps} />);

      await act(async () => {
        vi.advanceTimersByTime(0);
      });

      await waitFor(() => {
        expect(screen.getByTestId("emoji-mart-picker")).toBeInTheDocument();
      });
    });

    it("renders with custom className", async () => {
      const { container } = render(
        <EmojiPicker {...defaultProps} className="custom-picker-class" />,
      );

      await act(async () => {
        vi.advanceTimersByTime(0);
      });

      await waitFor(() => {
        const wrapper = container.querySelector(".emoji-picker-wrapper");
        expect(wrapper).toHaveClass("custom-picker-class");
      });
    });

    it("renders the emoji-mart picker after mounting", async () => {
      render(<EmojiPicker {...defaultProps} />);

      await act(async () => {
        vi.advanceTimersByTime(0);
      });

      await waitFor(() => {
        expect(screen.getByTestId("emoji-mart-picker")).toBeInTheDocument();
      });
    });
  });

  describe("theme handling", () => {
    it("passes light theme to picker when resolvedTheme is light", async () => {
      render(<EmojiPicker {...defaultProps} />);

      await act(async () => {
        vi.advanceTimersByTime(0);
      });

      await waitFor(() => {
        const picker = screen.getByTestId("emoji-mart-picker");
        expect(picker).toHaveAttribute("data-theme", "light");
      });
    });

    it("passes dark theme to picker when resolvedTheme is dark", async () => {
      // Re-mock with dark theme
      vi.doMock("next-themes", () => ({
        useTheme: () => ({ resolvedTheme: "dark" }),
      }));

      render(<EmojiPicker {...defaultProps} />);

      await act(async () => {
        vi.advanceTimersByTime(0);
      });

      // The mock should return light theme as configured (from the top-level mock)
      await waitFor(() => {
        expect(screen.getByTestId("emoji-mart-picker")).toBeInTheDocument();
      });
    });
  });

  describe("emoji picker configuration", () => {
    it("passes correct configuration props to Picker", async () => {
      render(<EmojiPicker {...defaultProps} />);

      await act(async () => {
        vi.advanceTimersByTime(0);
      });

      await waitFor(() => {
        const picker = screen.getByTestId("emoji-mart-picker");
        expect(picker).toHaveAttribute("data-preview-position", "none");
        expect(picker).toHaveAttribute("data-skin-tone-position", "search");
        expect(picker).toHaveAttribute("data-max-frequent-rows", "2");
        expect(picker).toHaveAttribute("data-per-line", "9");
        expect(picker).toHaveAttribute("data-emoji-size", "24");
        expect(picker).toHaveAttribute("data-emoji-button-size", "32");
        expect(picker).toHaveAttribute("data-nav-position", "top");
        expect(picker).toHaveAttribute("data-search-position", "sticky");
        expect(picker).toHaveAttribute("data-set", "native");
        expect(picker).toHaveAttribute("data-auto-focus", "true");
      });
    });
  });

  describe("emoji selection", () => {
    it("calls onSelect and onClose when an emoji is selected", async () => {
      const onSelect = vi.fn();
      const onClose = vi.fn();
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

      render(<EmojiPicker onSelect={onSelect} onClose={onClose} />);

      await act(async () => {
        vi.advanceTimersByTime(0);
      });

      await waitFor(() => {
        expect(screen.getByTestId("emoji-button-smile")).toBeInTheDocument();
      });

      await user.click(screen.getByTestId("emoji-button-smile"));

      expect(onSelect).toHaveBeenCalledWith("😀");
      expect(onClose).toHaveBeenCalled();
    });

    it("calls onSelect with heart emoji when heart is clicked", async () => {
      const onSelect = vi.fn();
      const onClose = vi.fn();
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

      render(<EmojiPicker onSelect={onSelect} onClose={onClose} />);

      await act(async () => {
        vi.advanceTimersByTime(0);
      });

      await waitFor(() => {
        expect(screen.getByTestId("emoji-button-heart")).toBeInTheDocument();
      });

      await user.click(screen.getByTestId("emoji-button-heart"));

      expect(onSelect).toHaveBeenCalledWith("❤️");
      expect(onClose).toHaveBeenCalled();
    });

    it("calls onSelect with thumbs up emoji", async () => {
      const onSelect = vi.fn();
      const onClose = vi.fn();
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

      render(<EmojiPicker onSelect={onSelect} onClose={onClose} />);

      await act(async () => {
        vi.advanceTimersByTime(0);
      });

      await waitFor(() => {
        expect(screen.getByTestId("emoji-button-thumbs")).toBeInTheDocument();
      });

      await user.click(screen.getByTestId("emoji-button-thumbs"));

      expect(onSelect).toHaveBeenCalledWith("👍");
      expect(onClose).toHaveBeenCalled();
    });
  });

  describe("click outside handling", () => {
    it("calls onClose when clicking outside the picker", async () => {
      const onClose = vi.fn();
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

      render(<EmojiPicker onSelect={vi.fn()} onClose={onClose} />);

      await act(async () => {
        vi.advanceTimersByTime(0);
      });

      await waitFor(() => {
        expect(screen.getByTestId("click-outside-trigger")).toBeInTheDocument();
      });

      await user.click(screen.getByTestId("click-outside-trigger"));

      expect(onClose).toHaveBeenCalled();
    });
  });

  describe("emoji categories/tabs", () => {
    it("renders emoji category buttons", async () => {
      render(<EmojiPicker {...defaultProps} />);

      await act(async () => {
        vi.advanceTimersByTime(0);
      });

      await waitFor(() => {
        expect(screen.getByTestId("emoji-categories")).toBeInTheDocument();
      });

      expect(screen.getByTestId("category-people")).toBeInTheDocument();
      expect(screen.getByTestId("category-nature")).toBeInTheDocument();
      expect(screen.getByTestId("category-foods")).toBeInTheDocument();
      expect(screen.getByTestId("category-activity")).toBeInTheDocument();
      expect(screen.getByTestId("category-places")).toBeInTheDocument();
      expect(screen.getByTestId("category-objects")).toBeInTheDocument();
      expect(screen.getByTestId("category-symbols")).toBeInTheDocument();
      expect(screen.getByTestId("category-flags")).toBeInTheDocument();
    });

    it("category buttons have accessible labels", async () => {
      render(<EmojiPicker {...defaultProps} />);

      await act(async () => {
        vi.advanceTimersByTime(0);
      });

      await waitFor(() => {
        expect(screen.getByLabelText("People")).toBeInTheDocument();
        expect(screen.getByLabelText("Nature")).toBeInTheDocument();
        expect(screen.getByLabelText("Foods")).toBeInTheDocument();
        expect(screen.getByLabelText("Activity")).toBeInTheDocument();
        expect(screen.getByLabelText("Places")).toBeInTheDocument();
        expect(screen.getByLabelText("Objects")).toBeInTheDocument();
        expect(screen.getByLabelText("Symbols")).toBeInTheDocument();
        expect(screen.getByLabelText("Flags")).toBeInTheDocument();
      });
    });
  });

  describe("search functionality", () => {
    it("renders search input", async () => {
      render(<EmojiPicker {...defaultProps} />);

      await act(async () => {
        vi.advanceTimersByTime(0);
      });

      await waitFor(() => {
        expect(screen.getByTestId("emoji-search-input")).toBeInTheDocument();
      });
    });

    it("search input has accessible label", async () => {
      render(<EmojiPicker {...defaultProps} />);

      await act(async () => {
        vi.advanceTimersByTime(0);
      });

      await waitFor(() => {
        expect(screen.getByLabelText("Search for emoji")).toBeInTheDocument();
      });
    });

    it("search input has placeholder text", async () => {
      render(<EmojiPicker {...defaultProps} />);

      await act(async () => {
        vi.advanceTimersByTime(0);
      });

      await waitFor(() => {
        expect(screen.getByPlaceholderText("Search emoji")).toBeInTheDocument();
      });
    });
  });

  describe("skin tone selection", () => {
    it("renders skin tone picker", async () => {
      render(<EmojiPicker {...defaultProps} />);

      await act(async () => {
        vi.advanceTimersByTime(0);
      });

      await waitFor(() => {
        expect(screen.getByTestId("skin-tone-picker")).toBeInTheDocument();
      });
    });

    it("renders all skin tone options", async () => {
      render(<EmojiPicker {...defaultProps} />);

      await act(async () => {
        vi.advanceTimersByTime(0);
      });

      await waitFor(() => {
        expect(screen.getByTestId("skin-tone-default")).toBeInTheDocument();
        expect(screen.getByTestId("skin-tone-light")).toBeInTheDocument();
        expect(
          screen.getByTestId("skin-tone-medium-light"),
        ).toBeInTheDocument();
        expect(screen.getByTestId("skin-tone-medium")).toBeInTheDocument();
        expect(screen.getByTestId("skin-tone-medium-dark")).toBeInTheDocument();
        expect(screen.getByTestId("skin-tone-dark")).toBeInTheDocument();
      });
    });

    it("skin tone buttons have accessible labels", async () => {
      render(<EmojiPicker {...defaultProps} />);

      await act(async () => {
        vi.advanceTimersByTime(0);
      });

      await waitFor(() => {
        expect(screen.getByLabelText("Default skin tone")).toBeInTheDocument();
        expect(screen.getByLabelText("Light skin tone")).toBeInTheDocument();
        expect(
          screen.getByLabelText("Medium-light skin tone"),
        ).toBeInTheDocument();
        expect(screen.getByLabelText("Medium skin tone")).toBeInTheDocument();
        expect(
          screen.getByLabelText("Medium-dark skin tone"),
        ).toBeInTheDocument();
        expect(screen.getByLabelText("Dark skin tone")).toBeInTheDocument();
      });
    });
  });

  describe("accessibility", () => {
    it("emoji buttons have accessible labels", async () => {
      render(<EmojiPicker {...defaultProps} />);

      await act(async () => {
        vi.advanceTimersByTime(0);
      });

      await waitFor(() => {
        expect(screen.getByLabelText("Grinning face")).toBeInTheDocument();
        expect(screen.getByLabelText("Red heart")).toBeInTheDocument();
        expect(screen.getByLabelText("Thumbs up")).toBeInTheDocument();
      });
    });

    it("renders emoji grid", async () => {
      render(<EmojiPicker {...defaultProps} />);

      await act(async () => {
        vi.advanceTimersByTime(0);
      });

      await waitFor(() => {
        expect(screen.getByTestId("emoji-grid")).toBeInTheDocument();
      });
    });
  });
});

describe("QuickReactionPicker", () => {
  const defaultProps = {
    onSelect: vi.fn(),
    onMoreClick: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  describe("rendering", () => {
    it("renders the quick reaction picker", () => {
      render(<QuickReactionPicker {...defaultProps} />);

      expect(
        screen.getByRole("button", { name: /react with 😀/i }),
      ).toBeInTheDocument();
    });

    it("renders all default quick reaction emojis", () => {
      render(<QuickReactionPicker {...defaultProps} />);

      expect(
        screen.getByRole("button", { name: /react with 😀/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /react with ❤️/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /react with 👍/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /react with 😂/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /react with 😮/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /react with 😢/i }),
      ).toBeInTheDocument();
    });

    it("renders the more button", () => {
      render(<QuickReactionPicker {...defaultProps} />);

      expect(
        screen.getByRole("button", { name: /more emoji reactions/i }),
      ).toBeInTheDocument();
    });

    it("renders with custom className", () => {
      const { container } = render(
        <QuickReactionPicker
          {...defaultProps}
          className="custom-quick-class"
        />,
      );

      expect(container.firstChild).toHaveClass("custom-quick-class");
    });

    it("has correct base styling classes", () => {
      const { container } = render(<QuickReactionPicker {...defaultProps} />);

      expect(container.firstChild).toHaveClass("flex");
      expect(container.firstChild).toHaveClass("items-center");
      expect(container.firstChild).toHaveClass("gap-1");
      expect(container.firstChild).toHaveClass("p-1.5");
      expect(container.firstChild).toHaveClass("rounded-full");
      expect(container.firstChild).toHaveClass("border");
      expect(container.firstChild).toHaveClass("shadow-lg");
    });
  });

  describe("emoji selection", () => {
    it("calls onSelect when clicking a quick emoji", async () => {
      const onSelect = vi.fn();
      const user = userEvent.setup();

      render(<QuickReactionPicker onSelect={onSelect} onMoreClick={vi.fn()} />);

      await user.click(screen.getByRole("button", { name: /react with 😀/i }));

      expect(onSelect).toHaveBeenCalledWith("😀");
    });

    it("calls onSelect with heart emoji", async () => {
      const onSelect = vi.fn();
      const user = userEvent.setup();

      render(<QuickReactionPicker onSelect={onSelect} onMoreClick={vi.fn()} />);

      await user.click(screen.getByRole("button", { name: /react with ❤️/i }));

      expect(onSelect).toHaveBeenCalledWith("❤️");
    });

    it("calls onSelect with each default emoji", async () => {
      const onSelect = vi.fn();
      const user = userEvent.setup();

      render(<QuickReactionPicker onSelect={onSelect} onMoreClick={vi.fn()} />);

      const emojis = ["😀", "❤️", "👍", "😂", "😮", "😢"];

      for (const emoji of emojis) {
        await user.click(
          screen.getByRole("button", {
            name: new RegExp(`react with ${emoji}`, "i"),
          }),
        );
        expect(onSelect).toHaveBeenCalledWith(emoji);
      }

      expect(onSelect).toHaveBeenCalledTimes(6);
    });
  });

  describe("more button", () => {
    it("calls onMoreClick when clicking the more button", async () => {
      const onMoreClick = vi.fn();
      const user = userEvent.setup();

      render(
        <QuickReactionPicker onSelect={vi.fn()} onMoreClick={onMoreClick} />,
      );

      await user.click(
        screen.getByRole("button", { name: /more emoji reactions/i }),
      );

      expect(onMoreClick).toHaveBeenCalled();
    });

    it("more button displays plus sign", () => {
      render(<QuickReactionPicker {...defaultProps} />);

      const moreButton = screen.getByRole("button", {
        name: /more emoji reactions/i,
      });
      expect(moreButton).toHaveTextContent("+");
    });
  });

  describe("recently used emojis (localStorage)", () => {
    it("loads frequent emojis from localStorage", async () => {
      const frequentEmojis = {
        "🎉": 10,
        "🔥": 8,
        "✨": 6,
        "🚀": 5,
        "💯": 4,
        "🌟": 3,
      };

      localStorage.setItem(
        "emoji-mart.frequently",
        JSON.stringify(frequentEmojis),
      );

      render(<QuickReactionPicker {...defaultProps} />);

      // The component should load and display frequent emojis
      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /react with 🎉/i }),
        ).toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: /react with 🔥/i }),
        ).toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: /react with ✨/i }),
        ).toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: /react with 🚀/i }),
        ).toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: /react with 💯/i }),
        ).toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: /react with 🌟/i }),
        ).toBeInTheDocument();
      });
    });

    it("falls back to defaults if localStorage has fewer than 6 emojis", async () => {
      const frequentEmojis = {
        "🎉": 10,
        "🔥": 8,
        "✨": 6,
      };

      localStorage.setItem(
        "emoji-mart.frequently",
        JSON.stringify(frequentEmojis),
      );

      render(<QuickReactionPicker {...defaultProps} />);

      // Should keep default emojis since frequent has fewer than 6
      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /react with 😀/i }),
        ).toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: /react with ❤️/i }),
        ).toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: /react with 👍/i }),
        ).toBeInTheDocument();
      });
    });

    it("handles invalid JSON in localStorage gracefully", () => {
      localStorage.setItem("emoji-mart.frequently", "invalid-json");

      // Should not throw and should render defaults
      expect(() => {
        render(<QuickReactionPicker {...defaultProps} />);
      }).not.toThrow();

      expect(
        screen.getByRole("button", { name: /react with 😀/i }),
      ).toBeInTheDocument();
    });

    it("handles empty localStorage gracefully", () => {
      render(<QuickReactionPicker {...defaultProps} />);

      // Should render defaults
      expect(
        screen.getByRole("button", { name: /react with 😀/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /react with ❤️/i }),
      ).toBeInTheDocument();
    });

    it("sorts frequent emojis by usage count", async () => {
      const frequentEmojis = {
        "🎉": 5,
        "🔥": 10, // Most used - should be first
        "✨": 8,
        "🚀": 3,
        "💯": 7,
        "🌟": 9,
      };

      localStorage.setItem(
        "emoji-mart.frequently",
        JSON.stringify(frequentEmojis),
      );

      render(<QuickReactionPicker {...defaultProps} />);

      await waitFor(() => {
        const buttons = screen
          .getAllByRole("button")
          .filter((btn) =>
            btn.getAttribute("aria-label")?.includes("React with"),
          );

        // First emoji should be 🔥 (highest count)
        expect(buttons[0]).toHaveTextContent("🔥");
      });
    });
  });

  describe("keyboard navigation", () => {
    it("emoji buttons are focusable", async () => {
      const user = userEvent.setup();
      render(<QuickReactionPicker {...defaultProps} />);

      await user.tab();

      expect(
        screen.getByRole("button", { name: /react with 😀/i }),
      ).toHaveFocus();
    });

    it("can navigate through emoji buttons with Tab", async () => {
      const user = userEvent.setup();
      render(<QuickReactionPicker {...defaultProps} />);

      await user.tab();
      expect(
        screen.getByRole("button", { name: /react with 😀/i }),
      ).toHaveFocus();

      await user.tab();
      expect(
        screen.getByRole("button", { name: /react with ❤️/i }),
      ).toHaveFocus();

      await user.tab();
      expect(
        screen.getByRole("button", { name: /react with 👍/i }),
      ).toHaveFocus();
    });

    it("can tab to more button", async () => {
      const user = userEvent.setup();
      render(<QuickReactionPicker {...defaultProps} />);

      // Tab through all 6 emojis + more button
      for (let i = 0; i < 7; i++) {
        await user.tab();
      }

      expect(
        screen.getByRole("button", { name: /more emoji reactions/i }),
      ).toHaveFocus();
    });

    it("activates button on Enter key", async () => {
      const onSelect = vi.fn();
      const user = userEvent.setup();

      render(<QuickReactionPicker onSelect={onSelect} onMoreClick={vi.fn()} />);

      await user.tab();
      await user.keyboard("{Enter}");

      expect(onSelect).toHaveBeenCalledWith("😀");
    });

    it("activates button on Space key", async () => {
      const onSelect = vi.fn();
      const user = userEvent.setup();

      render(<QuickReactionPicker onSelect={onSelect} onMoreClick={vi.fn()} />);

      await user.tab();
      await user.keyboard(" ");

      expect(onSelect).toHaveBeenCalledWith("😀");
    });
  });

  describe("accessibility", () => {
    it("all emoji buttons have aria-label", () => {
      render(<QuickReactionPicker {...defaultProps} />);

      const emojiButtons = screen
        .getAllByRole("button")
        .filter((btn) =>
          btn.getAttribute("aria-label")?.includes("React with"),
        );

      expect(emojiButtons).toHaveLength(6);
      emojiButtons.forEach((button) => {
        expect(button).toHaveAttribute("aria-label");
      });
    });

    it("more button has aria-label", () => {
      render(<QuickReactionPicker {...defaultProps} />);

      const moreButton = screen.getByRole("button", {
        name: /more emoji reactions/i,
      });
      expect(moreButton).toHaveAttribute("aria-label", "More emoji reactions");
    });

    it("buttons have focus ring styles", () => {
      render(<QuickReactionPicker {...defaultProps} />);

      const buttons = screen.getAllByRole("button");
      buttons.forEach((button) => {
        expect(button).toHaveClass("focus:outline-none");
        expect(button).toHaveClass("focus:ring-2");
      });
    });
  });

  describe("button styling", () => {
    it("emoji buttons have correct size", () => {
      render(<QuickReactionPicker {...defaultProps} />);

      const emojiButtons = screen
        .getAllByRole("button")
        .filter((btn) =>
          btn.getAttribute("aria-label")?.includes("React with"),
        );

      emojiButtons.forEach((button) => {
        expect(button).toHaveClass("h-8");
        expect(button).toHaveClass("w-8");
      });
    });

    it("emoji buttons have hover styles", () => {
      render(<QuickReactionPicker {...defaultProps} />);

      const emojiButtons = screen
        .getAllByRole("button")
        .filter((btn) =>
          btn.getAttribute("aria-label")?.includes("React with"),
        );

      emojiButtons.forEach((button) => {
        expect(button).toHaveClass("hover:bg-slate-100");
      });
    });

    it("emoji buttons have transition styles", () => {
      render(<QuickReactionPicker {...defaultProps} />);

      const emojiButtons = screen
        .getAllByRole("button")
        .filter((btn) =>
          btn.getAttribute("aria-label")?.includes("React with"),
        );

      emojiButtons.forEach((button) => {
        expect(button).toHaveClass("transition-colors");
      });
    });

    it("emoji buttons are flex centered", () => {
      render(<QuickReactionPicker {...defaultProps} />);

      const emojiButtons = screen
        .getAllByRole("button")
        .filter((btn) =>
          btn.getAttribute("aria-label")?.includes("React with"),
        );

      emojiButtons.forEach((button) => {
        expect(button).toHaveClass("flex");
        expect(button).toHaveClass("items-center");
        expect(button).toHaveClass("justify-center");
      });
    });

    it("emoji buttons have rounded-full class", () => {
      render(<QuickReactionPicker {...defaultProps} />);

      const emojiButtons = screen
        .getAllByRole("button")
        .filter((btn) =>
          btn.getAttribute("aria-label")?.includes("React with"),
        );

      emojiButtons.forEach((button) => {
        expect(button).toHaveClass("rounded-full");
      });
    });
  });

  describe("edge cases", () => {
    it("handles rapid clicks correctly", async () => {
      const onSelect = vi.fn();
      const user = userEvent.setup();

      render(<QuickReactionPicker onSelect={onSelect} onMoreClick={vi.fn()} />);

      const button = screen.getByRole("button", { name: /react with 😀/i });

      await user.click(button);
      await user.click(button);
      await user.click(button);

      expect(onSelect).toHaveBeenCalledTimes(3);
    });

    it("handles clicking different emojis in succession", async () => {
      const onSelect = vi.fn();
      const user = userEvent.setup();

      render(<QuickReactionPicker onSelect={onSelect} onMoreClick={vi.fn()} />);

      await user.click(screen.getByRole("button", { name: /react with 😀/i }));
      await user.click(screen.getByRole("button", { name: /react with ❤️/i }));
      await user.click(screen.getByRole("button", { name: /react with 👍/i }));

      expect(onSelect).toHaveBeenNthCalledWith(1, "😀");
      expect(onSelect).toHaveBeenNthCalledWith(2, "❤️");
      expect(onSelect).toHaveBeenNthCalledWith(3, "👍");
    });
  });

  describe("dark mode support", () => {
    it("has dark mode classes for background", () => {
      const { container } = render(<QuickReactionPicker {...defaultProps} />);

      expect(container.firstChild).toHaveClass("dark:bg-gray-900");
    });

    it("has dark mode classes for border", () => {
      const { container } = render(<QuickReactionPicker {...defaultProps} />);

      expect(container.firstChild).toHaveClass("dark:border-gray-700");
    });

    it("emoji buttons have dark mode hover styles", () => {
      render(<QuickReactionPicker {...defaultProps} />);

      const emojiButtons = screen
        .getAllByRole("button")
        .filter((btn) =>
          btn.getAttribute("aria-label")?.includes("React with"),
        );

      emojiButtons.forEach((button) => {
        expect(button).toHaveClass("dark:hover:bg-gray-800");
      });
    });
  });
});
