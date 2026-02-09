import { describe, it, expect } from "vitest";
import { decodeHtmlEntities } from "../link-preview";

describe("decodeHtmlEntities (link-preview)", () => {
  it("decodes &amp;", () => {
    expect(decodeHtmlEntities("&amp;")).toBe("&");
  });

  it("decodes &lt; and &gt;", () => {
    expect(decodeHtmlEntities("&lt;")).toBe("<");
    expect(decodeHtmlEntities("&gt;")).toBe(">");
  });

  it("decodes &quot;", () => {
    expect(decodeHtmlEntities("&quot;")).toBe('"');
  });

  it("decodes &apos;", () => {
    expect(decodeHtmlEntities("&apos;")).toBe("'");
  });

  it("decodes &#39;", () => {
    expect(decodeHtmlEntities("&#39;")).toBe("'");
  });

  it("decodes &nbsp;", () => {
    expect(decodeHtmlEntities("&nbsp;")).toBe(" ");
  });

  it("decodes &#x27;", () => {
    expect(decodeHtmlEntities("&#x27;")).toBe("'");
  });

  it("decodes &#x2F;", () => {
    expect(decodeHtmlEntities("&#x2F;")).toBe("/");
  });

  it("returns plain text unchanged", () => {
    expect(decodeHtmlEntities("Hello world")).toBe("Hello world");
    expect(decodeHtmlEntities("no entities")).toBe("no entities");
  });

  it("decodes multiple entities in one string", () => {
    expect(decodeHtmlEntities("it&apos;s a &quot;test&quot;")).toBe(
      "it's a \"test\"",
    );
  });

  it("handles mixed entities and plain text", () => {
    expect(decodeHtmlEntities("A &amp; B &lt; C")).toBe("A & B < C");
  });

  it("handles title with &apos; from real og:title", () => {
    expect(
      decodeHtmlEntities("Here&apos;s What You Need to Know"),
    ).toBe("Here's What You Need to Know");
  });
});
