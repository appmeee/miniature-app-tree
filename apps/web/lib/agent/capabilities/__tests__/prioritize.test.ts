import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { complete } from "@/lib/ai/provider";
import type { AgentEvent } from "../../core/types";
import {
  buildAgentContext,
  providerNotConfiguredError,
  requestedUrls,
  stubFetch,
  stubNoAIProvider,
  stubOpenAIProvider,
} from "./ai-provider-env";

const { completeMock } = vi.hoisted(() => ({
  completeMock: vi.fn<typeof complete>(),
}));

vi.mock("@/lib/ai/provider", () => ({ complete: completeMock }));

import { prioritizeCapability } from "../prioritize";

const ambiguousContent = "Could you send the quarterly numbers when you can?";

function buildEvent(content: string): AgentEvent {
  return {
    id: "msg-1",
    type: "scheduled",
    source: {
      platform: "GMAIL",
      channelId: "channel-1",
      conversationId: "thread-1",
    },
    payload: {
      messageId: "msg-1",
      content,
      sender: {
        id: "dana@example.com",
        name: "dana",
        email: "dana@example.com",
      },
      timestamp: new Date("2026-01-15T09:00:00Z"),
    },
    userId: "user-1",
  };
}

describe("PrioritizeCapability AI routing", () => {
  let fetchMock: ReturnType<typeof stubFetch>;

  beforeEach(() => {
    completeMock.mockReset();
    fetchMock = stubFetch();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("sends the same prompt through the provider layer when a provider is configured", async () => {
    stubOpenAIProvider();
    completeMock.mockResolvedValue(
      JSON.stringify({
        priority: "HIGH",
        score: 80,
        urgencyIndicators: ["Waiting on numbers"],
        reasoning: "Sender is waiting on the quarterly numbers",
        suggestedActions: ["Send the numbers"],
      }),
    );

    const result = await prioritizeCapability.execute(
      { event: buildEvent(ambiguousContent) },
      buildAgentContext(),
    );

    expect(completeMock).toHaveBeenCalledTimes(1);
    expect(completeMock).toHaveBeenCalledWith(
      { userId: "user-1" },
      expect.stringContaining(`Message:\n"${ambiguousContent}"`),
      { temperature: 0.3, maxTokens: 1024, jsonMode: true },
    );
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.score).toBe(80);
    expect(result.priority).toBe("HIGH");
    expect(result.reasoning).toBe("Sender is waiting on the quarterly numbers");
  });

  it("uses the heuristic score alone and sends nothing when no provider is configured", async () => {
    stubNoAIProvider();
    completeMock.mockRejectedValue(providerNotConfiguredError());

    const result = await prioritizeCapability.execute(
      { event: buildEvent(ambiguousContent) },
      buildAgentContext(),
    );

    expect(requestedUrls(fetchMock)).toEqual([]);
    expect(completeMock).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      priority: "MEDIUM",
      score: 55,
      urgencyIndicators: ["Contains 1 question(s)"],
      reasoning: "Heuristic analysis: 1 indicators found",
      suggestedActions: undefined,
      deadline: undefined,
      extractedInfo: undefined,
    });
  });
});
