import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"
import DOMPurify from "dompurify"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Get the base URL for the application.
 * Uses NEXTAUTH_URL in production, falls back to local.appmeee.com in development.
 */
export function getBaseUrl(): string {
  // Server-side: use environment variable
  if (typeof window === 'undefined') {
    return process.env.NEXTAUTH_URL || 'https://local.appmeee.com:3000'
  }
  // Client-side: use current origin
  return window.location.origin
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
  if (!html) return '';

  // Check if we're in a browser environment
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    // Server-side fallback: use basic regex (less safe, but only for SSR preview)
    let text = html
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/\s+/g, ' ')
      .trim();

    if (maxLength && text.length > maxLength) {
      text = text.substring(0, maxLength) + '...';
    }
    return text;
  }

  // Client-side: Use DOM for safe HTML parsing
  // First sanitize with DOMPurify to prevent script execution
  const clean = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [], // Strip all tags
    KEEP_CONTENT: true // But keep text content
  });

  // Create a temporary element to decode HTML entities
  const temp = document.createElement('div');
  temp.innerHTML = clean;
  let text = temp.textContent || temp.innerText || '';

  // Clean up whitespace
  text = text.replace(/\s+/g, ' ').trim();

  if (maxLength && text.length > maxLength) {
    text = text.substring(0, maxLength) + '...';
  }

  return text;
}