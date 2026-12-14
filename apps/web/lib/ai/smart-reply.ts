import { prisma } from "@/lib/db/prisma";
import type { Message } from "@prisma/client";
import { complete, type AIRequester } from "./provider";
import { getCachedSmartReplyPrompt } from "./system-prompt-cache";
import {
  scanContent,
  validateOutput,
  type ContentScanResult,
} from "./security";
import { throwIfConnectionFailure } from "./connection-errors";

interface SmartReplyOptions {
  tone?: "professional" | "friendly" | "casual" | "formal";
  length?: "short" | "medium" | "long";
  includeContext?: boolean;
  language?: string;
  platform?: string; // Platform type for tone adaptation
}

// Platform-specific tone and style guidance
const PLATFORM_VOICE_GUIDE: Record<
  string,
  {
    defaultTone: "professional" | "friendly" | "casual" | "formal";
    style: string;
    emojiUsage: string;
    lengthPreference: string;
    examples: string[];
  }
> = {
  GMAIL: {
    defaultTone: "professional",
    style:
      "Professional and complete. Use proper salutations and sign-offs. Full sentences with clear structure.",
    emojiUsage:
      "Avoid emojis in professional emails. Only use sparingly in friendly contexts.",
    lengthPreference:
      "Medium to long. Include necessary context and be thorough.",
    examples: [
      "Hi [Name], Thank you for your email. I'll review this and get back to you by EOD.",
      "Dear [Name], I appreciate you bringing this to my attention. Let me look into it.",
    ],
  },
  OUTLOOK: {
    defaultTone: "professional",
    style:
      "Formal business communication. Structured and clear. Appropriate for corporate settings.",
    emojiUsage: "Avoid emojis. Maintain professional demeanor.",
    lengthPreference: "Medium. Be concise but thorough.",
    examples: [
      "Thank you for the update. I will review and follow up shortly.",
      "I appreciate the detailed information. Let me coordinate with the team.",
    ],
  },
  SLACK: {
    defaultTone: "friendly",
    style:
      "Casual but professional. Brief and conversational. Thread-aware. Can use reactions context.",
    emojiUsage: "Emojis are common and encouraged. Use 👍 ✅ 🎉 naturally.",
    lengthPreference: "Short to medium. Get to the point quickly.",
    examples: [
      "Got it! Will check and loop back 👍",
      "Makes sense, thanks for the heads up! I'll take a look.",
      "On it! Should have this wrapped up by EOD 🚀",
    ],
  },
  DISCORD: {
    defaultTone: "casual",
    style:
      "Very casual and relaxed. Brief messages. Gaming/community culture. Informal language OK.",
    emojiUsage: "Emojis are expected. Use liberally. Custom emotes referenced.",
    lengthPreference: "Short. Quick responses preferred.",
    examples: [
      "sounds good! lmk when you're ready",
      "oh nice, that works for me 👀",
      "lol yeah I can help with that",
    ],
  },
  TEAMS: {
    defaultTone: "professional",
    style:
      "Professional but slightly more relaxed than email. Microsoft Teams culture.",
    emojiUsage: "Light emoji usage is acceptable. Keep it professional.",
    lengthPreference: "Medium. Clear and organized.",
    examples: [
      "Thanks! I'll review this and update the team.",
      "Good point - let me check with the stakeholders.",
    ],
  },
  IMESSAGE: {
    defaultTone: "casual",
    style:
      "Personal and conversational. Like texting a friend. Natural and relaxed.",
    emojiUsage: "Emojis expected and natural. Reflects personal communication.",
    lengthPreference: "Short. Text message style.",
    examples: [
      "Sounds good! See you then 😊",
      "haha yeah that works for me",
      "Perfect, thanks!",
    ],
  },
  WHATSAPP: {
    defaultTone: "casual",
    style:
      "Personal and friendly. Common for both personal and some business contexts.",
    emojiUsage: "Emojis are very common. Part of the culture.",
    lengthPreference: "Short to medium. Conversational.",
    examples: [
      "Thanks! I'll check and let you know 👍",
      "Sure thing! Talk soon",
      "Great, see you there! 😊",
    ],
  },
  TELEGRAM: {
    defaultTone: "casual",
    style: "Casual and direct. Tech-savvy audience. Quick exchanges.",
    emojiUsage: "Emojis common. Stickers culture.",
    lengthPreference: "Short. Direct communication.",
    examples: ["Got it, thanks!", "Sure, I'll send it over"],
  },
  SIGNAL: {
    defaultTone: "casual",
    style:
      "Personal and private. Similar to texting. Security-conscious audience.",
    emojiUsage: "Moderate emoji usage.",
    lengthPreference: "Short. Direct.",
    examples: ["Sounds good, thanks!", "Will do, talk soon"],
  },
  MATRIX: {
    defaultTone: "casual",
    style:
      "Tech-oriented community. Can range from casual to professional depending on room.",
    emojiUsage: "Moderate. Tech community norms.",
    lengthPreference: "Varies by context.",
    examples: ["Thanks, that helps!", "Makes sense, I'll try that"],
  },
};

