import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  getAutoArchiveRules,
  createAutoArchiveRule,
  runAutoArchiveRules,
} from "../auto-archive";

// Mock Prisma
vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    autoArchiveRule: {
      findMany: vi.fn(),
      create: vi.fn(),
      deleteMany: vi.fn(),
      createMany: vi.fn(),
      update: vi.fn(),
    },
    conversation: {
      findMany: vi.fn(),
      updateMany: vi.fn(),
    },
    $transaction: vi.fn((fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        autoArchiveRule: {
          deleteMany: vi.fn(),
          createMany: vi.fn(),
        },
      }),
    ),
  },
}));

import { prisma } from "@/lib/db/prisma";

const mockPrisma = prisma as unknown as {
  autoArchiveRule: {
    findMany: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    deleteMany: ReturnType<typeof vi.fn>;
    createMany: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
  };
  conversation: {
    findMany: ReturnType<typeof vi.fn>;
    updateMany: ReturnType<typeof vi.fn>;
  };
  $transaction: ReturnType<typeof vi.fn>;
};

describe("auto-archive", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getAutoArchiveRules", () => {
    it("returns rules from database for a user", async () => {
      const mockRules = [
        {
          id: "rule-1",
          userId: "user-1",
          name: "Archive old messages",
          isEnabled: true,
          conditions: [
            { field: "age", operator: "greater_than", value: 30, unit: "days" },
          ],
          action: "archive",
          applyTo: '"all"',
          runSchedule: "daily",
          archivedCount: 10,
          lastRunAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      mockPrisma.autoArchiveRule.findMany.mockResolvedValue(mockRules as never);

      const rules = await getAutoArchiveRules("user-1");

      expect(rules).toHaveLength(1);
      expect(rules[0].name).toBe("Archive old messages");
      expect(rules[0].isEnabled).toBe(true);
      expect(mockPrisma.autoArchiveRule.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: "user-1" },
        }),
      );
    });

    it("returns empty array when user has no rules", async () => {
      mockPrisma.autoArchiveRule.findMany.mockResolvedValue([]);

      const rules = await getAutoArchiveRules("user-2");
      expect(rules).toHaveLength(0);
    });
  });

  describe("createAutoArchiveRule", () => {
    it("creates a rule with default values", () => {
      const rule = createAutoArchiveRule("Test Rule", [
        { field: "is_read", operator: "is", value: true },
      ]);

      expect(rule.name).toBe("Test Rule");
      expect(rule.isEnabled).toBe(true);
      expect(rule.action).toBe("archive");
      expect(rule.applyTo).toBe("all");
      expect(rule.runSchedule).toBe("daily");
      expect(rule.archivedCount).toBe(0);
      expect(rule.conditions).toHaveLength(1);
    });

    it("accepts custom action and channel filter", () => {
      const rule = createAutoArchiveRule(
        "Delete old Gmail",
        [{ field: "age", operator: "greater_than", value: 90, unit: "days" }],
        "delete",
        ["GMAIL"],
      );

      expect(rule.action).toBe("delete");
      expect(rule.applyTo).toEqual(["GMAIL"]);
    });
  });

  describe("runAutoArchiveRules", () => {
    it("returns zeros when no rules exist", async () => {
      mockPrisma.autoArchiveRule.findMany.mockResolvedValue([]);

      const result = await runAutoArchiveRules("user-1");

      expect(result).toEqual({ archived: 0, deleted: 0, markedRead: 0 });
    });

    it("skips disabled rules", async () => {
      mockPrisma.autoArchiveRule.findMany.mockResolvedValue([
        {
          id: "rule-1",
          userId: "user-1",
          name: "Disabled rule",
          isEnabled: false,
          conditions: [],
          action: "archive",
          applyTo: '"all"',
          runSchedule: "daily",
          archivedCount: 0,
          lastRunAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ] as never);

      const result = await runAutoArchiveRules("user-1");

      expect(result).toEqual({ archived: 0, deleted: 0, markedRead: 0 });
      expect(mockPrisma.conversation.findMany).not.toHaveBeenCalled();
    });

    it("archives matching conversations", async () => {
      mockPrisma.autoArchiveRule.findMany.mockResolvedValue([
        {
          id: "rule-1",
          userId: "user-1",
          name: "Archive old",
          isEnabled: true,
          conditions: [{ field: "is_read", operator: "is", value: true }],
          action: "archive",
          applyTo: '"all"',
          runSchedule: "daily",
          archivedCount: 0,
          lastRunAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ] as never);

      mockPrisma.conversation.findMany.mockResolvedValue([
        { id: "conv-1" },
        { id: "conv-2" },
      ] as never);

      mockPrisma.conversation.updateMany.mockResolvedValue({
        count: 2,
      } as never);
      mockPrisma.autoArchiveRule.update.mockResolvedValue({} as never);

      const result = await runAutoArchiveRules("user-1");

      expect(result.archived).toBe(2);
      expect(mockPrisma.conversation.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { isArchived: true },
        }),
      );
    });
  });
});
