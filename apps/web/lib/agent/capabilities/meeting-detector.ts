/**
 * Meeting Detection Capability
 *
 * Analyzes messages for meeting/scheduling intent and extracts:
 * - Date/time (relative or absolute)
 * - Duration
 * - Location/link
 * - Attendees (from conversation context)
 *
 * Works across ALL platforms - WhatsApp, Discord, Slack, iMessage, etc.
 */

import type { AgentAction, ChannelType } from "@prisma/client";
import type { AgentContext, AgentEvent, AgentCapability } from "../core/types";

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
 * Detected meeting from a message
 */
export interface DetectedMeeting {
  // Is this actually a meeting request?
  isMeetingRequest: boolean;
  // Confidence in detection (0-1)
  confidence: number;

  // Extracted meeting details
  title?: string;
  proposedDateTime?: {
    type: "relative" | "absolute";
    value: string; // e.g., "Friday at 3pm", "2024-01-20T15:00:00"
    parsed?: Date; // Parsed Date if absolute
    timezone?: string; // User's timezone for display
  };
  duration?: {
    minutes: number;
    display: string; // e.g., "30 minutes", "1 hour"
  };
  location?: string;
  isVirtual?: boolean;
  meetingLink?: string;

  // Context
  attendees: string[];
  platform: string;
  messageId: string;
  conversationId: string;

  // The original message that triggered detection
  originalMessage: string;
  senderName: string;
  senderEmail?: string;
}

/**
 * Calendar event data ready for creation
 */
export interface MeetingCalendarEvent {
  title: string;
  description?: string;
  start: Date;
  end: Date;
  location?: string;
  attendees?: string[];
  conferenceType?: "hangoutsMeet" | "none";
}

/**
 * Input for meeting detection
 */
export interface MeetingDetectionInput {
  messageId: string;
  messageContent: string;
  senderName: string;
  senderEmail?: string;
  platform: ChannelType;
  conversationId: string;
  conversationTitle?: string;
  conversationParticipants?: string[];
  userId: string;
  userTimezone?: string;
}

/**
 * MeetingDetectorCapability - detects meeting requests from messages
 */
export class MeetingDetectorCapability implements AgentCapability<
  MeetingDetectionInput,
  DetectedMeeting