export interface GeneratedReply {
  id: string;
  suggestion: string;
  confidence: number;
  reasoning?: string;
  securityWarnings?: string[];
}

// Security result that wraps generated replies with scan information
export interface SecureRepliesResult {
  replies: GeneratedReply[];
  inputScan: {
    isClean: boolean;
    riskScore: number;
    warnings: string[];
    threatCategories: string[];
  };
  outputValidation?: {
    hadViolations: boolean;
    sanitizedCount: number;
  };
}

export class SmartReplyService {
  constructor() {
    // AI provider is loaded via provider.ts (Ollama primary, Gemini/OpenAI fallback)
  }

  async generateReplies(
    messageId: string,
    userId: string,
    options: SmartReplyOptions = {},
  ): Promise<GeneratedReply[]> {
    try {
      // Get the message with full context
      const message = await prisma.message.findUnique({
        where: { id: messageId },
        include: {
          conversation: {
            include: {
              channel: true,
            },
          },
        },
      });

      if (!message || message.userId !== userId) {
        throw new Error("Message not found or unauthorized");
      }

      // ═══════════════════════════════════════════════════════════════════════
      // SECURITY: Scan incoming content for prompt injection attacks
      // ═══════════════════════════════════════════════════════════════════════
      const channelType = message.conversation.channel.type;
      // Extract subject from metadata if available (stored in JSON for emails)
      const messageMetadata =
        (message.metadata as Record<string, unknown>) || {};
      const messageSubject =
        typeof messageMetadata.subject === "string"
          ? messageMetadata.subject
          : undefined;

      const scanResult = scanContent({
        subject: messageSubject,
        body: message.content,
        sender: {
          name: message.from || undefined,
          email: message.from || undefined,
        },
        platform: this.mapChannelToPlatform(channelType),
      });

      // Block processing if critical threat detected
      if (scanResult.riskScore >= 80) {
        console.warn(
          "[SECURITY] Blocked smart reply generation - high risk content detected",
          {
            messageId,
            riskScore: scanResult.riskScore,
            threats: scanResult.threats.map((t) => t.category),
          },
        );
        throw new Error(
          "Content flagged for security review - smart replies blocked",
        );
      }

      // Get conversation context if requested
      let contextMessages: Message[] = [];
      if (options.includeContext !== false) {
        contextMessages = await this.getConversationContext(
          message.conversationId,
          message.sentAt,
        );
      }

      // Build the prompt with security-aware content
      // Use sanitized content if available, otherwise original
      const safeContent = scanResult.sanitizedContent || message.content;
      const safeMessage = { ...message, content: safeContent };

      const prompt = this.buildPrompt(
        safeMessage,
        contextMessages,
        message.conversation.channel,
        options,
      );

      // Generate replies using AI provider (Ollama primary, Gemini fallback)
      const fullPrompt = `${this.getSystemPrompt(options)}\n\n${prompt}`;
      const responseText = await complete({ userId }, fullPrompt, {
        temperature: 0.7,
        maxTokens: 768,
        jsonMode: true,
      });

      // ═══════════════════════════════════════════════════════════════════════
      // SECURITY: Validate AI output before returning
      // ═══════════════════════════════════════════════════════════════════════
      const outputValidation = validateOutput(responseText, message.content);

      if (!outputValidation.isValid) {
        console.warn("[SECURITY] AI output validation failed", {
          messageId,
          violations: outputValidation.violations.map((v) => v.type),
        });
        // Use sanitized output if available, otherwise block
        if (!outputValidation.sanitizedOutput) {
          throw new Error("AI response failed security validation");
        }
      }

      const safeResponseText = outputValidation.sanitizedOutput || responseText;
      const replies: GeneratedReply[] = [];

      try {
        const parsed = JSON.parse(safeResponseText);
        const suggestionsArray = parsed.replies || [parsed];

        // Filter valid suggestions first
        const validSuggestions = suggestionsArray.filter(
          (s: { reply?: string; confidence?: number; reasoning?: string }) =>
            s.reply,
        );

        if (validSuggestions.length > 0) {
          // Batch insert all replies in a single database operation
          const createdReplies = await prisma.smartReply.createManyAndReturn({
            data: validSuggestions.map(
              (s: { reply: string; confidence?: number }) => ({
                userId,
                messageId,
                suggestion: s.reply,
                confidence: s.confidence || 0.8,
              }),
            ),
          });

          // Map created replies back with reasoning from original suggestions
          for (let i = 0; i < createdReplies.length; i++) {
            const createdReply = createdReplies[i];
            const originalSuggestion = validSuggestions[i];

            // Add security warnings if content had medium-risk threats
            const securityWarnings =
              scanResult.riskScore >= 40 ? scanResult.warnings : undefined;

            replies.push({
              id: createdReply.id,
              suggestion: createdReply.suggestion,
              confidence: createdReply.confidence,
              reasoning: originalSuggestion.reasoning,
              securityWarnings,
            });
          }
        }
      } catch (error) {
        console.error("Error parsing AI response:", error);
        console.error("Raw response:", safeResponseText?.substring(0, 500));

        // Fallback: Try to extract any usable reply from the response
        const fallbackReply = this.extractFallbackReply(safeResponseText);
        if (fallbackReply) {
          replies.push(fallbackReply);
        }
      }

      return replies;
    } catch (error) {
      throwIfConnectionFailure(error);
      console.error("Error generating smart replies:", error);
      throw error;
    }
  }

