import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  cn,
  getBaseUrl,
  htmlToText,
  decodeHtmlEntities,
  isHtmlContent,
  sanitizeHtmlContent,
} from "../utils";

const htmlToTextCases = [
  {
    name: "keeps the text a browser shows when a tag name contains another tag",
    input: "<scr<script>ipt>hidden()</script>after",
    expected: "ipt>hidden()after",
  },
  {
    name: "does not rebuild a tag from pieces left around a removed element",
    input: "<scr<script></script>ipt>hidden()</script>after",
    expected: "ipt>hidden()after",
  },
  {
    name: "drops a tag that a comment splits in two",
    input: "<scr<!-- note -->ipt>hidden()</script>after",
    expected: "ipt>hidden()after",
  },
  {
    name: "keeps text between comments that contain tags",
    input: "<!-- <script> -->visible<!-- </script> -->",
    expected: "visible",
  },
  {
    name: "drops an unclosed tag at the end of the input",
    input: "<p>Hello <b",
    expected: "Hello",
  },
  {
    name: "drops an unclosed comment and everything after it",
    input: "Hello <!-- note",
    expected: "Hello",
  },
  {
    name: "ends empty comments at their first closing bracket",
    input: "Hello <!-->World<!--->!",
    expected: "Hello World!",
  },
  {
    name: "drops a style body when its end tag has a space before the bracket",
    input: "<style>p { color: red }</style >Hi",
    expected: "Hi",
  },
  {
    name: "drops a script body when its end tag has attributes",
    input: '<script>run()</script data-x="1">Hi',
    expected: "Hi",
  },
  {
    name: "drops an unclosed script body",
    input: "<p>Hi</p><script>run()",
    expected: "Hi",
  },
  {
    name: "drops an unclosed style body",
    input: "<p>Hi</p><style>p { color: red }",
    expected: "Hi",
  },
  {
    name: "drops a script body that contains an escaped inner script",
    input: "<script><!--<script>a</script>b--></script>after",
    expected: "after",
  },
  {
    name: "matches script and style end tags in any letter case",
    input: "<SCRIPT>run()</Script><STYLE>p{}</style>Hi",
    expected: "Hi",
  },
  {
    name: "drops the document title",
    input: "<html><head><title>Subject</title></head><body>Body</body></html>",
    expected: "Body",
  },
  {
    name: "ignores a closing bracket inside a quoted attribute value",
    input:
      '<a title="a>b" href="https://example.com">link</a> and <b data-x=\'c>d\'>bold</b>',
    expected: "link and bold",
  },
  {
    name: "keeps a less-than sign that does not start a tag",
    input: "a < b and c > d, I <3 tea",
    expected: "a < b and c > d, I <3 tea",
  },
  {
    name: "drops empty end tags, declarations and processing instructions",
    input: 'a</>b<?xml version="1.0"?>c<!DOCTYPE html>d<![CDATA[e]]>f',
    expected: "abcdf",
  },
  {
    name: "keeps decoded angle brackets as literal text",
    input: "&lt;b&gt;bold&lt;/b&gt; &lt;script&gt;run()&lt;/script&gt;",
    expected: "<b>bold</b> <script>run()</script>",
  },
  {
    name: "decodes double-encoded entities only once",
    input: "&amp;lt;b&amp;gt; &amp;amp; &#38;lt;",
    expected: "&lt;b&gt; &amp; &lt;",
  },
  {
    name: "does not join entity pieces separated by a tag",
    input: "&l<b></b>t;",
    expected: "&lt;",
  },
  {
    name: "decodes decimal and hexadecimal numeric entities",
    input: "&#60;b&#62; &#x3C;i&#x3e; &#8217; &#x1F600;",
    expected: "<b> <i> ’ \u{1F600}",
  },
  {
    name: "replaces numeric entities outside the Unicode range",
    input: "a&#0;b&#x110000;c&#xD800;d&#99999999999999999999;e",
    expected: "a�b�c�d�e",
  },
  {
    name: "maps numeric entities from 128 to 159 to Windows-1252 characters",
    input: "&#150; &#146; &#x80;",
    expected: "– ’ €",
  },
  {
    name: "decodes named entities for accented letters, symbols and Greek letters",
    input: "<p>Gr&uuml;&szlig;e &rarr; caf&eacute; &Omega;&alpha; &hearts; &lang;x&rang;</p>",
    expected: "Gr\u00FC\u00DFe \u2192 caf\u00E9 \u03A9\u03B1 \u2665 \u27E8x\u27E9",
  },
  {
    name: "leaves unknown and incomplete entities as they are",
    input: "&constructor; &unknown; &#x; &#;",
    expected: "&constructor; &unknown; &#x; &#;",
  },
  {
    name: "keeps paragraphs on separate lines",
    input:
      '<p>Hi Sam,</p>\n<p>See <a href="https://example.com">the notes</a>.</p>\n',
    expected: "Hi Sam,\n\nSee the notes.",
  },
  {
    name: "turns ordinary email HTML into readable text",
    input:
      '<div dir="ltr">Hi Sam,<div><br></div><div>The Q&amp;A notes are <a href="https://example.com/notes?a=1&amp;b=2">here</a>.</div><div><br></div><div>Thanks,</div><div>Alex</div></div>',
    expected: "Hi Sam,\n\nThe Q&A notes are here.\n\nThanks,\nAlex",
  },
];

