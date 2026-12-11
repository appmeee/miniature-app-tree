import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { safeFetch } from "@/lib/security/safe-fetch";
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
    const response = await safeFetch(url, {
      timeoutMs: 5000,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; AppMeeeBot/1.0; +https://appmeee.com/bot)",
        Accept: "text/html,application/xhtml+xml",
      },
    });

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
    if (
      error instanceof Error &&
      error.name !== "AbortError" &&
      error.name !== "TimeoutError"
    ) {
      console.error(`Failed to fetch preview for ${url}:`, error.message);
    }
    return null;
  }
}