> {
  readonly name = "Meeting Detection";
  readonly action: AgentAction = "AUTO_CALENDAR";
  readonly description =
    "Detects meeting requests in messages and extracts scheduling details";

  /**
   * Check if this capability should handle the event
   */
  canHandle(context: AgentContext, event: AgentEvent): boolean {
    // Skip if user has calendar automation disabled
    const calendarSetting = context.settings?.featureSettings?.find(
      (f) => f.action === "AUTO_CALENDAR",
    );
    if (calendarSetting && !calendarSetting.enabled) {
      return false;
    }

    // Only handle message events
    if (event.type !== "message") {
      return false;
    }

    // Quick check: does the message contain time-related words?
    const content = event.payload.content.toLowerCase();
    const timeIndicators = [
      "meet",
      "meeting",
      "call",
      "sync",
      "chat",
      "tomorrow",
      "today",
      "friday",
      "monday",
      "tuesday",
      "wednesday",
      "thursday",
      "saturday",
      "sunday",
      "next week",
      "this week",
      "am",
      "pm",
      "o'clock",
      "oclock",
      "coffee",
      "lunch",
      "dinner",
      "breakfast",
      "schedule",
      "calendar",
      "book",
      "slot",
      "catch up",
      "touch base",
      "connect",
    ];

    return timeIndicators.some((indicator) => content.includes(indicator));
  }

  async estimateConfidence(
    context: AgentContext,
    event: AgentEvent,
  ): Promise<number> {
    const content = event.payload.content.toLowerCase();

    let score = 0.3;

    // Strong indicators
    if (content.includes("let's meet") || content.includes("lets meet"))
      score += 0.3;
    if (content.includes("schedule a")) score += 0.2;
    if (content.includes("can we meet")) score += 0.25;
    if (content.includes("book a time")) score += 0.25;

    // Time mentions
    if (/\d{1,2}(:\d{2})?\s*(am|pm)/i.test(content)) score += 0.2;
    if (/\d{1,2}\s*o'?clock/i.test(content)) score += 0.15;

    // Day mentions
    if (
      /(monday|tuesday|wednesday|thursday|friday|saturday|sunday)/i.test(
        content,
      )
    )
      score += 0.1;
    if (/(tomorrow|today|next week)/i.test(content)) score += 0.1;

    return Math.min(score, 1);
  }

  /**
   * Execute meeting detection
   */
  async execute(
    input: MeetingDetectionInput,
    _context: AgentContext,
  ): Promise<DetectedMeeting> {
    const model = await getModel();

    // Get current date for context
    const now = new Date();
    const userTimezone = input.userTimezone || "America/Los_Angeles";

    const prompt = `Analyze this message for meeting/scheduling intent.

Message: "${input.messageContent}"
Sender: ${input.senderName}
Platform: ${input.platform}
Conversation: ${input.conversationTitle || "Direct message"}
Other participants: ${input.conversationParticipants?.join(", ") || "None specified"}
Current date: ${now.toISOString()}
User timezone: ${userTimezone}

Analyze and return JSON:
{
  "isMeetingRequest": true/false,
  "confidence": 0.0-1.0,
  "title": "suggested meeting title based on context",
  "proposedDateTime": {
    "type": "relative" | "absolute",
    "value": "the time mentioned (e.g., 'Friday at 3pm', 'tomorrow morning')",
    "isoDate": "ISO date string if parseable, otherwise null"
  } | null,
  "duration": {
    "minutes": 30,
    "display": "30 minutes"
  } | null,
  "location": "mentioned location or null",
  "isVirtual": true/false,
  "meetingLink": "any video call link mentioned or null"
}

Guidelines:
- Be conservative: only mark as meeting if there's clear scheduling intent
- "Let's meet Friday at 3pm" = clear meeting request
- "We should catch up sometime" = NOT a meeting request (too vague)
- "Can we sync tomorrow morning?" = meeting request
- Extract attendees from conversation context
- Suggest a reasonable duration (30min for quick sync, 1hr for meeting)
- If time is relative (e.g., "tomorrow"), calculate the ISO date`;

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

      // Build attendees list
      const attendees: string[] = [];
      if (input.senderEmail) {
        attendees.push(input.senderEmail);
      }
      if (input.conversationParticipants) {
        attendees.push(
          ...input.conversationParticipants.filter(
            (p) => p !== input.senderEmail,
          ),
        );
      }

      return {
        isMeetingRequest: parsed.isMeetingRequest || false,
        confidence: parsed.confidence || 0,
        title: parsed.title || undefined,
        proposedDateTime: parsed.proposedDateTime
          ? {
              type: parsed.proposedDateTime.type,
              value: parsed.proposedDateTime.value,
              parsed: parsed.proposedDateTime.isoDate
                ? new Date(parsed.proposedDateTime.isoDate)
                : undefined,
              timezone: userTimezone,
            }
          : undefined,
        duration: parsed.duration || undefined,
        location: parsed.location || undefined,
        isVirtual: parsed.isVirtual || false,
        meetingLink: parsed.meetingLink || undefined,
        attendees,
        platform: input.platform,
        messageId: input.messageId,
        conversationId: input.conversationId,
        originalMessage: input.messageContent,
        senderName: input.senderName,
        senderEmail: input.senderEmail,
      };
    } catch (error) {
      console.error("[MeetingDetector] Detection failed:", error);

      return {
        isMeetingRequest: false,
        confidence: 0,
        attendees: [],
        platform: input.platform,
        messageId: input.messageId,
        conversationId: input.conversationId,
        originalMessage: input.messageContent,
        senderName: input.senderName,
      };
    }
  }
}

// Export singleton
export const meetingDetectorCapability = new MeetingDetectorCapability();

/**
 * Standalone function for direct API/hook use
 */
export async function detectMeeting(
  input: MeetingDetectionInput,
): Promise<DetectedMeeting> {
  const capability = new MeetingDetectorCapability();

  // Create minimal context
  const mockContext = {
    settings: {} as any,
    controlMode: "MANUAL" as any,
    conversation: {
      id: input.conversationId,
      platform: input.platform,
      recentMessages: [],
    },
    user: { id: input.userId },
    time: {
      current: new Date(),
      isWithinOperatingHours: true,
      userLocalTime: new Date(),
    },
    signals: {},
  };

  return capability.execute(input, mockContext);
}

/**
 * Quick check if a message might contain a meeting request
 * (fast, no AI call - use before detectMeeting for filtering)
 */
