/**
 * Context Bridge Capability
 *
 * Enables cross-platform actions from natural language requests:
 * 1. Parses user intent to detect source platform, action type, and target platform
 * 2. Searches across platforms to find referenced content
 * 3. Routes actions (reply, forward, share, summarize) to the appropriate platform
 *
 * Examples:
 * - "Reply to John's email about the proposal" -> Opens email compose with context
 * - "Send Sarah the invoice from last week's email" -> Finds attachment, offers to share
 * - "What was in that Slack thread about deployment?" -> Searches Slack, summarizes
 */

import type { AgentAction } from "@prisma/client";
import type { AgentContext, AgentEvent, AgentCapability } from "../core/types";
import { prisma } from "@/lib/db/prisma";
import {
  executeUnifiedSearch,
  type SearchResultWithCitation,
  type SearchablePlatform,
  SEARCHABLE_PLATFORMS,
} from "./unified-search";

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
 * Supported action types for context bridging
 */
export type BridgeActionType =
  | "reply"
  | "forward"
  | "share"
  | "summarize"
  | "view"
  | "compose";

/**
 * Supported platforms for bridging
 */
export const BRIDGEABLE_PLATFORMS = SEARCHABLE_PLATFORMS;
export type BridgeablePlatform = SearchablePlatform;

/**
 * Parsed bridge intent from natural language
 */
export interface BridgeIntent {
  // The action the user wants to perform
  actionType: BridgeActionType;

  // Source platform where the content exists
  sourcePlatform?: BridgeablePlatform;

  // Target platform where the action should be performed
  targetPlatform?: BridgeablePlatform;

  // People referenced in the request
  referencedPeople: string[];

  // Topics/keywords to search for
  topics: string[];

  // Time constraints for finding content
  timeframe?: {
    type: "relative" | "absolute";
    value: string;
    startDate?: Date;
    endDate?: Date;
  };

  // Specific content types mentioned
  contentType?: "message" | "attachment" | "thread" | "conversation";

  // Original query for fallback
  originalQuery: string;

  // Confidence in the parsed intent
  confidence: number;
}

/**
 * Source content found for the bridge action
 */
export interface BridgeSourceContent {
  // The matched message/thread
  message?: {
    id: string;
    content: string;
    sender: string;
    senderEmail?: string;
    platform: string;
    conversationId: string;
    conversationTitle?: string;
    timestamp: Date;
    threadId?: string;
  };

  // Related messages in thread (for context)
  threadContext?: Array<{
    id: string;
    content: string;
    sender: string;
    timestamp: Date;
  }>;

  // Attachments if relevant
  attachments?: Array<{
    id: string;
    filename: string;
    mimeType: string;
    size: number;
    messageId: string;
  }>;

  // Summary of the content (for long threads)
  summary?: string;
}

/**
 * Output from context bridge execution
 */
export interface ContextBridgeOutput {
  // Parsed intent
  intent: BridgeIntent;

  // Source content found
  sourceContent?: BridgeSourceContent;

  // Pre-filled compose data (for reply/forward/share)
  composeData?: {
    to?: string[];
    cc?: string[];
    subject?: string;
    body?: string;
    replyToMessageId?: string;
    replyToThreadId?: string;
    attachments?: Array<{ id: string; filename: string }>;
    targetPlatform: string;
    sourcePlatform?: string;
  };

  // AI-generated summary (for summarize action)
  summary?: string;

  // Search results used (for transparency)
  searchResults?: SearchResultWithCitation[];

  // Suggested actions the user can take
  suggestedActions: Array<{
    label: string;
    actionType: BridgeActionType;
    metadata?: Record<string, unknown>;
  }>;

  // Overall confidence in the result
  confidence: number;

  // Any warnings or notes
  warnings?: string[];
}

/**
 * ContextBridgeCapability - cross-platform action routing
 */
export class ContextBridgeCapability implements AgentCapability<
  { query: string; userId: string; currentPlatform?: string },
  ContextBridgeOutput
