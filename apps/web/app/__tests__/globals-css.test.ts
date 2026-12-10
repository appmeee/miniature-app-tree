import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const css = readFileSync(join(__dirname, "..", "globals.css"), "utf8");

describe("globals.css", () => {
  it("paints html and body from the background token", () => {
    expect(css).toMatch(/html\s*,\s*body\s*\{\s*background-color:\s*hsl\(var\(--background\)\);\s*\}/);
  });

  it("does not pin the page background to a fixed colour", () => {
    expect(css).not.toMatch(/#121210/i);
  });

  it("paints the body from the background token", () => {
    expect(css).toMatch(/body\s*\{[^}]*@apply\s+bg-background\s+text-foreground/);
  });
});
