import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  complete: vi.fn(),
  prioritizeMessages: vi.fn(),
  summarizeConversation: vi.fn(),
  extractActionItems: vi.fn(),
  generateTemplate: vi.fn(),
  suggestVariableValues: vi.fn(),
  executeUnifiedSearch: vi.fn(),
  executeContextBridge: vi.fn(),
  detectMeeting: vi.fn(),
  generateIntro: vi.fn(),
  generateRepliesFromContent: vi.fn(),
  classifyEmail: vi.fn(),
  transaction: vi.fn(),
  unprocessedEmails: vi.fn(),
}));

vi.mock("@/auth", () => ({ auth: mocks.auth }));
vi.mock("@/lib/ai/provider", () => ({ complete: mocks.complete }));
vi.mock("@/lib/ai/gemini-service", () => ({
  prioritizeMessages: mocks.prioritizeMessages,
  summarizeConversation: mocks.summarizeConversation,
  extractActionItems: mocks.extractActionItems,
}));
vi.mock("@/lib/ai/template-generator", () => ({
  generateTemplate: mocks.generateTemplate,
  suggestVariableValues: mocks.suggestVariableValues,
}));
vi.mock("@/lib/agent/capabilities/unified-search", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@/lib/agent/capabilities/unified-search")
  >()),
  executeUnifiedSearch: mocks.executeUnifiedSearch,
}));
vi.mock("@/lib/agent/capabilities/context-bridge", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@/lib/agent/capabilities/context-bridge")
  >()),
  executeContextBridge: mocks.executeContextBridge,
}));
vi.mock(
  "@/lib/agent/capabilities/meeting-detector",
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import("@/lib/agent/capabilities/meeting-detector")
    >()),
    detectMeeting: mocks.detectMeeting,
  }),
);
vi.mock("@/lib/ai/instant-intro", () => ({
  instantIntroService: { generateIntro: mocks.generateIntro },
}));
vi.mock("@/lib/ai/smart-reply", () => ({
  SmartReplyService: class {
    generateRepliesFromContent = mocks.generateRepliesFromContent;
  },
}));
vi.mock("@/lib/ai/email-classifier", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/ai/email-classifier")>()),
  classifyEmail: mocks.classifyEmail,
}));
vi.mock("@/lib/integrations/gmail/gmail-encryption", () => ({
  decryptField: async (value: string) => value,
  decryptJsonField: async (value: unknown) => value,
}));
vi.mock("@/lib/integrations/gmail/client", () => ({
  GmailClient: class {
    getMessage = async () => ({
      body: "Our spring sale ends Friday.",
      snippet: "",
    });
  },
}));
vi.mock("@/lib/labels", () => ({
  getUserLabels: async () => [],
  createLabel: async (_userId: string, label: { name: string }) => ({
    id: `label-${label.name}`,
  }),
}));
vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    userPreferences: {
      findUnique: async () => ({
        autoLabelsEnabled: true,
        autoLabelMarketing: true,
        autoLabelNews: true,
        autoLabelPitch: true,
        autoLabelSocial: true,
      }),
    },
    message: {
      findMany: async () => mocks.unprocessedEmails(),
      count: async () => mocks.unprocessedEmails().length,
    },
    $transaction: mocks.transaction,
  },
}));

import {
  AI_CONNECTION_FAILURE_MESSAGES,
  AIConnectionError,
} from "@/lib/ai/connection-errors";
import { POST as prioritize } from "../prioritize/route";
import { POST as summarize } from "../summarize/route";
import { POST as actionItems } from "../action-items/route";
import { POST as generateTemplate } from "../generate-template/route";
import { POST as suggestVariables } from "../suggest-variables/route";
import { POST as briefing } from "../briefing/route";
import { POST as dashboard } from "../dashboard/route";
import { GET as askByLink, POST as ask } from "../ask/route";
import {
  GET as contextBridgeByLink,
  POST as contextBridge,
} from "../context-bridge/route";
import { POST as detectMeeting } from "../detect-meeting/route";
import { POST as instantIntro } from "../instant-intro/route";
import { POST as smartReply } from "../smart-reply/route";
import { POST as classifyInbox } from "../classify-inbox/route";

const springSaleEmail = {
  id: "message-1",
  externalId: "gmail-1",
  from: "shop@example.com",
  metadata: { subject: "Spring sale" },
  conversationId: "conversation-1",
};

