import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { complete } from "@/lib/ai/provider";
import type { AgentEvent } from "../../core/types";
import { buildAgentContext } from "./ai-provider-env";

const { completeMock } = vi.hoisted(() => ({
  completeMock: vi.fn<typeof complete>(),
}));

vi.mock("@/lib/ai/provider", () => ({ complete: completeMock }));

import { prioritizeCapability } from "../prioritize";
import { summarizeCapability } from "../summarize";
import {
  AI_CONNECTION_FAILURE_MESSAGES,
  AIConnectionError,
} from "@/lib/ai/connection-errors";
import { inBackgroundRun } from "@/lib/ai/connection-failure-log";

function buildEvent(content: string): AgentEvent {
  return {
    id: "msg-1",
    type: "message",
    source: {
      platform: "GMAIL",
      channelId: "channel-1",
      conversationId: "thread-1",
    },
    payload: {
      messageId: "msg-1",
      content,
      sender: { id: "dana@example.com", name: "Dana" },
      timestamp: new Date("2026-01-15T09:00:00Z"),
    },
    userId: "user-1",
  };
}

const context = buildAgentContext({
  conversation: {
    id: "thread-1",
    platform: "GMAIL",
    recentMessages: [
      {
        id: "m1",
        content: "Could you send the quarterly numbers when you can?",
        sender: "dana@example.com",
        senderName: "Dana",
        isFromUser: false,
        timestamp: new Date("2026-01-15T08:00:00Z"),
      },
    ],
  },
});

const capabilities = [
  {
    name: "prioritize",
    run: () =>
      prioritizeCapability.execute(
        {
          event: buildEvent(
            "Could you send the quarterly numbers when you can?",
          ),
        },
        context,
      ),
  },
  {
    name: "summarize",
    run: () =>
      summarizeCapability.execute(
        { event: buildEvent("Summarize this conversation") },
        context,
      ),
  },
];

describe("background capabilities when the person's own AI connection fails", () => {
  let warn: ReturnType<typeof vi.spyOn>;
  let error: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    completeMock.mockReset();
    vi.spyOn(console, "log").mockImplementation(() => {});
    warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    error = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each(capabilities)(
    "$name carries on as it does for any other AI failure, and logs the reason once per run",
    async ({ run }) => {
      completeMock.mockRejectedValue(new Error("provider timed out"));
      const asToday = await run();
      warn.mockClear();
      error.mockClear();

      completeMock.mockRejectedValue(new AIConnectionError("invalid_key"));
      const withConnectionFailure = await inBackgroundRun(async () => {
        const first = await run();
        await run();
        return first;
      });

      expect(completeMock).toHaveBeenCalled();
      expect(withConnectionFailure).toEqual(asToday);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(String(warn.mock.calls[0]?.[0])).toContain(context.user.id);
      expect(String(warn.mock.calls[0]?.[0])).toContain("invalid_key");
      expect(JSON.stringify(warn.mock.calls)).not.toContain(
        AI_CONNECTION_FAILURE_MESSAGES.invalid_key,
      );
      expect(error).not.toHaveBeenCalled();
    },
  );
});