const longUnclosedTagInput = "<a".repeat(20_000);

describe("utils", () => {
  describe("cn", () => {
    it("merges class names correctly", () => {
      expect(cn("foo", "bar")).toBe("foo bar");
    });

    it("handles conditional classes", () => {
      expect(cn("base", true && "active", false && "disabled")).toBe(
        "base active",
      );
    });

    it("handles undefined and null values", () => {
      expect(cn("foo", undefined, null, "bar")).toBe("foo bar");
    });

    it("handles empty inputs", () => {
      expect(cn()).toBe("");
    });

    it("merges Tailwind classes correctly (removes conflicts)", () => {
      expect(cn("p-4", "p-2")).toBe("p-2");
      expect(cn("text-red-500", "text-blue-500")).toBe("text-blue-500");
    });

    it("handles array inputs", () => {
      expect(cn(["foo", "bar"], "baz")).toBe("foo bar baz");
    });

    it("handles object inputs", () => {
      expect(cn({ foo: true, bar: false, baz: true })).toBe("foo baz");
    });

    it("handles complex Tailwind utility merging", () => {
      expect(cn("px-4 py-2", "px-6")).toBe("py-2 px-6");
      expect(cn("bg-red-500 hover:bg-red-600", "bg-blue-500")).toBe(
        "hover:bg-red-600 bg-blue-500",
      );
    });

    it("handles mixed inputs", () => {
      expect(cn("base", ["array"], { object: true })).toBe("base array object");
    });
  });

  describe("getBaseUrl", () => {
    const originalWindow = global.window;
    const originalEnv = process.env.NEXTAUTH_URL;

    afterEach(() => {
      global.window = originalWindow;
      process.env.NEXTAUTH_URL = originalEnv;
    });

    it("returns window.location.origin on client side", () => {
      // jsdom provides window by default
      Object.defineProperty(window, "location", {
        value: { origin: "https://app.example.com" },
        writable: true,
      });
      expect(getBaseUrl()).toBe("https://app.example.com");
    });

    it("returns NEXTAUTH_URL on server side when set", () => {
      // @ts-expect-error - simulating server environment
      delete global.window;
      process.env.NEXTAUTH_URL = "https://production.example.com";
      expect(getBaseUrl()).toBe("https://production.example.com");
      global.window = originalWindow;
    });

    it("returns default local URL on server side when NEXTAUTH_URL not set", () => {
      // @ts-expect-error - simulating server environment
      delete global.window;
      delete process.env.NEXTAUTH_URL;
      expect(getBaseUrl()).toBe("https://local.appmeee.com:3000");
      global.window = originalWindow;
    });
  });

  describe("htmlToText", () => {
    describe("client-side (jsdom)", () => {
      it("returns empty string for falsy input", () => {
        expect(htmlToText("")).toBe("");
        expect(htmlToText(null as unknown as string)).toBe("");
        expect(htmlToText(undefined as unknown as string)).toBe("");
      });

      it("strips HTML tags and returns text content", () => {
        expect(htmlToText("<p>Hello World</p>")).toBe("Hello World");
        expect(htmlToText("<div><span>Nested</span> content</div>")).toBe(
          "Nested content",
        );
      });

      it("handles multiple nested tags", () => {
        const html =
          "<div><p><strong>Bold</strong> and <em>italic</em></p></div>";
        expect(htmlToText(html)).toBe("Bold and italic");
      });

      it("decodes HTML entities", () => {
        expect(htmlToText('&lt;script&gt;alert("xss")&lt;/script&gt;')).toBe(
          '<script>alert("xss")</script>',
        );
        expect(htmlToText("Tom &amp; Jerry")).toBe("Tom & Jerry");
        expect(htmlToText("&quot;quoted&quot;")).toBe('"quoted"');
      });

      it("normalizes whitespace", () => {
        expect(htmlToText("  Multiple   spaces   ")).toBe("Multiple spaces");
        expect(htmlToText("<p>Line 1</p>  <p>Line 2</p>")).toBe(
          "Line 1\n Line 2",
        );
      });

      it("removes script tags and content", () => {
        const html = '<p>Hello</p><script>alert("xss")</script><p>World</p>';
        expect(htmlToText(html)).toBe("Hello\nWorld");
      });

      it("removes style tags and content", () => {
        const html = "<style>.foo { color: red; }</style><p>Content</p>";
        expect(htmlToText(html)).toBe("Content");
      });

      it("truncates text when maxLength is provided", () => {
        expect(htmlToText("<p>Hello World</p>", 5)).toBe("Hello...");
        expect(htmlToText("<p>Short</p>", 100)).toBe("Short");
      });

      it("handles complex email HTML", () => {
        const emailHtml = `
          <!DOCTYPE html>
          <html>
            <head><style>body { font-family: Arial; }</style></head>
            <body>
              <div class="gmail-content">
                <p>Hi there,</p>
                <p>This is a <strong>test</strong> email.</p>
              </div>
            </body>
          </html>
        `;
        const result = htmlToText(emailHtml);
        expect(result).toContain("Hi there");
        expect(result).toContain("test");
        expect(result).toContain("email");
      });

      it("handles self-closing tags", () => {
        expect(htmlToText("Line 1<br/>Line 2")).toBe("Line 1\nLine 2");
        expect(htmlToText('Image: <img src="test.jpg" alt="test"/>')).toBe(
          "Image:",
        );
      });

      for (const { name, input, expected } of htmlToTextCases) {
        it(name, () => {
          expect(htmlToText(input)).toBe(expected);
        });
      }

      it("returns quickly for long input full of unclosed tags", () => {
        const started = performance.now();
        const result = htmlToText(longUnclosedTagInput);
        expect(performance.now() - started).toBeLessThan(1000);
        expect(result).toBe("");
      });
    });

    describe("server-side fallback", () => {
      const originalWindow = global.window;
      const originalDocument = global.document;

      beforeEach(() => {
        // @ts-expect-error - simulating server environment
        delete global.window;
        // @ts-expect-error - simulating server environment
        delete global.document;
      });

      afterEach(() => {
        global.window = originalWindow;
        global.document = originalDocument;
      });

      it("strips HTML tags using regex on server", () => {
        expect(htmlToText("<p>Hello World</p>")).toBe("Hello World");
      });

      it("handles common HTML entities on server", () => {
        expect(htmlToText("&nbsp;&nbsp;spaces")).toBe("spaces");
        expect(htmlToText("Tom &amp; Jerry")).toBe("Tom & Jerry");
        expect(htmlToText("&lt;tag&gt;")).toBe("<tag>");
        expect(htmlToText("&quot;quoted&quot;")).toBe('"quoted"');
        expect(htmlToText("it&#39;s")).toBe("it's");
      });

      it("removes script and style tags on server", () => {
        expect(htmlToText("<script>evil()</script>content")).toBe("content");
        expect(htmlToText("<style>.x{}</style>content")).toBe("content");
      });

      it("truncates on server side", () => {
        expect(htmlToText("<p>Hello World</p>", 5)).toBe("Hello...");
      });

      for (const { name, input, expected } of htmlToTextCases) {
        it(name, () => {
          expect(htmlToText(input)).toBe(expected);
        });
      }

      it("returns quickly for long input full of unclosed tags", () => {
        const started = performance.now();
        const result = htmlToText(longUnclosedTagInput);
        expect(performance.now() - started).toBeLessThan(1000);
        expect(result).toBe("");
      });
    });
  });

  describe("decodeHtmlEntities", () => {
    describe("client-side (jsdom)", () => {
      it("returns empty string for falsy input", () => {
        expect(decodeHtmlEntities("")).toBe("");
        expect(decodeHtmlEntities(null as unknown as string)).toBe("");
      });

      it("decodes common HTML entities", () => {
        expect(decodeHtmlEntities("&lt;")).toBe("<");
        expect(decodeHtmlEntities("&gt;")).toBe(">");
        expect(decodeHtmlEntities("&amp;")).toBe("&");
        expect(decodeHtmlEntities("&quot;")).toBe('"');
        expect(decodeHtmlEntities("&nbsp;")).toBe(" ");
      });

      it("decodes numeric character references", () => {
        expect(decodeHtmlEntities("&#60;")).toBe("<");
        expect(decodeHtmlEntities("&#62;")).toBe(">");
        expect(decodeHtmlEntities("&#38;")).toBe("&");
      });

      it("decodes hexadecimal character references", () => {
        expect(decodeHtmlEntities("&#x3C;")).toBe("<");
        expect(decodeHtmlEntities("&#x3E;")).toBe(">");
        expect(decodeHtmlEntities("&#x26;")).toBe("&");
      });

      it("handles mixed content", () => {
        expect(decodeHtmlEntities("Hello &amp; goodbye &lt;world&gt;")).toBe(
          "Hello & goodbye <world>",
        );
      });

      it("preserves non-entity text", () => {
        expect(decodeHtmlEntities("plain text")).toBe("plain text");
        expect(decodeHtmlEntities("no entities here")).toBe("no entities here");
      });
    });

    describe("server-side fallback", () => {
      const originalDocument = global.document;

      beforeEach(() => {
        // @ts-expect-error - simulating server environment
        delete global.document;
      });

      afterEach(() => {
        global.document = originalDocument;
      });

      it("decodes common entities on server", () => {
        expect(decodeHtmlEntities("&lt;")).toBe("<");
        expect(decodeHtmlEntities("&gt;")).toBe(">");
        expect(decodeHtmlEntities("&amp;")).toBe("&");
        expect(decodeHtmlEntities("&quot;")).toBe('"');
        expect(decodeHtmlEntities("&#39;")).toBe("'");
        expect(decodeHtmlEntities("&nbsp;")).toBe(" ");
      });

      it("decodes numeric references on server", () => {
        expect(decodeHtmlEntities("&#60;")).toBe("<");
        expect(decodeHtmlEntities("&#x3C;")).toBe("<");
        expect(decodeHtmlEntities("&#X3c;")).toBe("<"); // case insensitive hex
      });
    });
  });

  describe("isHtmlContent", () => {
    // Note: This function returns false on server-side to avoid hydration mismatch
    // jsdom simulates browser environment, so tests run as client-side

    it("returns false for falsy input", () => {
      expect(isHtmlContent("")).toBe(false);
      expect(isHtmlContent(null as unknown as string)).toBe(false);
      expect(isHtmlContent(undefined as unknown as string)).toBe(false);
    });

    it("returns false for non-string input", () => {
      expect(isHtmlContent(123 as unknown as string)).toBe(false);
      expect(isHtmlContent({} as unknown as string)).toBe(false);
    });

    it("detects DOCTYPE declarations", () => {
      expect(isHtmlContent("<!DOCTYPE html><html>")).toBe(true);
      expect(
        isHtmlContent('<!doctype HTML PUBLIC "-//W3C//DTD HTML 4.01//EN">'),
      ).toBe(true);
    });

    it("detects common HTML tags", () => {
      expect(isHtmlContent("<html><body>content</body></html>")).toBe(true);
      expect(isHtmlContent("<div>content</div>")).toBe(true);
      expect(isHtmlContent("<p>paragraph</p>")).toBe(true);
      expect(isHtmlContent("<span>text</span>")).toBe(true);
      expect(isHtmlContent("<table><tr><td>cell</td></tr></table>")).toBe(true);
    });

    it("detects HTML tags with attributes", () => {
      expect(isHtmlContent('<div class="container">content</div>')).toBe(true);
      expect(isHtmlContent('<p style="color: red;">styled</p>')).toBe(true);
      expect(isHtmlContent('<div dir="auto">content</div>')).toBe(true);
    });

    it("detects self-closing tags", () => {
      expect(isHtmlContent("Line 1<br/>Line 2")).toBe(true);
      expect(isHtmlContent("Line 1<br />Line 2")).toBe(true);
      expect(isHtmlContent('<img src="test.jpg"/>')).toBe(true);
    });

    it("detects closing tags", () => {
      expect(isHtmlContent("content</div>")).toBe(true);
      expect(isHtmlContent("text</p>")).toBe(true);
      expect(isHtmlContent("link</a>")).toBe(true);
    });

    it("detects anchor tags with href", () => {
      expect(isHtmlContent('<a href="https://example.com">link</a>')).toBe(
        true,
      );
    });

    it("detects blockquote and list elements", () => {
      expect(isHtmlContent("<blockquote>quoted</blockquote>")).toBe(true);
      expect(isHtmlContent("<ul><li>item</li></ul>")).toBe(true);
      expect(isHtmlContent("<ol><li>item</li></ol>")).toBe(true);
    });

    it("detects Gmail-specific classes", () => {
      expect(isHtmlContent('<div class="gmail_quote">content</div>')).toBe(
        true,
      );
      expect(isHtmlContent("<div class='gmail_signature'>sig</div>")).toBe(
        true,
      );
    });

    it("detects HTML-encoded content", () => {
      expect(
        isHtmlContent(
          "&lt;html&gt;&lt;body&gt;content&lt;/body&gt;&lt;/html&gt;",
        ),
      ).toBe(true);
      expect(isHtmlContent("&lt;div&gt;encoded&lt;/div&gt;")).toBe(true);
    });

    it("returns false for plain text", () => {
      expect(isHtmlContent("Hello, World!")).toBe(false);
      expect(isHtmlContent("Just some text without HTML")).toBe(false);
      expect(isHtmlContent("Email content here")).toBe(false);
    });

    it("returns false for text with < > but not valid tags", () => {
      expect(isHtmlContent("5 < 10 and 10 > 5")).toBe(false);
      expect(isHtmlContent("a -> b")).toBe(false);
    });

    it("returns false for whitespace-only content", () => {
      expect(isHtmlContent("   ")).toBe(false);
      expect(isHtmlContent("\n\t\n")).toBe(false);
    });

    it("handles mixed plain text and HTML signatures", () => {
      const mixedContent =
        'Hello!\n\nBest regards,\n<div class="signature">John Doe</div>';
      expect(isHtmlContent(mixedContent)).toBe(true);
    });

    describe("server-side behavior", () => {
      const originalWindow = global.window;

      beforeEach(() => {
        // @ts-expect-error - simulating server environment
        delete global.window;
      });

      afterEach(() => {
        global.window = originalWindow;
      });

      it("returns false on server side to avoid hydration mismatch", () => {
        expect(isHtmlContent("<div>content</div>")).toBe(false);
        expect(isHtmlContent("<!DOCTYPE html>")).toBe(false);
      });
    });
  });

  describe("sanitizeHtmlContent", () => {
    it("returns empty string for falsy input", () => {
      expect(sanitizeHtmlContent("")).toBe("");
      expect(sanitizeHtmlContent(null as unknown as string)).toBe("");
    });

    it("removes DOCTYPE and preserves body content", () => {
      const html =
        "<!DOCTYPE html><html><head><title>Test</title></head><body><p>Content</p></body></html>";
      const result = sanitizeHtmlContent(html);
      expect(result).not.toContain("DOCTYPE");
      expect(result).toContain("<p>Content</p>");
    });

    it("allows safe HTML tags", () => {
      const html =
        "<div><p><strong>Bold</strong> and <em>italic</em></p></div>";
      const result = sanitizeHtmlContent(html);
      expect(result).toContain("<strong>");
      expect(result).toContain("<em>");
      expect(result).toContain("<p>");
      expect(result).toContain("<div>");
    });

    it("removes script tags", () => {
      const html = '<p>Hello</p><script>alert("xss")</script><p>World</p>';
      const result = sanitizeHtmlContent(html);
      expect(result).not.toContain("<script>");
      expect(result).not.toContain("alert");
      expect(result).toContain("<p>Hello</p>");
      expect(result).toContain("<p>World</p>");
    });

    it("removes iframe, object, embed tags", () => {
      const html =
        '<p>Content</p><iframe src="evil.com"></iframe><object data="evil.swf"></object>';
      const result = sanitizeHtmlContent(html);
      expect(result).not.toContain("<iframe");
      expect(result).not.toContain("<object");
    });

    it("removes event handler attributes", () => {
      const html = '<div onclick="evil()" onmouseover="bad()">Content</div>';
      const result = sanitizeHtmlContent(html);
      expect(result).not.toContain("onclick");
      expect(result).not.toContain("onmouseover");
      expect(result).toContain("Content");
    });

    it("removes style tags but allows style attributes", () => {
      const html =
        '<style>.evil { display: none; }</style><p style="color: blue;">Styled</p>';
      const result = sanitizeHtmlContent(html);
      expect(result).not.toContain("<style>");
      expect(result).toContain("style=");
      expect(result).toContain("color");
    });

    it("strips width-related styles for responsive layout", () => {
      const html =
        '<div style="width: 500px; color: red; max-width: 100%;">Content</div>';
      const result = sanitizeHtmlContent(html);
      expect(result).not.toContain("width");
      expect(result).toContain("color");
    });

    it('adds target="_blank" to links without target', () => {
      const html = '<a href="https://example.com">Link</a>';
      const result = sanitizeHtmlContent(html);
      expect(result).toContain('target="_blank"');
      expect(result).toContain('rel="noopener noreferrer"');
    });

    it("preserves existing target attribute", () => {
      const html = '<a href="https://example.com" target="_self">Link</a>';
      const result = sanitizeHtmlContent(html);
      // Should preserve existing target
      expect(result).toContain("target=");
    });

    it("allows table elements for email formatting", () => {
      const html =
        "<table><thead><tr><th>Header</th></tr></thead><tbody><tr><td>Cell</td></tr></tbody></table>";
      const result = sanitizeHtmlContent(html);
      expect(result).toContain("<table>");
      expect(result).toContain("<thead>");
      expect(result).toContain("<tbody>");
      expect(result).toContain("<tr>");
      expect(result).toContain("<th>");
      expect(result).toContain("<td>");
    });

    it("allows image tags with src and alt", () => {
      const html = '<img src="photo.jpg" alt="Photo" />';
      const result = sanitizeHtmlContent(html);
      expect(result).toContain("<img");
      expect(result).toContain('src="photo.jpg"');
      expect(result).toContain('alt="Photo"');
    });

    it("removes onerror from img tags", () => {
      const html = '<img src="x" onerror="evil()" />';
      const result = sanitizeHtmlContent(html);
      expect(result).not.toContain("onerror");
    });

    it("handles HTML-encoded content (decodes entities first)", () => {
      const encoded = "&lt;p&gt;Hello&lt;/p&gt;";
      const result = sanitizeHtmlContent(encoded);
      expect(result).toContain("<p>Hello</p>");
    });

    it("allows formatting tags", () => {
      const html =
        "<b>bold</b> <i>italic</i> <u>underline</u> <strong>strong</strong>";
      const result = sanitizeHtmlContent(html);
      expect(result).toContain("<b>");
      expect(result).toContain("<i>");
      expect(result).toContain("<u>");
      expect(result).toContain("<strong>");
    });

    it("allows heading tags", () => {
      const html =
        "<h1>H1</h1><h2>H2</h2><h3>H3</h3><h4>H4</h4><h5>H5</h5><h6>H6</h6>";
      const result = sanitizeHtmlContent(html);
      expect(result).toContain("<h1>");
      expect(result).toContain("<h2>");
      expect(result).toContain("<h3>");
      expect(result).toContain("<h4>");
      expect(result).toContain("<h5>");
      expect(result).toContain("<h6>");
    });

    it("allows list elements", () => {
      const html =
        "<ul><li>Item 1</li><li>Item 2</li></ul><ol><li>First</li></ol>";
      const result = sanitizeHtmlContent(html);
      expect(result).toContain("<ul>");
      expect(result).toContain("<ol>");
      expect(result).toContain("<li>");
    });

    it("allows blockquote and code elements", () => {
      const html = "<blockquote>Quote</blockquote><pre><code>code</code></pre>";
      const result = sanitizeHtmlContent(html);
      expect(result).toContain("<blockquote>");
      expect(result).toContain("<pre>");
      expect(result).toContain("<code>");
    });

    it("removes form elements", () => {
      const html =
        '<form action="/submit"><input type="text" /><button>Submit</button></form>';
      const result = sanitizeHtmlContent(html);
      expect(result).not.toContain("<form");
      expect(result).not.toContain("<input");
    });

    it("handles complex email HTML structure", () => {
      const emailHtml = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <style>body { font-family: Arial; }</style>
        </head>
        <body>
          <div style="max-width: 600px; margin: 0 auto;">
            <h1>Welcome!</h1>
            <p>Thank you for signing up.</p>
            <a href="https://example.com/verify" onclick="track()">Verify Email</a>
            <script>trackPageView()</script>
          </div>
        </body>
        </html>
      `;
      const result = sanitizeHtmlContent(emailHtml);
      expect(result).not.toContain("<style>");
      expect(result).not.toContain("<script>");
      expect(result).not.toContain("onclick");
      expect(result).not.toContain("max-width");
      expect(result).toContain("<h1>Welcome!</h1>");
      expect(result).toContain("<p>Thank you for signing up.</p>");
      expect(result).toContain('target="_blank"');
    });

    describe("server-side behavior", () => {
      const originalWindow = global.window;

      beforeEach(() => {
        // @ts-expect-error - simulating server environment
        delete global.window;
      });

      afterEach(() => {
        global.window = originalWindow;
      });

      it("returns empty string on server side to avoid hydration mismatch", () => {
        expect(sanitizeHtmlContent("<p>Content</p>")).toBe("");
        expect(
          sanitizeHtmlContent("<!DOCTYPE html><html><body>Test</body></html>"),
        ).toBe("");
      });
    });
  });
});
