import { complete, type AIRequester } from "./provider";
import { throwIfConnectionFailure } from "./connection-errors";
import { htmlToText } from "@/lib/utils";

/**
 * Attempt to repair common LLM JSON errors:
 * - Trailing commas before ] or }
 * - Unescaped newlines in strings
 */
function repairJSON(raw: string): string {
  return raw
    .replace(/,\s*([}\]])/g, "$1")
    .replace(/([^\\])\n/g, "$1\\n");
}

// Re-export provider utilities for consumers
export { getActiveProvider } from "./provider";

/**
 * Strip HTML tags and extract readable text content for AI processing.
 * Note: This is for text extraction, not security sanitization.
 * Output is used as plain text input to AI models, not rendered as HTML.
 */
const stripHtmlToText = htmlToText;

/**
 * Smart truncation that doesn't cut mid-word or mid-sentence
 */
function smartTruncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;

  // Try to find a sentence boundary
  const truncated = text.substring(0, maxLength);
  const lastPeriod = truncated.lastIndexOf(". ");
  const lastQuestion = truncated.lastIndexOf("? ");
  const lastExclaim = truncated.lastIndexOf("! ");

  const lastSentence = Math.max(lastPeriod, lastQuestion, lastExclaim);

  if (lastSentence > maxLength * 0.6) {
    return truncated.substring(0, lastSentence + 1);
  }

  // Fall back to word boundary
  const lastSpace = truncated.lastIndexOf(" ");
  if (lastSpace > maxLength * 0.8) {
    return truncated.substring(0, lastSpace) + "...";
  }

  return truncated + "...";
}

/**
 * Prepare message content for AI - strips HTML and truncates intelligently
 */
function prepareContentForAI(content: string, maxLength = 500): string {
  // Check if content looks like HTML
  const isHtml =
    content.includes("<!DOCTYPE") ||
    content.includes("<html") ||
    content.includes("<div") ||
    content.includes("<table") ||
    /<[a-z][\s\S]*>/i.test(content);

  const text = isHtml ? stripHtmlToText(content) : content;
  return smartTruncate(text, maxLength);
}

/**
 * Detect if messages are emails (from different senders) or a conversation (back-and-forth)
 */
function detectMessageType(messages: Message[]): "emails" | "conversation" {
  const uniqueSenders = new Set(messages.map((m) => m.senderName || m.sender));
  const hasEmailChannel = messages.some(
    (m) => m.channel.toLowerCase() === "gmail",
  );

  // If mostly different senders or from email channel, treat as emails
  if (uniqueSenders.size > messages.length * 0.7 || hasEmailChannel) {
    return "emails";
  }

  return "conversation";
}

export interface Message {
  id: string;
  content: string;
  sender: string;
  senderName?: string;
  timestamp: Date;
  channel: string;
  isFromMe?: boolean;
}

export interface MessagePriority {
  messageId: string;
  priority: "urgent" | "high" | "normal" | "low";
  reason: string;
  suggestedAction?: string;
}

export interface ConversationSummary {
  summary: string;
  keyPoints: string[];
  actionItems: string[];
  sentiment: "positive" | "neutral" | "negative" | "mixed";
  participants: string[];
}

export interface SmartReply {
  text: string;
  tone: "professional" | "casual" | "friendly" | "formal";
  confidence: number;
}

/**
 * Prioritize messages based on content and context
 * Limited to 20 messages to avoid response truncation
 */
