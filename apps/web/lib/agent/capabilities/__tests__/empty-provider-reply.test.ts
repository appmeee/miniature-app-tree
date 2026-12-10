import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { stubFetch, stubNoAIProvider } from "./ai-provider-env";

vi.mock("openai", () => ({
  default: class {
    chat = {
      completions: {
        create: () => Promise.reject(new Error("OpenAI is not used here")),
      },
    };
  },
}));
vi.mock("@/lib/db/prisma", () => ({
  prisma: { aiConnection: { findUnique: async () => null } },
}));

import {
  ContextBridgeCapability,
  type BridgeIntent,
  type BridgeSourceContent,
} from "../context-bridge";
import {
  UnifiedSearchCapability,
  type SearchIntent,
  type SearchResultWithCitation,
} from "../unified-search";

function emptyGeminiReply(): Response {
  return new Response(
    JSON.stringify({
      candidates: [{ content: { role: "model" }, finishReason: "MAX_TOKENS" }],
    }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
}

const bridgeIntent: BridgeIntent = {
  actionType: "reply",
  sourcePlatform: "gmail",
  referencedPeople: ["John"],
  topics: ["budget"],
  originalQuery: "Reply to John's email about the budget",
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
};

const searchQuery = "What did John say about the budget?";

const searchIntent: SearchIntent = {
  people: ["John"],
  topics: ["budget"],
  searchType: "all",
  originalQuery: searchQuery,
  questionType: "what",
};

const rankedResults: SearchResultWithCitation[] = [
  {
    id: "r1",
    content: "The budget is approved",
    sender: "John",
    platform: "gmail",
    conversationId: "conv-r1",
    timestamp: new Date("2024-03-01T12:00:00Z"),
    citationNumber: 1,
    relevanceScore: 0.9,
    snippet: "The budget is approved",
  },
];

describe("an empty reply from the configured AI provider", () => {
  let fetchMock: ReturnType<typeof stubFetch>;

  beforeEach(() => {
    stubNoAIProvider();
    vi.stubEnv("AI_PROVIDER", "gemini");
    vi.stubEnv("GOOGLE_GENERATIVE_AI_API_KEY", "test-google-key");
    fetchMock = stubFetch();
    fetchMock.mockImplementation(() => Promise.resolve(emptyGeminiReply()));
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("gives the context bridge reply its generic opening", async () => {
    const result = await new ContextBridgeCapability().generateComposeData(
      bridgeIntent,
      sourceContent,
      "user-1",
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result?.body).toBe(
      "Regarding your message about Budget review:\n\n",
    );
  });

  it("gives the context bridge summary its excerpt fallback", async () => {
    const result = await new ContextBridgeCapability().generateSummary(
      "user-1",
      sourceContent,
      { ...bridgeIntent, actionType: "summarize" },
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result).toBe(
      "John discussed: The Q3 budget needs your sign-off before Friday....",
    );
  });

  it("gives the unified search answer its list of top results", async () => {
    const result = await new UnifiedSearchCapability().synthesizeAnswer(
      "user-1",
      searchQuery,
      rankedResults,
      searchIntent,
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      text: 'Here\'s what I found:\n\n[1] John said: "The budget is approved"',
      confidence: 0.5,
    });
  });
});
