/**
 * Unified Search Capability
 *
 * Cross-platform AI search that:
 * 1. Parses natural language queries to extract intent
 * 2. Searches across ALL connected platforms simultaneously (parallel execution)
 * 3. Aggregates and ranks results with AI
 * 4. Returns synthesized answers with citations [1], [2], etc.
 */

import type { AgentAction, ChannelType } from "@prisma/client";
import type { AgentContext, AgentEvent, AgentCapability } from "../core/types";
import { prisma } from "@/lib/db/prisma";

// Lazy-loaded Google AI SDK
let modelInstance: import("@google/generative-ai").GenerativeModel | null =
  null;

async function getModel(): Promise<
  import("@google/generative-ai").GenerativeModel
> {
  if (modelInstance) return modelInstance;
  const { GoogleGenerativeAI } = await import("@google/generative-ai");
  const apiKey =
    process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
    process.env.GOOGLE_AI_API_KEY ||
    "";
  const genAI = new GoogleGenerativeAI(apiKey);
  modelInstance = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });
  return modelInstance;
}

/**
 * Supported platforms for search
 */
export const SEARCHABLE_PLATFORMS = [
  "gmail",
  "slack",
  "discord",
  "imessage",
  "whatsapp",
  "matrix",
] as const;

export type SearchablePlatform = (typeof SEARCHABLE_PLATFORMS)[number];

/**
 * Parsed search intent from natural language query
 */
export interface SearchIntent {
  // Who are we looking for?
  people: string[];
  // What topics/keywords?
  topics: string[];
  // Time constraints
  timeframe?: {
    type: "relative" | "absolute";
    value: string; // e.g., "last week", "2024-01-15"
    startDate?: Date;
    endDate?: Date;
  };
  // Platform filter
  platforms?: SearchablePlatform[];
  // Search type
  searchType: "messages" | "attachments" | "conversations" | "all";
  // Original query for fallback
  originalQuery: string;
  // Detected question type for better answering
  questionType?: "who" | "what" | "when" | "where" | "why" | "how" | "general";
}

/**
 * Search result with citation
 */
export interface SearchResultWithCitation {
  id: string;
  content: string;
  sender: string;
  senderEmail?: string;
  platform: string;
  conversationId: string;
  conversationTitle?: string;
  timestamp: Date;
  citationNumber: number;
  relevanceScore: number;
  snippet: string; // Highlighted excerpt
  // Deep link to original message
  deepLink?: string;
  // Additional metadata for context
  metadata?: {
    subject?: string;
    attachments?: number;
    threadLength?: number;
    isRead?: boolean;
  };
}

/**
 * Output from unified search
 */
export interface UnifiedSearchOutput {
  // AI-synthesized answer
  answer: string;
  // Raw search results with citations
  results: SearchResultWithCitation[];
  // Parsed intent (for transparency)
  intent: SearchIntent;
  // Confidence in the answer
  confidence: number;
  // Search metadata
  searchMetadata: {
    totalResultsFound: number;
    platformsSearched: string[];
    searchDurationMs: number;
    hasMoreResults: boolean;
  };
}

/**
 * Platform search result before normalization
 */
interface PlatformSearchResult {
  platform: string;
  results: Array<{
    id: string;
    content: string;
    sender: string;
    senderEmail?: string;
    timestamp: Date;
    conversationId: string;
    conversationTitle?: string;
    metadata?: Record<string, unknown>;
  }>;
  error?: string;
}

/**
 * UnifiedSearchCapability - cross-platform AI search
 */
export class UnifiedSearchCapability implements AgentCapability<
  { query: string; userId: string; options?: SearchOptions },
  UnifiedSearchOutput
