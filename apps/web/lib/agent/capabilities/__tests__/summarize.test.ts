import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { complete } from "@/lib/ai/provider";
import type { AgentContext, AgentEvent } from "../../core/types";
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

import { summarizeCapability } from "../summarize";

const event: AgentEvent = {
  id: "event-1",
  type: "scheduled",
  source: {
    platform: "SLACK",
    channelId: "channel-1",
    conversationId: "conv-1",
  },
  payload: {
    content: "Summarize this conversation",
    sender: { id: "system", name: "System" },
    timestamp: new Date("2026-01-15T10:00:00Z"),
  },
  userId: "user-1",
};

function buildSummaryContext(): AgentContext {
  return buildAgentContext({
    conversation: {
      id: "conv-1",
      platform: "SLACK",
      recentMessages: [
        {
          id: "m1",
          content: "Can you own the launch checklist?",
          sender: "maria@example.com",
          senderName: "Maria",
          isFromUser: false,
          timestamp: new Date("2026-01-15T08:00:00Z"),
        },
        {
          id: "m2",
          content: "Yes, I will have it done by Thursday.",
          sender: "alex@example.com",
          isFromUser: true,
          timestamp: new Date("2026-01-15T08:05:00Z"),
        },
        {
          id: "m3",
          content: "Great, we ship on Monday then.",
          sender: "maria@example.com",
          senderName: "Maria",
          isFromUser: false,
          timestamp: new Date("2026-01-15T08:10:00Z"),
        },
      ],
    },
  });
}

describe("SummarizeCapability AI routing", () => {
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

  it("sends the same transcript through the provider layer when a provider is configured", async () => {
    stubOpenAIProvider();
    completeMock.mockResolvedValue(
      JSON.stringify({
        summary: "Alex owns the launch checklist; launch is Monday.",
        keyPoints: ["Launch is Monday"],
        actionItems: [
          {
            description: "Finish the launch checklist",
            assignee: "Alex",
            deadline: "Thursday",
            priority: "high",
          },
        ],
        decisions: ["Ship on Monday"],
        sentiment: "positive",
        topics: ["launch"],
        timeline: [],
      }),
    );

    const result = await summarizeCapability.execute(
      { event },
      buildSummaryContext(),
    );

    expect(completeMock).toHaveBeenCalledTimes(1);
    expect(completeMock).toHaveBeenCalledWith(
      { userId: "user-1" },
      expect.stringContaining(
        "Conversation:\n[Maria]: Can you own the launch checklist?\n[alex@example.com]: Yes, I will have it done by Thursday.\n[Maria]: Great, we ship on Monday then.\n",
      ),
      { temperature: 0.3, maxTokens: 1024, jsonMode: true },
    );
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.summary).toBe(
      "Alex owns the launch checklist; launch is Monday.",
    );
    expect(result.decisions).toEqual(["Ship on Monday"]);
    expect(result.participants).toEqual(["Maria", "alex@example.com"]);
  });

  it("returns the basic summary and sends nothing when no provider is configured", async () => {
    stubNoAIProvider();
    completeMock.mockRejectedValue(providerNotConfiguredError());

    const result = await summarizeCapability.execute(
      { event },
      buildSummaryContext(),
    );

    expect(requestedUrls(fetchMock)).toEqual([]);
    expect(completeMock).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      summary: "Conversation summary could not be generated",
      keyPoints: [],
      actionItems: [],
      decisions: [],
      sentiment: "neutral",
      topics: [],
      participants: ["Maria", "alex@example.com"],
      confidence: 0.8,
    });
  });
});
