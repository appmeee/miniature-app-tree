import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { extractGmailBody, gmailBodyToPlainText } from "../gmail-body";

const encode = (text: string): string =>
  Buffer.from(text, "utf-8").toString("base64url");

const part = (mimeType: string, text: string) => ({
  mimeType,
  body: { data: encode(text) },
});

const singlePartMessage = (mimeType: string, text: string) => ({
  payload: part(mimeType, text),
});

const multipartMessage = (...parts: Array<ReturnType<typeof part>>) => ({
  payload: { mimeType: "multipart/alternative", parts },
});

const nestedMultipartMessage = (...parts: Array<ReturnType<typeof part>>) => ({
  payload: {
    mimeType: "multipart/mixed",
    parts: [{ mimeType: "multipart/alternative", parts }],
  },
});

const plainTextBodies = [
  {
    name: "a comparison with a letter after the less-than sign",
    text: "if a<b then c",
  },
  {
    name: "a code loop",
    text: "for (i=0; i<n; i++) {\n  total += i;\n}",
  },
  {
    name: "a numeric comparison",
    text: "5 < 10",
  },
  {
    name: "an address in angle brackets on a quoted reply line",
    text: "Thanks!\n\nOn Mon, Sam <name@example.com> wrote:\n> See you",
  },
];

const plainTextOf = (message: Record<string, unknown>): string =>
  gmailBodyToPlainText(extractGmailBody(message));

describe("gmailBodyToPlainText", () => {
  for (const { name, text } of plainTextBodies) {
    it(`keeps a text/plain body with ${name} in full`, () => {
      assert.equal(plainTextOf(singlePartMessage("text/plain", text)), text);
    });

    it(`keeps the text/plain part with ${name} in full when an HTML part exists`, () => {
      const message = multipartMessage(
        part("text/plain", text),
        part("text/html", "<p>other</p>"),
      );
      assert.equal(plainTextOf(message), text);
    });

    it(`keeps a nested text/plain part with ${name} in full`, () => {
      const message = nestedMultipartMessage(part("text/plain", text));
      assert.equal(plainTextOf(message), text);
    });
  }

  it("converts a text/html body to text", () => {
    const message = singlePartMessage(
      "text/html",
      "<p>Hello <b>team</b> &amp; friends</p><p>See you</p>",
    );
    assert.equal(plainTextOf(message), "Hello team & friends\nSee you");
  });

  it("converts the text/html part when there is no text/plain part", () => {
    const message = multipartMessage(
      part("text/html", "<div>Line 1</div><div>Line 2</div>"),
    );
    assert.equal(plainTextOf(message), "Line 1\nLine 2");
  });

  it("returns an empty string when the message has no body", () => {
    assert.equal(plainTextOf({}), "");
  });
});
