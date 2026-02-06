import { describe, it, expect } from "vitest";
import {
  extractBodyAndSignature,
  buildPlainTextWithSignature,
  buildHtmlBody,
  SIGNATURE_SEPARATOR,
} from "../signature-helpers";

describe("signature-helpers", () => {
  describe("extractBodyAndSignature", () => {
    it("extracts body and signature when separator is present", () => {
      const fullBody = `Hello Alice,\n\nLet's meet tomorrow.${SIGNATURE_SEPARATOR}John Doe\nCEO, Acme Inc`;
      const result = extractBodyAndSignature(
        fullBody,
        "John Doe\nCEO, Acme Inc",
      );

      expect(result.body).toBe("Hello Alice,\n\nLet's meet tomorrow.");
      expect(result.signatureFound).toBe(true);
    });

    it("returns full body when no signature present", () => {
      const result = extractBodyAndSignature("Hello there", "John Doe");

      expect(result.body).toBe("Hello there");
      expect(result.signatureFound).toBe(false);
    });

    it("handles trailing whitespace before signature", () => {
      const fullBody = `Hello Alice  ${SIGNATURE_SEPARATOR}John Doe`;
      const result = extractBodyAndSignature(fullBody, "John Doe");

      expect(result.body).toBe("Hello Alice");
      expect(result.signatureFound).toBe(true);
    });

    it("returns full body when signatureContent is empty", () => {
      const result = extractBodyAndSignature("Hello there", "");

      expect(result.body).toBe("Hello there");
      expect(result.signatureFound).toBe(false);
    });

    it("handles signature content that appears mid-body (only removes from end)", () => {
      const signatureContent = "John Doe";
      const fullBody = `John Doe told me something.${SIGNATURE_SEPARATOR}${signatureContent}`;
      const result = extractBodyAndSignature(fullBody, signatureContent);

      expect(result.body).toBe("John Doe told me something.");
      expect(result.signatureFound).toBe(true);
    });
  });

  describe("buildPlainTextWithSignature", () => {
    it("returns body as-is when no signature", () => {
      const result = buildPlainTextWithSignature("Hello", null);
      expect(result).toBe("Hello");
    });

    it("converts HTML signature to plain text", () => {
      const htmlSig = "<b>John Doe</b><br>CEO, Acme Inc";
      const result = buildPlainTextWithSignature("Hello Alice", htmlSig);

      expect(result).toContain("Hello Alice");
      expect(result).toContain(SIGNATURE_SEPARATOR);
      expect(result).not.toContain("<b>");
      expect(result).not.toContain("<br>");
    });

    it("keeps plain text signature as-is", () => {
      const plainSig = "John Doe\nCEO, Acme Inc";
      const result = buildPlainTextWithSignature("Hello Alice", plainSig);

      expect(result).toBe(
        `Hello Alice${SIGNATURE_SEPARATOR}John Doe\nCEO, Acme Inc`,
      );
    });
  });

  describe("buildHtmlBody", () => {
    it("returns undefined when no signature", () => {
      const result = buildHtmlBody("Hello", null);
      expect(result).toBeUndefined();
    });

    it("returns undefined when signature has no HTML", () => {
      const result = buildHtmlBody("Hello", "John Doe");
      expect(result).toBeUndefined();
    });

    it("builds HTML email with HTML signature", () => {
      const htmlSig = "<b>John Doe</b><br>CEO, Acme Inc";
      const result = buildHtmlBody(
        "Hello Alice,\n\nSee you tomorrow.",
        htmlSig,
      );

      expect(result).toBeDefined();
      expect(result).toContain("<!DOCTYPE html>");
      expect(result).toContain("Hello Alice,");
      expect(result).toContain("See you tomorrow.");
      expect(result).toContain("<b>John Doe</b><br>CEO, Acme Inc");
    });

    it("does not duplicate signature in output", () => {
      const htmlSig = "<b>John Doe</b><br>CEO";
      const result = buildHtmlBody("Hello there", htmlSig);

      // Signature should appear exactly once
      const occurrences = (result?.match(/<b>John Doe<\/b>/g) || []).length;
      expect(occurrences).toBe(1);
    });

    it("escapes HTML entities in body text to prevent injection", () => {
      const result = buildHtmlBody(
        'Hello <script>alert("xss")</script>',
        "<b>Sig</b>",
      );

      expect(result).toBeDefined();
      expect(result).not.toContain("<script>");
      expect(result).toContain("&lt;script&gt;");
    });

    it("preserves paragraphs from double newlines", () => {
      const result = buildHtmlBody(
        "Paragraph one\n\nParagraph two",
        "<b>Sig</b>",
      );

      expect(result).toBeDefined();
      expect(result).toContain("<p>Paragraph one</p>");
      expect(result).toContain("<p>Paragraph two</p>");
    });
  });
});
