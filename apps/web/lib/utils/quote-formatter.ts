/**
 * Quote Formatter Utility
 *
 * Formats quoted text for different messaging platforms.
 * Each platform has its own quoting convention:
 * - Email: HTML blockquote
 * - Slack/Discord: Markdown quote (> prefix)
 * - Plain text: Quoted with quotation marks
 */

export type PlatformType =
  | "GMAIL"
  | "SLACK"
  | "DISCORD"
  | "IMESSAGE"
  | "MATRIX"
  | "WHATSAPP"
  | "email"
  | "slack"
  | "discord"
  | "imessage"
  | "matrix"
  | "whatsapp";

export interface QuoteOptions {
  /**
   * The text to quote
   */
  text: string;
  /**
   * The name of the person being quoted (optional)
   */
  author?: string;
  /**
   * Timestamp of the original message (optional)
   */
  timestamp?: Date | string;
  /**
   * Whether to include attribution line
   * @default true
   */
  includeAttribution?: boolean;
  /**
   * Maximum length before truncating the quote
   * @default undefined (no truncation)
   */
  maxLength?: number;
}

export interface FormattedQuote {
  /**
   * The formatted quote text
   */
  quote: string;
  /**
   * HTML version for rich text editors (if applicable)
   */
  html?: string;
  /**
   * Plain text version
   */
  plainText: string;
  /**
   * Whether the quote was truncated
   */
  wasTruncated: boolean;
}

/**
 * Normalize platform type to lowercase
 */
function normalizePlatform(platform: PlatformType): string {
  return platform.toLowerCase();
}

/**
 * Truncate text to a maximum length, adding ellipsis if needed
 */
function truncateText(
  text: string,
  maxLength: number,
): { text: string; wasTruncated: boolean } {
  if (text.length <= maxLength) {
    return { text, wasTruncated: false };
  }

  // Find a good breaking point (end of sentence or word)
  let breakPoint = maxLength;

  // Try to break at sentence end
  const sentenceEnd = text.lastIndexOf(".", maxLength);
  if (sentenceEnd > maxLength * 0.5) {
    breakPoint = sentenceEnd + 1;
  } else {
    // Try to break at word boundary
    const wordEnd = text.lastIndexOf(" ", maxLength);
    if (wordEnd > maxLength * 0.5) {
      breakPoint = wordEnd;
    }
  }

  return {
    text: text.substring(0, breakPoint).trim() + "...",
    wasTruncated: true,
  };
}

/**
 * Format attribution line
 */
function formatAttribution(author?: string, timestamp?: Date | string): string {
  const parts: string[] = [];

  if (author) {
    parts.push(author);
  }

  if (timestamp) {
    const date =
      typeof timestamp === "string" ? new Date(timestamp) : timestamp;
    const formattedDate = date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year:
        date.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined,
    });
    const formattedTime = date.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    });
    parts.push(`${formattedDate} at ${formattedTime}`);
  }

  if (parts.length === 0) {
    return "";
  }

  return parts.join(" wrote on ");
}

/**
 * Format quote for Email (HTML blockquote)
 */
export function formatEmailQuote(options: QuoteOptions): FormattedQuote {
  const {
    text,
    author,
    timestamp,
    includeAttribution = true,
    maxLength,
  } = options;

  let quotedText = text;
  let wasTruncated = false;

  if (maxLength) {
    const result = truncateText(text, maxLength);
    quotedText = result.text;
    wasTruncated = result.wasTruncated;
  }

  // Escape HTML entities
  const escapedText = quotedText
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/\n/g, "<br/>");

  const attribution = includeAttribution
    ? formatAttribution(author, timestamp)
    : "";
  const attributionHtml = attribution
    ? `<div style="color: #666; font-size: 12px; margin-bottom: 4px;">${attribution}:</div>`
    : "";

  const html = `
<blockquote style="margin: 0 0 16px 0; padding: 8px 12px; border-left: 3px solid #ccc; color: #666; background-color: #f9f9f9;">
  ${attributionHtml}
  <div>${escapedText}</div>
</blockquote>
<br/>
`.trim();

  // Plain text version with indentation
  const attributionPlain = attribution ? `${attribution}:\n` : "";
  const indentedText = quotedText
    .split("\n")
    .map((line) => `> ${line}`)
    .join("\n");
  const plainText = `${attributionPlain}${indentedText}\n\n`;

  return {
    quote: plainText,
    html,
    plainText,
    wasTruncated,
  };
}

