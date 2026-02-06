/**
 * Commitment Tracker
 *
 * Extracts promises, meetings, and action items from messages
 * to help the agent track what was committed across platforms.
 *
 * This uses AI to intelligently extract:
 * - Meetings and scheduled events
 * - Promises and commitments
 * - Action items and tasks
 * - Deadlines and due dates
 */

import type { ConversationMessage } from "../core/types";

// Lazy-loaded AI - only initialized when needed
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

  if (!apiKey) {
    throw new Error("Google AI API key not configured");
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  modelInstance = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });
  return modelInstance;
}

export interface CommitmentExtraction {
  /** Scheduled meetings or events */
  meetings: string[];
  /** Things someone said they would do */
  promises: string[];
  /** Tasks or action items identified */
  actionItems: string[];
  /** Mentioned deadlines or due dates */
  deadlines: string[];
}

/**
 * Extract commitments from a list of messages
 *
 * @param messages - Array of messages to analyze
 * @returns Extracted commitments categorized by type
 */
export async function extractCommitments(
  messages: Array<{ content: string; sender: string }>,
): Promise<CommitmentExtraction> {
  if (messages.length === 0) {
    return { meetings: [], promises: [], actionItems: [], deadlines: [] };
  }

  // Quick pre-check: if messages are too short or don't contain commitment signals, skip AI
  const combinedContent = messages
    .map((m) => m.content)
    .join(" ")
    .toLowerCase();
  const hasCommitmentSignals =
    /\b(meeting|call|schedule|tomorrow|today|monday|tuesday|wednesday|thursday|friday|saturday|sunday|week|month|deadline|by|due|will|going to|promise|send|deliver|complete|finish)\b/i.test(
      combinedContent,
    );

  if (!hasCommitmentSignals) {
    return { meetings: [], promises: [], actionItems: [], deadlines: [] };
  }

  try {
    const model = await getModel();

    const messagesText = messages
      .map((m) => `${m.sender}: ${m.content}`)
      .join("\n");

    const prompt = `Extract commitments and scheduled items from this conversation.

CONVERSATION:
${messagesText}

Return a JSON object with these arrays:
{
  "meetings": ["descriptions of scheduled meetings/calls with time/place if mentioned"],
  "promises": ["things someone said they would do, with who committed"],
  "actionItems": ["tasks that need to be done"],
  "deadlines": ["any mentioned deadlines or due dates"]
}

Rules:
- Only include CLEAR, SPECIFIC commitments
- Include WHO made the commitment when possible
- Include WHEN if a time/date was mentioned
- Return empty arrays [] if no clear commitments found
- Be concise - one line per item

Example output:
{
  "meetings": ["John: meeting Friday at 2pm to discuss project"],
  "promises": ["Sarah: will send the report by Monday"],
  "actionItems": ["Review the proposal before next meeting"],
  "deadlines": ["Project deadline: end of month"]
}`;

    const result = await model.generateContent({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 512,
        responseMimeType: "application/json",
      },
    });

    const responseText = result.response.text();
    const parsed = JSON.parse(responseText) as CommitmentExtraction;

    // Validate structure
    return {
      meetings: Array.isArray(parsed.meetings) ? parsed.meetings : [],
      promises: Array.isArray(parsed.promises) ? parsed.promises : [],
      actionItems: Array.isArray(parsed.actionItems) ? parsed.actionItems : [],
      deadlines: Array.isArray(parsed.deadlines) ? parsed.deadlines : [],
    };
  } catch (error) {
    console.error("[CommitmentTracker] Extraction failed:", error);
    return { meetings: [], promises: [], actionItems: [], deadlines: [] };
  }
}

/**
 * Extract commitments from ConversationMessage array
 * Convenience wrapper that handles the type conversion
 */
export async function extractCommitmentsFromMessages(
  messages: ConversationMessage[],
): Promise<CommitmentExtraction> {
  return extractCommitments(
    messages.map((m) => ({
      content: m.content,
      sender: m.sender,
    })),
  );
}

/**
 * Merge multiple commitment extractions into one
 * Useful when combining results from multiple conversations
 */
export function mergeCommitments(
  extractions: CommitmentExtraction[],
): CommitmentExtraction {
  const merged: CommitmentExtraction = {
    meetings: [],
    promises: [],
    actionItems: [],
    deadlines: [],
  };

  for (const extraction of extractions) {
    merged.meetings.push(...extraction.meetings);
    merged.promises.push(...extraction.promises);
    merged.actionItems.push(...extraction.actionItems);
    merged.deadlines.push(...extraction.deadlines);
  }

  // Deduplicate by normalizing and comparing
  const dedupe = (arr: string[]): string[] =>
    [...new Set(arr.map((s) => s.trim()))].filter(Boolean);

  return {
    meetings: dedupe(merged.meetings),
    promises: dedupe(merged.promises),
    actionItems: dedupe(merged.actionItems),
    deadlines: dedupe(merged.deadlines),
  };
}

/**
 * Check if any commitments were found
 */
export function hasCommitments(extraction: CommitmentExtraction): boolean {
  return (
    extraction.meetings.length > 0 ||
    extraction.promises.length > 0 ||
    extraction.actionItems.length > 0 ||
    extraction.deadlines.length > 0
  );
}

/**
 * Format commitments as human-readable summary
 */
export function formatCommitmentsSummary(
  extraction: CommitmentExtraction,
): string {
  if (!hasCommitments(extraction)) {
    return "";
  }

  const lines: string[] = [];

  if (extraction.meetings.length > 0) {
    lines.push("**Scheduled:**");
    extraction.meetings.forEach((m) => lines.push(`  - ${m}`));
  }

  if (extraction.promises.length > 0) {
    lines.push("**Commitments:**");
    extraction.promises.forEach((p) => lines.push(`  - ${p}`));
  }

  if (extraction.actionItems.length > 0) {
    lines.push("**Action Items:**");
    extraction.actionItems.forEach((a) => lines.push(`  - ${a}`));
  }

  if (extraction.deadlines.length > 0) {
    lines.push("**Deadlines:**");
    extraction.deadlines.forEach((d) => lines.push(`  - ${d}`));
  }

  return lines.join("\n");
}
