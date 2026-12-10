import { describe, it, expect } from "vitest";
import { PAGE_SEO } from "../config";

describe("pricing page SEO", () => {
  it("describes the free open source and setup offers, not subscription plans", () => {
    const text = `${PAGE_SEO.pricing.title} ${PAGE_SEO.pricing.description}`;
    expect(text).toMatch(/open source/i);
    for (const removed of ["Free tier", "Pro:", "Launching Q1 2026"]) {
      expect(text).not.toContain(removed);
    }
  });
});
