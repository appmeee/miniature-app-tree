import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  classifyWithCustomLabels,
  buildCustomLabelPrompt,
  type CustomLabel,
} from "../custom-classifier";

// Mock the AI provider
vi.mock("../provider", () => ({
  complete: vi.fn(),
}));

// Mock security module
vi.mock("../security", () => ({
  scanContent: vi.fn(() => ({
    riskScore: 0,
    warnings: [],
    threats: [],
    sanitizedContent: null,
  })),
  validateOutput: vi.fn((text: string) => ({
    isValid: true,
    sanitizedOutput: text,
    violations: [],
  })),
}));

import { complete } from "../provider";

const mockComplete = vi.mocked(complete);

describe("custom-classifier", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const owner = { userId: "user-1" };

  const sampleLabels: CustomLabel[] = [
    {
      name: "Invoices",
      prompt: "Emails containing invoices, bills, or payment requests",
      color: "#ff6b6b",
    },
    {
      name: "Travel",
      prompt: "Flight confirmations, hotel bookings, travel itineraries",
      color: "#4ecdc4",
    },
  ];

  describe("buildCustomLabelPrompt", () => {
    it("includes all custom label names and prompts", () => {
      const result = buildCustomLabelPrompt(sampleLabels);

      expect(result).toContain("Invoices");
      expect(result).toContain(
        "Emails containing invoices, bills, or payment requests",
      );
      expect(result).toContain("Travel");
      expect(result).toContain(
        "Flight confirmations, hotel bookings, travel itineraries",
      );
    });

    it("requests JSON response format", () => {
      const result = buildCustomLabelPrompt(sampleLabels);
      expect(result).toContain("JSON");
    });
  });

  describe("classifyWithCustomLabels", () => {
    it("returns matching labels when AI classifies email", async () => {
      mockComplete.mockResolvedValue(
        JSON.stringify({ labels: [{ name: "Invoices", confidence: 0.9 }] }),
      );

      const result = await classifyWithCustomLabels(
        owner,
        {
          subject: "Invoice #1234",
          body: "Please pay $500",
          sender: "billing@vendor.com",
        },
        sampleLabels,
      );

      expect(result).toHaveLength(1);
      expect(result[0].name).toBe("Invoices");
      expect(result[0].confidence).toBeGreaterThanOrEqual(0.6);
      expect(mockComplete).toHaveBeenCalledWith(
        owner,
        expect.stringContaining("Invoice #1234"),
        expect.objectContaining({ jsonMode: true }),
      );
    });

    it("returns empty array when no labels match", async () => {
      mockComplete.mockResolvedValue(JSON.stringify({ labels: [] }));

      const result = await classifyWithCustomLabels(
        owner,
        {
          subject: "Hello",
          body: "Just saying hi",
          sender: "friend@example.com",
        },
        sampleLabels,
      );

      expect(result).toHaveLength(0);
    });

    it("filters out low-confidence matches", async () => {
      mockComplete.mockResolvedValue(
        JSON.stringify({ labels: [{ name: "Invoices", confidence: 0.3 }] }),
      );

      const result = await classifyWithCustomLabels(
        owner,
        {
          subject: "Maybe invoice?",
          body: "Not sure",
          sender: "someone@example.com",
        },
        sampleLabels,
      );

      expect(result).toHaveLength(0);
    });

    it("returns multiple matching labels", async () => {
      mockComplete.mockResolvedValue(
        JSON.stringify({
          labels: [
            { name: "Invoices", confidence: 0.85 },
            { name: "Travel", confidence: 0.7 },
          ],
        }),
      );

      const result = await classifyWithCustomLabels(
        owner,
        {
          subject: "Travel expense invoice",
          body: "Hotel bill attached",
          sender: "travel@company.com",
        },
        sampleLabels,
      );

      expect(result).toHaveLength(2);
    });

    it("returns empty array when custom labels list is empty", async () => {
      const result = await classifyWithCustomLabels(
        owner,
        { subject: "Test", body: "Test body", sender: "test@example.com" },
        [],
      );

      expect(result).toHaveLength(0);
      expect(mockComplete).not.toHaveBeenCalled();
    });

    it("ignores labels not in the custom labels list", async () => {
      mockComplete.mockResolvedValue(
        JSON.stringify({ labels: [{ name: "Hacked", confidence: 0.99 }] }),
      );

      const result = await classifyWithCustomLabels(
        owner,
        { subject: "Test", body: "Test", sender: "test@example.com" },
        sampleLabels,
      );

      expect(result).toHaveLength(0);
    });

    it("handles AI provider failure gracefully", async () => {
      mockComplete.mockRejectedValue(new Error("API timeout"));

      const result = await classifyWithCustomLabels(
        owner,
        { subject: "Test", body: "Test", sender: "test@example.com" },
        sampleLabels,
      );

      expect(result).toHaveLength(0);
    });
  });
});
