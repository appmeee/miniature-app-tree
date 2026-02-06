import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import DOMPurify from "dompurify";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Get the base URL for the application.
 * Uses NEXTAUTH_URL in production, falls back to local.appmeee.com in development.
 */
export function getBaseUrl(): string {
  // Server-side: use environment variable
  if (typeof window === "undefined") {
    return process.env.NEXTAUTH_URL || "https://local.appmeee.com:3000";
  }
  // Client-side: use current origin
  return window.location.origin;
}

/**
 * Safely convert HTML to plain text for preview display.
 * Uses DOMPurify for safe parsing, avoiding regex-based HTML stripping.
 *
 * @param html - HTML string to convert
 * @param maxLength - Optional max length for truncation
 * @returns Plain text string
 */
export function htmlToText(html: string, maxLength?: number): string {
  if (!html) return "";

  // Check if we're in a browser environment
  if (typeof window === "undefined" || typeof document === "undefined") {
    // Server-side fallback: use basic regex (less safe, but only for SSR preview)
    let text = html
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/\s+/g, " ")
      .trim();

    if (maxLength && text.length > maxLength) {
      text = text.substring(0, maxLength) + "...";
    }
    return text;
  }

  // Client-side: Use DOM for safe HTML parsing
  // First sanitize with DOMPurify to prevent script execution
  const clean = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [], // Strip all tags
    KEEP_CONTENT: true, // But keep text content
  });

  // Create a temporary element to decode HTML entities
  const temp = document.createElement("div");
  temp.innerHTML = clean;
  let text = temp.textContent || temp.innerText || "";

  // Clean up whitespace
  text = text.replace(/\s+/g, " ").trim();

  if (maxLength && text.length > maxLength) {
    text = text.substring(0, maxLength) + "...";
  }

  return text;
}

/**
 * Decode HTML entities in a string.
 * Handles common entities like &lt; &gt; &amp; &quot; &#39; &nbsp;
 */
export function decodeHtmlEntities(html: string): string {
  if (!html) return "";

  // Server-side fallback
  if (typeof document === "undefined") {
    return html
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&amp;/gi, "&")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/&nbsp;/gi, " ")
      .replace(/&#(\d+);/g, (_, code) =>
        String.fromCharCode(parseInt(code, 10)),
      )
      .replace(/&#x([0-9a-f]+);/gi, (_, code) =>
        String.fromCharCode(parseInt(code, 16)),
      );
  }

  // Client-side: use DOM for proper decoding
  const textarea = document.createElement("textarea");
  textarea.innerHTML = html;
  return textarea.value;
}

/**
 * Detect if content appears to be HTML (email or rich text).
 * Looks for common HTML patterns like DOCTYPE, tags, or entities.
 * Also detects HTML-encoded content (e.g., &lt;html&gt;).
 */
export function isHtmlContent(content: string): boolean {
  if (!content || typeof content !== "string") return false;

  // Server-side: return false to avoid hydration mismatch
  // (sanitizeHtmlContent returns '' on server, so we need consistency)
  if (typeof window === "undefined") return false;

  // Trim whitespace for more reliable detection
  const trimmed = content.trim();
  if (!trimmed) return false;

  // Check for HTML entities first - if present, content might be HTML-encoded
  const hasHtmlEntities = /&lt;|&gt;|&amp;|&nbsp;|&quot;/.test(trimmed);

  // If content has HTML entities, decode and check
  const contentToCheck = hasHtmlEntities
    ? decodeHtmlEntities(trimmed)
    : trimmed;

  // Quick check: if content starts with < and contains >, likely HTML
  if (contentToCheck.startsWith("<") && contentToCheck.includes(">")) {
    // Verify it's an actual tag, not just random < > characters
    if (/^<[a-z!][^>]*>/i.test(contentToCheck)) {
      return true;
    }
  }

  // Also check if content CONTAINS HTML tags anywhere (not just at start)
  // This catches cases like plain text followed by HTML signature
  if (/<[a-z][^>]*>/i.test(contentToCheck)) {
    return true;
  }

  // Check for common HTML indicators
  const htmlPatterns = [
    /<!DOCTYPE/i, // Any DOCTYPE
    /<html[\s>]/i,
    /<body[\s>]/i,
    /<head[\s>]/i,
    /<table[\s>]/i,
    /<div[\s>]/i,
    /<div\s+[^>]*>/i, // div with attributes like <div dir="auto">
    /<span[\s>]/i,
    /<p[\s>]/i,
    /<p\s+[^>]*>/i, // p with attributes
    /<br\s*\/?>/i,
    /<img[\s>]/i,
    /<a\s+href/i,
    /<style[\s>]/i,
    /<blockquote[\s>]/i,
    /<ul[\s>]/i,
    /<ol[\s>]/i,
    /class="[^"]*gmail[^"]*"/i, // Gmail-specific classes
    /class='[^']*gmail[^']*'/i,
    /<\/div>/i, // Closing tags indicate HTML
    /<\/p>/i,
    /<\/span>/i,
    /<\/a>/i,
    /<\/table>/i,
  ];

  return htmlPatterns.some((pattern) => pattern.test(contentToCheck));
}

