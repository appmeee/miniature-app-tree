/**
 * Prioritize Capability
 *
 * Analyzes incoming messages to determine priority level based on:
 * - Urgency keywords and language patterns
 * - Sender importance (VIP, boss, trusted contacts)
 * - Time sensitivity indicators (deadlines, dates)
 * - Message context and content type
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
 * Priority levels with numeric values for comparison
 */
export type PriorityLevel = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "DEFER";

export const PRIORITY_VALUES: Record<PriorityLevel, number> = {
  CRITICAL: 100,
  HIGH: 75,
  MEDIUM: 50,
  LOW: 25,
  DEFER: 0,
};

/**
 * Output from the prioritize capability
 */
export interface PrioritizeOutput {
  priority: PriorityLevel;
  score: number; // 0-100
  urgencyIndicators: string[];
  reasoning: string;
  suggestedActions?: string[];
  deadline?: string; // Extracted deadline if any
  extractedInfo?: {
    dates?: string[];
    amounts?: string[];
    names?: string[];
    topics?: string[];
  };
}

/**
 * PrioritizeCapability - analyzes message importance
 */
export class PrioritizeCapability implements AgentCapability<
  { event: AgentEvent },
  PrioritizeOutput
> {
  readonly name = "Auto Prioritize";
  readonly action: AgentAction = "AUTO_PRIORITIZE";
  readonly description =
    "Analyzes messages to determine priority and extract key information";

  // Urgency keyword patterns
  private readonly URGENCY_PATTERNS = {
    critical: [
      /\b(emergency|urgent|asap|immediately|critical|crisis)\b/i,
      /\b(right now|right away|this instant)\b/i,
      /\b(life|death|legal|lawsuit|fire|security breach)\b/i,
    ],
    high: [
      /\b(important|priority|deadline|today|tonight|end of day|eod|cob)\b/i,
      /\b(waiting on you|blocking|blocked|need your)\b/i,
      /\b(boss|ceo|cto|vp|director|manager|client)\b/i,
      /\b(meeting in|call in|starts in)\b/i,
    ],
    medium: [
      /\b(please|could you|can you|would you)\b/i,
      /\b(this week|by friday|by monday|soon|when you can)\b/i,
      /\b(update|follow up|check in)\b/i,
    ],
    low: [
      /\b(no rush|whenever|low priority|fyi|just letting you know)\b/i,
      /\b(for your information|heads up)\b/i,
    ],
  };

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

    // Must have content to analyze
    if (!event.payload.content || event.payload.content.trim().length < 5) {
      return false;
    }

    // Don't prioritize own messages
    const senderEmail = event.payload.sender.email;
    if (senderEmail && senderEmail === context.user.email) {
      return false;
    }

    return true;
  }

  /**
   * Estimate confidence before full execution
   */
  async estimateConfidence(
    context: AgentContext,
    event: AgentEvent,
  ): Promise<number> {
    let confidence = 0.8; // Base high confidence for prioritization

    // Boost for longer messages (more context to analyze)
    if (event.payload.content.length > 100) {
      confidence += 0.05;
    }

    // Boost if contains urgency patterns
    const quickUrgencyCheck = this.quickUrgencyCheck(event.payload.content);
    if (quickUrgencyCheck > 0) {
      confidence += 0.1;
    }

    // Boost for VIP/work contacts
    if (
      context.contact?.ruleType === "VIP" ||
      context.contact?.ruleType === "WORK"
    ) {
      confidence += 0.05;
    }

    return Math.min(1, confidence);
  }

  /**
   * Execute the prioritization analysis
   */
  async execute(
    input: { event: AgentEvent },
    context: AgentContext,
  ): Promise<PrioritizeOutput> {
    const { event } = input;
    const content = event.payload.content;

    // Step 1: Quick heuristic analysis
    const heuristicResult = this.analyzeWithHeuristics(content, context);

    // Step 2: If ambiguous or complex, use AI for deeper analysis
    let aiResult: Partial<PrioritizeOutput> | null = null;
    if (heuristicResult.score >= 25 && heuristicResult.score <= 75) {
      try {
        aiResult = await this.analyzeWithAI(content, context);
      } catch (error) {
        console.error("[PrioritizeCapability] AI analysis failed:", error);
      }
    }

    // Combine results
    const finalScore = aiResult?.score ?? heuristicResult.score;
    const priority = this.scoreToPriority(finalScore);

    return {
      priority,
      score: finalScore,
      urgencyIndicators: [
        ...heuristicResult.urgencyIndicators,
        ...(aiResult?.urgencyIndicators || []),
      ],
      reasoning: aiResult?.reasoning || heuristicResult.reasoning,
      suggestedActions: aiResult?.suggestedActions,
      deadline: aiResult?.deadline,
      extractedInfo: aiResult?.extractedInfo,
    };
  }

  /**
   * Quick keyword-based urgency check
   */
  private quickUrgencyCheck(content: string): number {
    let score = 0;

    for (const pattern of this.URGENCY_PATTERNS.critical) {
      if (pattern.test(content)) score += 40;
    }
    for (const pattern of this.URGENCY_PATTERNS.high) {
      if (pattern.test(content)) score += 20;
    }
    for (const pattern of this.URGENCY_PATTERNS.medium) {
      if (pattern.test(content)) score += 10;
    }
    for (const pattern of this.URGENCY_PATTERNS.low) {
      if (pattern.test(content)) score -= 15;
    }

    return Math.max(0, Math.min(100, score));
  }

  /**
   * Analyze message using heuristics
   */
  private analyzeWithHeuristics(
    content: string,
    context: AgentContext,
  ): {
    score: number;
    urgencyIndicators: string[];
    reasoning: string;
  } {
    const indicators: string[] = [];
    let score = 50; // Start at medium

    // Check urgency keywords
    for (const pattern of this.URGENCY_PATTERNS.critical) {
      const match = content.match(pattern);
      if (match) {
        score += 30;
        indicators.push(`Critical keyword: "${match[0]}"`);
      }
    }
    for (const pattern of this.URGENCY_PATTERNS.high) {
      const match = content.match(pattern);
      if (match) {
        score += 15;
        indicators.push(`High priority keyword: "${match[0]}"`);
      }
    }
    for (const pattern of this.URGENCY_PATTERNS.low) {
      const match = content.match(pattern);
      if (match) {
        score -= 20;
        indicators.push(`Low priority indicator: "${match[0]}"`);
      }
    }

    // Check for questions (need response)
    const questionCount = (content.match(/\?/g) || []).length;
    if (questionCount > 0) {
      score += questionCount * 5;
      indicators.push(`Contains ${questionCount} question(s)`);
    }

    // Check for dates/deadlines
    const datePatterns = [
      /\b(today|tonight|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i,
      /\b(\d{1,2}\/\d{1,2}|\d{1,2}-\d{1,2}|\d{1,2}(st|nd|rd|th))\b/i,
      /\b(by|before|until|due)\s+(the\s+)?\w+/i,
    ];
    for (const pattern of datePatterns) {
      if (pattern.test(content)) {
        score += 10;
        indicators.push("Contains date/deadline");
        break;
      }
    }

    // Boost for VIP contacts
    if (context.contact?.ruleType === "VIP") {
      score += 20;
      indicators.push("VIP contact");
    } else if (context.contact?.ruleType === "WORK") {
      score += 10;
      indicators.push("Work contact");
    }

    // Check for mentions/direct address
    const userName = context.user.name?.toLowerCase();
    if (userName && content.toLowerCase().includes(`@${userName}`)) {
      score += 15;
      indicators.push("Direct mention");
    }

    // Clamp score
    score = Math.max(0, Math.min(100, score));

    return {
      score,
      urgencyIndicators: indicators,
      reasoning: `Heuristic analysis: ${indicators.length} indicators found`,
    };
  }

  /**
   * Use AI for deeper analysis
   */
  private async analyzeWithAI(
    content: string,
    context: AgentContext,
  ): Promise<Partial<PrioritizeOutput>> {
    const prompt = `Analyze this message for priority and extract key information.

Message:
"${content}"

Context:
- Sender: ${context.contact?.name || "Unknown"}
- Platform: ${context.conversation.platform}
- Contact type: ${context.contact?.ruleType || "Unknown"}

Respond with JSON:
{
  "priority": "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "DEFER",
  "score": 0-100,
  "urgencyIndicators": ["list", "of", "indicators"],
  "reasoning": "Brief explanation of priority assessment",
  "suggestedActions": ["what", "user", "should", "do"],
  "deadline": "extracted deadline if any, or null",
  "extractedInfo": {
    "dates": ["any dates mentioned"],
    "amounts": ["any money/numbers"],
    "names": ["any people/company names"],
    "topics": ["main topics/subjects"]
  }
}

Consider:
- Time sensitivity (deadlines, dates)
- Sender importance
- Action required vs. FYI
- Financial/legal/business impact
- Emotional urgency vs. actual urgency`;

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
    try {
      return JSON.parse(responseText);
    } catch {
      console.error("[PrioritizeCapability] Failed to parse AI response");
      return {};
    }
  }

  /**
   * Convert numeric score to priority level
   */
  private scoreToPriority(score: number): PriorityLevel {
    if (score >= 90) return "CRITICAL";
    if (score >= 70) return "HIGH";
    if (score >= 40) return "MEDIUM";
    if (score >= 20) return "LOW";
    return "DEFER";
  }
}

// Export singleton instance
export const prioritizeCapability = new PrioritizeCapability();