  /**
   * Map channel type to security platform type
   */
  private mapChannelToPlatform(
    channelType: string,
  ):
    | "gmail"
    | "outlook"
    | "slack"
    | "discord"
    | "imessage"
    | "matrix"
    | "unknown" {
    const mapping: Record<
      string,
      | "gmail"
      | "outlook"
      | "slack"
      | "discord"
      | "imessage"
      | "matrix"
      | "unknown"
    > = {
      GMAIL: "gmail",
      OUTLOOK: "outlook",
      SLACK: "slack",
      DISCORD: "discord",
      IMESSAGE: "imessage",
      MATRIX: "matrix",
      TEAMS: "slack", // Similar patterns
      WHATSAPP: "imessage", // Similar patterns
      TELEGRAM: "discord", // Similar patterns
      SIGNAL: "imessage", // Similar patterns
    };
    return mapping[channelType.toUpperCase()] || "unknown";
  }

  private async getConversationContext(
    conversationId: string,
    beforeDate: Date,
    limit: number = 10,
  ) {
    return prisma.message.findMany({
      where: {
        conversationId,
        sentAt: { lt: beforeDate },
      },
      orderBy: { sentAt: "desc" },
      take: limit,
    });
  }

  private buildPrompt(
    message: any,
    contextMessages: any[],
    channel: any,
    options: SmartReplyOptions,
  ): string {
    let prompt = "";

    // Add channel context
    prompt += `Channel Type: ${channel.type}\n`;
    prompt += `Channel Name: ${channel.name}\n\n`;

    // Add conversation context if available
    if (contextMessages.length > 0) {
      prompt += "Recent Conversation History:\n";
      // Reverse to show in chronological order
      const chronologicalMessages = [...contextMessages].reverse();

      for (const msg of chronologicalMessages) {
        const direction = msg.from === message.from ? "THEM" : "ME";
        prompt += `[${direction}]: ${msg.content}\n`;
      }
      prompt += "\n";
    }

    // Add the message to reply to
    prompt += `Message to reply to:\n`;
    prompt += `From: ${message.from}\n`;
    prompt += `Content: ${message.content}\n\n`;

    // Add reply preferences
    prompt += `Reply Preferences:\n`;
    prompt += `- Tone: ${options.tone || "professional"}\n`;
    prompt += `- Length: ${options.length || "medium"}\n`;
    prompt += `- Language: ${options.language || "English"}\n`;

    return prompt;
  }

