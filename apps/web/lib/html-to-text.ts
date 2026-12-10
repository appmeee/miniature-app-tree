type ScriptState = "data" | "escaped" | "doubleEscaped";

type Markup = { end: number; text: string };

const LINE_BREAK_START_TAGS = new Set(["br"]);
const LINE_BREAK_END_TAGS = new Set(["p", "div", "li"]);
const SKIPPED_RAW_TEXT_TAGS = new Set([
  "style",
  "title",
  "iframe",
  "noembed",
  "noframes",
  "xmp",
]);

const NAMED_ENTITIES = new Map<string, string>([
  ["amp", "&"],
  ["AMP", "&"],
  ["lt", "<"],
  ["LT", "<"],
  ["gt", ">"],
  ["GT", ">"],
  ["quot", '"'],
  ["QUOT", '"'],
  ["apos", "'"],
  ["nbsp", " "],
  ["copy", "©"],
  ["reg", "®"],
  ["trade", "™"],
  ["hellip", "…"],
  ["mdash", "—"],
  ["ndash", "–"],
  ["lsquo", "‘"],
  ["rsquo", "’"],
  ["sbquo", "‚"],
  ["ldquo", "“"],
  ["rdquo", "”"],
  ["bdquo", "„"],
  ["bull", "•"],
  ["middot", "·"],
  ["laquo", "«"],
  ["raquo", "»"],
  ["euro", "€"],
  ["pound", "£"],
  ["cent", "¢"],
  ["yen", "¥"],
  ["deg", "°"],
  ["times", "×"],
  ["divide", "÷"],
  ["shy", "­"],
  ["ensp", " "],
  ["emsp", " "],
  ["thinsp", " "],
  ["zwnj", "‌"],
  ["zwj", "‍"],
]);

const WINDOWS_1252_CODE_POINTS = new Map<number, number>([
  [0x80, 0x20ac],
  [0x82, 0x201a],
  [0x83, 0x0192],
  [0x84, 0x201e],
  [0x85, 0x2026],
  [0x86, 0x2020],
  [0x87, 0x2021],
  [0x88, 0x02c6],
  [0x89, 0x2030],
  [0x8a, 0x0160],
  [0x8b, 0x2039],
  [0x8c, 0x0152],
  [0x8e, 0x017d],
  [0x91, 0x2018],
  [0x92, 0x2019],
  [0x93, 0x201c],
  [0x94, 0x201d],
  [0x95, 0x2022],
  [0x96, 0x2013],
  [0x97, 0x2014],
  [0x98, 0x02dc],
  [0x99, 0x2122],
  [0x9a, 0x0161],
  [0x9b, 0x203a],
  [0x9c, 0x0153],
  [0x9e, 0x017e],
  [0x9f, 0x0178],
]);

