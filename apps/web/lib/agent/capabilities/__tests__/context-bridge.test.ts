import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { complete } from "@/lib/ai/provider";
import {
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
vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));

import {
  ContextBridgeCapability,
  type BridgeIntent,
  type BridgeSourceContent,
} from "../context-bridge";

const query = "Reply to John's email about the budget";

const intent: BridgeIntent = {
  actionType: "reply",
  sourcePlatform: "gmail",
  referencedPeople: ["John"],
  topics: ["budget"],
  originalQuery: query,
  confidence: 0.9,
};

const sourceContent: BridgeSourceContent = {
  message: {
    id: "msg-1",
    content: "The Q3 budget needs your sign-off before Friday.",
    sender: "John",
    senderEmail: "john@example.com",
    platform: "gmail",
    conversationId: "conv-1",
    conversationTitle: "Budget review",
    timestamp: new Date("2026-01-14T15:00:00Z"),
    threadId: "thread-1",
  },
  threadContext: [
    {
      id: "msg-0",
      content: "Sharing the draft budget numbers.",
      sender: "Maria",
      timestamp: new Date("2026-01-13T15:00:00Z"),
    },
  ],
};

describe("ContextBridgeCapability AI routing", () => {
  let fetchMock: ReturnType<typeof stubFetch>;
  let capability: ContextBridgeCapability;

  beforeEach(() => {
    completeMock.mockReset();
    fetchMock = stubFetch();
    capability = new ContextBridgeCapability();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe("parseIntent", () => {
    it("sends the same request text through the provider layer when a provider is configured", async () => {
      stubOpenAIProvider();
      completeMock.mockResolvedValue(
        JSON.stringify({
          actionType: "reply",
          sourcePlatform: "gmail",
          targetPlatform: null,
          referencedPeople: ["John"],
          topics: ["budget"],
          timeframe: null,
          contentType: "message",
          confidence: 0.9,
        }),
      );

      const result = await capability.parseIntent("user-1", query, "gmail");

      expect(completeMock).toHaveBeenCalledTimes(1);
      expect(completeMock).toHaveBeenCalledWith(
        { userId: "user-1" },
        expect.stringContaining(
          `User request: "${query}"\nCurrent platform: gmail`,
        ),
        { temperature: 0.1, maxTokens: 512, jsonMode: true },
      );
      expect(fetchMock).not.toHaveBeenCalled();
      expect(result).toEqual({
        actionType: "reply",
        sourcePlatform: "gmail",
        referencedPeople: ["John"],
        topics: ["budget"],
        timeframe: null,
        contentType: "message",
        originalQuery: query,
        confidence: 0.9,
      });
    });

    it("falls back to keyword parsing and sends nothing when no provider is configured", async () => {
      stubNoAIProvider();
      completeMock.mockRejectedValue(providerNotConfiguredError());

      const result = await capability.parseIntent("user-1", query, "gmail");

      expect(requestedUrls(fetchMock)).toEqual([]);
      expect(completeMock).toHaveBeenCalledTimes(1);
      expect(result).toEqual({
        actionType: "reply",
        sourcePlatform: "gmail",
        referencedPeople: [],
        topics: ["Reply", "John's", "email", "about", "budget"],
        originalQuery: query,
        confidence: 0.3,
      });
    });
  });

  describe("generateComposeData for a reply", () => {
    it("sends the same reply prompt through the provider layer when a provider is configured", async () => {
      stubOpenAIProvider();
      completeMock.mockResolvedValue(
        "  Thanks John, I have looked at the Q3 budget.  ",
      );

      const result = await capability.generateComposeData(
        intent,
        sourceContent,
        "user-1",
      );

      expect(completeMock).toHaveBeenCalledTimes(1);
      expect(completeMock).toHaveBeenCalledWith(
        { userId: "user-1" },
        expect.stringContaining(
          'Original message from John:\n"The Q3 budget needs your sign-off before Friday."',
        ),
        { temperature: 0.3, maxTokens: 100 },
      );
      expect(fetchMock).not.toHaveBeenCalled();
      expect(result?.body).toBe(
        "Thanks John, I have looked at the Q3 budget.\n\n",
      );
    });

    it("uses the generic opening and sends nothing when no provider is configured", async () => {
      stubNoAIProvider();
      completeMock.mockRejectedValue(providerNotConfiguredError());

      const result = await capability.generateComposeData(
        intent,
        sourceContent,
        "user-1",
      );

      expect(requestedUrls(fetchMock)).toEqual([]);
      expect(completeMock).toHaveBeenCalledTimes(1);
      expect(result).toEqual({
        to: ["john@example.com"],
        subject: "Re: Budget review",
        body: "Regarding your message about Budget review:\n\n",
        replyToMessageId: "msg-1",
        replyToThreadId: "thread-1",
        targetPlatform: "gmail",
        sourcePlatform: "gmail",
      });
    });
  });

  describe("generateSummary", () => {
    const summaryIntent: BridgeIntent = { ...intent, actionType: "summarize" };

    it("sends the same conversation text through the provider layer when a provider is configured", async () => {
      stubOpenAIProvider();
      completeMock.mockResolvedValue(
        " John asked for sign-off on the Q3 budget by Friday. ",
      );

      const result = await capability.generateSummary(
        "user-1",
        sourceContent,
        summaryIntent,
      );

      expect(completeMock).toHaveBeenCalledTimes(1);
      expect(completeMock).toHaveBeenCalledWith(
        { userId: "user-1" },
        expect.stringContaining(
          "Messages:\nJohn: The Q3 budget needs your sign-off before Friday.\n\nMaria: Sharing the draft budget numbers.\n",
        ),
        { temperature: 0.3, maxTokens: 300 },
      );
      expect(fetchMock).not.toHaveBeenCalled();
      expect(result).toBe(
        "John asked for sign-off on the Q3 budget by Friday.",
      );
    });

    it("returns the excerpt fallback and sends nothing when no provider is configured", async () => {
      stubNoAIProvider();
      completeMock.mockRejectedValue(providerNotConfiguredError());

      const result = await capability.generateSummary(
        "user-1",
        sourceContent,
        summaryIntent,
      );

      expect(requestedUrls(fetchMock)).toEqual([]);
      expect(completeMock).toHaveBeenCalledTimes(1);
      expect(result).toBe(
        "John discussed: The Q3 budget needs your sign-off before Friday....",
      );
    });
  });
});
