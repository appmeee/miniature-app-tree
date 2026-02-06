/**
 * Summarize Capability
 *
 * Creates intelligent summaries of conversations including:
 * - Key points and decisions made
 * - Action items and assignments
 * - Important dates and deadlines
 * - Sentiment and tone analysis
 */

import type { AgentAction } from "@prisma/client";
import type { AgentContext, AgentEvent, AgentCapability } from "../core/types";

// Lazy-loaded Google AI SDK to reduce bundle size and memory during build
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
  modelInstance = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
  return modelInstance;
}

/**
 * Output from the summarize capability
 */
export interface SummarizeOutput {
  summary: string;
  keyPoints: string[];
  actionItems: ActionItem[];
  decisions: string[];
  participants: string[];
  sentiment: "positive" | "neutral" | "negative" | "mixed";
  topics: string[];
  timeline?: TimelineEvent[];
  confidence: number;
}

export interface ActionItem {
  description: string;
  assignee?: string;
  deadline?: string;
  priority: "high" | "medium" | "low";
}

export interface TimelineEvent {
  date: string;
  description: string;
  type: "deadline" | "meeting" | "milestone" | "mention";
}

/**
 * SummarizeCapability - creates conversation summaries
 */
export class SummarizeCapability implements AgentCapability<
  { event: AgentEvent },
  SummarizeOutput
> {
  readonly name = "Auto Summarize";
  readonly action: AgentAction = "AUTO_SUMMARIZE";
  readonly description =
    "Creates intelligent summaries of conversations with key points and action items";

  /**
   * Check if this capability can handle the event
   *
   * IMPORTANT: Returns false for 'message' events to prevent competing with AUTO_REPLY.
   * For regular messages, the orchestrator calls execute() directly in runBackgroundAnalysis().
   * This method only returns true for 'scheduled' events (explicit background jobs).
   */
  canHandle(context: AgentContext, event: AgentEvent): boolean {
    // Only handle scheduled/background tasks via the decision engine
    // Message events are handled via runBackgroundAnalysis() which calls execute() directly
    if (event.type !== "scheduled") {
      return false;
    }

    // Need enough conversation context to summarize
    if (context.conversation.recentMessages.length < 3) {
      return false;
    }

    // Total content should be substantial enough
    const totalContent = context.conversation.recentMessages
      .map((m) => m.content)
      .join(" ");

    if (totalContent.length < 200) {
      return false;
    }

    return true;
  }

  /**
   * Estimate confidence before full execution
   */
  async estimateConfidence(
    context: AgentContext,
    _event: AgentEvent,
  ): Promise<number> {
    let confidence = 0.7;

    // More messages = better summary
    const messageCount = context.conversation.recentMessages.length;
    if (messageCount >= 10) {
      confidence += 0.15;
    } else if (messageCount >= 5) {
      confidence += 0.1;
    }

    // Longer messages = more content to extract
    const avgLength =
      context.conversation.recentMessages.reduce(
        (sum, m) => sum + m.content.length,
        0,
      ) / messageCount;
    if (avgLength > 100) {
      confidence += 0.05;
    }

    // Multiple participants = more valuable summary
    const participants = new Set(
      context.conversation.recentMessages.map((m) => m.sender),
    );
    if (participants.size > 2) {
      confidence += 0.05;
    }

    return Math.min(1, confidence);
  }

  /**
   * Execute the summarization
   */
  async execute(
    input: { event: AgentEvent },
    context: AgentContext,
  ): Promise<SummarizeOutput> {
    const messages = context.conversation.recentMessages;

    // Build conversation transcript
    const transcript = messages
      .map((m) => `[${m.senderName || m.sender}]: ${m.content}`)
      .join("\n");

    // Get participants
    const participants = [
      ...new Set(messages.map((m) => m.senderName || m.sender)),
    ];

    // Use AI to analyze
    const aiResult = await this.analyzeConversation(
      transcript,
      participants,
      context,
    );

    return {
      ...aiResult,
      participants,
      confidence: 0.8,
    };
  }

  /**
   * Analyze conversation with AI
   */
  private async analyzeConversation(
    transcript: string,
    participants: string[],
    context: AgentContext,
  ): Promise<Omit<SummarizeOutput, "participants" | "confidence">> {
    const prompt = `Analyze this conversation and provide a structured summary.

Conversation:
${transcript}

Context:
- Platform: ${context.conversation.platform}
- Participants: ${participants.join(", ")}
- User: ${context.user.name || "Unknown"}

Respond with JSON:
{
  "summary": "A 2-3 sentence summary of the entire conversation",
  "keyPoints": ["Important point 1", "Important point 2", "..."],
  "actionItems": [
    {
      "description": "What needs to be done",
      "assignee": "Who should do it (if mentioned)",
      "deadline": "When it's due (if mentioned)",
      "priority": "high" | "medium" | "low"
    }
  ],
  "decisions": ["Any decisions that were made"],
  "sentiment": "positive" | "neutral" | "negative" | "mixed",
  "topics": ["Main topics discussed"],
  "timeline": [
    {
      "date": "YYYY-MM-DD or descriptive (e.g., 'next Monday')",
      "description": "What happens on this date",
      "type": "deadline" | "meeting" | "milestone" | "mention"
    }
  ]
}

Guidelines:
- Be concise but comprehensive
- Identify ALL action items, even implied ones
- Note who is responsible for what
- Extract any dates, deadlines, or scheduled events
- Determine overall sentiment of the conversation
- Focus on information the user needs to know`;

    try {
      const model = await getModel();
      const result = await model.generateContent({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 1024,
          responseMimeType: "application/json",
        },
      });

      const responseText = result.response.text();
      const parsed = JSON.parse(responseText);

      return {
        summary: parsed.summary || "Unable to generate summary",
        keyPoints: parsed.keyPoints || [],
        actionItems: parsed.actionItems || [],
        decisions: parsed.decisions || [],
        sentiment: parsed.sentiment || "neutral",
        topics: parsed.topics || [],
        timeline: parsed.timeline || [],
      };
    } catch (error) {
      console.error("[SummarizeCapability] AI analysis failed:", error);

      // Return basic fallback
      return {
        summary: "Conversation summary could not be generated",
        keyPoints: [],
        actionItems: [],
        decisions: [],
        sentiment: "neutral",
        topics: [],
      };
    }
  }
}

// Export singleton instance
export const summarizeCapability = new SummarizeCapability();