> {
  readonly name = "Unified Search";
  readonly action: AgentAction = "AUTO_SUMMARIZE"; // Reuse summarize action type
  readonly description =
    "Cross-platform AI-powered search across all connected platforms";

  canHandle(_context: AgentContext, event: AgentEvent): boolean {
    // This capability is invoked directly via API, not through event handling
    return event.type === "scheduled";
  }

  async estimateConfidence(
    _context: AgentContext,
    _event: AgentEvent,
  ): Promise<number> {
    return 0.8;
  }

  /**
   * Execute unified search
   */
  async execute(
    input: { query: string; userId: string; options?: SearchOptions },
    _context: AgentContext,
  ): Promise<UnifiedSearchOutput> {
    const { query, userId, options } = input;
    const startTime = Date.now();

    // Step 1: Parse intent from natural language
    const intent = await this.parseSearchIntent(query);

    // Apply option overrides to intent
    if (options?.platforms) {
      intent.platforms = options.platforms;
    }
    if (options?.dateRange) {
      intent.timeframe = this.parseDateRange(options.dateRange);
    }

    // Step 2: Search across all platforms in parallel
    const rawResults = await this.searchAllPlatformsParallel(userId, intent);

    // Step 3: Rank and score results with AI
    const rankedResults = await this.rankResults(rawResults, intent);

    // Step 4: Synthesize answer with AI
    const answer = await this.synthesizeAnswer(query, rankedResults, intent);

    const searchDurationMs = Date.now() - startTime;

    return {
      answer: answer.text,
      results: rankedResults,
      intent,
      confidence: answer.confidence,
      searchMetadata: {
        totalResultsFound: rawResults.length,
        platformsSearched: this.getSearchedPlatforms(intent),
        searchDurationMs,
        hasMoreResults: rawResults.length > rankedResults.length,
      },
    };
  }

  /**
   * Parse date range string into timeframe
   */
  private parseDateRange(dateRange: string): SearchIntent["timeframe"] {
    const now = new Date();
    let startDate: Date;

    switch (dateRange) {
      case "today":
        startDate = new Date(now.setHours(0, 0, 0, 0));
        break;
      case "week":
        startDate = new Date(now.setDate(now.getDate() - 7));
        break;
      case "month":
        startDate = new Date(now.setMonth(now.getMonth() - 1));
        break;
      case "all":
      default:
        return undefined;
    }

    return {
      type: "relative",
      value: dateRange,
      startDate,
      endDate: new Date(),
    };
  }

  /**
   * Get list of platforms that will be searched
   */
  private getSearchedPlatforms(intent: SearchIntent): string[] {
    if (intent.platforms && intent.platforms.length > 0) {
      return intent.platforms;
    }
    return [...SEARCHABLE_PLATFORMS];
  }

  /**
   * Parse natural language query into structured intent
   */
  async parseSearchIntent(query: string): Promise<SearchIntent> {
    const model = await getModel();

    const prompt = `Parse this search query into structured intent for a unified messaging search.

Query: "${query}"

Return JSON:
{
  "people": ["names or email patterns mentioned - be thorough"],
  "topics": ["key topics/keywords to search for - extract all relevant terms"],
  "timeframe": {
    "type": "relative" | "absolute",
    "value": "e.g., 'last week', 'yesterday', '2024-01-15', 'this month'"
  } | null,
  "platforms": ["gmail", "slack", "discord", "imessage", "whatsapp", "matrix"] | null,
  "searchType": "messages" | "attachments" | "conversations" | "all",
  "questionType": "who" | "what" | "when" | "where" | "why" | "how" | "general"
}

Platform detection hints:
- "email/emails" -> ["gmail"]
- "slack message/channel" -> ["slack"]
- "discord/server/dm" -> ["discord"]
- "imessage/text/sms" -> ["imessage"]
- "whatsapp" -> ["whatsapp"]

Examples:
- "What did John say about the budget?" -> people: ["John"], topics: ["budget"], questionType: "what"
- "Find emails from Sarah last week" -> people: ["Sarah"], timeframe: {type: "relative", value: "last week"}, platforms: ["gmail"], questionType: "general"
- "Where did we discuss the API changes?" -> topics: ["API", "changes"], searchType: "conversations", questionType: "where"
- "When is my meeting with the marketing team?" -> topics: ["meeting", "marketing team"], questionType: "when"
- "Show me all messages about Project X from Discord" -> topics: ["Project X"], platforms: ["discord"]

Be thorough in extracting ALL relevant entities. Include synonyms and related terms.`;

    try {
      const result = await model.generateContent({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 512,
          responseMimeType: "application/json",
        },
      });

      const parsed = JSON.parse(result.response.text());

      // Parse timeframe into dates if provided
      let timeframe = parsed.timeframe;
      if (timeframe) {
        const dates = this.parseTimeframeToDate(timeframe.value);
        timeframe = {
          ...timeframe,
          ...dates,
        };
      }

      return {
        people: parsed.people || [],
        topics: parsed.topics || [],
        timeframe,
        platforms: parsed.platforms || undefined,
        searchType: parsed.searchType || "all",
        originalQuery: query,
        questionType: parsed.questionType || "general",
      };
    } catch (error) {
      console.error("[UnifiedSearch] Intent parsing failed:", error);
      // Fallback: use original query as topic
      return {
        people: [],
        topics: query.split(" ").filter((w) => w.length > 2),
        searchType: "all",
        originalQuery: query,
        questionType: "general",
      };
    }
  }

  /**
   * Parse timeframe string into start/end dates
   */
  private parseTimeframeToDate(value: string): {
    startDate?: Date;
    endDate?: Date;
  } {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const lowerValue = value.toLowerCase();

    switch (lowerValue) {
      case "today":
        return { startDate: today, endDate: now };
      case "yesterday": {
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);
        return { startDate: yesterday, endDate: today };
      }
      case "last week":
      case "this week":
      case "past week": {
        const weekAgo = new Date(today);
        weekAgo.setDate(weekAgo.getDate() - 7);
        return { startDate: weekAgo, endDate: now };
      }
      case "last month":
      case "this month":
      case "past month": {
        const monthAgo = new Date(today);
        monthAgo.setMonth(monthAgo.getMonth() - 1);
        return { startDate: monthAgo, endDate: now };
      }
      case "last year":
      case "this year": {
        const yearAgo = new Date(today);
        yearAgo.setFullYear(yearAgo.getFullYear() - 1);
        return { startDate: yearAgo, endDate: now };
      }
      default: {
        // Try to parse as date
        const parsed = new Date(value);
        if (!isNaN(parsed.getTime())) {
          return { startDate: parsed, endDate: now };
        }
        return {};
      }
    }
  }

  /**
   * Search across all connected platforms in parallel
   */
  async searchAllPlatformsParallel(
    userId: string,
    intent: SearchIntent,
  ): Promise<SearchResultWithCitation[]> {
    // Get user's connected channels
    const channels = await prisma.channel.findMany({
      where: {
        userId,
        isActive: true,
        ...(intent.platforms && intent.platforms.length > 0
          ? {
              type: {
                in: intent.platforms.map((p) =>
                  p.toUpperCase(),
                ) as ChannelType[],
              },
            }
          : {}),
      },
    });

    // Build search queries for each platform
    const searchPromises: Promise<PlatformSearchResult>[] = [];

    // Always search the database (unified message store)
    searchPromises.push(this.searchDatabase(userId, intent));

    // Add platform-specific API searches if applicable
    // (These can provide real-time results not yet synced to database)
    for (const channel of channels) {
      const platformSearch = this.searchPlatformAPI(channel, intent);
      if (platformSearch) {
        searchPromises.push(platformSearch);
      }
    }

    // Execute all searches in parallel
    const results = await Promise.allSettled(searchPromises);

    // Collect and deduplicate results
    const allResults: SearchResultWithCitation[] = [];
    const seenIds = new Set<string>();

    for (const result of results) {
      if (result.status === "fulfilled" && result.value.results) {
        for (const item of result.value.results) {
          // Deduplicate by ID
          const uniqueKey = `${item.id}-${result.value.platform}`;
          if (!seenIds.has(uniqueKey)) {
            seenIds.add(uniqueKey);
            allResults.push({
              id: item.id,
              content: item.content,
              sender: item.sender,
              senderEmail: item.senderEmail,
              platform: result.value.platform,
              conversationId: item.conversationId,
              conversationTitle: item.conversationTitle,
              timestamp: item.timestamp,
              citationNumber: 0, // Will be assigned after ranking
              relevanceScore: 0, // Will be computed during ranking
              snippet: this.extractSnippet(item.content, [
                ...intent.people,
                ...intent.topics,
              ]),
              metadata: item.metadata as SearchResultWithCitation["metadata"],
            });
          }
        }
      } else if (result.status === "rejected") {
        console.error("[UnifiedSearch] Platform search failed:", result.reason);
      }
    }

    return allResults;
  }

  /**
   * Search the unified database
   */
  private async searchDatabase(
    userId: string,
    intent: SearchIntent,
  ): Promise<PlatformSearchResult> {
    try {
      // Build search query from intent
      const searchTerms = [...intent.people, ...intent.topics];
      if (searchTerms.length === 0) {
        searchTerms.push(intent.originalQuery);
      }

      // Build date filter
      const dateFilter = intent.timeframe?.startDate;

      // Search messages across all platforms
      const messages = await prisma.message.findMany({
        where: {
          conversation: {
            channel: {
              userId,
              ...(intent.platforms && intent.platforms.length > 0
                ? {
                    type: {
                      in: intent.platforms.map((p) =>
                        p.toUpperCase(),
                      ) as ChannelType[],
                    },
                  }
                : {}),
            },
          },
          OR: searchTerms.flatMap((term) => [
            { content: { contains: term, mode: "insensitive" as const } },
            { from: { contains: term, mode: "insensitive" as const } },
            {
              conversation: {
                title: { contains: term, mode: "insensitive" as const },
              },
            },
          ]),
          ...(dateFilter && { sentAt: { gte: dateFilter } }),
        },
        include: {
          conversation: {
            include: {
              channel: true,
            },
          },
        },
        orderBy: { sentAt: "desc" },
        take: 100, // Get more results for better ranking
      });

      const { decryptField, decryptJsonField } = await import(
        "@/lib/integrations/gmail/gmail-encryption"
      );

      const results = await Promise.all(
        messages.map(async (msg) => {
          const isGmail = msg.conversation.channel.type === "GMAIL";
          const sender = isGmail
            ? await decryptField(msg.from)
            : msg.from;
          const conversationTitle = isGmail
            ? await decryptField(msg.conversation.title)
            : msg.conversation.title;
          const attachmentData = isGmail
            ? await decryptJsonField<unknown[]>(msg.attachments)
            : (msg.attachments as unknown[] | null);

          return {
            id: msg.id,
            content: msg.content,
            sender,
            timestamp: msg.sentAt,
            conversationId: msg.conversationId,
            conversationTitle: conversationTitle || undefined,
            metadata: {
              isRead: msg.isRead,
              attachments: attachmentData?.length || 0,
            },
          };
        }),
      );

      return {
        platform: "database",
        results,
      };
    } catch (error) {
      console.error("[UnifiedSearch] Database search failed:", error);
      return { platform: "database", results: [], error: String(error) };
    }
  }

  /**
   * Search platform-specific API (for real-time results)
   * Returns null if platform doesn't support API search
   */
  private searchPlatformAPI(
    _channel: { type: ChannelType; credentials: unknown },
    _intent: SearchIntent,
  ): Promise<PlatformSearchResult> | null {
    // Platform-specific API searches can be added here
    // For now, we rely on the database which contains synced messages
    // This is a placeholder for future platform API integrations:
    //
    // - Gmail: Use users.messages.list with q parameter for server-side search
    // - Slack: Use search.messages API for workspace-wide search
    // - Discord: Discord doesn't have a search API, use database only
    // - iMessage: Local database search via desktop bridge
    //
    // Each integration would:
    // 1. Initialize the appropriate client
    // 2. Execute platform-specific search query
    // 3. Normalize results to PlatformSearchResult format

    return null;
  }

  /**
   * Rank results by relevance using AI
   */
  async rankResults(
    results: SearchResultWithCitation[],
    intent: SearchIntent,
  ): Promise<SearchResultWithCitation[]> {
    if (results.length === 0) return [];

    // For small result sets, use heuristic ranking
    if (results.length <= 5) {
      return this.heuristicRank(results, intent);
    }

    const model = await getModel();

    // Format results for ranking (limit to top 30 for API efficiency)
    const resultsForRanking = results.slice(0, 30).map((r, i) => ({
      index: i,
      sender: r.sender,
      content: r.content.substring(0, 300),
      platform: r.platform,
      timestamp: r.timestamp.toISOString().split("T")[0],
    }));

    const prompt = `Rank these search results by relevance to the query and intent.

Query: "${intent.originalQuery}"
Question Type: ${intent.questionType || "general"}
People being searched: ${intent.people.join(", ") || "any"}
Topics: ${intent.topics.join(", ") || "any"}
Time constraint: ${intent.timeframe?.value || "none"}

Results:
${resultsForRanking.map((r) => `[${r.index}] ${r.sender} (${r.platform}, ${r.timestamp}): ${r.content}`).join("\n\n")}

Return JSON with indices in order of relevance (most relevant first), plus a relevance score 0-1:
{
  "ranked": [
    {"index": 5, "score": 0.95, "reason": "Directly answers the question about budget"},
    {"index": 2, "score": 0.85, "reason": "Related discussion from John"},
    ...
  ]
}

Ranking criteria:
1. Direct answer to the question (highest priority)
2. Mention of specific people/topics in the query
3. Recency (more recent = slightly higher relevance)
4. Context completeness (longer, more detailed answers)

Include up to 15 most relevant results.`;

    try {
      const result = await model.generateContent({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 1024,
          responseMimeType: "application/json",
        },
      });

      const parsed = JSON.parse(result.response.text());
      const rankedIndices: Array<{ index: number; score: number }> =
        parsed.ranked || [];

      // Reorder results based on AI ranking
      const rankedResults: SearchResultWithCitation[] = [];
      rankedIndices.forEach(({ index, score }, rank) => {
        if (results[index]) {
          rankedResults.push({
            ...results[index],
            relevanceScore: score,
            citationNumber: rank + 1,
          });
        }
      });

      // Add unranked results with lower scores
      const rankedIndexSet = new Set(rankedIndices.map((r) => r.index));
      const unranked = results
        .map((r, i) => ({ result: r, index: i }))
        .filter(({ index }) => !rankedIndexSet.has(index))
        .slice(0, 10 - rankedResults.length);

      unranked.forEach(({ result }, i) => {
        rankedResults.push({
          ...result,
          relevanceScore: 0.3 - i * 0.02,
          citationNumber: rankedResults.length + 1,
        });
      });

      return rankedResults.slice(0, 15);
    } catch (error) {
      console.error("[UnifiedSearch] AI ranking failed:", error);
      return this.heuristicRank(results, intent);
    }
  }

  /**
   * Fallback heuristic ranking when AI is unavailable
   */
  private heuristicRank(
    results: SearchResultWithCitation[],
    intent: SearchIntent,
  ): SearchResultWithCitation[] {
    const searchTerms = [
      ...intent.people,
      ...intent.topics,
      intent.originalQuery,
    ].map((t) => t.toLowerCase());

    // Score each result
    const scored = results.map((result) => {
      let score = 0;

      // Check content matches
      const lowerContent = result.content.toLowerCase();
      const lowerSender = result.sender.toLowerCase();

      for (const term of searchTerms) {
        if (lowerContent.includes(term)) score += 0.2;
        if (lowerSender.includes(term)) score += 0.3;
      }

      // Recency bonus (within last week = bonus)
      const daysSinceMessage =
        (Date.now() - result.timestamp.getTime()) / (1000 * 60 * 60 * 24);
      if (daysSinceMessage < 7) score += 0.1;
      if (daysSinceMessage < 1) score += 0.1;

      // Content length bonus (more context = better)
      if (result.content.length > 100) score += 0.05;
      if (result.content.length > 300) score += 0.05;

      return { result, score };
    });

    // Sort by score descending
    scored.sort((a, b) => b.score - a.score);

    // Assign citation numbers
    return scored.slice(0, 15).map(({ result, score }, i) => ({
      ...result,
      relevanceScore: Math.min(1, score),
      citationNumber: i + 1,
    }));
  }

  /**
   * Synthesize answer from results using AI
   */
  async synthesizeAnswer(
    query: string,
    results: SearchResultWithCitation[],
    intent: SearchIntent,
  ): Promise<{ text: string; confidence: number }> {
    if (results.length === 0) {
      return {
        text: "I couldn't find any messages matching your search. Try broadening your search terms, checking different time periods, or searching across more platforms.",
        confidence: 0.5,
      };
    }

    const model = await getModel();

    // Format results for synthesis with citations
    const resultsContext = results
      .slice(0, 12)
      .map(
        (r) =>
          `[${r.citationNumber}] ${r.sender} (${r.platform}, ${r.timestamp.toLocaleDateString()}): "${r.content.substring(0, 400)}${r.content.length > 400 ? "..." : ""}"`,
      )
      .join("\n\n");

    const prompt = `Answer the user's question based on these search results from their messages.

Question: "${query}"
Question Type: ${intent.questionType || "general"}

Search Results:
${resultsContext}

Instructions:
1. Provide a direct, helpful answer to the question
2. Use citation numbers [1], [2], etc. to reference sources
3. If the question asks "who", clearly identify the person(s) and cite the source
4. If the question asks "when", provide specific dates/times from the messages
5. If the question asks "what", summarize the key information with citations
6. If results don't fully answer the question, explain what you found
7. Be concise but comprehensive (aim for 2-4 sentences for simple questions, more for complex ones)
8. If multiple people discussed the topic, summarize each perspective with citations
9. Always include at least one citation to support your answer

Answer:`;

    try {
      const result = await model.generateContent({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 1024,
        },
      });

      const answerText = result.response.text();

      // Calculate confidence based on citation coverage and result quality
      const citationsUsed = (answerText.match(/\[\d+\]/g) || []).length;
      const avgRelevance =
        results.slice(0, 5).reduce((sum, r) => sum + r.relevanceScore, 0) /
        Math.min(5, results.length);
      const confidence = Math.min(
        0.95,
        0.6 + citationsUsed * 0.05 + avgRelevance * 0.2,
      );

      return {
        text: answerText,
        confidence,
      };
    } catch (error) {
      console.error("[UnifiedSearch] Synthesis failed:", error);
      // Fallback: list top results
      const fallbackText =
        `Here's what I found:\n\n` +
        results
          .slice(0, 5)
          .map((r) => `[${r.citationNumber}] ${r.sender} said: "${r.snippet}"`)
          .join("\n");

      return {
        text: fallbackText,
        confidence: 0.5,
      };
    }
  }

  /**
   * Extract a snippet around matching terms
   */
  private extractSnippet(content: string, searchTerms: string[]): string {
    const maxLength = 150;
    const lowerContent = content.toLowerCase();

    // Find first match
    for (const term of searchTerms) {
      if (!term) continue;
      const index = lowerContent.indexOf(term.toLowerCase());
      if (index !== -1) {
        const start = Math.max(0, index - 40);
        const end = Math.min(content.length, index + term.length + 110);
        let snippet = content.substring(start, end);
        if (start > 0) snippet = "..." + snippet;
        if (end < content.length) snippet = snippet + "...";
        return snippet;
      }
    }

    // No match found, return beginning
    return (
      content.substring(0, maxLength) +
      (content.length > maxLength ? "..." : "")
    );
  }
}

