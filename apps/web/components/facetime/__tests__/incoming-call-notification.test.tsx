import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { IncomingCallNotification } from "../incoming-call-notification";

const call = { caller: "Alex Morgan", callId: "call-1", isVideo: true, timestamp: Date.now() };

describe("IncomingCallNotification", () => {
  it("draws the call card on the popover surface", () => {
    render(<IncomingCallNotification call={call} onAccept={vi.fn()} onDecline={vi.fn()} />);
    const caller = screen.getByText("Alex Morgan");
    expect(caller).toHaveClass("text-popover-foreground");
    const card = caller.closest(".rounded-2xl");
    expect(card).toHaveClass("bg-popover", "border-border");
    expect(card?.className).not.toMatch(/gray-|from-|to-/);
  });

  it("shows the call details in the muted colour", () => {
    render(<IncomingCallNotification call={call} onAccept={vi.fn()} onDecline={vi.fn()} />);
    expect(screen.getByText("FaceTime Video").closest("p")).toHaveClass("text-muted-foreground");
    expect(screen.getByText("Powered by FaceTime")).toHaveClass("text-muted-foreground");
  });

  it("keeps white text on the filled accept and decline buttons", () => {
    render(<IncomingCallNotification call={call} onAccept={vi.fn()} onDecline={vi.fn()} />);
    expect(screen.getByRole("button", { name: /Accept/ })).toHaveClass("bg-green-500", "text-white");
    expect(screen.getByRole("button", { name: /Decline/ })).toHaveClass("bg-red-500", "text-white");
  });
});
