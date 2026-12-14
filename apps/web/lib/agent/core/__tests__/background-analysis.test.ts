import { describe, it, expect, vi, beforeEach } from "vitest";
import type { AgentContext, AgentEvent } from "../types";
import type { AgentSettingsWithRelations } from "@/types/agent";

const mockPrioritize = vi.hoisted(() => vi.fn());
const mockCategorize = vi.hoisted(() => vi.fn());
const mockUserFindUnique = vi.hoisted(() => vi.fn());
const mockUsageCount = vi.hoisted(() => vi.fn());
const mockUsageCreate = vi.hoisted(() => vi.fn());
const mockTransaction = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    user: { findUnique: mockUserFindUnique },
    aiUsageRecord: { count: mockUsageCount, create: mockUsageCreate },
    $transaction: mockTransaction,
  },
}));

vi.mock("@/lib/agent/capabilities/prioritize", () => ({
  prioritizeCapability: { execute: mockPrioritize },
}));

vi.mock("@/lib/ai/gemini-service", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/ai/gemini-service")>()),
  categorizeMessage: mockCategorize,
}));

vi.mock("@/lib/agent/capabilities/registry", () => ({
  capabilityRegistry: { getAll: () => [] },
}));

vi.mock("@/lib/agent/decision/engine", () => ({
  decisionEngine: { registerCapability: vi.fn() },
}));

vi.mock("@/lib/agent/action/executor", () => ({
  actionExecutor: { registerAdapter: vi.fn() },
}));

vi.mock("@/lib/agent/adapters/matrix-adapter", () => ({
  matrixAdapter: {},
}));

vi.mock("@/lib/agent/context/manager", () => ({ contextManager: {} }));
vi.mock("@/lib/agent/action/confirmation", () => ({
  queueForApproval: vi.fn(),
  approveAction: vi.fn(),
  expirePendingActions: vi.fn(),
}));
vi.mock("@/lib/agent/safety/guard", () => ({ safetyGuard: {} }));
vi.mock("@/lib/monitoring/audit-logger", () => ({ auditLogger: {} }));
vi.mock("@/lib/api/webhook-dispatcher", () => ({ dispatchWebhook: vi.fn() }));

import { AgentOrchestrator } from "../orchestrator";
import {
  AI_CONNECTION_FAILURE_MESSAGES,
  AIConnectionError,
} from "@/lib/ai/connection-errors";

const sixtyDaysAgo = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);

const settings: AgentSettingsWithRelations = {
  id: "settings-1",
  userId: "user-1",
  controlMode: "MANUAL",
  minConfidenceThreshold: 0.85,
  autoApprovalThreshold: 0.95,
  maxActionsPerHour: 20,
  maxActionsPerDay: 100,
  isPaused: false,
  pausedAt: null,
  pauseReason: null,
  operatingStartHour: null,
  operatingEndHour: null,
  operatingTimezone: null,
  operatingDays: [],
  matrixDeviceId: null,
  createdAt: sixtyDaysAgo,
  updatedAt: sixtyDaysAgo,
  featureSettings: [
    {
      id: "feature-1",
      agentSettingsId: "settings-1",
      action: "AUTO_PRIORITIZE",
      enabled: true,
      requiresApproval: false,
      config: null,
      createdAt: sixtyDaysAgo,
      updatedAt: sixtyDaysAgo,
    },
  ],
  platformSettings: [],
  contactRules: [],
};

function makeEvent(conversationId: string): AgentEvent {
  return {
    id: `event-${conversationId}`,
    type: "message",
    source: { platform: "DISCORD", channelId: "channel-1", conversationId },
    payload: {
      content: "Can you send me the contract before the deadline?",
      sender: { id: "contact-1", name: "Sam" },
      timestamp: sixtyDaysAgo,
    },
    userId: "user-1",
  };
}

function makeContext(conversationId: string): AgentContext {
  return {
    settings,
    controlMode: "MANUAL",
    conversation: {
      id: conversationId,
      platform: "DISCORD",
      recentMessages: [],
    },
    user: { id: "user-1", name: "Alex" },
    time: {
      current: new Date(),
      isWithinOperatingHours: true,
      userLocalTime: new Date(),
    },
    signals: {},
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mockUserFindUnique.mockResolvedValue({ planId: "free" });
  mockUsageCreate.mockResolvedValue({});
  mockTransaction.mockResolvedValue(undefined);
  mockPrioritize.mockResolvedValue({ priority: "HIGH", reasoning: "deadline" });
  mockCategorize.mockResolvedValue({ categories: ["work"], tags: [] });
});

