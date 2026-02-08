/**
 * Email Reader Utilities
 *
 * Content processing and sanitization utilities for email display.
 */

import { htmlToText } from "@/lib/utils";

// Safe HTML-to-text stripping using DOM-based parsing
export const stripHtmlForPreview = htmlToText;

/**
 * Clean email body content by stripping raw SMTP headers
 * Emails often include technical headers in forwarded/bounced messages
 * This extracts just the human-readable content
 */
export function cleanEmailContent(content: string | undefined): string {
  if (!content) return "";

  let cleaned = content;

  // Common markers for where raw headers begin in bounced/forwarded emails
  const headerMarkers = [
    "----- Original message -----",
    "--- Original message ---",
    "---------- Original Message ----------",
    "---------- Forwarded message ---------",
    "-------- Original Message --------",
  ];

  // Find the earliest marker and cut content there
  let cutIndex = cleaned.length;
  for (const marker of headerMarkers) {
    const idx = cleaned.indexOf(marker);
    if (idx !== -1 && idx < cutIndex) {
      cutIndex = idx;
    }
  }
  cleaned = cleaned.substring(0, cutIndex).trim();

  // Also strip any raw SMTP headers that might appear inline
  // These patterns match common email header formats
  const headerPatterns = [
    /^X-Received:.*$/gm,
    /^X-Google-.*:.*$/gm,
    /^X-Gm-.*:.*$/gm,
    /^ARC-.*:.*$/gm,
    /^DKIM-Signature:.*$/gm,
    /^Received-SPF:.*$/gm,
    /^Authentication-Results:.*$/gm,
    /^Return-Path:.*$/gm,
    /^Received:.*by.*$/gm,
    /^MIME-Version:.*$/gm,
    /^Content-Type:.*boundary=.*$/gm,
    /^Message-ID:.*$/gm,
    /^\s+[a-zA-Z0-9+/=]+$/gm, // Base64 encoded lines
    /^\s+b=[a-zA-Z0-9+/=]+;?$/gm, // DKIM b= parameters
    /^\s+h=[a-zA-Z0-9:+-]+;?$/gm, // DKIM h= parameters
  ];

  for (const pattern of headerPatterns) {
    cleaned = cleaned.replace(pattern, "");
  }

  // Remove excessive whitespace created by stripping headers
  cleaned = cleaned.replace(/\n{3,}/g, "\n\n").trim();

  // Decode HTML entities (Gmail snippets contain entities like &#39;)
  cleaned = cleaned
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ");

  return cleaned;
}