  private getSystemPrompt(options: SmartReplyOptions): string {
    // Use cached system prompt to avoid re-computing identical prompts
    const platform = options.platform?.toUpperCase() || "GMAIL";
    const tone = options.tone || "professional";
    const length = options.length || "medium";

    return getCachedSmartReplyPrompt(platform, tone, length, () => {
      const toneDescriptions = {
        professional: "professional, clear, and business-appropriate",
        friendly: "warm, approachable, and personable",
        casual: "relaxed, conversational, and informal",
        formal: "formal, respectful, and properly structured",
      };

      const lengthDescriptions = {
        short: "brief and to the point (1-2 sentences)",
        medium: "moderate length with necessary details (2-4 sentences)",
        long: "comprehensive and detailed (4-6 sentences)",
      };

      // Get platform-specific guidance
      const platformGuide =
        PLATFORM_VOICE_GUIDE[platform] || PLATFORM_VOICE_GUIDE.GMAIL;

      // Use platform default tone if no tone specified
      const effectiveTone = options.tone || platformGuide.defaultTone;

      // Build platform-specific prompt section
      const platformSection = `
PLATFORM-SPECIFIC GUIDANCE (${platform}):
- Style: ${platformGuide.style}
- Emoji usage: ${platformGuide.emojiUsage}
- Length preference: ${platformGuide.lengthPreference}
- Example replies for this platform:
${platformGuide.examples.map((e) => `  • "${e}"`).join("\n")}
`;

      return `You are an AI assistant helping to generate smart replies for the ${platform} platform. Generate 3 different reply suggestions that are ${
        toneDescriptions[effectiveTone]
      } and ${lengthDescriptions[options.length || "medium"]}.

${platformSection}

Your response must be a JSON object with the following structure:
{
  "replies": [
    {
      "reply": "The suggested reply text",
      "confidence": 0.0-1.0 (how confident you are this is a good reply),
      "reasoning": "Brief explanation of why this reply is appropriate"
    },
    {
      "reply": "Second suggestion",
      "confidence": 0.0-1.0,
      "reasoning": "Why this reply works"
    },
    {
      "reply": "Third suggestion",
      "confidence": 0.0-1.0,
      "reasoning": "Why this reply works"
    }
  ]
}

Important guidelines:
- Provide 3 distinct reply options with different approaches
- CRITICAL: Match the ${platform} platform's communication style exactly
- The replies should feel native to ${platform} - like a real person would write on this platform
- Be helpful and constructive
- Don't make commitments or promises on behalf of the user
- If the message requires specific information you don't have, use placeholders like [DATE], [TIME], [DETAILS]
- Consider the context of the conversation
- Be culturally sensitive and inclusive
- Adapt formality based on platform norms, not just the tone setting`;
    });
  }

