/**
 * Instant Intro - AI-powered introduction email generation
 *
 * Generates professional introduction emails connecting two contacts,
 * leveraging contact metadata and optional conversation context.
 */

import { prisma } from "@/lib/db/prisma";
import { complete } from "./provider";
import { getCachedInstantIntroPrompt } from "./system-prompt-cache";

/**
 * Contact information for generating intros
 */
export interface IntroContact {
  id: string;
  name: string | null;
  email: string | null;
  avatarUrl?: string | null;
  metadata?: {
    company?: string;
    role?: string;
    title?: string;
    bio?: string;
    linkedIn?: string;
    platforms?: string[];
    [key: string]: unknown;
  } | null;
}

/**
 * Options for generating an intro
 */
export interface IntroGenerationOptions {
  /** Reason or context for the introduction */
  context?: string;
  /** Tone of the email */
  tone?: "professional" | "friendly" | "casual" | "formal";
  /** Whether to include recent conversation topics */
  includeConversationContext?: boolean;
  /** User's preferred name to sign off with */
  senderName?: string;
}

/**
 * Generated introduction email
 */
export interface GeneratedIntro {
  subject: string;
  body: string;
  htmlBody?: string;
  confidence: number;
  reasoning?: string;
}

/**
 * Intro tracking status
 */
export type IntroStatus =
  | "draft"
  | "sent"
  | "replied"
  | "connected"
  | "declined";

/**
 * Service for generating introduction emails
 */
export class InstantIntroService {
  /**
   * Generate an introduction email between two contacts
   */
  async generateIntro(
    userId: string,
    contact1: IntroContact,
    contact2: IntroContact,
    options: IntroGenerationOptions = {},
  ): Promise<GeneratedIntro> {
    // Validate contacts have emails
    if (!contact1.email || !contact2.email) {
      throw new Error("Both contacts must have email addresses");
    }

    // Fetch conversation context if requested
    let conversationContext1 = "";
    let conversationContext2 = "";

    if (options.includeConversationContext) {
      [conversationContext1, conversationContext2] = await Promise.all([
        this.getConversationContext(userId, contact1.id),
        this.getConversationContext(userId, contact2.id),
      ]);
    }

    // Build the prompt
    const prompt = this.buildPrompt(
      contact1,
      contact2,
      conversationContext1,
      conversationContext2,
      options,
    );

    // Generate using AI provider
    const fullPrompt = `${this.getSystemPrompt(options)}\n\n${prompt}`;
    const responseText = await complete({ userId }, fullPrompt, {
      temperature: 0.7,
      maxTokens: 2048,
      jsonMode: true,
    });

    try {
      const parsed = JSON.parse(responseText);
      return {
        subject:
          parsed.subject ||
          `Intro: ${contact1.name || "Contact"} <> ${contact2.name || "Contact"}`,
        body: parsed.body || "",
        htmlBody: parsed.htmlBody,
        confidence: parsed.confidence || 0.8,
        reasoning: parsed.reasoning,
      };
    } catch (error) {
      console.error("Error parsing AI response:", error);
      console.error("Raw response:", responseText?.substring(0, 500));

      // Fallback: Generate a basic intro
      return this.generateFallbackIntro(contact1, contact2, options);
    }
  }

  /**
   * Get recent conversation topics with a contact
   */
  private async getConversationContext(
    userId: string,
    contactId: string,
    limit: number = 5,
  ): Promise<string> {
    try {
      // Find conversations involving this contact
      const conversations = await prisma.conversation.findMany({
        where: {
          userId,
          contacts: {
            some: { contactId },
          },
        },
        orderBy: { lastMessageAt: "desc" },
        take: 3,
        include: {
          messages: {
            take: limit,
            orderBy: { sentAt: "desc" },
            select: { content: true, sentAt: true },
          },
        },
      });

      if (conversations.length === 0) return "";

      // Extract key topics from recent messages
      const recentMessages = conversations
        .flatMap((c) => c.messages)
        .slice(0, limit)
        .map((m) => m.content)
        .filter((content) => content.length > 10 && content.length < 500);

      if (recentMessages.length === 0) return "";

      return `Recent topics: ${recentMessages.join("; ").substring(0, 500)}`;
    } catch (error) {
      console.error("Error fetching conversation context:", error);
      return "";
    }
  }

  /**
   * Build the prompt for intro generation
   */
  private buildPrompt(
    contact1: IntroContact,
    contact2: IntroContact,
    context1: string,
    context2: string,
    options: IntroGenerationOptions,
  ): string {
    const formatContactInfo = (
      contact: IntroContact,
      context: string,
    ): string => {
      const parts: string[] = [];
      if (contact.name) parts.push(`Name: ${contact.name}`);
      if (contact.email) parts.push(`Email: ${contact.email}`);
      if (contact.metadata?.company)
        parts.push(`Company: ${contact.metadata.company}`);
      if (contact.metadata?.role || contact.metadata?.title) {
        parts.push(`Role: ${contact.metadata.role || contact.metadata.title}`);
      }
      if (contact.metadata?.bio) parts.push(`Bio: ${contact.metadata.bio}`);
      if (context) parts.push(context);
      return parts.join("\n");
    };

    let prompt = `Generate an introduction email connecting these two people:\n\n`;
    prompt += `PERSON 1:\n${formatContactInfo(contact1, context1)}\n\n`;
    prompt += `PERSON 2:\n${formatContactInfo(contact2, context2)}\n\n`;

    if (options.context) {
      prompt += `REASON FOR INTRODUCTION:\n${options.context}\n\n`;
    }

    if (options.senderName) {
      prompt += `SENDER'S NAME: ${options.senderName}\n\n`;
    }

    prompt += `Generate a ${options.tone || "professional"} introduction email.`;

    return prompt;
  }