export async function prioritizeMessages(
  requester: AIRequester,
  messages: Message[],
): Promise<MessagePriority[]> {
  if (messages.length === 0) return [];

  // Limit to 20 messages to avoid timeout and response truncation
  const limitedMessages = messages.slice(0, 20);
  const messageType = detectMessageType(limitedMessages);

  const prompt = `Analyze these ${messageType} and assign priority levels. Consider urgency, action requirements, and importance.

${messageType === "emails" ? "Emails" : "Messages"}:
${limitedMessages
  .map(
    (m, i) => `[${i + 1}] From: ${m.senderName || m.sender} (${m.channel})
Time: ${m.timestamp.toISOString()}
Content: ${prepareContentForAI(m.content, 400)}
`,
  )
  .join("\n")}

For each ${messageType === "emails" ? "email" : "message"}, respond with JSON array:
[
  {
    "index": 1,
    "priority": "urgent|high|normal|low",
    "reason": "brief explanation",
    "suggestedAction": "optional action to take"
  }
]

Priority guidelines:
- urgent: Requires immediate response (deadlines, emergencies, time-sensitive requests)
- high: Important but not time-critical (questions needing answers, important updates)
- normal: Regular ${messageType}, informational content
- low: FYI, newsletters, automated notifications, marketing

Return only valid JSON array, no markdown code blocks.`;

  try {
    // Use higher maxTokens - with 30 messages, JSON can be 4000+ tokens
    let response = await complete(requester, prompt, {
      maxTokens: 4096,
      jsonMode: true,
    });

    // Strip markdown code blocks if present
    response = response
      .replace(/```json\n?/gi, "")
      .replace(/```\n?/g, "")
      .trim();

    // Extract JSON from response - try complete array first
    let jsonMatch = response.match(/\[[\s\S]*\]/);

    // If no complete array found, try to salvage partial response
    if (!jsonMatch) {
      // Check if response starts with [ but was truncated
      const partialMatch = response.match(/^\s*\[[\s\S]*/);
      if (partialMatch) {
        // Try to repair truncated JSON by finding last complete object
        let partialJson = partialMatch[0];
        // Find the last complete object (ends with })
        const lastCompleteObject = partialJson.lastIndexOf("}");
        if (lastCompleteObject > 0) {
          partialJson = partialJson.substring(0, lastCompleteObject + 1) + "]";
          try {
            const salvaged = JSON.parse(partialJson);
            console.log(
              `[Prioritize] Salvaged ${salvaged.length} items from truncated response`,
            );
            jsonMatch = [partialJson];
          } catch {
            // Couldn't salvage, will fall through to default
          }
        }
      }
    }

    if (!jsonMatch) {
      console.error(
        "Failed to parse priority response:",
        response.substring(0, 500),
      );
      return limitedMessages.map((m) => ({
        messageId: m.id,
        priority: "normal" as const,
        reason: "Unable to analyze",
      }));
    }

    // Validate JSON is complete (not truncated)
    let priorities;
    try {
      priorities = JSON.parse(jsonMatch[0]);
    } catch {
      try {
        priorities = JSON.parse(repairJSON(jsonMatch[0]));
      } catch {
        console.error("Priority JSON was truncated - response cut off");
        return limitedMessages.map((m) => ({
          messageId: m.id,
          priority: "normal" as const,
          reason: "Response truncated",
        }));
      }
    }
    return priorities
      .filter((p: { index: number }) => {
        const idx = p.index - 1;
        return (
          idx >= 0 && idx < limitedMessages.length && limitedMessages[idx]?.id
        );
      })
      .map(
        (p: {
          index: number;
          priority: string;
          reason: string;
          suggestedAction?: string;
        }) => ({
          messageId: limitedMessages[p.index - 1].id,
          priority: p.priority as MessagePriority["priority"],
          reason: p.reason,
          suggestedAction: p.suggestedAction,
        }),
      );
  } catch (error) {
    throwIfConnectionFailure(error);
    console.error("Error prioritizing messages:", error);
    return limitedMessages.map((m) => ({
      messageId: m.id,
      priority: "normal" as const,
      reason: "Analysis failed",
    }));
  }
}

/**
 * Summarize messages - adapts prompt for emails vs conversations
 */
export async function summarizeConversation(
  requester: AIRequester,
  messages: Message[],
): Promise<ConversationSummary> {
  console.log("[AI Summarize] Input messages count:", messages.length);

  if (messages.length === 0) {
    return {
      summary: "No messages to summarize",
      keyPoints: [],
      actionItems: [],
      sentiment: "neutral",
      participants: [],
    };
  }

  // Limit to 30 messages for performance
  const limitedMessages = messages.slice(0, 30);
  const messageType = detectMessageType(limitedMessages);

  // Prepare content - strip HTML and truncate intelligently
  const preparedMessages = limitedMessages.map((m) => ({
    sender: m.senderName || m.sender,
    content: prepareContentForAI(m.content, 400),
    channel: m.channel,
  }));

  console.log(
    "[AI Summarize] Prepared messages:",
    JSON.stringify(preparedMessages.slice(0, 3), null, 2),
  );

  // Different prompts for emails vs conversations
  const prompt =
    messageType === "emails"
      ? `Summarize these emails. Group by topic or sender if helpful.

Emails:
${preparedMessages
  .map(
    (m) => `From: ${m.sender}
${m.content}
---`,
  )
  .join("\n")}

Respond with JSON:
{
  "summary": "2-3 sentence overview of the emails",
  "keyPoints": ["key point from emails - be specific"],
  "actionItems": ["any required actions"],
  "sentiment": "positive|neutral|negative|mixed",
  "participants": ["list of senders/recipients"]
}

Focus on the actual content, ignore email signatures and formatting. Return only valid JSON.`
      : `Summarize this conversation concisely.

Conversation:
${preparedMessages.map((m) => `${m.sender}: ${m.content}`).join("\n")}

Respond with JSON:
{
  "summary": "2-3 sentence summary of the conversation",
  "keyPoints": ["key point 1", "key point 2"],
  "actionItems": ["action item if any"],
  "sentiment": "positive|neutral|negative|mixed",
  "participants": ["list of participant names"]
}

Return only valid JSON.`;

  console.log("[AI Summarize] Message type:", messageType);

  try {
    // Use higher maxTokens for detailed summaries
    const response = await complete(requester, prompt, {
      maxTokens: 4096,
      jsonMode: true,
    });

    console.log("[AI Summarize] Raw AI response:", response);

    // Strip markdown code blocks if present
    const cleanedResponse = response
      .replace(/```json\n?/gi, "")
      .replace(/```\n?/g, "")
      .trim();

    const jsonMatch = cleanedResponse.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      console.error(
        "[AI Summarize] Failed to extract JSON from:",
        cleanedResponse,
      );
      throw new Error("Invalid response format");
    }

    let parsed;
    try {
      parsed = JSON.parse(jsonMatch[0]);
    } catch {
      parsed = JSON.parse(repairJSON(jsonMatch[0]));
    }
    console.log(
      "[AI Summarize] Parsed response:",
      JSON.stringify(parsed, null, 2),
    );

    return parsed;
  } catch (error) {
    throwIfConnectionFailure(error);
    console.error("Error summarizing conversation:", error);
    const participants = [
      ...new Set(messages.map((m) => m.senderName || m.sender)),
    ];
    return {
      summary: "Unable to generate summary",
      keyPoints: [],
      actionItems: [],
      sentiment: "neutral",
      participants,
    };
  }
}