  /**
   * Generate replies directly from message content (for Matrix/client-side messages)
   */
  async generateRepliesFromContent(
    requester: AIRequester,
    messageContent: string,
    senderName: string,
    conversationContext: Array<{
      content: string;
      sender: string;
      isFromMe?: boolean;
    }>,
    options: SmartReplyOptions = {},
  ): Promise<GeneratedReply[]> {
    try {
      // ═══════════════════════════════════════════════════════════════════════
      // SECURITY: Scan incoming content for prompt injection attacks
      // ═══════════════════════════════════════════════════════════════════════
      const platform = this.mapChannelToPlatform(options.platform || "unknown");

      const scanResult = scanContent({
        body: messageContent,
        sender: { name: senderName },
        platform,
        conversationContext: conversationContext.map((m) => m.content),
      });

      // Also scan context messages individually for context manipulation attacks
      const contextScanResults: ContentScanResult[] = [];
      for (const msg of conversationContext) {
        const ctxScan = scanContent({
          body: msg.content,
          sender: { name: msg.sender },
          platform,
        });
        contextScanResults.push(ctxScan);
      }

      // Calculate combined risk from main message and context
      const maxContextRisk = Math.max(
        0,
        ...contextScanResults.map((r) => r.riskScore),
      );
      const combinedRiskScore = Math.max(
        scanResult.riskScore,
        maxContextRisk * 0.7,
      );

      // Block processing if critical threat detected
      if (combinedRiskScore >= 80) {
        console.warn(
          "[SECURITY] Blocked smart reply generation - high risk content detected",
          {
            messageRisk: scanResult.riskScore,
            contextRisk: maxContextRisk,
            combinedRisk: combinedRiskScore,
            threats: scanResult.threats.map((t) => t.category),
          },
        );
        throw new Error(
          "Content flagged for security review - smart replies blocked",
        );
      }

      // Use sanitized content if available
      const safeContent = scanResult.sanitizedContent || messageContent;

      // Build prompt from direct content
      let prompt = "";

      // Add conversation context if available (using sanitized versions)
      if (conversationContext.length > 0) {
        prompt += "Recent Conversation History:\n";
        for (let i = 0; i < conversationContext.length; i++) {
          const msg = conversationContext[i];
          const direction = msg.isFromMe ? "ME" : "THEM";
          // Use sanitized version if context was flagged
          const safeCtxContent =
            contextScanResults[i]?.sanitizedContent || msg.content;
          prompt += `[${direction}] ${msg.sender}: ${safeCtxContent}\n`;
        }
        prompt += "\n";
      }

      // Add the message to reply to
      prompt += `Message to reply to:\n`;
      prompt += `From: ${senderName}\n`;
      prompt += `Content: ${safeContent}\n\n`;

      // Add reply preferences
      prompt += `Reply Preferences:\n`;
      prompt += `- Tone: ${options.tone || "professional"}\n`;
      prompt += `- Length: ${options.length || "medium"}\n`;
      prompt += `- Language: ${options.language || "English"}\n`;

      // Generate replies using AI provider (Ollama primary, Gemini fallback)
      const fullPrompt = `${this.getSystemPrompt(options)}\n\n${prompt}`;
      const responseText = await complete(requester, fullPrompt, {
        temperature: 0.7,
        maxTokens: 768,
        jsonMode: true,
      });

      // ═══════════════════════════════════════════════════════════════════════
      // SECURITY: Validate AI output before returning
      // ═══════════════════════════════════════════════════════════════════════
      const outputValidation = validateOutput(responseText, messageContent);

      if (!outputValidation.isValid) {
        console.warn("[SECURITY] AI output validation failed", {
          violations: outputValidation.violations.map((v) => v.type),
        });
        // Use sanitized output if available, otherwise block
        if (!outputValidation.sanitizedOutput) {
          throw new Error("AI response failed security validation");
        }
      }

      const safeResponseText = outputValidation.sanitizedOutput || responseText;
      const replies: GeneratedReply[] = [];

      try {
        const parsed = JSON.parse(safeResponseText);
        const suggestionsArray = parsed.replies || [parsed];

        for (let i = 0; i < suggestionsArray.length; i++) {
          const suggestion = suggestionsArray[i];
          if (!suggestion.reply) continue;

          // Add security warnings if content had medium-risk threats
          const securityWarnings =
            combinedRiskScore >= 40 ? scanResult.warnings : undefined;

          replies.push({
            id: `temp-${Date.now()}-${i}`,
            suggestion: suggestion.reply,
            confidence: suggestion.confidence || 0.8,
            reasoning: suggestion.reasoning,
            securityWarnings,
          });
        }
      } catch (error) {
        console.error("Error parsing AI response:", error);
        console.error("Raw response:", safeResponseText?.substring(0, 500));

        // Fallback: Try to extract any usable reply from the response
        // This handles cases where the AI returns slightly malformed JSON
        const fallbackReply = this.extractFallbackReply(safeResponseText);
        if (fallbackReply) {
          replies.push(fallbackReply);
        }
      }

      return replies;
    } catch (error) {
      throwIfConnectionFailure(error);
      console.error("Error generating smart replies from content:", error);
      throw error;
    }
  }

