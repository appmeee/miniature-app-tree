import { describe, expect, it } from "vitest";
import { safeRelativePath } from "../safe-relative-path";

const base = "http://localhost:3000";

describe("safeRelativePath", () => {
  it.each([
    "https://other.example/",
    "http://localhost:3000@other.example/",
    "//other.example",
    "/\\other.example",
    "/.//other.example",
    "http://localhost:3000//other.example",
    "https://localhost:3000/en/app",
    "http://localhost:3001/en/app",
    "javascript:alert(1)",
    "",
  ])("returns the default path for %s", (value) => {
    expect(safeRelativePath(value, base)).toBe("/app");
  });

  it("returns the default path when there is no value", () => {
    expect(safeRelativePath(null, base)).toBe("/app");
    expect(safeRelativePath(undefined, base)).toBe("/app");
  });

  it("accepts /en/app", () => {
    expect(safeRelativePath("/en/app", base)).toBe("/en/app");
  });

  it("keeps the query and fragment of a path on the same site", () => {
    expect(safeRelativePath("/en/app?tab=inbox#top", base)).toBe(
      "/en/app?tab=inbox#top",
    );
  });

  it("turns an address on the same site into its path", () => {
    expect(
      safeRelativePath("http://localhost:3000/shared/abc?view=1", base),
    ).toBe("/shared/abc?view=1");
  });

  it("uses the default path the caller gives", () => {
    expect(
      safeRelativePath("https://other.example/", base, "/integrations"),
    ).toBe("/integrations");
  });
});
