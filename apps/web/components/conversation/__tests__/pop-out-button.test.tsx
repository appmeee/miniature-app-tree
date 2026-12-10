import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PopOutButton } from "../pop-out-button";

const mockOpenConversation = vi.fn();
const mockIsOpen = vi.fn();

vi.mock("@/hooks/use-electron", () => ({
  useElectron: () => ({
    isElectron: true,
    api: {
      windows: {
        openConversation: mockOpenConversation,
        closeConversation: vi.fn(),
        focusConversation: vi.fn(),
        listOpen: vi.fn().mockResolvedValue([]),
        isOpen: mockIsOpen,
        closeAllConversations: vi.fn(),
      },
    },
  }),
}));

vi.mock("@/lib/i18n", () => ({
  useTranslation: () => ({ t: () => "" }),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

describe("PopOutButton", () => {
  beforeEach(() => {
    mockOpenConversation.mockReset();
    mockOpenConversation.mockResolvedValue({ success: true });
    mockIsOpen.mockReset();
    mockIsOpen.mockResolvedValue(false);
  });

  afterEach(() => {
    cleanup();
  });

  it("pops a conversation out for every desktop account", async () => {
    const user = userEvent.setup();
    const onWindowOpened = vi.fn();
    render(
      <PopOutButton
        conversationId="conv-1"
        conversationTitle="Chat with Sam"
        onWindowOpened={onWindowOpened}
      />,
    );

    const button = screen.getByRole("button", {
      name: "Pop out conversation",
    });
    expect(button).toBeEnabled();
    await user.click(button);

    await waitFor(() =>
      expect(mockOpenConversation).toHaveBeenCalledWith(
        "conv-1",
        "Chat with Sam",
      ),
    );
    expect(onWindowOpened).toHaveBeenCalledTimes(1);
  });

  it("shows the button straight away with no plan check", () => {
    const { container } = render(
      <PopOutButton conversationId="conv-1" conversationTitle="Chat" />,
    );

    expect(container.querySelector(".animate-pulse")).toBeNull();
    expect(
      screen.getByRole("button", { name: "Pop out conversation" }),
    ).toBeInTheDocument();
  });
});