/**
 * Generate smart reply suggestions
 */
export async function generateSmartReplies(
  requester: AIRequester,
  messages: Message[],
  userContext?: { name?: string; role?: string },
): Promise<SmartReply[]> {
  if (messages.length === 0) return [];

  const lastMessage = messages[messages.length - 1];
  const contextMessages = messages.slice(-5); // Last 5 messages for context

  const prompt = `Generate 3 smart reply suggestions for this conversation.

Context:
${contextMessages.map((m) => `${m.senderName || m.sender}: ${m.content}`).join("\n")}

Last message to reply to:
${lastMessage.senderName || lastMessage.sender}: ${lastMessage.content}

${userContext?.name ? `User's name: ${userContext.name}` : ""}
${userContext?.role ? `User's role: ${userContext.role}` : ""}

Generate 3 different reply options with varying tones.

Respond with JSON array:
[
  {
    "text": "reply text",
    "tone": "professional|casual|friendly|formal",
    "confidence": 0.0-1.0
  }
]

Keep replies concise (1-2 sentences max). Return only valid JSON array.`;

  try {
    let response = await complete(requester, prompt, { jsonMode: true });

    response = response
      .replace(/```json\n?/gi, "")
      .replace(/```\n?/g, "")
      .trim();

    const jsonMatch = response.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      throw new Error("Invalid response format");
    }

    try {
      return JSON.parse(jsonMatch[0]);
    } catch {
      return JSON.parse(repairJSON(jsonMatch[0]));
    }
  } catch (error) {
    throwIfConnectionFailure(error);
    console.error("Error generating smart replies:", error);
    return [];
  }
}

/**
 * Detect if message requires urgent attention
 */
export interface UrgencyAssessment {
  isUrgent: boolean;
  confidence: number;
  indicators: string[];
}

export function urgencyUnknown(): UrgencyAssessment {
  return { isUrgent: false, confidence: 0, indicators: [] };
}

export async function detectUrgency(
  requester: AIRequester,
  message: Message,
): Promise<UrgencyAssessment> {
  const prompt = `Analyze if this message requires urgent attention.

From: ${message.senderName || message.sender}
Channel: ${message.channel}
Content: ${message.content}

Respond with JSON:
{
  "isUrgent": true/false,
  "confidence": 0.0-1.0,
  "indicators": ["reason 1", "reason 2"]
}

Urgent indicators: deadlines, emergencies, explicit urgency words, time-sensitive requests.
Return only valid JSON.`;

  try {
    let response = await complete(requester, prompt, { jsonMode: true });

    response = response
      .replace(/```json\n?/gi, "")
      .replace(/```\n?/g, "")
      .trim();

    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("Invalid response format");
    }

    try {
      return JSON.parse(jsonMatch[0]);
    } catch {
      return JSON.parse(repairJSON(jsonMatch[0]));
    }
  } catch (error) {
    throwIfConnectionFailure(error);
    console.error("Error detecting urgency:", error);
    return urgencyUnknown();
  }
}

/**
 * Extract action items from messages
 */
export async function extractActionItems(
  requester: AIRequester,
  messages: Message[],
): Promise<{
  actionItems: Array<{
    task: string;
    assignee?: string;
    deadline?: string;
    source: string;
  }>;
}> {
  const limitedMessages = messages.slice(0, 30);
  const messageType = detectMessageType(limitedMessages);

  const prompt = `Extract action items from these ${messageType}.

${messageType === "emails" ? "Emails" : "Messages"}:
${limitedMessages.map((m) => `${m.senderName || m.sender}: ${prepareContentForAI(m.content, 400)}`).join("\n")}

Identify tasks, assignments, deadlines, and requests that require action.

Respond with JSON:
{
  "actionItems": [
    {
      "task": "description of the task",
      "assignee": "person responsible (if mentioned)",
      "deadline": "deadline (if mentioned)",
      "source": "who mentioned this task"
    }
  ]
}

Return only valid JSON.`;

  try {
    let response = await complete(requester, prompt, {
      maxTokens: 4096,
      jsonMode: true,
    });

    response = response
      .replace(/```json\n?/gi, "")
      .replace(/```\n?/g, "")
      .trim();

    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("Invalid response format");
    }

    try {
      return JSON.parse(jsonMatch[0]);
    } catch {
      return JSON.parse(repairJSON(jsonMatch[0]));
    }
  } catch (error) {
    throwIfConnectionFailure(error);
    console.error("Error extracting action items:", error);
    return { actionItems: [] };
  }
}

/**
 * Categorize/tag a message
 */
export interface MessageCategories {
  categories: string[];
  tags: string[];
}

export function uncategorized(): MessageCategories {
  return { categories: [], tags: [] };
}

export async function categorizeMessage(
  requester: AIRequester,
  message: Message,
): Promise<MessageCategories> {
  const prompt = `Categorize this message and suggest tags.

From: ${message.senderName || message.sender}
Channel: ${message.channel}
Content: ${message.content}

Categories to consider: work, personal, urgent, question, update, request, social, notification, newsletter, spam

Respond with JSON:
{
  "categories": ["category1", "category2"],
  "tags": ["tag1", "tag2", "tag3"]
}

Return only valid JSON.`;

  try {
    let response = await complete(requester, prompt, { jsonMode: true });

    response = response
      .replace(/```json\n?/gi, "")
      .replace(/```\n?/g, "")
      .trim();

    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("Invalid response format");
    }

    try {
      return JSON.parse(jsonMatch[0]);
    } catch {
      return JSON.parse(repairJSON(jsonMatch[0]));
    }
  } catch (error) {
    throwIfConnectionFailure(error);
    console.error("Error categorizing message:", error);
    return uncategorized();
  }
}
