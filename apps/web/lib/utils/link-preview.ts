/**
 * Link Preview Utilities
 *
 * Extracts Open Graph, Twitter Card, and basic HTML metadata from URLs
 * for displaying rich link previews in messages.
 */

export interface LinkPreviewData {
  url: string;
  title: string | null;
  description: string | null;
  image: string | null;
  siteName: string | null;
  favicon: string | null;
  type: string | null;
}

/**
 * URL regex pattern for detecting links in text
 * Matches http/https URLs with optional www
 */
export const URL_REGEX =
  /https?:\/\/(?:www\.)?[-a-zA-Z0-9@:%._+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b(?:[-a-zA-Z0-9()@:%_+.~#?&/=]*)/gi;

/**
 * Extract all URLs from a text string
 */
export function extractUrls(text: string): string[] {
  const matches = text.match(URL_REGEX);
  return matches ? [...new Set(matches)] : [];
}

/**
 * Check if an IP address is private/internal (SSRF protection)
 */
function isPrivateIP(hostname: string): boolean {
  // IPv4 private ranges
  const ipv4Patterns = [
    /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/,           // 10.0.0.0/8
    /^172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}$/, // 172.16.0.0/12
    /^192\.168\.\d{1,3}\.\d{1,3}$/,              // 192.168.0.0/16
    /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/,          // 127.0.0.0/8 (loopback)
    /^169\.254\.\d{1,3}\.\d{1,3}$/,              // 169.254.0.0/16 (link-local, cloud metadata)
    /^0\.0\.0\.0$/,                              // 0.0.0.0
  ];

  // IPv6 private/local addresses
  const ipv6Patterns = [
    /^::1$/i,                                    // IPv6 loopback
    /^fe80:/i,                                   // IPv6 link-local
    /^fc00:/i,                                   // IPv6 unique local
    /^fd00:/i,                                   // IPv6 unique local
    /^\[::1\]$/i,                                // IPv6 loopback with brackets
    /^\[fe80:/i,                                 // IPv6 link-local with brackets
  ];

  return (
    ipv4Patterns.some((pattern) => pattern.test(hostname)) ||
    ipv6Patterns.some((pattern) => pattern.test(hostname))
  );
}

/**
 * Check if a URL is from a domain we should skip previewing
 * (e.g., internal links, private IPs, known problematic domains)
 *
 * SECURITY: This function is critical for SSRF protection
 */
export function shouldSkipPreview(url: string): boolean {
  const skipDomains = [
    'localhost',
    'appmeee.com', // Our own domain
  ];

  try {
    const urlObj = new URL(url);
    const hostname = urlObj.hostname;

    // Block private/internal IPs (SSRF protection)
    if (isPrivateIP(hostname)) {
      return true;
    }

    // Block common internal hostnames
    if (hostname === 'localhost' || hostname.endsWith('.local') || hostname.endsWith('.internal')) {
      return true;
    }

    // Block our own domain and configured skip domains
    return skipDomains.some(
      (domain) =>
        hostname === domain || hostname.endsWith(`.${domain}`)
    );
  } catch {
    return true; // Invalid URL, skip it
  }
}

/**
 * Parse HTML content and extract metadata
 */
export function parseMetadata(html: string, url: string): LinkPreviewData {
  // Helper to extract meta content
  const getMetaContent = (
    html: string,
    patterns: RegExp[]
  ): string | null => {
    for (const pattern of patterns) {
      const match = html.match(pattern);
      if (match?.[1]) {
        return decodeHtmlEntities(match[1].trim());
      }
    }
    return null;
  };

  // Open Graph patterns
  const ogTitle = getMetaContent(html, [
    /<meta[^>]*property=["']og:title["'][^>]*content=["']([^"']+)["']/i,
    /<meta[^>]*content=["']([^"']+)["'][^>]*property=["']og:title["']/i,
  ]);

  const ogDescription = getMetaContent(html, [
    /<meta[^>]*property=["']og:description["'][^>]*content=["']([^"']+)["']/i,
    /<meta[^>]*content=["']([^"']+)["'][^>]*property=["']og:description["']/i,
  ]);

  const ogImage = getMetaContent(html, [
    /<meta[^>]*property=["']og:image["'][^>]*content=["']([^"']+)["']/i,
    /<meta[^>]*content=["']([^"']+)["'][^>]*property=["']og:image["']/i,
  ]);

  const ogSiteName = getMetaContent(html, [
    /<meta[^>]*property=["']og:site_name["'][^>]*content=["']([^"']+)["']/i,
    /<meta[^>]*content=["']([^"']+)["'][^>]*property=["']og:site_name["']/i,
  ]);

  const ogType = getMetaContent(html, [
    /<meta[^>]*property=["']og:type["'][^>]*content=["']([^"']+)["']/i,
    /<meta[^>]*content=["']([^"']+)["'][^>]*property=["']og:type["']/i,
  ]);

  // Twitter Card patterns (fallback)
  const twitterTitle = getMetaContent(html, [
    /<meta[^>]*name=["']twitter:title["'][^>]*content=["']([^"']+)["']/i,
    /<meta[^>]*content=["']([^"']+)["'][^>]*name=["']twitter:title["']/i,
  ]);

  const twitterDescription = getMetaContent(html, [
    /<meta[^>]*name=["']twitter:description["'][^>]*content=["']([^"']+)["']/i,
    /<meta[^>]*content=["']([^"']+)["'][^>]*name=["']twitter:description["']/i,
  ]);

  const twitterImage = getMetaContent(html, [
    /<meta[^>]*name=["']twitter:image["'][^>]*content=["']([^"']+)["']/i,
    /<meta[^>]*content=["']([^"']+)["'][^>]*name=["']twitter:image["']/i,
  ]);

  // Basic HTML fallbacks
  const htmlTitle = html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1]?.trim();

  const metaDescription = getMetaContent(html, [
    /<meta[^>]*name=["']description["'][^>]*content=["']([^"']+)["']/i,
    /<meta[^>]*content=["']([^"']+)["'][^>]*name=["']description["']/i,
  ]);

  // Favicon
  const faviconMatch = html.match(
    /<link[^>]*rel=["'](?:shortcut )?icon["'][^>]*href=["']([^"']+)["']/i
  );
  let favicon = faviconMatch?.[1] || null;

  // Resolve relative URLs
  const baseUrl = new URL(url);
  if (favicon && !favicon.startsWith('http')) {
    favicon = new URL(favicon, baseUrl.origin).href;
  }

  let image = ogImage || twitterImage;
  if (image && !image.startsWith('http')) {
    image = new URL(image, baseUrl.origin).href;
  }

  return {
    url,
    title: ogTitle || twitterTitle || htmlTitle || null,
    description:
      ogDescription || twitterDescription || metaDescription || null,
    image,
    siteName: ogSiteName || baseUrl.hostname,
    favicon: favicon || `${baseUrl.origin}/favicon.ico`,
    type: ogType || null,
  };
}

/**
 * Decode HTML entities
 */
function decodeHtmlEntities(text: string): string {
  const entities: Record<string, string> = {
    '&amp;': '&',
    '&lt;': '<',
    '&gt;': '>',
    '&quot;': '"',
    '&#39;': "'",
    '&nbsp;': ' ',
    '&#x27;': "'",
    '&#x2F;': '/',
  };

  return text.replace(
    /&(?:amp|lt|gt|quot|nbsp|#39|#x27|#x2F);/g,
    (match) => entities[match] || match
  );
}

/**
 * In-memory cache for link previews (simple TTL cache)
 * In production, consider using Redis or database caching
 */
const previewCache = new Map<
  string,
  { data: LinkPreviewData; timestamp: number }
>();
const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours

export function getCachedPreview(url: string): LinkPreviewData | null {
  const cached = previewCache.get(url);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return cached.data;
  }
  if (cached) {
    previewCache.delete(url); // Expired
  }
  return null;
}

export function setCachedPreview(url: string, data: LinkPreviewData): void {
  // Limit cache size to prevent memory issues
  if (previewCache.size > 1000) {
    // Remove oldest entries
    const entries = [...previewCache.entries()];
    entries.sort((a, b) => a[1].timestamp - b[1].timestamp);
    for (let i = 0; i < 100; i++) {
      previewCache.delete(entries[i][0]);
    }
  }
  previewCache.set(url, { data, timestamp: Date.now() });
}
