import { describe, it, expect } from "vitest";
import {
  isDecryptionError,
  stripMatrixQuotePrefix,
  cleanMatrixUrls,
  sanitizeMessagePreview,
} from "../message-sanitize";

describe("isDecryptionError", () => {
  it("returns false for normal messages", () => {
    expect(isDecryptionError("Hello world")).toBe(false);
    expect(isDecryptionError("How are you?")).toBe(false);
  });

  it("returns false for empty/null input", () => {
    expect(isDecryptionError("")).toBe(false);
    expect(isDecryptionError(null as unknown as string)).toBe(false);
    expect(isDecryptionError(undefined as unknown as string)).toBe(false);
  });

  it("detects 'Unable to decrypt' patterns", () => {
    expect(isDecryptionError("Unable to decrypt message")).toBe(true);
    expect(isDecryptionError("** Unable to decrypt **")).toBe(true);
    expect(isDecryptionError("[Unable to decrypt: MissingKey]")).toBe(true);
  });

  it("detects DecryptionError", () => {
    expect(isDecryptionError("DecryptionError: unknown session")).toBe(true);
  });

  it("detects encrypted message placeholder", () => {
    expect(isDecryptionError("[Encrypted message]")).toBe(true);
  });

  it("detects encryption keys unavailable", () => {
    expect(isDecryptionError("encryption keys unavailable for this message")).toBe(true);
  });

  it("detects 'sent when not a member' message", () => {
    expect(
      isDecryptionError("This message was sent when we were not a member"),
    ).toBe(true);
  });
});

describe("stripMatrixQuotePrefix", () => {
  it("returns text unchanged when no quote prefix", () => {
    expect(stripMatrixQuotePrefix("Hello world")).toBe("Hello world");
    expect(stripMatrixQuotePrefix("No quotes here")).toBe("No quotes here");
  });

  it("returns text unchanged when starts with > but no blank line", () => {
    expect(stripMatrixQuotePrefix("> single line quote")).toBe(
      "> single line quote",
    );
  });

  it("strips single-line quote prefix", () => {
    const input = "> <@user:server.com> quoted text\n\nActual message";
    expect(stripMatrixQuotePrefix(input)).toBe("Actual message");
  });

  it("strips multi-line quote prefix", () => {
    const input =
      "> <@user:server.com> first line\n> second line\n\nActual message here";
    expect(stripMatrixQuotePrefix(input)).toBe("Actual message here");
  });

  it("handles bare > lines in quote", () => {
    const input = "> <@user:server.com> text\n>\n> more\n\nReply";
    expect(stripMatrixQuotePrefix(input)).toBe("Reply");
  });

  it("preserves text when prefix lines are not all quotes", () => {
    const input = "> first line\nnot a quote line\n\nsome text";
    expect(stripMatrixQuotePrefix(input)).toBe(input);
  });

  it("handles empty actual message after quote", () => {
    const input = "> <@user:server.com> quoted\n\n";
    expect(stripMatrixQuotePrefix(input)).toBe("");
  });
});

describe("cleanMatrixUrls", () => {
  it("returns text unchanged when no matrix URLs", () => {
    expect(cleanMatrixUrls("Hello world")).toBe("Hello world");
    expect(cleanMatrixUrls("Visit https://google.com")).toBe(
      "Visit https://google.com",
    );
  });

  it("replaces matrix.to room URL", () => {
    expect(
      cleanMatrixUrls(
        "Join us at https://matrix.to/#/!roomid:server.com please",
      ),
    ).toBe("Join us at [room link] please");
  });

  it("replaces matrix.to user URL", () => {
    expect(
      cleanMatrixUrls("Talk to https://matrix.to/#/@user:server.com"),
    ).toBe("Talk to [room link]");
  });

  it("replaces multiple matrix.to URLs", () => {
    const input =
      "See https://matrix.to/#/!abc:s.com and https://matrix.to/#/!def:s.com";
    expect(cleanMatrixUrls(input)).toBe("See [room link] and [room link]");
  });

  it("handles http:// matrix.to URLs", () => {
    expect(
      cleanMatrixUrls("Link: http://matrix.to/#/!room:server.com"),
    ).toBe("Link: [room link]");
  });

  it("stops at whitespace boundary", () => {
    expect(
      cleanMatrixUrls("https://matrix.to/#/!room:s.com next word"),
    ).toBe("[room link] next word");
  });
});

describe("sanitizeMessagePreview", () => {
  it("returns normal text unchanged", () => {
    expect(sanitizeMessagePreview("Hello world")).toBe("Hello world");
  });

  it("returns input for empty/null/undefined", () => {
    expect(sanitizeMessagePreview("")).toBe("");
    expect(sanitizeMessagePreview(null as unknown as string)).toBe(null);
    expect(sanitizeMessagePreview(undefined as unknown as string)).toBe(
      undefined,
    );
  });

  it("replaces decryption errors with user-friendly message", () => {
    expect(sanitizeMessagePreview("Unable to decrypt message")).toBe(
      "Message unavailable",
    );
    expect(sanitizeMessagePreview("[Encrypted message]")).toBe(
      "Message unavailable",
    );
  });

  it("strips markdown links keeping text", () => {
    expect(
      sanitizeMessagePreview("Click [here](https://example.com) to see"),
    ).toBe("Click here to see");
  });

  it("strips multiple markdown links", () => {
    expect(
      sanitizeMessagePreview(
        "[Link1](https://a.com) and [Link2](https://b.com)",
      ),
    ).toBe("Link1 and Link2");
  });

  it("strips Matrix quote prefix from preview", () => {
    expect(
      sanitizeMessagePreview(
        "> <@user:server.com> quoted text\n\nActual reply",
      ),
    ).toBe("Actual reply");
  });

  it("handles combined markdown links and quotes", () => {
    expect(
      sanitizeMessagePreview(
        "> <@user:s.com> quoted\n\nCheck [this](https://x.com) out",
      ),
    ).toBe("Check this out");
  });

  it("preserves text with > that is not a quote block", () => {
    expect(sanitizeMessagePreview("> just a single line")).toBe(
      "> just a single line",
    );
  });
});
