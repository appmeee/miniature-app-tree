import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ScheduleButton } from "../schedule-button";

vi.mock("@/lib/i18n/context", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const mockFetch = vi.fn<typeof fetch>();

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

describe("ScheduleButton", () => {
  beforeEach(() => {
    mockFetch.mockReset();
    vi.stubGlobal("fetch", mockFetch);
    vi.stubGlobal("ResizeObserver", ResizeObserverStub);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("opens the schedule presets for every account", async () => {
    const user = userEvent.setup();
    render(<ScheduleButton onSchedule={vi.fn()} />);

    const trigger = screen.getByRole("button", {
      name: "compose.sendLater.schedule",
    });
    expect(trigger).toBeEnabled();
    await user.click(trigger);

    expect(
      await screen.findByText("compose.sendLater.scheduleSend"),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("compose.sendLater.proRequired"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText("compose.sendLater.upgradeToPro"),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("Pro+")).not.toBeInTheDocument();
  });

  it("schedules a message from a preset", async () => {
    const user = userEvent.setup();
    const onSchedule = vi.fn<(scheduledAt: Date) => Promise<void>>();
    onSchedule.mockResolvedValue(undefined);
    render(<ScheduleButton onSchedule={onSchedule} />);

    await user.click(
      screen.getByRole("button", { name: "compose.sendLater.schedule" }),
    );
    await user.click(
      await screen.findByText("compose.sendLater.presets.in1Hour"),
    );

    expect(onSchedule).toHaveBeenCalledTimes(1);
    expect(onSchedule.mock.calls[0][0].getTime()).toBeGreaterThan(Date.now());
  });

  it("does not ask the server for a plan", () => {
    render(<ScheduleButton onSchedule={vi.fn()} />);

    const requestedUrls = mockFetch.mock.calls.map(([url]) => String(url));
    expect(requestedUrls.some((url) => url.includes("/api/billing"))).toBe(
      false,
    );
  });
});
