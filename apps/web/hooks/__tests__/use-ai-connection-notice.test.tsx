import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { act, renderHook } from "@testing-library/react";

const { toastError } = vi.hoisted(() => ({ toastError: vi.fn() }));

vi.mock("sonner", () => ({ toast: { error: toastError } }));

import {
  AIConnectionFailureAnswer,
  aiConnectionFailureIn,
  useAIConnectionNotice,
  useRequestedSettingsTab,
} from "../use-ai-connection-notice";
import { I18nProvider } from "@/lib/i18n";
import en from "@/lib/i18n/dictionaries/en.json";
import { useAppStore } from "@/stores/app-store";

const WithI18n = ({ children }: { children: ReactNode }) => (
  <I18nProvider locale="en" dictionary={en}>
    {children}
  </I18nProvider>
);

describe("reading an AI answer for a failed own AI connection", () => {
  it("finds the reason in an answer marked as about the person's AI connection", () => {
    expect(
      aiConnectionFailureIn({
        error: "The key was not accepted.",
        reason: "invalid_key",
        aiConnection: true,
      }),
    ).toBe("invalid_key");
  });

  it.each([
    { error: "Prioritization failed" },
    { error: "Rate limited", reason: "rate_limited" },
    { reason: "invalid_key", aiConnection: false },
    { reason: "not_a_reason", aiConnection: true },
    null,
    "invalid_key",
  ])("finds nothing in %j", (answer) => {
    expect(aiConnectionFailureIn(answer)).toBeNull();
  });

  it("carries the reason on the error a caller throws", () => {
    const failure = new AIConnectionFailureAnswer(
      "rate_limited",
      "The provider is limiting requests for this key right now.",
    );

    expect(failure).toBeInstanceOf(Error);
    expect(failure.reason).toBe("rate_limited");
    expect(failure.message).toBe(
      "The provider is limiting requests for this key right now.",
    );
  });
});

describe("telling a person their own AI connection failed", () => {
  beforeEach(() => {
    toastError.mockReset();
    useAppStore.getState().closeModal();
  });

  afterEach(() => {
    useAppStore.getState().closeModal();
  });

  it("gives the plain message for the reason and a way to the AI settings", () => {
    const { result } = renderHook(() => useAIConnectionNotice(), {
      wrapper: WithI18n,
    });

    expect(result.current.messageFor("invalid_key")).toBe(
      en.settings.ai.errors.invalid_key,
    );
    expect(result.current.actionLabel).toBe("Go to AI settings");
  });

  it("shows the message with a button that opens Settings on the AI tab", () => {
    const { result } = renderHook(
      () => ({
        notice: useAIConnectionNotice(),
        requestedTab: useRequestedSettingsTab(),
      }),
      { wrapper: WithI18n },
    );

    act(() => result.current.notice.show("unreadable"));

    expect(toastError).toHaveBeenCalledWith(
      en.settings.ai.errors.unreadable,
      {
        action: {
          label: "Go to AI settings",
          onClick: expect.any(Function),
        },
      },
    );
    expect(result.current.requestedTab).toBeUndefined();

    act(() => toastError.mock.calls[0]?.[1].action.onClick());

    expect(useAppStore.getState().activeModal).toBe("settings");
    expect(result.current.requestedTab).toBe("ai");
  });

  it("asks for no particular tab once Settings closes", () => {
    const { result } = renderHook(() => useRequestedSettingsTab());

    act(() => useAppStore.getState().openModal("settings", { tab: "ai" }));
    expect(result.current).toBe("ai");

    act(() => useAppStore.getState().closeModal());
    expect(result.current).toBeUndefined();
  });

  it("ignores a tab that Settings does not have", () => {
    const { result } = renderHook(() => useRequestedSettingsTab());

    act(() => useAppStore.getState().openModal("settings", { tab: "billing" }));

    expect(result.current).toBeUndefined();
  });
});
