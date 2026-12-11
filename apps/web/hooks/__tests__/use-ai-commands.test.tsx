import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { act, renderHook } from "@testing-library/react";

const { toast } = vi.hoisted(() => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
    info: vi.fn(),
    loading: vi.fn(),
    dismiss: vi.fn(),
  },
}));

vi.mock("sonner", () => ({ toast }));

import { useAICommands } from "../use-ai-commands";
import { AIConnectionFailureAnswer } from "../use-ai-connection-notice";
import { I18nProvider } from "@/lib/i18n";
import en from "@/lib/i18n/dictionaries/en.json";
import { useAppStore } from "@/stores/app-store";
import { useInboxStore, type UnifiedMessage } from "@/stores/inbox-store";

const WithI18n = ({ children }: { children: ReactNode }) => (
  <I18nProvider locale="en" dictionary={en}>
    {children}
  </I18nProvider>
);

const message: UnifiedMessage = {
  id: "message-1",
  conversationId: "conversation-1",
  platform: "discord",
  from: { name: "Sam", email: "sam@example.com" },
  subject: "Contract",
  content: "Can you send the contract by Friday?",
  timestamp: "2026-12-10T12:00:00.000Z",
  isRead: false,
  isStarred: false,
  isArchived: false,
  category: "important",
  priority: 3,
};

function renderCommands(failure: Error) {
  const fail = () => Promise.reject(failure);
  return renderHook(
    () =>
      useAICommands({
        selectedChannel: "all",
        selectedConversation: "conversation-1",
        aiCallbacks: {
          prioritizeMessages: fail,
          summarizeConversation: fail,
          extractActionItems: fail,
          generateSmartReplies: fail,
          generateDashboard: fail,
        },
        onSetPriorityPanelOpen: vi.fn(),
        onSetSnippetsPanelOpen: vi.fn(),
        onSetRecentOpensOpen: vi.fn(),
        onSetAgentActivityOpen: vi.fn(),
      }),
    { wrapper: WithI18n },
  );
}

const commands = [
  { command: "prioritize", today: "AI processing failed" },
  { command: "summarize", today: "AI processing failed" },
  { command: "actions", today: "AI processing failed" },
  { command: "star", today: "AI processing failed" },
  { command: "reply", today: "Failed to generate replies" },
  { command: "dashboard", today: "Failed to generate dashboard" },
];

describe("AI commands when the AI request fails", () => {
  beforeEach(() => {
    Object.values(toast).forEach((show) => show.mockReset());
    useInboxStore.setState({ messages: [message] });
    useAppStore.getState().closeModal();
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}"));
  });

  afterEach(() => {
    useInboxStore.setState({ messages: [] });
    useAppStore.getState().closeModal();
    vi.restoreAllMocks();
  });

  it.each(commands)(
    "$command tells the person their own AI connection failed, with a way to the AI settings",
    async ({ command, today }) => {
      const { result } = renderCommands(
        new AIConnectionFailureAnswer(
          "invalid_key",
          "The key was not accepted.",
        ),
      );

      await act(async () => {
        await result.current.handleAICommand(command, "");
      });

      expect(toast.error).toHaveBeenCalledTimes(1);
      expect(toast.error).toHaveBeenCalledWith(
        en.settings.ai.errors.invalid_key,
        {
          action: { label: "Go to AI settings", onClick: expect.any(Function) },
        },
      );
      expect(toast.error).not.toHaveBeenCalledWith(today);
      expect(result.current.aiProcessing).toBe(false);

      act(() => toast.error.mock.calls[0]?.[1].action.onClick());
      expect(useAppStore.getState().activeModal).toBe("settings");
      expect(useAppStore.getState().modalData).toEqual({ tab: "ai" });
    },
  );

  it.each(commands)(
    "$command keeps today's message for any other failure",
    async ({ command, today }) => {
      const { result } = renderCommands(new Error("Prioritization failed"));

      await act(async () => {
        await result.current.handleAICommand(command, "");
      });

      expect(toast.error).toHaveBeenCalledWith(today);
    },
  );

  it("puts the plain reason where the inbox shows what the AI found", async () => {
    const { result } = renderCommands(
      new AIConnectionFailureAnswer("unreadable", "Could not be read."),
    );

    await act(async () => {
      await result.current.handleAICommand("summarize", "");
    });

    expect(result.current.agentInsight).toEqual({
      type: "info",
      message: en.settings.ai.errors.unreadable,
    });
  });
});