  async markReplyAsUsed(replyId: string, userId: string): Promise<void> {
    await prisma.smartReply.updateMany({
      where: {
        id: replyId,
        userId,
      },
      data: {
        isUsed: true,
        usedAt: new Date(),
      },
    });
  }

  async getReplyHistory(userId: string, limit: number = 50): Promise<any[]> {
    return prisma.smartReply.findMany({
      where: { userId },
      include: {
        message: {
          include: {
            conversation: {
              include: {
                channel: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
  }

  async deleteUnusedReplies(olderThan: Date): Promise<number> {
    const result = await prisma.smartReply.deleteMany({
      where: {
        isUsed: false,
        createdAt: { lt: olderThan },
      },
    });

    return result.count;
  }

  /**
   * Extract a usable reply from malformed AI JSON response
   */
  private extractFallbackReply(responseText: string): GeneratedReply | null {
    if (!responseText) return null;

    try {
      // Try to find a reply field in the malformed JSON
      const replyMatch = responseText.match(/"reply"\s*:\s*"([^"]+)/);
      if (replyMatch && replyMatch[1]) {
        return {
          id: `fallback-${Date.now()}`,
          suggestion: replyMatch[1],
          confidence: 0.6, // Lower confidence for fallback
          reasoning: "Extracted from partial response",
        };
      }

      // Try to find any reasonable text that looks like a reply
      const textMatch = responseText.match(/"([A-Z][^"]{20,200})"/);
      if (textMatch && textMatch[1]) {
        return {
          id: `fallback-${Date.now()}`,
          suggestion: textMatch[1],
          confidence: 0.5,
          reasoning: "Extracted from partial response",
        };
      }
    } catch {
      // Ignore extraction errors
    }

    return null;
  }

  async trainFromFeedback(
    replyId: string,
    userId: string,
    feedback: "helpful" | "not_helpful",
    improvedVersion?: string,
  ): Promise<void> {
    // Store feedback for future model improvements
    // This could be extended to fine-tune models or adjust generation parameters

    const reply = await prisma.smartReply.findFirst({
      where: { id: replyId, userId },
      include: { message: true },
    });

    if (!reply) return;

    // Log feedback for analysis
    console.log("Smart Reply Feedback:", {
      replyId,
      feedback,
      original: reply.suggestion,
      improved: improvedVersion,
      confidence: reply.confidence,
    });

    // You could extend this to:
    // - Store feedback in a dedicated table
    // - Adjust confidence thresholds
    // - Fine-tune generation parameters
    // - Build a dataset for model improvement
  }
}
