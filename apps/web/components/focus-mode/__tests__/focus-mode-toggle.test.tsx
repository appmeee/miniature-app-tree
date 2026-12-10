import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FocusModeToggle } from "../focus-mode-toggle";

const mockToggleFocusMode = vi.fn();
let mockIsFocusMode = false;

vi.mock("@/contexts/focus-mode-context", () => ({
  useFocusMode: () => ({
    isFocusMode: mockIsFocusMode,
    toggleFocusMode: mockToggleFocusMode,
  }),
}));

describe("FocusModeToggle", () => {
  beforeEach(() => {
    mockToggleFocusMode.mockReset();
    mockIsFocusMode = false;
  });

  afterEach(() => {
    cleanup();
  });

  it("turns Focus Mode on for every account", async () => {
    const user = userEvent.setup();
    render(<FocusModeToggle showLabel />);

    const toggle = screen.getByRole("button", {
      name: "Enter Focus Mode (Cmd+Shift+F)",
    });
    expect(toggle).toBeEnabled();
    await user.click(toggle);

    expect(mockToggleFocusMode).toHaveBeenCalledTimes(1);
  });

  it("labels the control Focus with no plan badge", () => {
    render(<FocusModeToggle showLabel />);

    expect(screen.getByText("Focus")).toBeInTheDocument();
    expect(screen.queryByText("Pro+")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Pro\+ feature/ }),
    ).not.toBeInTheDocument();
  });

  it("offers to leave Focus Mode while it is on", () => {
    mockIsFocusMode = true;
    render(<FocusModeToggle showLabel />);

    expect(
      screen.getByRole("button", { name: "Exit Focus Mode (Cmd+Shift+F)" }),
    ).toBeEnabled();
    expect(screen.getByText("Exit Focus")).toBeInTheDocument();
  });
});
