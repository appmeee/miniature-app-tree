import { describe, it, expect } from "vitest";
import { stripHtmlForPreview, cleanEmailContent } from "../utils";

describe("email-reader/utils", () => {
  describe("stripHtmlForPreview", () => {
    // Note: stripHtmlForPreview is a re-export of htmlToText from @/lib/utils
    // These tests verify the exported alias works correctly in the email-reader context

    it("returns empty string for falsy input", () => {
      expect(stripHtmlForPreview("")).toBe("");
      expect(stripHtmlForPreview(null as unknown as string)).toBe("");
      expect(stripHtmlForPreview(undefined as unknown as string)).toBe("");
    });

    it("strips HTML tags and returns text content", () => {
      expect(stripHtmlForPreview("<p>Hello World</p>")).toBe("Hello World");
      expect(
        stripHtmlForPreview("<div><span>Nested</span> content</div>"),
      ).toBe("Nested content");
    });

    it("handles email-specific HTML structures", () => {
      const emailHtml = `
        <div class="gmail_quote">
          <p>This is a quoted email.</p>
        </div>
      `;
      const result = stripHtmlForPreview(emailHtml);
      expect(result).toContain("This is a quoted email");
    });

    it("removes script and style content", () => {
      const htmlWithScript =
        '<p>Hello</p><script>alert("xss")</script><p>World</p>';
      const result = stripHtmlForPreview(htmlWithScript);
      expect(result).not.toContain("alert");
      expect(result).not.toContain("script");
    });

    it("decodes HTML entities", () => {
      expect(stripHtmlForPreview("Tom &amp; Jerry")).toBe("Tom & Jerry");
      expect(stripHtmlForPreview("&lt;tag&gt;")).toBe("<tag>");
    });

    it("normalizes whitespace", () => {
      expect(stripHtmlForPreview("  Multiple   spaces   ")).toBe(
        "Multiple spaces",
      );
    });

    it("truncates text when maxLength is provided", () => {
      expect(stripHtmlForPreview("<p>Hello World</p>", 5)).toBe("Hello...");
      expect(stripHtmlForPreview("<p>Short</p>", 100)).toBe("Short");
    });

    it("handles complex email preview scenarios", () => {
      const complexEmail = `
        <!DOCTYPE html>
        <html>
          <head><style>.container { color: blue; }</style></head>
          <body>
            <div class="container">
              <p>Dear Customer,</p>
              <p>Thank you for your order!</p>
              <table><tr><td>Order #12345</td></tr></table>
            </div>
          </body>
        </html>
      `;
      const preview = stripHtmlForPreview(complexEmail);
      expect(preview).toContain("Dear Customer");
      expect(preview).toContain("Thank you for your order");
      expect(preview).toContain("Order #12345");
      expect(preview).not.toContain("<");
      expect(preview).not.toContain(">");
    });
  });

  describe("cleanEmailContent", () => {
    describe("empty and undefined input handling", () => {
      it("returns empty string for undefined input", () => {
        expect(cleanEmailContent(undefined)).toBe("");
      });

      it("returns empty string for empty string input", () => {
        expect(cleanEmailContent("")).toBe("");
      });

      it("returns empty string for null input coerced to undefined", () => {
        expect(cleanEmailContent(null as unknown as undefined)).toBe("");
      });
    });

    describe("original message marker detection", () => {
      it('removes content after "----- Original message -----" marker', () => {
        const email = `Hello John,

Thanks for your message.

Best regards,
Jane

----- Original message -----
From: John Doe
Date: 2024-01-15
Subject: Hello

Original email content here.`;

        const result = cleanEmailContent(email);
        expect(result).toBe(`Hello John,

Thanks for your message.

Best regards,
Jane`);
      });

      it('removes content after "--- Original message ---" marker', () => {
        const email = `Reply text here.

--- Original message ---
Previous message content.`;

        const result = cleanEmailContent(email);
        expect(result).toBe("Reply text here.");
      });

      it('removes content after "---------- Original Message ----------" marker', () => {
        const email = `My response.

---------- Original Message ----------
From: sender@example.com
To: recipient@example.com

Original content.`;

        const result = cleanEmailContent(email);
        expect(result).toBe("My response.");
      });

      it('removes content after "---------- Forwarded message ---------" marker', () => {
        const email = `FYI - see below.

---------- Forwarded message ---------
From: John Doe <john@example.com>
Date: Mon, Jan 15, 2024

Forwarded content here.`;

        const result = cleanEmailContent(email);
        expect(result).toBe("FYI - see below.");
      });

      it('removes content after "-------- Original Message --------" marker', () => {
        const email = `Thanks for letting me know.

-------- Original Message --------
Subject: Meeting
Date: 2024-01-15

Meeting details...`;

        const result = cleanEmailContent(email);
        expect(result).toBe("Thanks for letting me know.");
      });

      it("handles multiple markers and uses the earliest one", () => {
        const email = `First reply.

----- Original message -----
Some content.

---------- Forwarded message ---------
More content.`;

        const result = cleanEmailContent(email);
        expect(result).toBe("First reply.");
      });

      it("preserves content when no markers are present", () => {
        const email = `Hello,

This is a simple email without any forwarding markers.

Best,
Sender`;

        const result = cleanEmailContent(email);
        expect(result).toBe(email);
      });
    });

    describe("SMTP header pattern removal", () => {
      it("removes X-Received headers", () => {
        const email = `X-Received: by 2002:a05:6512:39cd:b0:503:1a3c:f30e with SMTP id s13-20020a05651239cd00b005031a3cf30emr3754612lfu.69.1705329876851;
Hello,

This is the actual email content.`;

        const result = cleanEmailContent(email);
        expect(result).not.toContain("X-Received");
        expect(result).toContain("Hello");
        expect(result).toContain("This is the actual email content");
      });

      it("removes X-Google-* headers", () => {
        const email = `X-Google-DKIM-Signature: v=1; a=rsa-sha256; c=relaxed/relaxed;
X-Google-Smtp-Source: AGHT+IFzNtqQk...
Hello,

Email content here.`;

        const result = cleanEmailContent(email);
        expect(result).not.toContain("X-Google-DKIM-Signature");
        expect(result).not.toContain("X-Google-Smtp-Source");
        expect(result).toContain("Hello");
      });

      it("removes X-Gm-* headers", () => {
        const email = `X-Gm-Message-State: AOJu0YzHx...
Hello,

Content.`;

        const result = cleanEmailContent(email);
        expect(result).not.toContain("X-Gm-Message-State");
        expect(result).toContain("Hello");
      });

      it("removes ARC-* headers", () => {
        const email = `ARC-Seal: i=1; a=rsa-sha256; t=1705329877; cv=none;
ARC-Message-Signature: i=1; a=rsa-sha256; c=relaxed/relaxed;
ARC-Authentication-Results: i=1; mx.google.com;
Hello,

Content.`;

        const result = cleanEmailContent(email);
        expect(result).not.toContain("ARC-Seal");
        expect(result).not.toContain("ARC-Message-Signature");
        expect(result).not.toContain("ARC-Authentication-Results");
        expect(result).toContain("Hello");
      });

      it("removes DKIM-Signature headers", () => {
        const email = `DKIM-Signature: v=1; a=rsa-sha256; c=relaxed/relaxed;
Hello,

Content.`;

        const result = cleanEmailContent(email);
        expect(result).not.toContain("DKIM-Signature");
        expect(result).toContain("Hello");
      });

      it("removes Received-SPF headers", () => {
        const email = `Received-SPF: pass (google.com: domain of sender@example.com designates...)
Hello,

Content.`;

        const result = cleanEmailContent(email);
        expect(result).not.toContain("Received-SPF");
        expect(result).toContain("Hello");
      });

      it("removes Authentication-Results headers", () => {
        const email = `Authentication-Results: mx.google.com; dkim=pass header.i=@example.com;
Hello,

Content.`;

        const result = cleanEmailContent(email);
        expect(result).not.toContain("Authentication-Results");
        expect(result).toContain("Hello");
      });

      it("removes Return-Path headers", () => {
        const email = `Return-Path: <bounce@example.com>
Hello,

Content.`;

        const result = cleanEmailContent(email);
        expect(result).not.toContain("Return-Path");
        expect(result).toContain("Hello");
      });

      it('removes Received headers with "by" pattern', () => {
        const email = `Received: by 2002:a05:600c:1c08:b0:40d:e9cd:b31d with SMTP id p8csp1234567wmq;
Received: by mail-lf1-f52.google.com with SMTP id 2adb3069b0e04-50313426d29so5481066e87.1
Hello,

Content.`;

        const result = cleanEmailContent(email);
        expect(result).not.toContain("Received:");
        expect(result).toContain("Hello");
      });

      it("removes MIME-Version headers", () => {
        const email = `MIME-Version: 1.0
Hello,

Content.`;

        const result = cleanEmailContent(email);
        expect(result).not.toContain("MIME-Version");
        expect(result).toContain("Hello");
      });

      it("removes Content-Type headers with boundary", () => {
        const email = `Content-Type: multipart/alternative; boundary="000000000000abc123def456"
Hello,

Content.`;

        const result = cleanEmailContent(email);
        expect(result).not.toContain("Content-Type");
        expect(result).not.toContain("boundary");
        expect(result).toContain("Hello");
      });

      it("removes Message-ID headers", () => {
        const email = `Message-ID: <CAGR+abc123xyz@mail.gmail.com>
Hello,

Content.`;

        const result = cleanEmailContent(email);
        expect(result).not.toContain("Message-ID");
        expect(result).toContain("Hello");
      });

      it("removes base64 encoded lines", () => {
        const email = `Hello,

  SGVsbG8gV29ybGQhIFRoaXMgaXMgYSB0ZXN0Lg==
  YW5vdGhlciBsaW5lIG9mIGJhc2U2NCBlbmNvZGVk

This is the actual content.`;

        const result = cleanEmailContent(email);
        expect(result).not.toContain(
          "SGVsbG8gV29ybGQhIFRoaXMgaXMgYSB0ZXN0Lg==",
        );
        expect(result).toContain("Hello");
        expect(result).toContain("This is the actual content");
      });

      it("removes DKIM b= parameter lines", () => {
        const email = `DKIM header here
  b=abc123def456/+XYZ==;
Hello,

Content.`;

        const result = cleanEmailContent(email);
        expect(result).not.toContain("b=abc123def456");
        expect(result).toContain("Hello");
      });

      it("removes DKIM h= parameter lines", () => {
        const email = `DKIM header
  h=from:to:subject:date:message-id;
Hello,

Content.`;

        const result = cleanEmailContent(email);
        expect(result).not.toContain("h=from:to:subject");
        expect(result).toContain("Hello");
      });
    });

    describe("whitespace normalization", () => {
      it("collapses excessive newlines to double newlines", () => {
        const email = `Hello,



This has too many newlines.




And more here.`;

        const result = cleanEmailContent(email);
        expect(result).not.toContain("\n\n\n");
        expect(result).toContain("Hello,\n\nThis has too many newlines.");
      });

      it("trims leading and trailing whitespace", () => {
        const email = `
  Hello,

This is content.
   `;

        const result = cleanEmailContent(email);
        expect(result).not.toMatch(/^\s/);
        expect(result).not.toMatch(/\s$/);
        expect(result).toContain("Hello");
      });
    });

    describe("combined scenarios", () => {
      it("handles a realistic bounced email with headers and markers", () => {
        const bouncedEmail = `X-Received: by 2002:a05:6512:39cd:b0:503:1a3c:f30e
DKIM-Signature: v=1; a=rsa-sha256; c=relaxed/relaxed;
ARC-Seal: i=1; a=rsa-sha256;

Hello,

Your message could not be delivered.

----- Original message -----
From: user@example.com
To: invalid@invalid.com

The original message content here.`;

        const result = cleanEmailContent(bouncedEmail);
        expect(result).not.toContain("X-Received");
        expect(result).not.toContain("DKIM-Signature");
        expect(result).not.toContain("ARC-Seal");
        expect(result).not.toContain("The original message content");
        expect(result).toContain("Hello");
        expect(result).toContain("Your message could not be delivered");
      });

      it("handles a forwarded email with multiple header types", () => {
        const forwardedEmail = `X-Google-DKIM-Signature: v=1; a=rsa-sha256;
Received: by 2002:a05:600c:1c08:b0:40d with SMTP;
Message-ID: <CAG123abc@mail.gmail.com>

FYI, please see the forwarded message below.

---------- Forwarded message ---------
From: Original Sender <sender@example.com>
Date: Mon, Jan 15, 2024
Subject: Important Update

This is the forwarded content that should be removed.`;

        const result = cleanEmailContent(forwardedEmail);
        expect(result).not.toContain("X-Google-DKIM-Signature");
        expect(result).not.toContain("Received:");
        expect(result).not.toContain("Message-ID");
        expect(result).not.toContain("This is the forwarded content");
        expect(result).toContain("FYI, please see the forwarded message below");
      });

      it("preserves clean email content without any modifications", () => {
        const cleanEmail = `Hello John,

Thank you for reaching out. I wanted to follow up on our conversation
from last week about the project timeline.

Please let me know if you have any questions.

Best regards,
Jane`;

        const result = cleanEmailContent(cleanEmail);
        expect(result).toBe(cleanEmail);
      });

      it("handles email with inline headers in the middle of content", () => {
        const email = `Hello,

Here is some important information:

X-Received: some header that got copied
MIME-Version: 1.0

The actual content continues here.

Best,
Sender`;

        const result = cleanEmailContent(email);
        expect(result).not.toContain("X-Received");
        expect(result).not.toContain("MIME-Version");
        expect(result).toContain("Hello");
        expect(result).toContain("Here is some important information");
        expect(result).toContain("The actual content continues here");
      });
    });

    describe("edge cases", () => {
      it("handles content that looks like a header but is not on its own line", () => {
        const email = `Hello,

The message said "MIME-Version: 1.0 is required" in the documentation.

Best,
Sender`;

        const result = cleanEmailContent(email);
        // Content-Type with boundary= should be removed, but inline mentions without boundary are preserved
        expect(result).toContain("MIME-Version");
      });

      it("handles very short content", () => {
        expect(cleanEmailContent("Hi")).toBe("Hi");
        expect(cleanEmailContent("OK")).toBe("OK");
      });

      it("handles content with only headers (returns empty after cleaning)", () => {
        const headersOnly = `X-Received: header value
DKIM-Signature: another header
Message-ID: <id@example.com>`;

        const result = cleanEmailContent(headersOnly);
        // After removing all headers, whitespace normalization should result in empty or near-empty
        expect(result.trim()).toBe("");
      });

      it("handles content with marker at the very beginning", () => {
        const email = `----- Original message -----
From: sender@example.com

Original content only.`;

        const result = cleanEmailContent(email);
        expect(result).toBe("");
      });

      it("handles unicode content correctly", () => {
        const email = `Hello,

This email contains unicode: cafe, naive, resume.

Best regards`;

        const result = cleanEmailContent(email);
        expect(result).toContain("cafe");
        expect(result).toContain("naive");
        expect(result).toContain("resume");
      });

      it("handles emoji content correctly", () => {
        const email = `Hello! Great news today.

Looking forward to hearing from you!`;

        const result = cleanEmailContent(email);
        expect(result).toContain("Hello");
        expect(result).toContain("Great news");
      });
    });
  });
});