export function mightContainMeeting(content: string): boolean {
  const lower = content.toLowerCase();

  const patterns = [
    /let'?s\s+(meet|sync|chat|call)/i,
    /can\s+we\s+(meet|sync|chat|call)/i,
    /schedule\s+a/i,
    /book\s+a\s+(time|slot|meeting|call)/i,
    /\b(meet|meeting|sync|call)\b.*\b(at|on|tomorrow|today|next|this)\b/i,
    /\b(tomorrow|today|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b.*\b(at|around)\b.*\b(am|pm|\d{1,2}:\d{2})\b/i,
  ];

  return patterns.some((pattern) => pattern.test(lower));
}

/**
 * Convert a detected meeting to calendar event data
 * Handles timezone conversion and defaults
 */
export function toCalendarEvent(
  meeting: DetectedMeeting,
  options?: {
    addVideoConference?: boolean;
    defaultDurationMinutes?: number;
    userEmail?: string;
  },
): MeetingCalendarEvent | null {
  if (!meeting.isMeetingRequest || !meeting.proposedDateTime?.parsed) {
    return null;
  }

  const startDate = meeting.proposedDateTime.parsed;
  const durationMinutes =
    meeting.duration?.minutes || options?.defaultDurationMinutes || 30;
  const endDate = new Date(startDate.getTime() + durationMinutes * 60 * 1000);

  // Build description from context
  const descriptionParts: string[] = [];
  descriptionParts.push(`Meeting requested by ${meeting.senderName}`);
  if (meeting.originalMessage) {
    descriptionParts.push("");
    descriptionParts.push("Original message:");
    descriptionParts.push(`"${meeting.originalMessage}"`);
  }
  descriptionParts.push("");
  descriptionParts.push(`Platform: ${meeting.platform}`);

  // Filter attendees to valid emails
  const validAttendees = meeting.attendees.filter(
    (a) => a && a.includes("@") && !a.includes(" "),
  );

  // Add user's email if provided and not already in list
  if (options?.userEmail && !validAttendees.includes(options.userEmail)) {
    // Don't add - user is the organizer, automatically included
  }

  return {
    title: meeting.title || `Meeting with ${meeting.senderName}`,
    description: descriptionParts.join("\n"),
    start: startDate,
    end: endDate,
    location: meeting.isVirtual ? meeting.meetingLink : meeting.location,
    attendees: validAttendees.length > 0 ? validAttendees : undefined,
    conferenceType:
      meeting.isVirtual || options?.addVideoConference
        ? "hangoutsMeet"
        : "none",
  };
}

/**
 * Parse a relative time string to an absolute Date
 * Handles common patterns like "tomorrow at 3pm", "Friday at 2:30pm", etc.
 */
export function parseRelativeTime(
  relativeTime: string,
  timezone: string = "America/Los_Angeles",
  referenceDate: Date = new Date(),
): Date | null {
  const lower = relativeTime.toLowerCase().trim();
  const result = new Date(referenceDate);

  // Day parsing
  const dayMap: Record<string, number> = {
    sunday: 0,
    monday: 1,
    tuesday: 2,
    wednesday: 3,
    thursday: 4,
    friday: 5,
    saturday: 6,
  };

  // Check for "today" or "tomorrow"
  if (lower.includes("today")) {
    // Keep current date
  } else if (lower.includes("tomorrow")) {
    result.setDate(result.getDate() + 1);
  } else {
    // Check for day of week
    for (const [day, num] of Object.entries(dayMap)) {
      if (lower.includes(day)) {
        const currentDay = result.getDay();
        let daysUntil = num - currentDay;
        if (daysUntil <= 0) daysUntil += 7; // Next occurrence
        result.setDate(result.getDate() + daysUntil);
        break;
      }
    }
  }

  // Time parsing
  const timeMatch = lower.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
  if (timeMatch) {
    let hours = parseInt(timeMatch[1], 10);
    const minutes = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
    const period = timeMatch[3]?.toLowerCase();

    if (period === "pm" && hours < 12) hours += 12;
    if (period === "am" && hours === 12) hours = 0;

    // Default to PM for business hours if no period specified
    if (!period && hours >= 1 && hours <= 6) {
      hours += 12;
    }

    result.setHours(hours, minutes, 0, 0);
  } else if (lower.includes("morning")) {
    result.setHours(9, 0, 0, 0);
  } else if (lower.includes("afternoon")) {
    result.setHours(14, 0, 0, 0);
  } else if (lower.includes("evening")) {
    result.setHours(18, 0, 0, 0);
  } else if (lower.includes("noon") || lower.includes("lunch")) {
    result.setHours(12, 0, 0, 0);
  }

  return result;
}
