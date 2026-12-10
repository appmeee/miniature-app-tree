import { describe, expect, it, vi } from "vitest";
import { metadata } from "../layout";

vi.mock("next/font/google", () => ({
  Inter_Tight: () => ({ variable: "font-inter-tight", className: "font-inter-tight" }),
}));

vi.mock("next/font/local", () => ({
  default: () => ({ variable: "font-geist-mono", className: "font-geist-mono" }),
}));

describe("root layout metadata", () => {
  it("links the Apple touch icon to the PNG and keeps the SVG favicon", () => {
    expect(metadata.icons).toMatchObject({
      icon: "/icon.svg",
      apple: "/apple-icon.png",
    });
  });
});