  /**
   * Get the system prompt for intro generation
   */
  private getSystemPrompt(options: IntroGenerationOptions): string {
    // Use cached system prompt based on tone
    const tone = options.tone || "professional";

    return getCachedInstantIntroPrompt(tone, () => {
      const toneDescriptions = {
        professional: "professional, clear, and business-appropriate",
        friendly: "warm, approachable, and personable",
        casual: "relaxed, conversational, and informal",
        formal: "formal, respectful, and properly structured",
      };

      return `You are an expert at writing professional introduction emails that connect people effectively.

Generate an introduction email that:
1. Has a clear, descriptive subject line (format: "Intro: [Name1] <> [Name2]")
2. Briefly introduces both people and why they should connect
3. Provides a specific reason or common ground for the introduction
4. Is ${toneDescriptions[tone]}
5. Ends with a warm handoff letting them take it from there

Structure the email as:
- Greeting to both recipients
- Brief context for why you're introducing them
- 2-3 sentences about Person 1 (relevant to the connection)
- 2-3 sentences about Person 2 (relevant to the connection)
- A suggestion for how they might connect or what to discuss
- Warm sign-off

Your response must be a JSON object with this structure:
{
  "subject": "The email subject line",
  "body": "The plain text email body",
  "htmlBody": "The HTML version of the email body (optional, with basic formatting)",
  "confidence": 0.0-1.0 (how confident you are this is a good intro),
  "reasoning": "Brief explanation of why this introduction makes sense"
}

Guidelines:
- Keep it concise (150-250 words max)
- Don't overpromise or make specific commitments
- Be genuine - don't exaggerate accomplishments
- If you lack specific information, use general but accurate language
- Include placeholders like [specific topic] if the introducer should add details
- Sign off with the sender's name if provided, otherwise use "[Your name]"`;
    });
  }

  /**
   * Generate a basic fallback intro when AI fails
   */
  private generateFallbackIntro(
    contact1: IntroContact,
    contact2: IntroContact,
    options: IntroGenerationOptions,
  ): GeneratedIntro {
    const name1 = contact1.name || "Contact 1";
    const name2 = contact2.name || "Contact 2";
    const firstName1 = name1.split(" ")[0];
    const firstName2 = name2.split(" ")[0];
    const senderName = options.senderName || "[Your name]";

    const subject = `Intro: ${firstName1} <> ${firstName2}`;

    const parts1: string[] = [];
    if (contact1.metadata?.role && contact1.metadata?.company) {
      parts1.push(
        `${name1} is a ${contact1.metadata.role} at ${contact1.metadata.company}`,
      );
    } else if (contact1.metadata?.role) {
      parts1.push(`${name1} is a ${contact1.metadata.role}`);
    } else if (contact1.metadata?.company) {
      parts1.push(`${name1} works at ${contact1.metadata.company}`);
    } else {
      parts1.push(`${name1} is someone I've been meaning to introduce you to`);
    }

    const parts2: string[] = [];
    if (contact2.metadata?.role && contact2.metadata?.company) {
      parts2.push(
        `${name2} is a ${contact2.metadata.role} at ${contact2.metadata.company}`,
      );
    } else if (contact2.metadata?.role) {
      parts2.push(`${name2} is a ${contact2.metadata.role}`);
    } else if (contact2.metadata?.company) {
      parts2.push(`${name2} works at ${contact2.metadata.company}`);
    } else {
      parts2.push(`${name2} is someone I think you'd really enjoy meeting`);
    }

    const body = `Hi ${firstName1} and ${firstName2},

I wanted to introduce you two as I think you'd have a lot to talk about.

${firstName1} - ${parts2.join(". ")}.

${firstName2} - ${parts1.join(". ")}.

${options.context ? `I thought you might connect because ${options.context}.` : "I'll let you take it from here!"}

Best,
${senderName}`;

    return {
      subject,
      body,
      confidence: 0.6,
      reasoning: "Fallback template due to AI generation failure",
    };
  }

  /**
   * Fetch contacts by IDs with enriched metadata
   */
  async getContactsForIntro(
    userId: string,
    contactIds: [string, string],
  ): Promise<[IntroContact | null, IntroContact | null]> {
    const contacts = await prisma.contact.findMany({
      where: {
        id: { in: contactIds },
        userId,
      },
    });

    const findContact = (id: string): IntroContact | null => {
      const contact = contacts.find((c) => c.id === id);
      if (!contact) return null;
      return {
        id: contact.id,
        name: contact.name,
        email: contact.email,
        avatarUrl: contact.avatarUrl,
        metadata: contact.metadata as IntroContact["metadata"],
      };
    };

    return [findContact(contactIds[0]), findContact(contactIds[1])];
  }
}

/**
 * Singleton instance
 */
export const instantIntroService = new InstantIntroService();
