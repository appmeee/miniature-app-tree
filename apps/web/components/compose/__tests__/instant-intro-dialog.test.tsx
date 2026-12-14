import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const { toast } = vi.hoisted(() => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

vi.mock("sonner", () => ({ toast }));

import { InstantIntroDialog } from "../instant-intro-dialog";
import { I18nProvider } from "@/lib/i18n";
import en from "@/lib/i18n/dictionaries/en.json";
import { useAppStore } from "@/stores/app-store";

const WithI18n = ({ children }: { children: ReactNode }) => (
  <I18nProvider locale="en" dictionary={en}>
    {children}
  </I18nProvider>
);

const sam = {
  id: "contact-sam",
  name: "Sam",
  email: "sam@example.com",
  avatarUrl: null,
};
const robin = {
  id: "contact-robin",
  name: "Robin",
  email: "robin@example.com",
  avatarUrl: null,
};

function answerIntroWith(status: number, body: object) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify(body), { status })),
  );
}

async function generateIntro() {
  const user = userEvent.setup();
  render(
    <InstantIntroDialog
      open
      onOpenChange={() => {}}
      initialContact1={sam}
      initialContact2={robin}
    />,
    { wrapper: WithI18n },
  );
  await user.click(screen.getByRole("button", { name: /Continue/ }));
  await user.click(
    await screen.findByRole("button", { name: /Generate Introduction/ }),
  );
}

describe("making an introduction when the AI request fails", () => {
  beforeEach(() => {
    toast.error.mockReset();
    useAppStore.getState().closeModal();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    useAppStore.getState().closeModal();
  });

  it("tells the person their own AI connection failed, with a way to the AI settings", async () => {
    answerIntroWith(422, {
      error: "The key was not accepted.",
      reason: "invalid_key",
      aiConnection: true,
    });

    await generateIntro();

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        en.settings.ai.errors.invalid_key,
        {
          action: { label: "Go to AI settings", onClick: expect.any(Function) },
        },
      ),
    );
    expect(toast.error).toHaveBeenCalledTimes(1);

    act(() => toast.error.mock.calls[0]?.[1].action.onClick());
    expect(useAppStore.getState().activeModal).toBe("settings");
    expect(useAppStore.getState().modalData).toEqual({ tab: "ai" });
  });

  it("keeps today's message for any other failure", async () => {
    answerIntroWith(500, { error: "Generation failed" });

    await generateIntro();

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Generation failed"),
    );
  });
});