> {
  readonly name = "Context Bridge";
  readonly action: AgentAction = "AUTO_REPLY"; // Uses reply action type for compose
  readonly description =
    "Cross-platform action routing based on natural language requests";

  canHandle(_context: AgentContext, event: AgentEvent): boolean {
    // This capability is invoked directly via API
    return event.type === "scheduled";
  }

  async estimateConfidence(
    _context: AgentContext,
    _event: AgentEvent,
  ): Promise<number> {
    return 0.75;
  }

  /**
   * Execute context bridge
   */
  async execute(
    input: { query: string; userId: string; currentPlatform?: string },
    _context: AgentContext,
  ): Promise<ContextBridgeOutput> {
    const { query, userId, currentPlatform } = input;

    // Step 1: Parse intent from natural language
    const intent = await this.parseIntent(query, currentPlatform);

    // Step 2: Search for referenced content
    const searchResults = await this.findSourceContent(userId, intent);

    // Step 3: Extract and prepare source content
    const sourceContent = await this.prepareSourceContent(
      searchResults,
      intent,
      userId,
    );

    // Step 4: Generate compose data based on action type
    const composeData = await this.generateComposeData(
      intent,
      sourceContent,
      userId,
    );

    // Step 5: Generate summary if needed
    const summary =
      intent.actionType === "summarize"
        ? await this.generateSummary(sourceContent, intent)
        : undefined;

    // Step 6: Generate suggested actions
    const suggestedActions = this.generateSuggestedActions(
      intent,
      sourceContent,
      composeData,
    );

    // Step 7: Calculate overall confidence
    const confidence = this.calculateConfidence(
      intent,
      sourceContent,
      searchResults,
    );

    // Collect warnings
    const warnings: string[] = [];
    if (!sourceContent?.message && intent.actionType !== "compose") {
      warnings.push(
        "Could not find the specific content referenced. Try being more specific.",
      );
    }
    if (intent.confidence < 0.6) {
      warnings.push(
        "The request was ambiguous. Please verify the suggested action.",
      );
    }

    return {
      intent,
      sourceContent,
      composeData,
      summary,
      searchResults,
      suggestedActions,
      confidence,
      warnings: warnings.length > 0 ? warnings : undefined,
    };
  }

  /**
   * Parse natural language into bridge intent
   */
  async parseIntent(
    query: string,
    currentPlatform?: string,
  ): Promise<BridgeIntent> {
    const model = await getModel();

    const prompt = `Parse this cross-platform messaging request into structured intent.

User request: "${query}"
${currentPlatform ? `Current platform: ${currentPlatform}` : ""}

Return JSON with this structure:
{
  "actionType": "reply" | "forward" | "share" | "summarize" | "view" | "compose",
  "sourcePlatform": "gmail" | "slack" | "discord" | "imessage" | "whatsapp" | "matrix" | null,
  "targetPlatform": "gmail" | "slack" | "discord" | "imessage" | "whatsapp" | "matrix" | null,
  "referencedPeople": ["name1", "name2"],
  "topics": ["keyword1", "keyword2"],
  "timeframe": {
    "type": "relative" | "absolute",
    "value": "last week" | "yesterday" | "2024-01-15"
  } | null,
  "contentType": "message" | "attachment" | "thread" | "conversation" | null,
  "confidence": 0.0-1.0
}

Action type detection rules:
- "reply to" -> actionType: "reply"
- "forward", "send to someone" -> actionType: "forward"
- "share", "send the attachment/file" -> actionType: "share"
- "summarize", "what was said", "what's in that" -> actionType: "summarize"
- "show me", "find", "look up" -> actionType: "view"
- "write", "compose", "draft" -> actionType: "compose"

Platform detection hints:
- "email/emails" -> sourcePlatform: "gmail"
- "slack message/channel" -> sourcePlatform: "slack"
- "discord/server" -> sourcePlatform: "discord"
- "imessage/text/sms" -> sourcePlatform: "imessage"
- "whatsapp" -> sourcePlatform: "whatsapp"

Examples:
- "Reply to John's email about the budget" ->
  actionType: "reply", sourcePlatform: "gmail", referencedPeople: ["John"], topics: ["budget"]
- "Forward Sarah's message to Mike" ->
  actionType: "forward", referencedPeople: ["Sarah", "Mike"]
- "What was in the Slack thread about deployment?" ->
  actionType: "summarize", sourcePlatform: "slack", topics: ["deployment"]
- "Send the invoice from last week's email to Tom" ->
  actionType: "share", sourcePlatform: "gmail", contentType: "attachment", topics: ["invoice"], timeframe: {type: "relative", value: "last week"}, referencedPeople: ["Tom"]

Be thorough - extract ALL people mentioned and relevant topics. Set high confidence (0.8+) only when intent is clear.`;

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

      // Parse timeframe if provided
      let timeframe = parsed.timeframe;
      if (timeframe) {
        const dates = this.parseTimeframeToDate(timeframe.value);
        timeframe = { ...timeframe, ...dates };
      }

      return {
        actionType: parsed.actionType || "view",
        sourcePlatform: parsed.sourcePlatform || undefined,
        targetPlatform: parsed.targetPlatform || undefined,
        referencedPeople: parsed.referencedPeople || [],
        topics: parsed.topics || [],
        timeframe,
        contentType: parsed.contentType || undefined,
        originalQuery: query,
        confidence: parsed.confidence || 0.5,
      };
    } catch (error) {
      console.error("[ContextBridge] Intent parsing failed:", error);
      // Fallback: basic keyword extraction
      return this.fallbackIntentParse(query);
    }
  }

  /**
   * Fallback intent parsing when AI fails
   */
  private fallbackIntentParse(query: string): BridgeIntent {
    const lowerQuery = query.toLowerCase();

    // Detect action type
    let actionType: BridgeActionType = "view";
    if (lowerQuery.includes("reply")) actionType = "reply";
    else if (lowerQuery.includes("forward")) actionType = "forward";
    else if (lowerQuery.includes("share") || lowerQuery.includes("send"))
      actionType = "share";
    else if (
      lowerQuery.includes("summarize") ||
      lowerQuery.includes("what was")
    )
      actionType = "summarize";
    else if (lowerQuery.includes("compose") || lowerQuery.includes("write"))
      actionType = "compose";

    // Detect platform
    let sourcePlatform: BridgeablePlatform | undefined;
    if (lowerQuery.includes("email")) sourcePlatform = "gmail";
    else if (lowerQuery.includes("slack")) sourcePlatform = "slack";
    else if (lowerQuery.includes("discord")) sourcePlatform = "discord";
    else if (lowerQuery.includes("imessage") || lowerQuery.includes("text"))
      sourcePlatform = "imessage";
    else if (lowerQuery.includes("whatsapp")) sourcePlatform = "whatsapp";

    // Extract words as potential topics
    const topics = query
      .split(/\s+/)
      .filter((w) => w.length > 3)
      .slice(0, 5);

    return {
      actionType,
      sourcePlatform,
      referencedPeople: [],
      topics,
      originalQuery: query,
      confidence: 0.3,
    };
  }

  /**
   * Parse timeframe string into dates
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
      case "this month": {
        const monthAgo = new Date(today);
        monthAgo.setMonth(monthAgo.getMonth() - 1);
        return { startDate: monthAgo, endDate: now };
      }
      default: {
        const parsed = new Date(value);
        if (!isNaN(parsed.getTime())) {
          return { startDate: parsed, endDate: now };
        }
        return {};
      }
    }
  }

  /**
   * Search for content referenced in the intent
   */
  async findSourceContent(
    userId: string,
    intent: BridgeIntent,
  ): Promise<SearchResultWithCitation[]> {
    // Build search query from intent
    const searchTerms = [...intent.referencedPeople, ...intent.topics];
    const searchQuery =
      searchTerms.length > 0 ? searchTerms.join(" ") : intent.originalQuery;

    // Configure search options
    const searchOptions: {
      platforms?: SearchablePlatform[];
      dateRange?: "today" | "week" | "month" | "all";
    } = {};
    if (intent.sourcePlatform) {
      searchOptions.platforms = [intent.sourcePlatform];
    }
    if (intent.timeframe) {
      // Map timeframe to search option
      const value = intent.timeframe.value.toLowerCase();
      if (value.includes("today")) searchOptions.dateRange = "today";
      else if (value.includes("week")) searchOptions.dateRange = "week";
      else if (value.includes("month")) searchOptions.dateRange = "month";
    }

    // Execute search
    const searchResult = await executeUnifiedSearch(
      searchQuery,
      userId,
      searchOptions,
    );
    return searchResult.results;
  }

  /**
   * Prepare source content from search results
   */
  async prepareSourceContent(
    searchResults: SearchResultWithCitation[],
    intent: BridgeIntent,
    userId: string,
  ): Promise<BridgeSourceContent | undefined> {
    if (searchResults.length === 0) return undefined;

    // Get the most relevant result
    const topResult = searchResults[0];

    // Fetch the full message from database
    const message = await prisma.message.findFirst({
      where: {
        id: topResult.id,
        userId,
      },
      include: {
        conversation: {
          include: {
            channel: true,
          },
        },
      },
    });

    if (!message) {
      // Use search result data as fallback
      return {
        message: {
          id: topResult.id,
          content: topResult.content,
          sender: topResult.sender,
          senderEmail: topResult.senderEmail,
          platform: topResult.platform,
          conversationId: topResult.conversationId,
          conversationTitle: topResult.conversationTitle,
          timestamp: topResult.timestamp,
        },
      };
    }

    const isGmail = message.conversation.channel.type === "GMAIL";

    // Decrypt Gmail fields if needed
    const { decryptField, decryptJsonField } = await import(
      "@/lib/integrations/gmail/gmail-encryption"
    );
    const senderFrom = isGmail
      ? await decryptField(message.from)
      : message.from;
    const convTitle = isGmail
      ? await decryptField(message.conversation.title)
      : message.conversation.title;

    // Get thread context (other messages in the conversation)
    const threadMessages = await prisma.message.findMany({
      where: {
        conversationId: message.conversationId,
        userId,
      },
      orderBy: { sentAt: "desc" },
      take: 10,
    });

    const threadContext = await Promise.all(
      threadMessages
        .filter((m) => m.id !== message.id)
        .map(async (m) => ({
          id: m.id,
          content: m.content,
          sender: isGmail ? await decryptField(m.from) : m.from,
          timestamp: m.sentAt,
        })),
    );

    // Extract attachments if looking for them
    let attachments: BridgeSourceContent["attachments"];
    if (intent.contentType === "attachment" && message.attachments) {
      const rawAttachments = isGmail
        ? await decryptJsonField<
            Array<{
              filename?: string;
              mimeType?: string;
              size?: number;
              attachmentId?: string;
            }>
          >(message.attachments)
        : (message.attachments as Array<{
            filename?: string;
            mimeType?: string;
            size?: number;
            attachmentId?: string;
          }>);
      if (rawAttachments) {
        attachments = rawAttachments.map((att, idx) => ({
          id: att.attachmentId || `att-${idx}`,
          filename: att.filename || "attachment",
          mimeType: att.mimeType || "application/octet-stream",
          size: att.size || 0,
          messageId: message.id,
        }));
      }
    }

    return {
      message: {
        id: message.id,
        content: message.content,
        sender: senderFrom,
        platform: message.conversation.channel.type.toLowerCase(),
        conversationId: message.conversationId,
        conversationTitle: convTitle || undefined,
        timestamp: message.sentAt,
        threadId: message.conversation.externalId,
      },
      threadContext,
      attachments,
    };
  }

  /**
   * Generate compose data based on action type
   */
  async generateComposeData(
    intent: BridgeIntent,
    sourceContent: BridgeSourceContent | undefined,
    userId: string,
  ): Promise<ContextBridgeOutput["composeData"] | undefined> {
    const targetPlatform =
      intent.targetPlatform || intent.sourcePlatform || "gmail";

    switch (intent.actionType) {
      case "reply": {
        if (!sourceContent?.message) return undefined;

        // Get sender's email/contact for reply
        const senderEmail =
          sourceContent.message.senderEmail || sourceContent.message.sender;

        // Generate reply subject
        const originalSubject = sourceContent.message.conversationTitle || "";
        const replySubject = originalSubject.startsWith("Re:")
          ? originalSubject
          : `Re: ${originalSubject}`;

        // Generate contextual reply body
        const replyBody = await this.generateReplyBody(sourceContent, intent);

        return {
          to: [senderEmail],
          subject: replySubject,
          body: replyBody,
          replyToMessageId: sourceContent.message.id,
          replyToThreadId: sourceContent.message.threadId,
          targetPlatform,
          sourcePlatform: sourceContent.message.platform,
        };
      }

      case "forward": {
        if (!sourceContent?.message) return undefined;

        // Find the target person's contact info
        const targetPerson = intent.referencedPeople.find(
          (p) =>
            p.toLowerCase() !== sourceContent.message?.sender.toLowerCase(),
        );
        const targetContact = targetPerson
          ? await this.findContactEmail(userId, targetPerson)
          : undefined;

        // Generate forward subject
        const originalSubject = sourceContent.message.conversationTitle || "";
        const forwardSubject = originalSubject.startsWith("Fwd:")
          ? originalSubject
          : `Fwd: ${originalSubject}`;

        // Build forward body
        const forwardBody = this.buildForwardBody(sourceContent);

        return {
          to: targetContact ? [targetContact] : [],
          subject: forwardSubject,
          body: forwardBody,
          targetPlatform,
          sourcePlatform: sourceContent.message.platform,
        };
      }

      case "share": {
        if (!sourceContent) return undefined;

        // Find target person
        const targetPerson =
          intent.referencedPeople[intent.referencedPeople.length - 1];
        const targetContact = targetPerson
          ? await this.findContactEmail(userId, targetPerson)
          : undefined;

        return {
          to: targetContact ? [targetContact] : [],
          subject: sourceContent.message?.conversationTitle || "Shared content",
          body: sourceContent.message?.content || "",
          attachments: sourceContent.attachments?.map((a) => ({
            id: a.id,
            filename: a.filename,
          })),
          targetPlatform,
          sourcePlatform: sourceContent.message?.platform,
        };
      }

      case "compose": {
        // Find target person
        const targetPerson = intent.referencedPeople[0];
        const targetContact = targetPerson
          ? await this.findContactEmail(userId, targetPerson)
          : undefined;

        // Generate subject from topics
        const subject =
          intent.topics.length > 0 ? intent.topics.join(" - ") : "";

        return {
          to: targetContact ? [targetContact] : [],
          subject,
          body: "",
          targetPlatform,
        };
      }

      default:
        return undefined;
    }
  }

  /**
   * Generate a contextual reply body
   */
  private async generateReplyBody(
    sourceContent: BridgeSourceContent,
    intent: BridgeIntent,
  ): Promise<string> {
    if (!sourceContent.message) return "";

    const model = await getModel();

    const prompt = `Generate a brief, professional reply introduction based on this context.

Original message from ${sourceContent.message.sender}:
"${sourceContent.message.content.substring(0, 500)}"

Topics mentioned in user's request: ${intent.topics.join(", ") || "none"}

Generate just 1-2 sentences to start the reply, acknowledging the original message.
Keep it professional and concise. Do NOT write the full reply, just the opening.`;

    try {
      const result = await model.generateContent({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 100,
        },
      });

      return result.response.text().trim() + "\n\n";
    } catch {
      // Fallback generic opening
      return `Regarding your message about ${sourceContent.message.conversationTitle || "the previous discussion"}:\n\n`;
    }
  }

  /**
   * Build forward body with quoted original
   */
  private buildForwardBody(sourceContent: BridgeSourceContent): string {
    if (!sourceContent.message) return "";

    const originalDate = sourceContent.message.timestamp.toLocaleString();
    const sender = sourceContent.message.sender;
    const subject = sourceContent.message.conversationTitle || "";

    let body = "\n\n---------- Forwarded message ----------\n";
    body += `From: ${sender}\n`;
    body += `Date: ${originalDate}\n`;
    if (subject) body += `Subject: ${subject}\n`;
    body += "\n";
    body += sourceContent.message.content;

    return body;
  }

  /**
   * Find contact email by name
   */
  private async findContactEmail(
    userId: string,
    name: string,
  ): Promise<string | undefined> {
    const contact = await prisma.contact.findFirst({
      where: {
        userId,
        OR: [
          { name: { contains: name, mode: "insensitive" } },
          { email: { contains: name, mode: "insensitive" } },
        ],
      },
    });

    return contact?.email || undefined;
  }

  /**
   * Generate summary for summarize action
   */
  async generateSummary(
    sourceContent: BridgeSourceContent | undefined,
    intent: BridgeIntent,
  ): Promise<string | undefined> {
    if (!sourceContent?.message) {
      return "Could not find the content to summarize.";
    }

    const model = await getModel();

    // Combine main message with thread context
    const allContent = [
      {
        sender: sourceContent.message.sender,
        content: sourceContent.message.content,
      },
      ...(sourceContent.threadContext || []),
    ];

    const messagesText = allContent
      .map((m) => `${m.sender}: ${m.content.substring(0, 300)}`)
      .join("\n\n");

    const prompt = `Summarize this ${sourceContent.message.platform} conversation.

Topics the user is interested in: ${intent.topics.join(", ") || "general"}

Messages:
${messagesText}

Provide a concise summary (2-4 sentences) focusing on:
1. Key points discussed
2. Any decisions or action items
3. Who said what (attribute important points)`;

    try {
      const result = await model.generateContent({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 300,
        },
      });

      return result.response.text().trim();
    } catch (error) {
      console.error("[ContextBridge] Summary generation failed:", error);
      return `${sourceContent.message.sender} discussed: ${sourceContent.message.content.substring(0, 200)}...`;
    }
  }

  /**
   * Generate suggested actions based on context
   */
  generateSuggestedActions(
    intent: BridgeIntent,
    sourceContent: BridgeSourceContent | undefined,
    composeData: ContextBridgeOutput["composeData"] | undefined,
  ): ContextBridgeOutput["suggestedActions"] {
    const actions: ContextBridgeOutput["suggestedActions"] = [];

    // Primary action based on intent
    if (intent.actionType === "reply" && composeData) {
      actions.push({
        label: `Reply to ${sourceContent?.message?.sender || "message"}`,
        actionType: "reply",
        metadata: { composeData },
      });
    } else if (intent.actionType === "forward" && composeData) {
      actions.push({
        label: "Forward this message",
        actionType: "forward",
        metadata: { composeData },
      });
    } else if (intent.actionType === "share" && composeData) {
      actions.push({
        label: "Share content",
        actionType: "share",
        metadata: { composeData },
      });
    } else if (intent.actionType === "summarize") {
      actions.push({
        label: "View summary",
        actionType: "summarize",
      });
    }

    // Secondary actions
    if (sourceContent?.message) {
      actions.push({
        label: "View original message",
        actionType: "view",
        metadata: {
          messageId: sourceContent.message.id,
          conversationId: sourceContent.message.conversationId,
          platform: sourceContent.message.platform,
        },
      });

      if (intent.actionType !== "reply") {
        actions.push({
          label: "Reply instead",
          actionType: "reply",
        });
      }

      if (intent.actionType !== "forward") {
        actions.push({
          label: "Forward instead",
          actionType: "forward",
        });
      }
    }

    return actions;
  }

  /**
   * Calculate overall confidence
   */
  calculateConfidence(
    intent: BridgeIntent,
    sourceContent: BridgeSourceContent | undefined,
    searchResults: SearchResultWithCitation[],
  ): number {
    let confidence = intent.confidence;

    // Boost confidence if we found good source content
    if (sourceContent?.message) {
      confidence = Math.min(1, confidence + 0.1);
    }

    // Boost if search results are highly relevant
    if (searchResults.length > 0 && searchResults[0].relevanceScore > 0.8) {
      confidence = Math.min(1, confidence + 0.1);
    }

    // Reduce confidence if action couldn't be prepared
    if (
      ["reply", "forward", "share"].includes(intent.actionType) &&
      !sourceContent?.message
    ) {
      confidence = Math.max(0, confidence - 0.3);
    }

    return Math.round(confidence * 100) / 100;
  }
}

// Export singleton
export const contextBridgeCapability = new ContextBridgeCapability();

/**
 * Standalone function for direct API use
 */
export async function executeContextBridge(
  query: string,
  userId: string,
  currentPlatform?: string,
): Promise<ContextBridgeOutput> {
  const capability = new ContextBridgeCapability();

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

  return capability.execute({ query, userId, currentPlatform }, mockContext);
}
