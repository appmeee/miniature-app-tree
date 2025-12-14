import OpenAI from 'openai';
import { prisma } from '@/lib/db/prisma';
import type { Message } from '@prisma/client';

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
  private openai: OpenAI;

  constructor() {
    this.openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });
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

      // Generate replies using OpenAI
      const completion = await this.openai.chat.completions.create({
        model: 'gpt-4-turbo-preview',
        messages: [
          {
            role: 'system',
            content: this.getSystemPrompt(options),
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
        temperature: 0.7,
        max_tokens: 500,
        n: 3, // Generate 3 suggestions
        response_format: { type: 'json_object' },
      });

      const replies: GeneratedReply[] = [];

      for (let i = 0; i < completion.choices.length; i++) {
        const choice = completion.choices[i];
        if (!choice.message?.content) continue;

        try {
          const parsed = JSON.parse(choice.message.content);

          // Save to database
          const smartReply = await prisma.smartReply.create({
            data: {
              userId,
              messageId,
              suggestion: parsed.reply,
              confidence: parsed.confidence || 0.8,
            },
          });

          replies.push({
            id: smartReply.id,
            suggestion: parsed.reply,
            confidence: parsed.confidence || 0.8,
            reasoning: parsed.reasoning,
          });
        } catch (error) {
          console.error('Error parsing AI response:', error);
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

    return `You are an AI assistant helping to generate smart email/message replies. Generate a reply that is ${
      toneDescriptions[options.tone || 'professional']
    } and ${lengthDescriptions[options.length || 'medium']}.

Your response must be a JSON object with the following structure:
{
  "reply": "The suggested reply text",
  "confidence": 0.0-1.0 (how confident you are this is a good reply),
  "reasoning": "Brief explanation of why this reply is appropriate"
}

Important guidelines:
- Match the communication style of the channel (email vs chat vs slack)
- Be helpful and constructive
- Don't make commitments or promises on behalf of the user
- If the message requires specific information you don't have, use placeholders like [DATE], [TIME], [DETAILS]
- Consider the context of the conversation
- Be culturally sensitive and inclusive
- For business communications, maintain appropriate professionalism`;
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