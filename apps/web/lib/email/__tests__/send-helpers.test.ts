import { describe, it, expect, vi, beforeEach } from "vitest";
import { applyAutoBccRules, mergeWithAutoBcc } from "../send-helpers";

// Mock the auto-bcc module's evaluateRules
vi.mock("../auto-bcc", () => ({
  evaluateRules: vi.fn(),
}));

import { evaluateRules } from "../auto-bcc";

const mockEvaluateRules = vi.mocked(evaluateRules);

describe("send-helpers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("mergeWithAutoBcc", () => {
    it("returns user BCC when no rule BCCs exist", () => {
      const result = mergeWithAutoBcc(["user@crm.com"], []);
      expect(result).toEqual(["user@crm.com"]);
    });

    it("returns rule BCCs when no user BCC exists", () => {
      const result = mergeWithAutoBcc([], ["crm@salesforce.com"]);
      expect(result).toEqual(["crm@salesforce.com"]);
    });

    it("merges user and rule BCCs without duplicates", () => {
      const result = mergeWithAutoBcc(
        ["crm@salesforce.com", "boss@company.com"],
        ["crm@salesforce.com", "compliance@company.com"],
      );
      expect(result).toEqual(
        expect.arrayContaining([
          "crm@salesforce.com",
          "boss@company.com",
          "compliance@company.com",
        ]),
      );
      expect(result).toHaveLength(3);
    });

    it("deduplicates case-insensitively", () => {
      const result = mergeWithAutoBcc(
        ["CRM@Salesforce.com"],
        ["crm@salesforce.com"],
      );
      expect(result).toHaveLength(1);
    });

    it("returns empty array when both inputs are empty", () => {
      const result = mergeWithAutoBcc([], []);
      expect(result).toEqual([]);
    });
  });

  describe("applyAutoBccRules", () => {
    it("calls evaluateRules with userId and email context", async () => {
      mockEvaluateRules.mockResolvedValue([]);

      await applyAutoBccRules("user-123", {
        to: ["alice@example.com"],
        cc: ["bob@example.com"],
        subject: "Hello",
        from: "me@company.com",
      });

      expect(mockEvaluateRules).toHaveBeenCalledWith("user-123", {
        to: ["alice@example.com"],
        cc: ["bob@example.com"],
        subject: "Hello",
        from: "me@company.com",
      });
    });

    it("merges rule BCCs with user-provided BCCs", async () => {
      mockEvaluateRules.mockResolvedValue(["crm@salesforce.com"]);

      const result = await applyAutoBccRules(
        "user-123",
        {
          to: ["alice@example.com"],
          subject: "Deal update",
        },
        ["boss@company.com"],
      );

      expect(result).toEqual(
        expect.arrayContaining(["crm@salesforce.com", "boss@company.com"]),
      );
      expect(result).toHaveLength(2);
    });

    it("returns only user BCCs when evaluateRules returns empty", async () => {
      mockEvaluateRules.mockResolvedValue([]);

      const result = await applyAutoBccRules(
        "user-123",
        { to: ["alice@example.com"] },
        ["boss@company.com"],
      );

      expect(result).toEqual(["boss@company.com"]);
    });

    it("returns only rule BCCs when no user BCCs provided", async () => {
      mockEvaluateRules.mockResolvedValue(["crm@salesforce.com"]);

      const result = await applyAutoBccRules("user-123", {
        to: ["alice@example.com"],
      });

      expect(result).toEqual(["crm@salesforce.com"]);
    });

    it("returns empty array when no rules match and no user BCCs", async () => {
      mockEvaluateRules.mockResolvedValue([]);

      const result = await applyAutoBccRules("user-123", {
        to: ["alice@example.com"],
      });

      expect(result).toEqual([]);
    });

    it("does not throw when evaluateRules fails, returns user BCCs only", async () => {
      mockEvaluateRules.mockRejectedValue(new Error("DB connection failed"));

      const result = await applyAutoBccRules(
        "user-123",
        { to: ["alice@example.com"] },
        ["boss@company.com"],
      );

      expect(result).toEqual(["boss@company.com"]);
    });
  });
});
