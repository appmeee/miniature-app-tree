import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { completeMock } = vi.hoisted(() => ({ completeMock: vi.fn() }));

vi.mock("@/lib/ai/provider", () => ({ complete: completeMock }));
vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    message: {
      findUnique: async () => ({
        id: "message-1",
        userId: "user-1",
        conversationId: "conversation-1",
        content: "Can you send the contract by Friday?",
        from: "sam@example.com",
        metadata: {},
        conversation: { id: "conversation-1", channel: { type: "SLACK" } },
      }),
      findMany: async () => [],
    },
    conversation: { findMany: async () => [] },
  },
}));

import { SmartReplyService } from "../smart-reply";
import { instantIntroService } from "../instant-intro";
import { generateTemplate, suggestVariableValues } from "../template-generator";
import { respondCapability } from "@/lib/agent/capabilities/respond";
import { buildAgentContext } from "@/lib/agent/capabilities/__tests__/ai-provider-env";
import { AIConnectionError } from "../connection-errors";

const requester = { userId: "user-1" };

const sam = { id: "inline-1", name: "Sam", email: "sam@example.com" };
const robin = { id: "inline-2", name: "Robin", email: "robin@example.com" };

const services = [
  {
    name: "smart replies from content",
    run: () =>
      new SmartReplyService().generateRepliesFromContent(
        requester,
        "Can you send the contract by Friday?",
        "Sam",
        [],
      ),
  },
  {
    name: "smart replies for a stored message",
    run: () =>
      new SmartReplyService().generateReplies("message-1", "user-1", {
        includeContext: false,
      }),
  },
  {
    name: "the agent's reply drafting",
    run: () =>
      respondCapability.execute(
        {
          event: {
            id: "event-1",
            type: "message",
            source: {
              platform: "SLACK",
              channelId: "channel-1",
              conversationId: "conversation-1",
            },
            payload: {
              content: "Can you send the contract by Friday?",
              sender: { id: "sam", name: "Sam" },
              timestamp: new Date("2026-12-10T12:00:00.000Z"),
            },
            userId: "user-1",
          },
        },
        buildAgentContext(),
      ),
  },
  {
    name: "introductions",
    run: () =>
      instantIntroService.generateIntro("user-1", sam, robin, {
        includeConversationContext: false,
      }),
  },
  {
    name: "template drafting",
    run: () =>
      generateTemplate(requester, {
        description: "Follow up after a demo",
        type: "email",
      }),
  },
  {
    name: "template variable suggestions",
    run: () =>
      suggestVariableValues(requester, {
        variables: ["first_name"],
        conversationContext: ["Hi, I'm Sam from Example Co."],
      }),
  },
];

describe("AI services that already hand failures to their caller", () => {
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

  it.each(services)(
    "$name hands a person's AI connection failure on quietly",
    async ({ run }) => {
      const failure = new AIConnectionError("invalid_key");
      completeMock.mockRejectedValue(failure);

      await expect(run()).rejects.toBe(failure);
      expect(completeMock).toHaveBeenCalledTimes(1);
      expect(error).not.toHaveBeenCalled();
    },
  );
});
