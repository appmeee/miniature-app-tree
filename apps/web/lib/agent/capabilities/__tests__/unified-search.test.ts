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
  UnifiedSearchCapability,
  type SearchIntent,
  type SearchResultWithCitation,
} from "../unified-search";

const query = "What did John say about the budget?";

const intent: SearchIntent = {
  people: ["John"],
  topics: ["budget"],
  searchType: "all",
  originalQuery: query,
  questionType: "what",
};

function buildResult(
  id: string,
  sender: string,
  content: string,
): SearchResultWithCitation {
  return {
    id,
    content,
    sender,
    platform: "gmail",
    conversationId: `conv-${id}`,
    timestamp: new Date("2024-03-01T12:00:00Z"),
    citationNumber: 0,
    relevanceScore: 0,
    snippet: content,
  };
}

const rawResults = [
  buildResult("r0", "Alex", "Lunch plans for Friday"),
  buildResult("r1", "John", "The budget is approved"),
  buildResult("r2", "Sam", "Weekly newsletter"),
  buildResult("r3", "Sam", "Office closed on Monday"),
  buildResult("r4", "Sam", "New parking rules"),
  buildResult("r5", "Sam", "Team photo day"),
];

const rankedResults: SearchResultWithCitation[] = [
  { ...rawResults[1], citationNumber: 1, relevanceScore: 0.9 },
  { ...rawResults[0], citationNumber: 2, relevanceScore: 0.2 },
];

describe("UnifiedSearchCapability AI routing", () => {
  let fetchMock: ReturnType<typeof stubFetch>;
  let capability: UnifiedSearchCapability;

  beforeEach(() => {
    completeMock.mockReset();
    fetchMock = stubFetch();
    capability = new UnifiedSearchCapability();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe("parseSearchIntent", () => {
    it("sends the same query text through the provider layer when a provider is configured", async () => {
      stubOpenAIProvider();
      completeMock.mockResolvedValue(
        JSON.stringify({
          people: ["John"],
          topics: ["budget"],
          timeframe: null,
          platforms: null,
          searchType: "messages",
          questionType: "what",
        }),
      );

      const result = await capability.parseSearchIntent("user-1", query);

      expect(completeMock).toHaveBeenCalledTimes(1);
      expect(completeMock).toHaveBeenCalledWith(
        { userId: "user-1" },
        expect.stringContaining(`Query: "${query}"`),
        { temperature: 0.1, maxTokens: 512, jsonMode: true },
      );
      expect(fetchMock).not.toHaveBeenCalled();
      expect(result).toEqual({
        people: ["John"],
        topics: ["budget"],
        timeframe: null,
        searchType: "messages",
        originalQuery: query,
        questionType: "what",
      });
    });

    it("uses the query words as topics and sends nothing when no provider is configured", async () => {
      stubNoAIProvider();
      completeMock.mockRejectedValue(providerNotConfiguredError());

      const result = await capability.parseSearchIntent("user-1", query);

      expect(requestedUrls(fetchMock)).toEqual([]);
      expect(completeMock).toHaveBeenCalledTimes(1);
      expect(result).toEqual({
        people: [],
        topics: ["What", "did", "John", "say", "about", "the", "budget?"],
        searchType: "all",
        originalQuery: query,
        questionType: "general",
      });
    });
  });

  describe("rankResults", () => {
    it("sends the same results text through the provider layer when a provider is configured", async () => {
      stubOpenAIProvider();
      completeMock.mockResolvedValue(
        JSON.stringify({
          ranked: [
            { index: 1, score: 0.95, reason: "John on the budget" },
            { index: 0, score: 0.4, reason: "Same week" },
          ],
        }),
      );

      const result = await capability.rankResults("user-1", rawResults, intent);

      expect(completeMock).toHaveBeenCalledTimes(1);
      expect(completeMock).toHaveBeenCalledWith(
        { userId: "user-1" },
        expect.stringContaining(
          "[1] John (gmail, 2024-03-01): The budget is approved\n\n[2] Sam (gmail, 2024-03-01): Weekly newsletter",
        ),
        { temperature: 0.1, maxTokens: 1024, jsonMode: true },
      );
      expect(fetchMock).not.toHaveBeenCalled();
      expect(result.map((r) => [r.id, r.citationNumber])).toEqual([
        ["r1", 1],
        ["r0", 2],
        ["r2", 3],
        ["r3", 4],
        ["r4", 5],
        ["r5", 6],
      ]);
      expect(result[0].relevanceScore).toBe(0.95);
    });

    it("ranks with the heuristic and sends nothing when no provider is configured", async () => {
      stubNoAIProvider();
      completeMock.mockRejectedValue(providerNotConfiguredError());

      const result = await capability.rankResults("user-1", rawResults, intent);

      expect(requestedUrls(fetchMock)).toEqual([]);
      expect(completeMock).toHaveBeenCalledTimes(1);
      expect(
        result.map((r) => [r.id, r.relevanceScore, r.citationNumber]),
      ).toEqual([
        ["r1", 0.5, 1],
        ["r0", 0, 2],
        ["r2", 0, 3],
        ["r3", 0, 4],
        ["r4", 0, 5],
        ["r5", 0, 6],
      ]);
    });
  });

  describe("synthesizeAnswer", () => {
    it("sends the same results text through the provider layer when a provider is configured", async () => {
      stubOpenAIProvider();
      completeMock.mockResolvedValue("John said the budget is approved [1].");

      const result = await capability.synthesizeAnswer(
        "user-1",
        query,
        rankedResults,
        intent,
      );

      const shownDate = rankedResults[0].timestamp.toLocaleDateString();
      expect(completeMock).toHaveBeenCalledTimes(1);
      expect(completeMock).toHaveBeenCalledWith(
        { userId: "user-1" },
        expect.stringContaining(
          `Question: "${query}"\nQuestion Type: what\n\nSearch Results:\n[1] John (gmail, ${shownDate}): "The budget is approved"`,
        ),
        { temperature: 0.3, maxTokens: 1024 },
      );
      expect(fetchMock).not.toHaveBeenCalled();
      expect(result.text).toBe("John said the budget is approved [1].");
    });

    it("lists the top results and sends nothing when no provider is configured", async () => {
      stubNoAIProvider();
      completeMock.mockRejectedValue(providerNotConfiguredError());

      const result = await capability.synthesizeAnswer(
        "user-1",
        query,
        rankedResults,
        intent,
      );

      expect(requestedUrls(fetchMock)).toEqual([]);
      expect(completeMock).toHaveBeenCalledTimes(1);
      expect(result).toEqual({
        text: 'Here\'s what I found:\n\n[1] John said: "The budget is approved"\n[2] Alex said: "Lunch plans for Friday"',
        confidence: 0.5,
      });
    });
  });
});
