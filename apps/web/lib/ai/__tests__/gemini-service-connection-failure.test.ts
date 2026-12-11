import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { completeMock } = vi.hoisted(() => ({ completeMock: vi.fn() }));

vi.mock("../provider", () => ({
  complete: completeMock,
  getActiveProvider: vi.fn(),
}));

import {
  categorizeMessage,
  detectUrgency,
  extractActionItems,
  generateSmartReplies,
  prioritizeMessages,
  summarizeConversation,
  type Message,
} from "../gemini-service";
import { AIConnectionError } from "../connection-errors";

const message: Message = {
  id: "m1",
  content: "Can you send the contract by Friday?",
  sender: "sam@example.com",
  senderName: "Sam",
  timestamp: new Date("2026-12-10T12:00:00.000Z"),
  channel: "GMAIL",
};

const requester = { userId: "user-1" };

const services = [
  {
    name: "prioritizeMessages",
    run: () => prioritizeMessages(requester, [message]),
    fallback: [
      { messageId: "m1", priority: "normal", reason: "Analysis failed" },
    ],
  },
  {
    name: "summarizeConversation",
    run: () => summarizeConversation(requester, [message]),
    fallback: {
      summary: "Unable to generate summary",
      keyPoints: [],
      actionItems: [],
      sentiment: "neutral",
      participants: ["Sam"],
    },
  },
  {
    name: "generateSmartReplies",
    run: () => generateSmartReplies(requester, [message]),
    fallback: [],
  },
  {
    name: "detectUrgency",
    run: () => detectUrgency(requester, message),
    fallback: { isUrgent: false, confidence: 0, indicators: [] },
  },
  {
    name: "extractActionItems",
    run: () => extractActionItems(requester, [message]),
    fallback: { actionItems: [] },
  },
  {
    name: "categorizeMessage",
    run: () => categorizeMessage(requester, message),
    fallback: { categories: [], tags: [] },
  },
];

describe("message AI services and a person's own AI connection", () => {
  let error: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    completeMock.mockReset();
    vi.spyOn(console, "log").mockImplementation(() => {});
    error = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each(services)(
    "$name lets the connection failure through instead of a made-up result",
    async ({ run }) => {
      const failure = new AIConnectionError("invalid_key");
      completeMock.mockRejectedValue(failure);

      await expect(run()).rejects.toBe(failure);
      expect(error).not.toHaveBeenCalled();
    },
  );

  it.each(services)(
    "$name keeps today's fallback for any other failure",
    async ({ run, fallback }) => {
      completeMock.mockRejectedValue(new Error("provider timed out"));

      await expect(run()).resolves.toEqual(fallback);
    },
  );
});
