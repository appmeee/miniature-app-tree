import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import {
  executeUnifiedSearch,
  generateDeepLink,
  type SearchOptions,
  type SearchablePlatform,
  SEARCHABLE_PLATFORMS,
} from "@/lib/agent/capabilities/unified-search";
import { z } from "zod";
import { aiConnectionFailureResponse } from "@/lib/ai/connection-failure-response";

const askSchema = z.object({
  query: z.string().min(1).max(500),
  // Optional filters
  platforms: z
    .array(z.enum(SEARCHABLE_PLATFORMS as unknown as [string, ...string[]]))
    .optional(),
  dateRange: z.enum(["today", "week", "month", "all"]).optional(),
  maxResults: z.number().min(1).max(50).optional(),
});

/**
 * POST /api/ai/ask
 *
 * Cross-platform AI search endpoint.
 * Accepts natural language queries and returns synthesized answers with citations.
 *
 * Request body:
 * {
 *   query: string,           // Natural language question
 *   platforms?: string[],    // Filter to specific platforms
 *   dateRange?: string,      // 'today' | 'week' | 'month' | 'all'
 *   maxResults?: number      // Max results to return (default 15)
 * }
 *
 * Example queries:
 * - "What did John say about the budget?"
 * - "Find emails from Sarah last week"
 * - "Summarize my conversation with the marketing team"
 * - "When is my meeting with the engineering team?"
 * - "Who mentioned the product launch?"
 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const validationResult = askSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        { error: "Invalid request", details: validationResult.error.issues },
        { status: 400 },
      );
    }

    const { query, platforms, dateRange, maxResults } = validationResult.data;

    console.log("[Ask AI] Processing query:", {
      query,
      userId: session.user.id,
      platforms,
      dateRange,
    });

    // Build search options
    const options: SearchOptions = {
      platforms: platforms as SearchablePlatform[] | undefined,
      dateRange,
      maxResults,
    };

    // Execute unified search
    const result = await executeUnifiedSearch(query, session.user.id, options);

    // Transform results for API response
    const transformedResults = result.results.map((r) => ({
      id: r.id,
      citation: r.citationNumber,
      sender: r.sender,
      senderEmail: r.senderEmail,
      platform: r.platform,
      conversationId: r.conversationId,
      conversationTitle: r.conversationTitle,
      timestamp: r.timestamp,
      snippet: r.snippet,
      relevance: r.relevanceScore,
      deepLink: generateDeepLink(r),
      metadata: r.metadata,
    }));

    return NextResponse.json({
      // AI-generated answer with citations
      answer: result.answer,

      // Search results with citations
      results: transformedResults,

      // Parsed intent for transparency
      intent: {
        people: result.intent.people,
        topics: result.intent.topics,
        timeframe: result.intent.timeframe
          ? {
              type: result.intent.timeframe.type,
              value: result.intent.timeframe.value,
            }
          : null,
        platforms: result.intent.platforms || null,
        searchType: result.intent.searchType,
        questionType: result.intent.questionType,
      },

      // Confidence score (0-1)
      confidence: result.confidence,

      // Search metadata
      metadata: {
        totalResults: result.searchMetadata.totalResultsFound,
        platformsSearched: result.searchMetadata.platformsSearched,
        searchDurationMs: result.searchMetadata.searchDurationMs,
        hasMoreResults: result.searchMetadata.hasMoreResults,
      },

      // Echo back the original query
      query,
    });
  } catch (error) {
    const connectionFailure = aiConnectionFailureResponse(error);
    if (connectionFailure) return connectionFailure;
    console.error("[Ask AI] Error:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request", details: error.issues },
        { status: 400 },
      );
    }

    return NextResponse.json(
      { error: "Search failed" },
      { status: 500 },
    );
  }
}

/**
 * GET /api/ai/ask?q=query&platforms=gmail,slack&dateRange=week
 *
 * Simple GET endpoint for quick searches (e.g., from URL or browser)
 *
 * Query parameters:
 * - q: Search query (required)
 * - platforms: Comma-separated list of platforms to search
 * - dateRange: 'today' | 'week' | 'month' | 'all'
 */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const query = searchParams.get("q");
    const platformsParam = searchParams.get("platforms");
    const dateRange = searchParams.get("dateRange") as
      | "today"
      | "week"
      | "month"
      | "all"
      | null;

    if (!query || query.length < 1) {
      return NextResponse.json(
        { error: 'Query parameter "q" is required' },
        { status: 400 },
      );
    }

    if (query.length > 500) {
      return NextResponse.json(
        { error: "Query too long (max 500 characters)" },
        { status: 400 },
      );
    }

    // Parse platforms
    let platforms: SearchablePlatform[] | undefined;
    if (platformsParam) {
      const platformList = platformsParam
        .split(",")
        .map((p) => p.trim().toLowerCase());
      const validPlatforms = platformList.filter((p) =>
        (SEARCHABLE_PLATFORMS as readonly string[]).includes(p),
      );
      if (validPlatforms.length > 0) {
        platforms = validPlatforms as SearchablePlatform[];
      }
    }

    // Build options
    const options: SearchOptions = {
      platforms,
      dateRange: dateRange || undefined,
    };

    const result = await executeUnifiedSearch(query, session.user.id, options);

    return NextResponse.json({
      answer: result.answer,
      results: result.results.slice(0, 10).map((r) => ({
        id: r.id,
        citation: r.citationNumber,
        sender: r.sender,
        platform: r.platform,
        conversationId: r.conversationId,
        conversationTitle: r.conversationTitle,
        snippet: r.snippet,
        timestamp: r.timestamp,
        deepLink: generateDeepLink(r),
      })),
      confidence: result.confidence,
      metadata: {
        totalResults: result.searchMetadata.totalResultsFound,
        platformsSearched: result.searchMetadata.platformsSearched,
        searchDurationMs: result.searchMetadata.searchDurationMs,
      },
    });
  } catch (error) {
    const connectionFailure = aiConnectionFailureResponse(error);
    if (connectionFailure) return connectionFailure;
    console.error("[Ask AI GET] Error:", error);
    return NextResponse.json({ error: "Search failed" }, { status: 500 });
  }
}
