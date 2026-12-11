import { describe, it, expect, vi, beforeEach } from "vitest";
import type { ContactRuleType } from "@prisma/client";
import type {
  AgentCapability,
  AgentContext,
  AgentEvent,
} from "../../core/types";
import type {
  AgentContactRule,
  AgentSettingsWithRelations,
} from "@/types/agent";
import { DecisionEngine } from "../engine";
import {
  AI_CONNECTION_FAILURE_MESSAGES,
  AIConnectionError,
} from "@/lib/ai/connection-errors";

const createdAt = new Date("2026-01-01T00:00:00Z");

function makeRule(
  overrides: Pick<
    AgentContactRule,
    "ruleType" | "allowAutoReply" | "requireApproval"
  >,
): AgentContactRule {
  return {
    id: "rule-1",
    agentSettingsId: "settings-1",
    contactId: "contact-1",
    emailPattern: null,
    allowAutoCalendar: false,
    contextNotes: null,
    createdAt,
    updatedAt: createdAt,
    ...overrides,
  };
}

function makeSettings(
  contactRules: AgentContactRule[],
): AgentSettingsWithRelations {
  return {
    id: "settings-1",
    userId: "user-1",
    controlMode: "FULL_AUTO",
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
    createdAt,
    updatedAt: createdAt,
    featureSettings: [
      {
        id: "feature-1",
        agentSettingsId: "settings-1",
        action: "AUTO_REPLY",
        enabled: true,
        requiresApproval: false,
        config: null,
        createdAt,
        updatedAt: createdAt,
      },
    ],
    platformSettings: [],
    contactRules,
  };
}

function makeContext(
  contactRules: AgentContactRule[],
  contactRuleType?: ContactRuleType,
): AgentContext {
  return {
    settings: makeSettings(contactRules),
    controlMode: "FULL_AUTO",
    conversation: {
      id: "conversation-1",
      platform: "MATRIX",
      recentMessages: [],
    },
    contact: contactRuleType
      ? {
          id: "contact-1",
          name: "Sam",
          email: "sam@example.test",
          ruleType: contactRuleType,
        }
      : undefined,
    user: { id: "user-1", name: "Alex" },
    time: {
      current: createdAt,
      isWithinOperatingHours: true,
      userLocalTime: createdAt,
    },
    signals: {},
  };
}

const event: AgentEvent = {
  id: "event-1",
  type: "message",
  userId: "user-1",
  source: {
    platform: "MATRIX",
    channelId: "channel-1",
    conversationId: "conversation-1",
  },
  payload: {
    content: "Can you send me the contract before the deadline?",
    sender: { id: "@sam:example.test", name: "Sam" },
    timestamp: createdAt,
  },
};

const execute = vi.fn(async () => ({
  selectedReply: { suggestion: "Sending it now.", confidence: 0.97 },
}));

const replyCapability: AgentCapability = {
  name: "reply",
  action: "AUTO_REPLY",
  description: "Reply to the message",
  canHandle: () => true,
  execute,
  estimateConfidence: async () => 0.97,
};

function makeEngine(): DecisionEngine {
  const engine = new DecisionEngine();
  engine.registerCapability(replyCapability);
  return engine;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "log").mockImplementation(() => undefined);
});

describe("DecisionEngine stored contact rules", () => {
  it("makes no reply when the contact rule turns auto-reply off", async () => {
    const rule = makeRule({
      ruleType: "TRUSTED",
      allowAutoReply: false,
      requireApproval: false,
    });

    const decision = await makeEngine().decide(
      event,
      makeContext([rule], "TRUSTED"),
    );

    expect(decision).toBeNull();
    expect(execute).not.toHaveBeenCalled();
  });

  it("asks for approval when the contact rule requires it", async () => {
    const rule = makeRule({
      ruleType: "TRUSTED",
      allowAutoReply: true,
      requireApproval: true,
    });

    const decision = await makeEngine().decide(
      event,
      makeContext([rule], "TRUSTED"),
    );

    expect(decision?.action).toBe("AUTO_REPLY");
    expect(decision?.requiresApproval).toBe(true);
  });

  it("makes no reply to a blocked contact", async () => {
    const rule = makeRule({
      ruleType: "BLOCKED",
      allowAutoReply: false,
      requireApproval: true,
    });

    const decision = await makeEngine().decide(
      event,
      makeContext([rule], "BLOCKED"),
    );

    expect(decision).toBeNull();
    expect(execute).not.toHaveBeenCalled();
  });

  it("makes no reply to a blocked contact whose rule allows replies with approval", async () => {
    const rule = makeRule({
      ruleType: "BLOCKED",
      allowAutoReply: true,
      requireApproval: true,
    });

    const decision = await makeEngine().decide(
      event,
      makeContext([rule], "BLOCKED"),
    );

    expect(decision).toBeNull();
    expect(execute).not.toHaveBeenCalled();
  });

  it("replies without approval when the contact rule allows it", async () => {
    const rule = makeRule({
      ruleType: "TRUSTED",
      allowAutoReply: true,
      requireApproval: false,
    });

    const decision = await makeEngine().decide(
      event,
      makeContext([rule], "TRUSTED"),
    );

    expect(decision?.action).toBe("AUTO_REPLY");
    expect(decision?.requiresApproval).toBe(false);
    expect(decision?.proposedContent).toBe("Sending it now.");
  });

  it("replies without approval to a sender with no contact", async () => {
    const decision = await makeEngine().decide(event, makeContext([]));

    expect(decision?.action).toBe("AUTO_REPLY");
    expect(decision?.requiresApproval).toBe(false);
    expect(decision?.proposedContent).toBe("Sending it now.");
  });
});

describe("DecisionEngine when the person's own AI connection fails", () => {
  it("decides as it does when drafting the reply fails for any other reason, and logs the reason once", async () => {
    const rule = makeRule({
      ruleType: "TRUSTED",
      allowAutoReply: true,
      requireApproval: false,
    });
    const errorLog = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    execute.mockRejectedValueOnce(new Error("provider timed out"));
    const asToday = await makeEngine().decide(
      event,
      makeContext([rule], "TRUSTED"),
    );
    errorLog.mockClear();
    warn.mockClear();

    execute.mockRejectedValueOnce(new AIConnectionError("invalid_key"));
    const withConnectionFailure = await makeEngine().decide(
      event,
      makeContext([rule], "TRUSTED"),
    );

    expect(asToday?.proposedContent).toBeUndefined();
    expect(withConnectionFailure).toEqual(asToday);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain("user-1");
    expect(String(warn.mock.calls[0]?.[0])).toContain("invalid_key");
    expect(JSON.stringify(warn.mock.calls)).not.toContain(
      AI_CONNECTION_FAILURE_MESSAGES.invalid_key,
    );
    expect(errorLog).not.toHaveBeenCalled();
    errorLog.mockRestore();
    warn.mockRestore();
  });
});
