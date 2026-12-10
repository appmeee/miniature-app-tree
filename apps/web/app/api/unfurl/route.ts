import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import {
  rateLimiters,
  getClientIP,
  rateLimitResponse,
} from "@/lib/security/rate-limit";
import {
  parseMetadata,
  shouldSkipPreview,
  getCachedPreview,
  setCachedPreview,
  type LinkPreviewData,
} from "@/lib/utils/link-preview";

const unfurlSchema = z.object({
  url: z.string().url("Invalid URL"),
});

const batchUnfurlSchema = z.object({
  urls: z.array(z.string().url()).max(5, "Maximum 5 URLs per request"),
});

/**
 * POST /api/unfurl
 *
 * Fetches metadata from a URL for link preview.
 * Supports single URL or batch of up to 5 URLs.
 */
export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Rate limit by IP (more permissive since this is for UX)
  const ip = getClientIP(request);
  const rateLimit = await rateLimiters.apiRead.check(ip);
  if (!rateLimit.allowed) {
    return rateLimitResponse(rateLimit.resetAt);
  }

  try {
    const body = await request.json();

    // Handle batch request
    if ("urls" in body) {
      const { urls } = batchUnfurlSchema.parse(body);
      const results: Record<string, LinkPreviewData | null> = {};

      await Promise.all(
        urls.map(async (url) => {
          results[url] = await fetchPreview(url);
        }),
      );

      return NextResponse.json({ previews: results });
    }

    // Handle single URL request
    const { url } = unfurlSchema.parse(body);
    const preview = await fetchPreview(url);

    if (!preview) {
      return NextResponse.json(
        { error: "Could not fetch preview for this URL" },
        { status: 404 },
      );
    }

    return NextResponse.json({ preview });
  } catch (error) {
    console.error("Unfurl error:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0].message },
        { status: 400 },
      );
    }

    return NextResponse.json(
      { error: "Failed to fetch link preview" },
      { status: 500 },
    );
  }
}

/**
 * Fetch preview for a single URL
 */
async function fetchPreview(url: string): Promise<LinkPreviewData | null> {
  // Check if we should skip this URL
  if (shouldSkipPreview(url)) {
    return null;
  }

  // Check cache first
  const cached = getCachedPreview(url);
  if (cached) {
    return cached;
  }

  try {
    // Fetch the URL with a timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000); // 5 second timeout

    let response = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; AppMeeeBot/1.0; +https://appmeee.com/bot)",
        Accept: "text/html,application/xhtml+xml",
      },
      redirect: "manual",
    });

    // Follow redirects manually with SSRF check on each hop (max 5)
    let redirectCount = 0;
    while (
      redirectCount < 5 &&
      response.status >= 300 &&
      response.status < 400
    ) {
      const location = response.headers.get("location");
      if (!location) break;

      const redirectUrl = new URL(location, url).href;
      if (shouldSkipPreview(redirectUrl)) {
        clearTimeout(timeoutId);
        return null;
      }

      response = await fetch(redirectUrl, {
        signal: controller.signal,
        headers: {
          "User-Agent":
            "Mozilla/5.0 (compatible; AppMeeeBot/1.0; +https://appmeee.com/bot)",
          Accept: "text/html,application/xhtml+xml",
        },
        redirect: "manual",
      });
      redirectCount++;
    }

    clearTimeout(timeoutId);

    if (!response.ok) {
      return null;
    }

    // Only process HTML content
    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("text/html")) {
      return null;
    }

    // Limit response size to prevent memory issues
    const text = await response.text();
    const html = text.slice(0, 100000); // Only parse first 100KB

    const preview = parseMetadata(html, url);

    // Cache the result
    setCachedPreview(url, preview);

    return preview;
  } catch (error) {
    // Don't log abort errors (timeout)
    if (error instanceof Error && error.name !== "AbortError") {
      console.error(`Failed to fetch preview for ${url}:`, error.message);
    }
    return null;
  }
}
