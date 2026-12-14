import { afterEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useAI } from "../use-ai";
import { AIConnectionFailureAnswer } from "../use-ai-connection-notice";

const message = {
  id: "m1",
  content: "Can you send the contract by Friday?",
  sender: "sam@example.com",
  timestamp: new Date("2026-12-10T12:00:00.000Z"),
  channel: "GMAIL",
};

type AI = ReturnType<typeof useAI>;

const requests: Array<{ name: string; ask: (ai: AI) => Promise<unknown> }> = [
  { name: "prioritizeMessages", ask: (ai) => ai.prioritizeMessages([message]) },
  {
    name: "summarizeConversation",
    ask: (ai) => ai.summarizeConversation([message]),
  },
  { name: "extractActionItems", ask: (ai) => ai.extractActionItems([message]) },
  {
    name: "generateSmartReplies",
    ask: (ai) =>
      ai.generateSmartReplies("m1", { messageContent: "Contract by Friday?" }),
  },
  {
    name: "generateDashboard",
    ask: (ai) => ai.generateDashboard("Group by urgency", [message]),
  },
];

function answerWith(status: number, body: object) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify(body), { status })),
  );
}

describe("the AI hook when a request fails", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each(requests)(
    "$name says the person's own AI connection failed, and why",
    async ({ ask }) => {
      answerWith(422, {
        error: "The key was not accepted.",
        reason: "invalid_key",
        aiConnection: true,
      });
      const { result } = renderHook(() => useAI());

      let failure: unknown;
      await act(async () => {
        failure = await ask(result.current).catch((error: unknown) => error);
      });

      expect(failure).toBeInstanceOf(AIConnectionFailureAnswer);
      expect(failure).toMatchObject({
        reason: "invalid_key",
        message: "The key was not accepted.",
      });
      expect(result.current.error).toBe("The key was not accepted.");
    },
  );

  it.each(requests)(
    "$name keeps today's error for any other failure",
    async ({ ask }) => {
      answerWith(500, { error: "Prioritization failed" });
      const { result } = renderHook(() => useAI());

      let failure: unknown;
      await act(async () => {
        failure = await ask(result.current).catch((error: unknown) => error);
      });

      expect(failure).toBeInstanceOf(Error);
      expect(failure).not.toBeInstanceOf(AIConnectionFailureAnswer);
      expect(failure).toMatchObject({ message: "Prioritization failed" });
    },
  );
});