function newsletterEmail(index: number) {
  return {
    id: `message-${index}`,
    externalId: `gmail-${index}`,
    from: "news@example.com",
    metadata: { subject: `Newsletter ${index}` },
    conversationId: `conversation-${index}`,
  };
}

const messages = [
  {
    id: "m1",
    content: "Can you send the contract by Friday?",
    sender: "sam@example.com",
    timestamp: "2026-12-10T12:00:00.000Z",
    channel: "GMAIL",
  },
];

function getRequest(query: string): NextRequest {
  return new NextRequest(`http://localhost/?q=${encodeURIComponent(query)}`);
}

function postRequest(body: object): NextRequest {
  return new NextRequest("http://localhost/", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
}

const routes = [
  {
    name: "prioritize",
    handler: prioritize,
    ai: mocks.prioritizeMessages,
    body: { messages },
    otherFailure: { status: 500, body: { error: "Prioritization failed" } },
  },
  {
    name: "summarize",
    handler: summarize,
    ai: mocks.summarizeConversation,
    body: { messages },
    otherFailure: { status: 500, body: { error: "Summarization failed" } },
  },
  {
    name: "action-items",
    handler: actionItems,
    ai: mocks.extractActionItems,
    body: { messages },
    otherFailure: { status: 500, body: { error: "Extraction failed" } },
  },
  {
    name: "generate-template",
    handler: generateTemplate,
    ai: mocks.generateTemplate,
    body: { description: "Follow up after a demo", type: "email" },
    otherFailure: { status: 500, body: { error: "provider timed out" } },
  },
  {
    name: "suggest-variables",
    handler: suggestVariables,
    ai: mocks.suggestVariableValues,
    body: { variables: ["first_name"], conversationContext: [] },
    otherFailure: { status: 200, body: { suggestions: [] } },
  },
  {
    name: "briefing",
    handler: briefing,
    ai: mocks.complete,
    body: {
      messages: [
        {
          id: "m1",
          platform: "GMAIL",
          from: "Sam",
          preview: "Can you send the contract by Friday?",
          timestamp: "2026-12-10T12:00:00.000Z",
        },
      ],
    },
    otherFailure: {
      status: 500,
      body: { error: "Briefing generation failed" },
    },
  },
  {
    name: "dashboard",
    handler: dashboard,
    ai: mocks.complete,
    body: {
      query: "Group these by urgency",
      messages: [{ id: "m1", content: "Contract due Friday", priority: 80 }],
    },
    otherFailure: {
      status: 200,
      body: {
        config: expect.objectContaining({ type: "kanban" }),
      },
    },
  },
  {
    name: "ask",
    handler: ask,
    ai: mocks.executeUnifiedSearch,
    body: { query: "What did Sam say about the contract?" },
    otherFailure: { status: 500, body: { error: "Search failed" } },
  },
  {
    name: "context-bridge",
    handler: contextBridge,
    ai: mocks.executeContextBridge,
    body: { query: "Reply to Sam's email about the contract" },
    otherFailure: { status: 500, body: { error: "Context bridge failed" } },
  },
  {
    name: "detect-meeting",
    handler: detectMeeting,
    ai: mocks.detectMeeting,
    body: {
      messageId: "m1",
      messageContent: "Can we meet Friday at 3pm to go over the contract?",
      senderName: "Sam",
      platform: "GMAIL",
      conversationId: "conversation-1",
    },
    otherFailure: { status: 500, body: { error: "Detection failed" } },
  },
  {
    name: "instant-intro",
    handler: instantIntro,
    ai: mocks.generateIntro,
    body: {
      contact1: { name: "Sam", email: "sam@example.com" },
      contact2: { name: "Robin", email: "robin@example.com" },
    },
    otherFailure: { status: 500, body: { error: "Generation failed" } },
  },
  {
    name: "smart-reply",
    handler: smartReply,
    ai: mocks.generateRepliesFromContent,
    body: { messageContent: "Can you send the contract by Friday?" },
    otherFailure: { status: 500, body: { error: "Generation failed" } },
  },
  {
    name: "classify-inbox",
    handler: classifyInbox,
    ai: mocks.classifyEmail,
    body: {},
    otherFailure: {
      status: 200,
      body: expect.objectContaining({
        processed: 1,
        results: [{ subject: "Spring sale", category: null, confidence: 0 }],
      }),
    },
  },
];

describe("AI routes a person calls directly", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth.mockResolvedValue({ user: { id: "user-42", name: "Alex" } });
    mocks.transaction.mockResolvedValue(undefined);
    mocks.unprocessedEmails.mockReturnValue([springSaleEmail]);
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each(routes)(
    "$name answers any other AI failure as it does today",
    async ({ handler, ai, body, otherFailure }) => {
      ai.mockRejectedValue(new Error("provider timed out"));

      const response = await handler(postRequest(body));

      expect(ai).toHaveBeenCalled();
      expect(response.status).toBe(otherFailure.status);
      expect(await response.json()).toEqual(otherFailure.body);
    },
  );

  it.each(routes)(
    "$name tells the person their own AI connection failed, and why",
    async ({ handler, ai, body }) => {
      ai.mockRejectedValue(new AIConnectionError("invalid_key"));

      const response = await handler(postRequest(body));

      expect(response.status).toBe(422);
      expect(await response.json()).toEqual({
        error: AI_CONNECTION_FAILURE_MESSAGES.invalid_key,
        reason: "invalid_key",
        aiConnection: true,
      });
    },
  );

  const linkRoutes = [
    {
      name: "ask by link",
      handler: askByLink,
      ai: mocks.executeUnifiedSearch,
      query: "What did Sam say about the contract?",
      otherFailure: { error: "Search failed" },
    },
    {
      name: "context-bridge by link",
      handler: contextBridgeByLink,
      ai: mocks.executeContextBridge,
      query: "Reply to Sam's email about the contract",
      otherFailure: { error: "Context bridge failed" },
    },
  ];

  it.each(linkRoutes)(
    "$name answers any other AI failure as it does today",
    async ({ handler, ai, query, otherFailure }) => {
      ai.mockRejectedValue(new Error("provider timed out"));

      const response = await handler(getRequest(query));

      expect(ai).toHaveBeenCalled();
      expect(response.status).toBe(500);
      expect(await response.json()).toEqual(otherFailure);
    },
  );

  it.each(linkRoutes)(
    "$name tells the person their own AI connection failed, and why",
    async ({ handler, ai, query }) => {
      ai.mockRejectedValue(new AIConnectionError("rate_limited"));

      const response = await handler(getRequest(query));

      expect(response.status).toBe(422);
      expect(await response.json()).toEqual({
        error: AI_CONNECTION_FAILURE_MESSAGES.rate_limited,
        reason: "rate_limited",
        aiConnection: true,
      });
    },
  );

  it("classify-inbox marks nothing as processed when the person's AI connection fails", async () => {
    mocks.classifyEmail.mockRejectedValue(new AIConnectionError("unreadable"));

    const response = await classifyInbox(postRequest({}));

    expect(response.status).toBe(422);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("classify-inbox keeps what it classified before the person's AI connection failed", async () => {
    mocks.unprocessedEmails.mockReturnValue(
      Array.from({ length: 7 }, (_, index) => newsletterEmail(index + 1)),
    );
    mocks.classifyEmail.mockImplementation(
      async (_requester: unknown, email: { subject: string }) => {
        if (email.subject === "Newsletter 6") {
          throw new AIConnectionError("invalid_key");
        }
        return { category: "Marketing", confidence: 0.95 };
      },
    );
    const savedUpdates = vi.fn();
    const savedLabels = vi.fn();
    mocks.transaction.mockImplementation(
      async (
        work: (tx: {
          message: { update: typeof savedUpdates };
          conversationLabel: { createMany: typeof savedLabels };
        }) => Promise<void>,
      ) =>
        work({
          message: { update: savedUpdates },
          conversationLabel: { createMany: savedLabels },
        }),
    );

    const response = await classifyInbox(postRequest({}));

    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({
      error: AI_CONNECTION_FAILURE_MESSAGES.invalid_key,
      reason: "invalid_key",
      aiConnection: true,
    });
    expect(
      savedUpdates.mock.calls.map(([update]) => [
        update.where.id,
        update.data.aiCategory,
      ]),
    ).toEqual([
      ["message-1", "Marketing"],
      ["message-2", "Marketing"],
      ["message-3", "Marketing"],
      ["message-4", "Marketing"],
      ["message-5", "Marketing"],
    ]);
    expect(savedLabels).toHaveBeenCalledWith({
      data: [1, 2, 3, 4, 5].map((index) => ({
        conversationId: `conversation-${index}`,
        labelId: "label-Marketing",
      })),
      skipDuplicates: true,
    });
  });
});