// Export singleton
export const unifiedSearchCapability = new UnifiedSearchCapability();

/**
 * Search options for API
 */
export interface SearchOptions {
  platforms?: SearchablePlatform[];
  dateRange?: "today" | "week" | "month" | "all";
  maxResults?: number;
}

/**
 * Standalone function for direct API use
 */
export async function executeUnifiedSearch(
  query: string,
  userId: string,
  options?: SearchOptions,
): Promise<UnifiedSearchOutput> {
  const capability = new UnifiedSearchCapability();

  // Create minimal context for standalone execution
  const mockContext: AgentContext = {
    settings: {
      id: "",
      userId,
      controlMode: "MANUAL",
      minConfidenceThreshold: 0.85,
      autoApprovalThreshold: 0.95,
      maxActionsPerHour: 20,
      maxActionsPerDay: 100,
      isPaused: false,
      pausedAt: null,
      pauseReason: null,
      operatingStartHour: null,
      operatingEndHour: null,
      operatingTimezone: null,
      operatingDays: [],
      matrixDeviceId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      featureSettings: [],
      platformSettings: [],
      contactRules: [],
    },
    controlMode: "MANUAL",
    conversation: {
      id: "",
      platform: "GMAIL",
      recentMessages: [],
    },
    user: { id: userId },
    time: {
      current: new Date(),
      isWithinOperatingHours: true,
      userLocalTime: new Date(),
    },
    signals: {},
  };

  return capability.execute({ query, userId, options }, mockContext);
}

/**
 * Generate a deep link to the original message
 */
export function generateDeepLink(result: SearchResultWithCitation): string {
  // Generate platform-specific deep links
  switch (result.platform.toLowerCase()) {
    case "gmail":
      return `https://mail.google.com/mail/u/0/#search/${encodeURIComponent(result.id)}`;
    case "slack":
      // Slack deep links require workspace info
      return `slack://channel?id=${result.conversationId}&message=${result.id}`;
    case "discord":
      return `discord://discord.com/channels/@me/${result.conversationId}/${result.id}`;
    default:
      // For internal navigation
      return `/inbox/${result.conversationId}?message=${result.id}`;
  }
}
