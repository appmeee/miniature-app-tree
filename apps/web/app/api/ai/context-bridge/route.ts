import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import {
  executeContextBridge,
  type BridgeActionType,
  type BridgeablePlatform,
  BRIDGEABLE_PLATFORMS,
} from "@/lib/agent/capabilities/context-bridge";
import { z } from "zod";
import { aiConnectionFailureResponse } from "@/lib/ai/connection-failure-response";

const bridgeSchema = z.object({
  query: z.string().min(1).max(500),
  // Optional: the platform the user is currently on
  currentPlatform: z
    .enum(BRIDGEABLE_PLATFORMS as unknown as [string, ...string[]])
    .optional(),
});

/**
 * POST /api/ai/context-bridge
 *
 * Cross-platform context bridging endpoint.
 * Accepts natural language requests and returns action routing with pre-filled compose data.
 *
 * Request body:
 * {
 *   query: string,           // Natural language request
 *   currentPlatform?: string // Platform user is currently viewing
 * }
 *
 * Example requests:
 * - "Reply to John's email about the proposal"
 * - "Forward Sarah's message to Mike"
 * - "Send the invoice from last week's email to Tom"
 * - "What was in that Slack thread about deployment?"
 * - "Summarize my conversation with the marketing team"
 *
 * Response:
 * {
 *   intent: {
 *     actionType: "reply" | "forward" | "share" | "summarize" | "view" | "compose",
 *     sourcePlatform?: string,
 *     targetPlatform?: string,
 *     referencedPeople: string[],
 *     topics: string[],
 *     timeframe?: { type, value },
 *     contentType?: string,
 *     confidence: number
 *   },
 *   sourceContent?: {
 *     message?: { id, content, sender, platform, ... },
 *     threadContext?: [...],
 *     attachments?: [...]
 *   },
 *   composeData?: {
 *     to?: string[],
 *     cc?: string[],
 *     subject?: string,
 *     body?: string,
 *     replyToMessageId?: string,
 *     replyToThreadId?: string,
 *     attachments?: [...],
 *     targetPlatform: string,
 *     sourcePlatform?: string
 *   },
 *   summary?: string,
 *   suggestedActions: [...],
 *   confidence: number,
 *   warnings?: string[]
 * }
 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const validationResult = bridgeSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        { error: "Invalid request", details: validationResult.error.issues },
        { status: 400 },
      );
    }

    const { query, currentPlatform } = validationResult.data;

    console.log("[Context Bridge] Processing request:", {
      query,
      userId: session.user.id,
      currentPlatform,
    });

    // Execute context bridge
    const result = await executeContextBridge(
      query,
      session.user.id,
      currentPlatform as BridgeablePlatform | undefined,
    );

    // Transform response for API
    const response = {
      // Parsed intent
      intent: {
        actionType: result.intent.actionType as BridgeActionType,
        sourcePlatform: result.intent.sourcePlatform || null,
        targetPlatform: result.intent.targetPlatform || null,
        referencedPeople: result.intent.referencedPeople,
        topics: result.intent.topics,
        timeframe: result.intent.timeframe
          ? {
              type: result.intent.timeframe.type,
              value: result.intent.timeframe.value,
            }
          : null,
        contentType: result.intent.contentType || null,
        confidence: result.intent.confidence,
      },

      // Source content found
      sourceContent: result.sourceContent
        ? {
            message: result.sourceContent.message
              ? {
                  id: result.sourceContent.message.id,
                  content: result.sourceContent.message.content,
                  sender: result.sourceContent.message.sender,
                  senderEmail: result.sourceContent.message.senderEmail,
                  platform: result.sourceContent.message.platform,
                  conversationId: result.sourceContent.message.conversationId,
                  conversationTitle:
                    result.sourceContent.message.conversationTitle,
                  timestamp: result.sourceContent.message.timestamp,
                  threadId: result.sourceContent.message.threadId,
                }
              : null,
            threadContext: result.sourceContent.threadContext?.map((m) => ({
              id: m.id,
              content: m.content.substring(0, 200),
              sender: m.sender,
              timestamp: m.timestamp,
            })),
            attachments: result.sourceContent.attachments,
            summary: result.sourceContent.summary,
          }
        : null,

      // Pre-filled compose data (ready for compose UI)
      composeData: result.composeData || null,

      // AI summary (for summarize action)
      summary: result.summary || null,

      // Suggested actions for the user
      suggestedActions: result.suggestedActions.map((action) => ({
        label: action.label,
        actionType: action.actionType,
        metadata: action.metadata,
      })),

      // Overall confidence
      confidence: result.confidence,

      // Warnings/notes
      warnings: result.warnings || null,

      // Search results used (limited for API response)
      searchResults: result.searchResults?.slice(0, 5).map((r) => ({
        id: r.id,
        sender: r.sender,
        platform: r.platform,
        snippet: r.snippet,
        relevance: r.relevanceScore,
        conversationId: r.conversationId,
        timestamp: r.timestamp,
      })),

      // Echo the original query
      query,
    };

    return NextResponse.json(response);
  } catch (error) {
    const connectionFailure = aiConnectionFailureResponse(error);
    if (connectionFailure) return connectionFailure;
    console.error("[Context Bridge] Error:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request", details: error.issues },
        { status: 400 },
      );
    }

    return NextResponse.json(
      { error: "Context bridge failed" },
      { status: 500 },
    );
  }
}

/**
 * GET /api/ai/context-bridge?q=query&platform=discord
 *
 * Simple GET endpoint for quick context bridging
 *
 * Query parameters:
 * - q: Request query (required)
 * - platform: Current platform
 */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const query = searchParams.get("q");
    const platform = searchParams.get("platform");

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

    // Validate platform if provided
    let currentPlatform: BridgeablePlatform | undefined;
    if (
      platform &&
      (BRIDGEABLE_PLATFORMS as readonly string[]).includes(
        platform.toLowerCase(),
      )
    ) {
      currentPlatform = platform.toLowerCase() as BridgeablePlatform;
    }

    const result = await executeContextBridge(
      query,
      session.user.id,
      currentPlatform,
    );

    // Simplified response for GET
    return NextResponse.json({
      intent: {
        actionType: result.intent.actionType,
        sourcePlatform: result.intent.sourcePlatform || null,
        targetPlatform: result.intent.targetPlatform || null,
        confidence: result.intent.confidence,
      },
      composeData: result.composeData || null,
      summary: result.summary || null,
      suggestedActions: result.suggestedActions.map((a) => ({
        label: a.label,
        actionType: a.actionType,
      })),
      confidence: result.confidence,
      warnings: result.warnings || null,
    });
  } catch (error) {
    const connectionFailure = aiConnectionFailureResponse(error);
    if (connectionFailure) return connectionFailure;
    console.error("[Context Bridge GET] Error:", error);
    return NextResponse.json(
      { error: "Context bridge failed" },
      { status: 500 },
    );
  }
}
