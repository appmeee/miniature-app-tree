import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { complete } from "@/lib/ai/provider";
import { buildAgentContext } from "./ai-provider-env";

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
import {
  UnifiedSearchCapability,
  type SearchIntent,
  type SearchResultWithCitation,
} from "../unified-search";
import { meetingDetectorCapability } from "../meeting-detector";
import { extractCommitments } from "../commitment-tracker";
import { AIConnectionError } from "@/lib/ai/connection-errors";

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

const searchIntent: SearchIntent = {
  people: ["John"],
  topics: ["budget"],
  searchType: "all",
  originalQuery: "What did John say about the budget?",
  questionType: "what",
};

const results: SearchResultWithCitation[] = Array.from(
  { length: 6 },
  (_, index) => ({
    id: `r${index}`,
    content: `The budget is approved, part ${index}`,
    sender: "John",
    platform: "gmail",
    conversationId: `conv-r${index}`,
    timestamp: new Date("2024-03-01T12:00:00Z"),
    citationNumber: index + 1,
    relevanceScore: 0.9,
    snippet: `The budget is approved, part ${index}`,
  }),
);

const steps = [
  {
    name: "context bridge intent",
    run: () =>
      new ContextBridgeCapability().parseIntent(
        "user-1",
        "Reply to John's email about the budget",
      ),
  },
  {
    name: "context bridge reply opening",
    run: () =>
      new ContextBridgeCapability().generateComposeData(
        bridgeIntent,
        sourceContent,
        "user-1",
      ),
  },
  {
    name: "context bridge summary",
    run: () =>
      new ContextBridgeCapability().generateSummary("user-1", sourceContent, {
        ...bridgeIntent,
        actionType: "summarize",
      }),
  },
  {
    name: "unified search intent",
    run: () =>
      new UnifiedSearchCapability().parseSearchIntent(
        "user-1",
        "What did John say about the budget?",
      ),
  },
  {
    name: "unified search ranking",
    run: () =>
      new UnifiedSearchCapability().rankResults(
        "user-1",
        results,
        searchIntent,
      ),
  },
  {
    name: "unified search answer",
    run: () =>
      new UnifiedSearchCapability().synthesizeAnswer(
        "user-1",
        "What did John say about the budget?",
        results,
        searchIntent,
      ),
  },
  {
    name: "meeting detection",
    run: () =>
      meetingDetectorCapability.execute(
        {
          messageId: "msg-1",
          messageContent: "Can we meet Friday at 3pm to go over the budget?",
          senderName: "John",
          platform: "GMAIL",
          conversationId: "conv-1",
          userId: "user-1",
        },
        buildAgentContext(),
      ),
  },
  {
    name: "commitment extraction",
    run: () =>
      extractCommitments({ userId: "user-1" }, [
        { content: "I will send the deck by Friday.", sender: "John" },
      ]),
  },
];

describe("capabilities a person calls directly and their own AI connection", () => {
  let error: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    completeMock.mockReset();
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    error = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each(steps)(
    "the $name lets the connection failure through instead of a made-up result",
    async ({ run }) => {
      const failure = new AIConnectionError("invalid_key");
      completeMock.mockRejectedValue(failure);

      await expect(run()).rejects.toBe(failure);
      expect(completeMock).toHaveBeenCalledTimes(1);
      expect(error).not.toHaveBeenCalled();
    },
  );

  it.each(steps)(
    "the $name keeps today's fallback for any other failure",
    async ({ run }) => {
      completeMock.mockRejectedValue(new Error("provider timed out"));

      await expect(run()).resolves.toBeDefined();
    },
  );
});
