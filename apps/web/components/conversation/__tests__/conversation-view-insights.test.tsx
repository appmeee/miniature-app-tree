import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";

vi.hoisted(() => {
  vi.stubEnv("NODE_ENV", "development");
});

const { toast } = vi.hoisted(() => ({
  toast: Object.assign(vi.fn(), {
    error: vi.fn(),
    success: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
    loading: vi.fn(),
    dismiss: vi.fn(),
  }),
}));

vi.mock("sonner", () => ({ toast }));

vi.mock("@/components/providers/matrix/core-provider", () => ({
  useMatrixCore: () => ({
    client: null,
    rooms: [],
    isConnected: false,
    sendMessage: () => Promise.resolve(),
    sendAttachment: () => Promise.resolve(),
    sendVoiceMessage: () => Promise.resolve(),
    sendReadReceipt: () => undefined,
    getReadReceipts: () => [],
    getDisappearingTimer: () => null,
    sendTyping: () => undefined,
    getTypingUsers: () => [],
    sendReaction: () => Promise.resolve(),
    removeReaction: () => Promise.resolve(),
    getAggregatedReactions: () => [],
    editMessage: () => Promise.resolve(),
    redactMessage: () => Promise.resolve(),
  }),
}));

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: null, status: "unauthenticated" }),
}));

vi.mock("@/hooks/use-facetime", () => ({
  useFaceTime: () => ({
    isAvailable: false,
    isLoading: false,
    startCall: () => Promise.resolve(),
  }),
}));

import { ConversationView } from "../conversation-view";
import { I18nProvider } from "@/lib/i18n";
import en from "@/lib/i18n/dictionaries/en.json";
import { useAppStore } from "@/stores/app-store";

const WithI18n = ({ children }: { children: ReactNode }) => (
  <I18nProvider locale="en" dictionary={en}>
    {children}
  </I18nProvider>
);

const jsonResponse = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

function serveConversation(insightAnswer: () => Response) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.startsWith("/api/conversations/conv-1")) {
        return jsonResponse(200, {
          conversation: {
            id: "conv-1",
            title: "Contract",
            channel: { type: "SLACK", name: "SLACK" },
            metadata: {},
            externalId: "ext-conv-1",
          },
        });
      }
      if (url.startsWith("/api/messages?")) {
        return jsonResponse(200, {
          messages: [
            {
              id: "message-1",
              from: "sam@example.test",
              content: "Can you send the contract by Friday?",
              sentAt: "2026-12-10T10:00:00.000Z",
              isRead: true,
              isBookmarked: false,
              direction: "INBOUND",
              metadata: null,
              channel: { type: "SLACK", name: "SLACK" },
            },
          ],
          nextCursor: null,
          threadId: null,
        });
      }
      if (url === "/api/ai/prioritize" || url === "/api/ai/summarize") {
        return insightAnswer();
      }
      return jsonResponse(404, { error: "Not found" });
    }),
  );
}

async function openInsights() {
  render(<ConversationView conversationId="conv-1" />, { wrapper: WithI18n });
  fireEvent.click(await screen.findByTitle("AI Insights"));
  await waitFor(() =>
    expect(globalThis.fetch).toHaveBeenCalledWith(
      "/api/ai/summarize",
      expect.anything(),
    ),
  );
}

describe("conversation AI insights when the AI request fails", () => {
  beforeEach(() => {
    toast.error.mockReset();
    useAppStore.getState().closeModal();
    for (const method of ["log", "warn", "error", "info", "debug"] as const) {
      vi.spyOn(console, method).mockImplementation(() => undefined);
    }
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    useAppStore.getState().closeModal();
  });

  it("tells the person once that their own AI connection failed, with a way to the AI settings", async () => {
    serveConversation(() =>
      jsonResponse(422, {
        error: "The key was not accepted.",
        reason: "invalid_key",
        aiConnection: true,
      }),
    );

    await openInsights();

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

  it("stays quiet about any other failed answer, as it does today", async () => {
    serveConversation(() =>
      jsonResponse(500, { error: "Prioritization failed" }),
    );

    await openInsights();

    await waitFor(() =>
      expect(screen.getByTitle("AI Insights")).not.toBeDisabled(),
    );
    expect(toast.error).not.toHaveBeenCalled();
  });
});
