import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AgentEvent } from "@/lib/agent/core/types";
import type { AgentSettingsWithRelations } from "@/types/agent";

const { completeMock } = vi.hoisted(() => ({ completeMock: vi.fn() }));

vi.mock("@/lib/ai/provider", () => ({ complete: completeMock }));
vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    message: {
      findMany: async () => [],
      count: async () => 0,
      findFirst: async () => null,
    },
    conversation: { findUnique: async () => null },
    contact: { findFirst: async () => null },
    user: { findUnique: async () => ({ id: "user-1", name: "Alex" }) },
  },
}));
vi.mock("../cross-platform", () => ({
  buildCrossPlatformContext: async () => undefined,
}));

import { ContextManager } from "../manager";
import {
  AI_CONNECTION_FAILURE_MESSAGES,
  AIConnectionError,
} from "@/lib/ai/connection-errors";
import { inBackgroundRun } from "@/lib/ai/connection-failure-log";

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
  createdAt: new Date("2026-12-01T00:00:00.000Z"),
  updatedAt: new Date("2026-12-01T00:00:00.000Z"),
  featureSettings: [],
  platformSettings: [],
  contactRules: [],
};

function makeEvent(conversationId: string): AgentEvent {
  return {
    id: `event-${conversationId}`,
    type: "message",
    source: { platform: "DISCORD", channelId: "channel-1", conversationId },
    payload: {
      content: "Is the contract ready? The deadline is urgent.",
      sender: { id: "contact-1", name: "Sam" },
      timestamp: new Date("2026-12-10T12:00:00.000Z"),
    },
    userId: "user-1",
  };
}

async function signalsFor(conversationId: string) {
  const context = await inBackgroundRun(() =>
    new ContextManager().buildContext(makeEvent(conversationId), settings),
  );
  return context.signals;
}

describe("message signals when the person's own AI connection fails", () => {
  let warn: ReturnType<typeof vi.spyOn>;
  let error: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    completeMock.mockReset();
    vi.spyOn(console, "log").mockImplementation(() => {});
    warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    error = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("gives the signals any other AI failure gives, and logs the reason once", async () => {
    completeMock.mockRejectedValue(new Error("provider timed out"));
    const asToday = await signalsFor("conversation-generic-failure");
    expect(asToday).toEqual({
      urgencyScore: 1,
      urgencyIndicators: [],
      categories: [],
      tags: [],
    });
    warn.mockClear();
    error.mockClear();

    completeMock.mockRejectedValue(new AIConnectionError("invalid_key"));
    const withConnectionFailure = await signalsFor(
      "conversation-connection-failure",
    );

    expect(withConnectionFailure).toEqual(asToday);
    expect(completeMock).toHaveBeenCalledTimes(4);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain("user-1");
    expect(String(warn.mock.calls[0]?.[0])).toContain("invalid_key");
    expect(JSON.stringify(warn.mock.calls)).not.toContain(
      AI_CONNECTION_FAILURE_MESSAGES.invalid_key,
    );
    expect(error).not.toHaveBeenCalled();
  });
});
