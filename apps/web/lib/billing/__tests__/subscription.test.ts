import { describe, it, expect, vi, beforeEach } from "vitest";

const mockUserFindUnique = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    user: { findUnique: mockUserFindUnique },
  },
}));

import { PLANS, isUnlimited, type PlanLimits } from "../plans";
import {
  getUserLimits,
  canAddIntegrationAccount,
  canAddAnyIntegration,
} from "../subscription";

const integrations: Array<keyof PlanLimits["accountsPerIntegration"]> = [
  "discord",
  "slack",
  "gmail",
  "outlook",
  "teams",
  "googlemessages",
  "googlevoice",
  "linkedin",
  "whatsapp",
  "imessage",
  "signal",
  "matrix",
  "googlecalendar",
  "calcom",
];

beforeEach(() => {
  vi.clearAllMocks();
});

describe("plan table", () => {
  it("holds a single definition", () => {
    expect(Object.keys(PLANS)).toEqual(["free"]);
  });

  it("turns every feature flag on", () => {
    const { limits } = PLANS.free;
    const flags = [
      ...Object.values(limits),
      ...Object.values(limits.desktop),
    ].filter((value): value is boolean => typeof value === "boolean");

    expect(flags.length).toBeGreaterThan(0);
    expect(flags.every(Boolean)).toBe(true);
  });

  it("leaves every count and quota unlimited", () => {
    const { limits } = PLANS.free;
    const counts = {
      aiAnalysesPerHour: limits.aiAnalysesPerHour,
      aiAnalysesPerDay: limits.aiAnalysesPerDay,
      emailAiAnalysesPerHour: limits.emailAiAnalysesPerHour,
      emailAiAnalysesPerDay: limits.emailAiAnalysesPerDay,
      messageAiAnalysesPerHour: limits.messageAiAnalysesPerHour,
      messageAiAnalysesPerDay: limits.messageAiAnalysesPerDay,
      discordGuildsAllowed: limits.discordGuildsAllowed,
      slackWorkspacesAllowed: limits.slackWorkspacesAllowed,
      totalIntegrationsAllowed: limits.totalIntegrationsAllowed,
      smartRepliesPerDay: limits.smartRepliesPerDay,
      messageHistoryDays: limits.messageHistoryDays,
      teamMembersAllowed: limits.teamMembersAllowed,
      messageTemplates: limits.desktop.messageTemplates,
      ...limits.accountsPerIntegration,
    };

    for (const [name, value] of Object.entries(counts)) {
      expect({ name, unlimited: isUnlimited(value) }).toEqual({
        name,
        unlimited: true,
      });
    }
  });

  it("keeps the shortest re-analysis wait any old plan had", () => {
    expect(PLANS.free.limits.conversationThrottleMinutes).toBe(1);
  });

  it("keeps the widest sync windows any old plan had", () => {
    const { limits } = PLANS.free;

    expect({
      discordSyncDays: limits.discordSyncDays,
      discordMessagesPerChannel: limits.discordMessagesPerChannel,
      slackSyncDays: limits.slackSyncDays,
      slackMessagesPerChannel: limits.slackMessagesPerChannel,
    }).toEqual({
      discordSyncDays: 365,
      discordMessagesPerChannel: 1000,
      slackSyncDays: 365,
      slackMessagesPerChannel: 1000,
    });
  });
});

describe("getUserLimits", () => {
  it.each(["free", "pro", "ENTERPRISE", "legacy-tier", null])(
    "returns the one definition whatever plan is stored (%s)",
    async (storedPlanId) => {
      mockUserFindUnique.mockResolvedValue({ planId: storedPlanId });

      const limits = await getUserLimits();

      expect(limits).toEqual(PLANS.free.limits);
      expect(mockUserFindUnique).not.toHaveBeenCalled();
    },
  );
});

describe("canAddIntegrationAccount", () => {
  it.each(integrations)(
    "allows another %s account when several are connected",
    async (integration) => {
      const result = await canAddIntegrationAccount(integration, 5);

      expect(result).toEqual({ allowed: true, currentCount: 5, limit: -1 });
    },
  );

  it("allows a first Teams connection", async () => {
    const result = await canAddIntegrationAccount("teams", 0);

    expect(result.allowed).toBe(true);
  });
});

describe("canAddAnyIntegration", () => {
  it("allows connecting more integrations past the old total of three", async () => {
    const result = await canAddAnyIntegration(12);

    expect(result).toEqual({ allowed: true, currentCount: 12, limit: -1 });
  });
});
