import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ScheduleButton } from "../schedule-button";

vi.mock("@/lib/i18n/context", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: null, status: "authenticated" }),
}));

const mockFetch = vi.fn<typeof fetch>();

class ObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

describe("ScheduleButton", () => {
  beforeEach(() => {
    mockFetch.mockReset();
    mockFetch.mockRejectedValue(new Error("offline"));
    vi.stubGlobal("fetch", mockFetch);
    vi.stubGlobal("ResizeObserver", ObserverStub);
    vi.stubGlobal("IntersectionObserver", ObserverStub);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("opens the schedule presets when the plan request fails", async () => {
    const user = userEvent.setup();
    render(<ScheduleButton onSchedule={vi.fn()} />);

    const trigger = screen.getByRole("button", {
      name: "compose.sendLater.schedule",
    });
    await waitFor(() => expect(trigger).toBeEnabled());
    await user.click(trigger);

    expect(
      await screen.findByText("compose.sendLater.scheduleSend"),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("compose.sendLater.proRequired"),
    ).not.toBeInTheDocument();
  });

  it("schedules a message from a preset when the plan request fails", async () => {
    const user = userEvent.setup();
    const onSchedule = vi.fn<(scheduledAt: Date) => Promise<void>>();
    onSchedule.mockResolvedValue(undefined);
    render(<ScheduleButton onSchedule={onSchedule} />);

    const trigger = screen.getByRole("button", {
      name: "compose.sendLater.schedule",
    });
    await waitFor(() => expect(trigger).toBeEnabled());
    await user.click(trigger);
    await user.click(
      await screen.findByText("compose.sendLater.presets.in1Hour"),
    );

    expect(onSchedule).toHaveBeenCalledTimes(1);
    expect(onSchedule.mock.calls[0][0].getTime()).toBeGreaterThan(Date.now());
  });
});