const ENTITY_REFERENCE =
  /&(?:#([0-9]+)|#[xX]([0-9a-fA-F]+)|([A-Za-z][A-Za-z0-9]*));/g;

const REPLACEMENT_CHARACTER = "�";

const isAsciiLetter = (char: string): boolean =>
  (char >= "a" && char <= "z") || (char >= "A" && char <= "Z");

const isTagWhitespace = (char: string): boolean =>
  char === " " ||
  char === "\t" ||
  char === "\n" ||
  char === "\f" ||
  char === "\r";

const isTagNameEnd = (char: string): boolean =>
  isTagWhitespace(char) || char === "/" || char === ">";

const isAttributeNameEnd = (char: string): boolean =>
  isTagNameEnd(char) || char === "=";

const fromCodePoint = (codePoint: number): string => {
  if (codePoint === 0 || codePoint > 0x10ffff) return REPLACEMENT_CHARACTER;
  if (codePoint >= 0xd800 && codePoint <= 0xdfff) return REPLACEMENT_CHARACTER;
  return String.fromCodePoint(
    WINDOWS_1252_CODE_POINTS.get(codePoint) ?? codePoint,
  );
};

const decodeEntities = (text: string): string =>
  text.replace(
    ENTITY_REFERENCE,
    (
      reference: string,
      decimal: string | undefined,
      hexadecimal: string | undefined,
      name: string | undefined,
    ) => {
      if (decimal !== undefined)
        return fromCodePoint(Number.parseInt(decimal, 10));
      if (hexadecimal !== undefined) {
        return fromCodePoint(Number.parseInt(hexadecimal, 16));
      }
      return NAMED_ENTITIES.get(name ?? "") ?? reference;
    },
  );

const normalizeWhitespace = (text: string): string =>
  text
    .replace(/[^\S\n]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

const skipWhitespace = (html: string, start: number): number => {
  let index = start;
  while (index < html.length && isTagWhitespace(html.charAt(index))) index += 1;
  return index;
};

const skipUntil = (
  html: string,
  start: number,
  isEnd: (char: string) => boolean,
): number => {
  let index = start;
  while (index < html.length && !isEnd(html.charAt(index))) index += 1;
  return index;
};

const skipAttributeValue = (html: string, start: number): number => {
  const quote = html.charAt(start);
  if (quote === '"' || quote === "'") {
    const closingQuote = html.indexOf(quote, start + 1);
    return closingQuote === -1 ? html.length : closingQuote + 1;
  }
  return skipUntil(
    html,
    start,
    (char) => isTagWhitespace(char) || char === ">",
  );
};

const skipAttribute = (html: string, start: number): number => {
  const nameEnd = skipUntil(html, start + 1, isAttributeNameEnd);
  const afterName = skipWhitespace(html, nameEnd);
  if (html.charAt(afterName) !== "=") return afterName;
  return skipAttributeValue(html, skipWhitespace(html, afterName + 1));
};

const skipAttributes = (html: string, start: number): number => {
  let index = start;
  while (index < html.length) {
    const char = html.charAt(index);
    if (char === ">") return index + 1;
    if (isTagWhitespace(char) || char === "/") {
      index += 1;
      continue;
    }
    index = skipAttribute(html, index);
  }
  return html.length;
};

const matchesLowerCaseName = (
  html: string,
  start: number,
  lowerCaseName: string,
): boolean => {
  for (let offset = 0; offset < lowerCaseName.length; offset += 1) {
    const code = html.charCodeAt(start + offset);
    const lowerCaseCode = code >= 65 && code <= 90 ? code + 32 : code;
    if (lowerCaseCode !== lowerCaseName.charCodeAt(offset)) return false;
  }
  return true;
};

const isTagAt = (html: string, nameStart: number, name: string): boolean =>
  matchesLowerCaseName(html, nameStart, name) &&
  isTagNameEnd(html.charAt(nameStart + name.length));

const isEndTagAt = (html: string, index: number, name: string): boolean =>
  html.startsWith("</", index) && isTagAt(html, index + 2, name);

const isStartTagAt = (html: string, index: number, name: string): boolean =>
  html.charAt(index) === "<" && isTagAt(html, index + 1, name);

const findRawTextEnd = (html: string, start: number, name: string): number => {
  let index = html.indexOf("</", start);
  while (index !== -1) {
    if (isTagAt(html, index + 2, name)) {
      return skipAttributes(html, index + 2 + name.length);
    }
    index = html.indexOf("</", index + 2);
  }
  return html.length;
};

const closesEscapedScript = (
  html: string,
  index: number,
  dashesFrom: number,
): boolean =>
  html.charAt(index) === ">" &&
  index - 2 >= dashesFrom &&
  html.startsWith("--", index - 2);

const findScriptEnd = (html: string, start: number): number => {
  let state: ScriptState = "data";
  let dashesFrom = start;
  let index = start;
  while (index < html.length) {
    if (state !== "data" && closesEscapedScript(html, index, dashesFrom)) {
      state = "data";
      index += 1;
    } else if (state !== "doubleEscaped" && isEndTagAt(html, index, "script")) {
      return skipAttributes(html, index + "</script".length);
    } else if (state === "data" && html.startsWith("<!--", index)) {
      state = "escaped";
      dashesFrom = index + 2;
      index += "<!--".length;
    } else if (state === "escaped" && isStartTagAt(html, index, "script")) {
      state = "doubleEscaped";
      index += "<script".length + 1;
      dashesFrom = index;
    } else if (state === "doubleEscaped" && isEndTagAt(html, index, "script")) {
      state = "escaped";
      index += "</script".length + 1;
      dashesFrom = index;
    } else {
      index += 1;
    }
  }
  return html.length;
};

const findCommentEnd = (html: string, start: number): number => {
  const contentStart = start + "<!--".length;
  if (html.startsWith(">", contentStart)) return contentStart + 1;
  if (html.startsWith("->", contentStart)) return contentStart + 2;
  let dashes = html.indexOf("--", contentStart);
  while (dashes !== -1) {
    if (html.charAt(dashes + 2) === ">") return dashes + 3;
    if (html.startsWith("!>", dashes + 2)) return dashes + 4;
    dashes = html.indexOf("--", dashes + 1);
  }
  return html.length;
};

const findBogusCommentEnd = (html: string, start: number): number => {
  const closingBracket = html.indexOf(">", start);
  return closingBracket === -1 ? html.length : closingBracket + 1;
};

const readStartTag = (html: string, start: number): Markup => {
  const nameEnd = skipUntil(html, start + 1, isTagNameEnd);
  const name = html.slice(start + 1, nameEnd).toLowerCase();
  const tagEnd = skipAttributes(html, nameEnd);
  const text = LINE_BREAK_START_TAGS.has(name) ? "\n" : "";
  if (name === "script") return { end: findScriptEnd(html, tagEnd), text };
  if (SKIPPED_RAW_TEXT_TAGS.has(name)) {
    return { end: findRawTextEnd(html, tagEnd, name), text };
  }
  return { end: tagEnd, text };
};

const readEndTag = (html: string, start: number): Markup => {
  const nameEnd = skipUntil(html, start + 2, isTagNameEnd);
  const name = html.slice(start + 2, nameEnd).toLowerCase();
  const text = LINE_BREAK_END_TAGS.has(name) ? "\n" : "";
  return { end: skipAttributes(html, nameEnd), text };
};

const readEndTagOpen = (html: string, start: number): Markup | null => {
  const next = html.charAt(start + 2);
  if (next === "") return null;
  if (isAsciiLetter(next)) return readEndTag(html, start);
  if (next === ">") return { end: start + 3, text: "" };
  return { end: findBogusCommentEnd(html, start + 2), text: "" };
};

const readMarkup = (html: string, start: number): Markup | null => {
  const next = html.charAt(start + 1);
  if (isAsciiLetter(next)) return readStartTag(html, start);
  if (next === "/") return readEndTagOpen(html, start);
  if (next === "?")
    return { end: findBogusCommentEnd(html, start + 2), text: "" };
  if (next !== "!") return null;
  if (html.startsWith("<!--", start)) {
    return { end: findCommentEnd(html, start), text: "" };
  }
  return { end: findBogusCommentEnd(html, start + 2), text: "" };
};

const htmlToPlainText = (html: string): string => {
  const parts: string[] = [];
  let textStart = 0;
  let index = html.indexOf("<");
  while (index !== -1) {
    const markup = readMarkup(html, index);
    if (markup === null) {
      index = html.indexOf("<", index + 1);
      continue;
    }
    parts.push(decodeEntities(html.slice(textStart, index)), markup.text);
    textStart = markup.end;
    index = html.indexOf("<", markup.end);
  }
  parts.push(decodeEntities(html.slice(textStart)));
  return normalizeWhitespace(parts.join(""));
};

export function htmlToText(html: string, maxLength?: number): string {
  if (!html) return "";
  const text = htmlToPlainText(html);
  if (maxLength && text.length > maxLength) {
    return text.substring(0, maxLength) + "...";
  }
  return text;
}
