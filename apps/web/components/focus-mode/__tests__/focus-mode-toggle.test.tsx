import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FocusModeToggle } from "../focus-mode-toggle";

const mockToggleFocusMode = vi.fn();

vi.mock("@/contexts/focus-mode-context", () => ({
  useFocusMode: () => ({
    isFocusMode: false,
    toggleFocusMode: mockToggleFocusMode,
  }),
}));

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: null, status: "authenticated" }),
}));

const mockFetch = vi.fn<typeof fetch>();

describe("FocusModeToggle", () => {
  beforeEach(() => {
    mockToggleFocusMode.mockReset();
    mockFetch.mockReset();
    mockFetch.mockRejectedValue(new Error("offline"));
    vi.stubGlobal("fetch", mockFetch);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("turns Focus Mode on when the plan request fails", async () => {
    const user = userEvent.setup();
    render(<FocusModeToggle showLabel />);

    const toggle = await screen.findByRole("button", {
      name: "Enter Focus Mode (Cmd+Shift+F)",
    });
    await waitFor(() => expect(toggle).toBeEnabled());
    await user.click(toggle);

    expect(mockToggleFocusMode).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Pro+")).not.toBeInTheDocument();
  });
});