/**
 * Sanitize HTML content for safe rendering in the inbox.
 * Extracts body content, allows safe tags, and ensures responsive layout.
 * Also handles HTML-encoded content (decodes entities first).
 */
export function sanitizeHtmlContent(html: string): string {
  if (!html) return "";

  // Check if we're in a browser environment
  if (typeof window === "undefined") {
    // Server-side: return empty to avoid hydration mismatch
    return "";
  }

  let content = html;

  // Decode HTML entities if content appears to be HTML-encoded
  // This handles cases where HTML was stored with entities like &lt;html&gt;
  if (/&lt;|&gt;/.test(content)) {
    content = decodeHtmlEntities(content);
  }

  // Remove DOCTYPE declaration
  content = content.replace(/<!DOCTYPE[^>]*>/gi, "");

  // Extract body content if present
  const bodyMatch = content.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  if (bodyMatch) {
    content = bodyMatch[1];
  } else {
    // Remove html/head tags if no body found
    content = content.replace(/<html[^>]*>/gi, "");
    content = content.replace(/<\/html>/gi, "");
    content = content.replace(/<head[^>]*>[\s\S]*?<\/head>/gi, "");
  }

  const config = {
    ALLOWED_TAGS: [
      "a",
      "b",
      "br",
      "div",
      "em",
      "h1",
      "h2",
      "h3",
      "h4",
      "h5",
      "h6",
      "i",
      "img",
      "li",
      "ol",
      "p",
      "span",
      "strong",
      "table",
      "tbody",
      "td",
      "th",
      "thead",
      "tr",
      "u",
      "ul",
      "blockquote",
      "pre",
      "code",
      "hr",
      "center",
      "font",
    ],
    ALLOWED_ATTR: [
      "href",
      "src",
      "alt",
      "title",
      "style",
      "class",
      "target",
      "rel",
      "align",
      "valign",
      "bgcolor",
      "color",
      "border",
      "cellpadding",
      "cellspacing",
    ],
    ADD_ATTR: ["target"],
    FORBID_TAGS: [
      "script",
      "iframe",
      "object",
      "embed",
      "form",
      "input",
      "style",
    ],
    FORBID_ATTR: ["onclick", "onerror", "onload", "onmouseover"],
  };

  let sanitized = DOMPurify.sanitize(content, config);

  // Strip width-related inline styles for responsive layout
  sanitized = sanitized.replace(
    /style="([^"]*)"/gi,
    (match, styles: string) => {
      const cleanedStyles = styles
        .split(";")
        .filter((s: string) => {
          const prop = s.trim().toLowerCase();
          return (
            !prop.startsWith("width") &&
            !prop.startsWith("min-width") &&
            !prop.startsWith("max-width")
          );
        })
        .join(";");
      return cleanedStyles ? `style="${cleanedStyles}"` : "";
    },
  );

  // Open links in new tab
  sanitized = sanitized.replace(
    /<a\s+(?![^>]*target=)/gi,
    '<a target="_blank" rel="noopener noreferrer" ',
  );

  return sanitized;
}