describe("AgentOrchestrator background analysis", () => {
  it("analyses a message past the old daily AI cap", async () => {
    mockUsageCount.mockResolvedValue(500);
    const orchestrator = new AgentOrchestrator();

    await orchestrator.runBackgroundAnalysis(
      makeEvent("conversation-cap"),
      makeContext("conversation-cap"),
      settings,
    );

    expect(mockPrioritize).toHaveBeenCalledTimes(1);
    expect(mockUsageCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: "user-1",
        category: "messaging",
        operation: "prioritize",
      }),
    });
  });

  it("categorizes the message with the AI connection of the person it belongs to", async () => {
    mockUsageCount.mockResolvedValue(0);
    const orchestrator = new AgentOrchestrator();

    await orchestrator.runBackgroundAnalysis(
      makeEvent("conversation-owner"),
      makeContext("conversation-owner"),
      settings,
    );

    expect(mockCategorize).toHaveBeenCalledWith(
      { userId: "user-1" },
      expect.objectContaining({
        content: "Can you send me the contract before the deadline?",
      }),
    );
  });

  it("waits a minute before analysing the same conversation again", async () => {
    mockUsageCount.mockResolvedValue(0);
    vi.useFakeTimers({ toFake: ["Date"] });
    const orchestrator = new AgentOrchestrator();
    const analyse = () =>
      orchestrator.runBackgroundAnalysis(
        makeEvent("conversation-follow-up"),
        makeContext("conversation-follow-up"),
        settings,
      );

    try {
      await analyse();
      vi.advanceTimersByTime(30 * 1000);
      await analyse();
      expect(mockPrioritize).toHaveBeenCalledTimes(1);

      vi.advanceTimersByTime(31 * 1000);
      await analyse();
      expect(mockPrioritize).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps analysing past the old hourly cap", async () => {
    mockUsageCount.mockResolvedValue(0);
    const orchestrator = new AgentOrchestrator();

    for (let index = 0; index < 12; index++) {
      const conversationId = `conversation-hourly-${index}`;
      await orchestrator.runBackgroundAnalysis(
        makeEvent(conversationId),
        makeContext(conversationId),
        settings,
      );
    }

    expect(mockPrioritize).toHaveBeenCalledTimes(12);
  });
});

describe("background analysis when the person's own AI connection fails", () => {
  const storedAnalysis = vi.fn();
  const updatedMessage = vi.fn();

  beforeEach(() => {
    mockUsageCount.mockResolvedValue(0);
    mockTransaction.mockImplementation(
      async (write: (tx: unknown) => Promise<void>) =>
        write({
          message: { update: updatedMessage },
          conversation: {
            findUnique: async () => ({ metadata: {} }),
            update: storedAnalysis,
          },
        }),
    );
  });

  async function analyse(conversationId: string) {
    storedAnalysis.mockClear();
    updatedMessage.mockClear();
    mockUsageCreate.mockClear();
    const event = makeEvent(conversationId);
    event.payload.messageId = `message-${conversationId}`;

    await new AgentOrchestrator().runBackgroundAnalysis(
      event,
      makeContext(conversationId),
      settings,
    );

    const [storedCall] = storedAnalysis.mock.calls;
    const [messageCall] = updatedMessage.mock.calls;
    if (!storedCall || !messageCall) {
      throw new Error("the background analysis stored nothing");
    }
    const { analyzedAt, ...analysis } =
      storedCall[0].data.metadata.agentAnalysis;
    const { aiProcessedAt, ...messageUpdate } = messageCall[0].data;
    return {
      analysis,
      messageUpdate,
      stampedAt: [typeof analyzedAt, aiProcessedAt instanceof Date],
      usage: mockUsageCreate.mock.calls.map(([call]) => call.data.operation),
    };
  }

  it("stores what a failed categorization stores today, and logs the reason once", async () => {
    mockCategorize.mockResolvedValue({ categories: [], tags: [] });
    const asToday = await analyse("conversation-generic-failure");

    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    mockCategorize.mockRejectedValue(new AIConnectionError("invalid_key"));
    const withConnectionFailure = await analyse(
      "conversation-connection-failure",
    );

    expect(withConnectionFailure).toEqual(asToday);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain("user-1");
    expect(String(warn.mock.calls[0]?.[0])).toContain("invalid_key");
    expect(JSON.stringify(warn.mock.calls)).not.toContain(
      AI_CONNECTION_FAILURE_MESSAGES.invalid_key,
    );
    expect(error).not.toHaveBeenCalled();
    warn.mockRestore();
    error.mockRestore();
  });
});
