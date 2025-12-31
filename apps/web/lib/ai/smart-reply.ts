import { prisma } from '@/lib/db/prisma';
import type { Message } from '@prisma/client';

// Lazy-loaded Google AI SDK to reduce bundle size and memory during build
let genAIInstance: import('@google/generative-ai').GoogleGenerativeAI | null = null;
let modelInstance: import('@google/generative-ai').GenerativeModel | null = null;

/**
 * Get the Gemini model instance (lazy initialization)
 * This prevents the heavy SDK from being loaded at import time
 */
async function getModel(): Promise<import('@google/generative-ai').GenerativeModel> {
  if (modelInstance) return modelInstance;

  const { GoogleGenerativeAI } = await import('@google/generative-ai');
  const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GOOGLE_AI_API_KEY || '';
  genAIInstance = new GoogleGenerativeAI(apiKey);
  modelInstance = genAIInstance.getGenerativeModel({ model: 'gemini-2.5-flash' });
  return modelInstance;
}

interface SmartReplyOptions {
  tone?: 'professional' | 'friendly' | 'casual' | 'formal';
  length?: 'short' | 'medium' | 'long';
  includeContext?: boolean;
  language?: string;
}

export interface GeneratedReply {
  id: string;
  suggestion: string;
  confidence: number;
  reasoning?: string;
}

export class SmartReplyService {
  constructor() {
    // Gemini model is lazy-loaded via getModel() to reduce bundle size
  }

  async generateReplies(
    messageId: string,
    userId: string,
    options: SmartReplyOptions = {}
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
        throw new Error('Message not found or unauthorized');
      }

      // Get conversation context if requested
      let contextMessages: Message[] = [];
      if (options.includeContext !== false) {
        contextMessages = await this.getConversationContext(
          message.conversationId,
          message.sentAt
        );
      }

      // Build the prompt
      const prompt = this.buildPrompt(
        message,
        contextMessages,
        message.conversation.channel,
        options
      );

      // Generate replies using Gemini
      const fullPrompt = `${this.getSystemPrompt(options)}\n\n${prompt}`;
      const model = await getModel();