/**
 * Format quote for Markdown-based platforms (Slack, Discord)
 */
export function formatMarkdownQuote(options: QuoteOptions): FormattedQuote {
  const {
    text,
    author,
    timestamp,
    includeAttribution = true,
    maxLength,
  } = options;

  let quotedText = text;
  let wasTruncated = false;

  if (maxLength) {
    const result = truncateText(text, maxLength);
    quotedText = result.text;
    wasTruncated = result.wasTruncated;
  }

  const attribution = includeAttribution
    ? formatAttribution(author, timestamp)
    : "";
  const attributionLine = attribution ? `*${attribution}:*\n` : "";

  // Format each line with > prefix
  const quotedLines = quotedText
    .split("\n")
    .map((line) => `> ${line}`)
    .join("\n");

  const quote = `${attributionLine}${quotedLines}\n\n`;

  return {
    quote,
    plainText: quote,
    wasTruncated,
  };
}

/**
 * Format quote for plain text / iMessage / SMS
 */
export function formatPlainTextQuote(options: QuoteOptions): FormattedQuote {
  const {
    text,
    author,
    timestamp,
    includeAttribution = true,
    maxLength,
  } = options;

  let quotedText = text;
  let wasTruncated = false;

  if (maxLength) {
    const result = truncateText(text, maxLength);
    quotedText = result.text;
    wasTruncated = result.wasTruncated;
  }

  const attribution = includeAttribution
    ? formatAttribution(author, timestamp)
    : "";
  const attributionLine = attribution ? `${attribution} said:\n` : "";

  // Wrap in quotation marks
  const quote = `${attributionLine}"${quotedText}"\n\n`;

  return {
    quote,
    plainText: quote,
    wasTruncated,
  };
}

/**
 * Format quote for WhatsApp (similar to plain text but with slight differences)
 */
export function formatWhatsAppQuote(options: QuoteOptions): FormattedQuote {
  const { text, author, includeAttribution = true, maxLength } = options;

  let quotedText = text;
  let wasTruncated = false;

  if (maxLength) {
    const result = truncateText(text, maxLength);
    quotedText = result.text;
    wasTruncated = result.wasTruncated;
  }

  const attribution = includeAttribution && author ? `*${author}:*\n` : "";

  // WhatsApp uses italic for quotes in informal contexts
  const quote = `${attribution}_"${quotedText}"_\n\n`;

  return {
    quote,
    plainText: `${attribution}"${quotedText}"\n\n`,
    wasTruncated,
  };
}

/**
 * Format quote for Matrix (uses Markdown-like syntax)
 */
export function formatMatrixQuote(options: QuoteOptions): FormattedQuote {
  // Matrix uses similar Markdown syntax to Discord/Slack
  return formatMarkdownQuote(options);
}

/**
 * Format quote for any platform
 * Automatically selects the appropriate formatter based on platform type
 */
export function formatQuote(
  platform: PlatformType,
  options: QuoteOptions,
): FormattedQuote {
  const normalizedPlatform = normalizePlatform(platform);

  switch (normalizedPlatform) {
    case "gmail":
    case "email":
      return formatEmailQuote(options);

    case "slack":
    case "discord":
      return formatMarkdownQuote(options);

    case "matrix":
      return formatMatrixQuote(options);

    case "whatsapp":
      return formatWhatsAppQuote(options);

    case "imessage":
    default:
      return formatPlainTextQuote(options);
  }
}

/**
 * Generate a subject line for a reply with quote
 */
export function generateReplySubject(originalSubject?: string): string {
  if (!originalSubject) {
    return "Re: ";
  }

  // Check if already a reply
  if (/^Re:\s*/i.test(originalSubject)) {
    return originalSubject;
  }

  return `Re: ${originalSubject}`;
}

/**
 * Extract a preview of the quoted text (for display)
 */
export function getQuotePreview(text: string, maxLength = 100): string {
  const cleaned = text.replace(/\s+/g, " ").trim();

  if (cleaned.length <= maxLength) {
    return cleaned;
  }

  return cleaned.substring(0, maxLength).trim() + "...";
}
