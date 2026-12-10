import { describe, it, expect, vi, beforeEach } from "vitest";

const mockUserFindUnique = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    user: { findUnique: mockUserFindUnique },
  },
}));

import {
  FULL_ACCESS_LIMITS,
  PLANS,
  isUnlimited,
  type PlanLimits,
} from "../plans";
import {
  getUserLimits,
  canAddIntegrationAccount,
  canAddAnyIntegration,
  canUserPerformAction,
  hasFeatureAccess,
  getCategoryLimits,
  isCategoryFeatureEnabled,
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

const features: Array<Parameters<typeof hasFeatureAccess>[1]> = [
  "autoReply",
  "summarization",
  "webhooks",
  "apiAccess",
  "customRules",
];

const categories: Array<Parameters<typeof getCategoryLimits>[1]> = [
  "email",
  "messaging",
];

beforeEach(() => {
  vi.clearAllMocks();
  mockUserFindUnique.mockResolvedValue({ planId: "free" });
});

describe("FULL_ACCESS_LIMITS", () => {
  it("turns every feature flag on", () => {
    const flags = [
      ...Object.values(FULL_ACCESS_LIMITS),
      ...Object.values(FULL_ACCESS_LIMITS.desktop),
    ].filter((value): value is boolean => typeof value === "boolean");

    expect(flags.length).toBeGreaterThan(0);
    expect(flags.every(Boolean)).toBe(true);
  });

  it("leaves every count and quota unlimited", () => {
    const limits = FULL_ACCESS_LIMITS;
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
    expect(FULL_ACCESS_LIMITS.conversationThrottleMinutes).toBe(1);
  });

  it("keeps the widest sync windows any old plan had", () => {
    expect({
      discordSyncDays: FULL_ACCESS_LIMITS.discordSyncDays,
      discordMessagesPerChannel: FULL_ACCESS_LIMITS.discordMessagesPerChannel,
      slackSyncDays: FULL_ACCESS_LIMITS.slackSyncDays,
      slackMessagesPerChannel: FULL_ACCESS_LIMITS.slackMessagesPerChannel,
    }).toEqual({
      discordSyncDays: 365,
      discordMessagesPerChannel: 1000,
      slackSyncDays: 365,
      slackMessagesPerChannel: 1000,
    });
  });

  it("leaves the four stored plan definitions in place", () => {
    expect(Object.keys(PLANS)).toEqual([
      "free",
      "pro",
      "business",
      "enterprise",
    ]);
    expect(PLANS.free.limits.discordGuildsAllowed).toBe(3);
  });
});

describe("getUserLimits", () => {
  it.each(["free", "pro", "ENTERPRISE", "legacy-tier", null])(
    "gives full access whatever plan is stored (%s)",
    async (storedPlanId) => {
      mockUserFindUnique.mockResolvedValue({ planId: storedPlanId });

      const limits = await getUserLimits(`user-${String(storedPlanId)}`);

      expect(limits).toEqual(FULL_ACCESS_LIMITS);
    },
  );
});

describe("canAddIntegrationAccount", () => {
  it.each(integrations)(
    "allows another %s account on a free plan",
    async (integration) => {
      const result = await canAddIntegrationAccount("user-1", integration, 5);

      expect(result).toEqual({ allowed: true, currentCount: 5, limit: -1 });
    },
  );

  it("allows a first Teams connection on a free plan", async () => {
    const result = await canAddIntegrationAccount("user-1", "teams", 0);

    expect(result.allowed).toBe(true);
  });
});

describe("canAddAnyIntegration", () => {
  it("allows connecting past the old total of three", async () => {
    const result = await canAddAnyIntegration("user-1", 12);

    expect(result).toEqual({ allowed: true, currentCount: 12, limit: -1 });
  });
});

describe("feature checks", () => {
  it.each(features)("grants %s on a free plan", async (feature) => {
    await expect(hasFeatureAccess("user-1", feature)).resolves.toBe(true);
  });

  it("allows a boolean feature through canUserPerformAction", async () => {
    await expect(
      canUserPerformAction("user-1", "webhooksEnabled"),
    ).resolves.toEqual({ allowed: true, limit: 1, reason: undefined });
  });

  it.each(categories)(
    "gives %s unlimited AI with every option on",
    async (category) => {
      await expect(getCategoryLimits("user-1", category)).resolves.toEqual({
        hourlyLimit: -1,
        dailyLimit: -1,
        prioritizationEnabled: true,
        summarizationEnabled: true,
      });
      await expect(
        isCategoryFeatureEnabled("user-1", category, "summarization"),
      ).resolves.toBe(true);
    },
  );
});