      const result = await model.generateContent({
        contents: [{ role: 'user', parts: [{ text: fullPrompt }] }],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 2048, // Increased to avoid truncation
          responseMimeType: 'application/json',
        },
      });

      const responseText = result.response.text();
      const replies: GeneratedReply[] = [];

      try {
        const parsed = JSON.parse(responseText);
        const suggestionsArray = parsed.replies || [parsed];

        for (let i = 0; i < suggestionsArray.length; i++) {
          const suggestion = suggestionsArray[i];
          if (!suggestion.reply) continue;

          // Save to database
          const smartReply = await prisma.smartReply.create({
            data: {
              userId,
              messageId,
              suggestion: suggestion.reply,
              confidence: suggestion.confidence || 0.8,
            },
          });

          replies.push({
            id: smartReply.id,
            suggestion: suggestion.reply,
            confidence: suggestion.confidence || 0.8,
            reasoning: suggestion.reasoning,
          });
        }
      } catch (error) {
        console.error('Error parsing Gemini response:', error);
        console.error('Raw response:', responseText?.substring(0, 500));

        // Fallback: Try to extract any usable reply from the response
        const fallbackReply = this.extractFallbackReply(responseText);
        if (fallbackReply) {
          replies.push(fallbackReply);
        }
      }

      return replies;
    } catch (error) {
      console.error('Error generating smart replies:', error);
      throw error;
    }
  }

  private async getConversationContext(
    conversationId: string,
    beforeDate: Date,
    limit: number = 10
  ) {
    return prisma.message.findMany({
      where: {
        conversationId,
        sentAt: { lt: beforeDate },
      },
      orderBy: { sentAt: 'desc' },
      take: limit,
    });
  }

  private buildPrompt(
    message: any,
    contextMessages: any[],
    channel: any,
    options: SmartReplyOptions
  ): string {
    let prompt = '';

    // Add channel context
    prompt += `Channel Type: ${channel.type}\n`;
    prompt += `Channel Name: ${channel.name}\n\n`;

    // Add conversation context if available
    if (contextMessages.length > 0) {
      prompt += 'Recent Conversation History:\n';
      // Reverse to show in chronological order
      const chronologicalMessages = [...contextMessages].reverse();

      for (const msg of chronologicalMessages) {
        const direction = msg.from === message.from ? 'THEM' : 'ME';
        prompt += `[${direction}]: ${msg.content}\n`;
      }
      prompt += '\n';
    }

    // Add the message to reply to
    prompt += `Message to reply to:\n`;
    prompt += `From: ${message.from}\n`;
    prompt += `Content: ${message.content}\n\n`;

    // Add reply preferences
    prompt += `Reply Preferences:\n`;
    prompt += `- Tone: ${options.tone || 'professional'}\n`;
    prompt += `- Length: ${options.length || 'medium'}\n`;
    prompt += `- Language: ${options.language || 'English'}\n`;

    return prompt;
  }

  private getSystemPrompt(options: SmartReplyOptions): string {
    const toneDescriptions = {
      professional: 'professional, clear, and business-appropriate',
      friendly: 'warm, approachable, and personable',
      casual: 'relaxed, conversational, and informal',
      formal: 'formal, respectful, and properly structured',
    };

    const lengthDescriptions = {
      short: 'brief and to the point (1-2 sentences)',
      medium: 'moderate length with necessary details (2-4 sentences)',
      long: 'comprehensive and detailed (4-6 sentences)',
    };

    return `You are an AI assistant helping to generate smart email/message replies. Generate 3 different reply suggestions that are ${toneDescriptions[options.tone || 'professional']
      } and ${lengthDescriptions[options.length || 'medium']}.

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
- Match the communication style of the channel (email vs chat vs slack)
- Be helpful and constructive
- Don't make commitments or promises on behalf of the user
- If the message requires specific information you don't have, use placeholders like [DATE], [TIME], [DETAILS]
- Consider the context of the conversation
- Be culturally sensitive and inclusive
- For business communications, maintain appropriate professionalism`;
  }

  /**
   * Generate replies directly from message content (for Matrix/client-side messages)
   */
  async generateRepliesFromContent(
    messageContent: string,
    senderName: string,
    conversationContext: Array<{ content: string; sender: string; isFromMe?: boolean }>,
    options: SmartReplyOptions = {}
  ): Promise<GeneratedReply[]> {
    try {
      // Build prompt from direct content
      let prompt = '';

      // Add conversation context if available
      if (conversationContext.length > 0) {
        prompt += 'Recent Conversation History:\n';
        for (const msg of conversationContext) {
          const direction = msg.isFromMe ? 'ME' : 'THEM';
          prompt += `[${direction}] ${msg.sender}: ${msg.content}\n`;
        }
        prompt += '\n';
      }

      // Add the message to reply to
      prompt += `Message to reply to:\n`;
      prompt += `From: ${senderName}\n`;
      prompt += `Content: ${messageContent}\n\n`;

      // Add reply preferences
      prompt += `Reply Preferences:\n`;
      prompt += `- Tone: ${options.tone || 'professional'}\n`;
      prompt += `- Length: ${options.length || 'medium'}\n`;
      prompt += `- Language: ${options.language || 'English'}\n`;

      // Generate replies using Gemini
      const fullPrompt = `${this.getSystemPrompt(options)}\n\n${prompt}`;
      const model = await getModel();

      const result = await model.generateContent({
        contents: [{ role: 'user', parts: [{ text: fullPrompt }] }],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 2048, // Increased to avoid truncation
          responseMimeType: 'application/json',
        },
      });

      const responseText = result.response.text();
      const replies: GeneratedReply[] = [];

      try {
        const parsed = JSON.parse(responseText);
        const suggestionsArray = parsed.replies || [parsed];

        for (let i = 0; i < suggestionsArray.length; i++) {
          const suggestion = suggestionsArray[i];
          if (!suggestion.reply) continue;

          replies.push({
            id: `temp-${Date.now()}-${i}`,
            suggestion: suggestion.reply,
            confidence: suggestion.confidence || 0.8,
            reasoning: suggestion.reasoning,
          });
        }
      } catch (error) {
        console.error('Error parsing Gemini response:', error);
        console.error('Raw response:', responseText?.substring(0, 500));

        // Fallback: Try to extract any usable reply from the response
        // This handles cases where Gemini returns slightly malformed JSON
        const fallbackReply = this.extractFallbackReply(responseText);
        if (fallbackReply) {
          replies.push(fallbackReply);
        }
      }

      return replies;
    } catch (error) {
      console.error('Error generating smart replies from content:', error);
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
      orderBy: { createdAt: 'desc' },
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
   * Extract a usable reply from malformed Gemini JSON response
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
          reasoning: 'Extracted from partial response',
        };
      }

      // Try to find any reasonable text that looks like a reply
      const textMatch = responseText.match(/"([A-Z][^"]{20,200})"/);
      if (textMatch && textMatch[1]) {
        return {
          id: `fallback-${Date.now()}`,
          suggestion: textMatch[1],
          confidence: 0.5,
          reasoning: 'Extracted from partial response',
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
    feedback: 'helpful' | 'not_helpful',
    improvedVersion?: string
  ): Promise<void> {
    // Store feedback for future model improvements
    // This could be extended to fine-tune models or adjust generation parameters

    const reply = await prisma.smartReply.findFirst({
      where: { id: replyId, userId },
      include: { message: true },
    });

    if (!reply) return;

    // Log feedback for analysis
    console.log('Smart Reply Feedback:', {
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