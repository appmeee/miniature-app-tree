import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { htmlToText } from "../html-to-text";

const htmlToTextCases = [
  {
    name: "returns an empty string for empty input",
    input: "",
    expected: "",
  },
  {
    name: "strips tags and keeps their text",
    input: "<div><span>Nested</span> content</div>",
    expected: "Nested content",
  },
  {
    name: "turns line breaks and closing blocks into new lines",
    input: "Line 1<br/>Line 2<p>Line 3</p><div>Line 4</div><li>Line 5</li>",
    expected: "Line 1\nLine 2Line 3\nLine 4\nLine 5",
  },
  {
    name: "collapses spaces and keeps new lines",
    input: "  Multiple   spaces   <p>Line 1</p>  <p>Line 2</p>",
    expected: "Multiple spaces Line 1\n Line 2",
  },
  {
    name: "decodes common named entities",
    input: "Tom &amp; Jerry &quot;quoted&quot; it&#39;s&nbsp;here",
    expected: 'Tom & Jerry "quoted" it\'s here',
  },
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

describe("htmlToText", () => {
  for (const { name, input, expected } of htmlToTextCases) {
    it(name, () => {
      assert.equal(htmlToText(input), expected);
    });
  }

  it("returns quickly for long input full of unclosed tags", () => {
    const started = performance.now();
    const result = htmlToText(longUnclosedTagInput);
    assert.ok(performance.now() - started < 1000);
    assert.equal(result, "");
  });
});
