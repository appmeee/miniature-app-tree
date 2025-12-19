import { GoogleGenerativeAI } from '@google/generative-ai';

// Initialize Gemini client - supports both env var names for flexibility
const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GOOGLE_AI_API_KEY || '';
const genAI = new GoogleGenerativeAI(apiKey);

// Use latest Gemini Flash for fast, cost-effective processing
const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-exp' });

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
  priority: 'urgent' | 'high' | 'normal' | 'low';
  reason: string;
  suggestedAction?: string;
}

export interface ConversationSummary {
  summary: string;
  keyPoints: string[];
  actionItems: string[];
  sentiment: 'positive' | 'neutral' | 'negative' | 'mixed';
  participants: string[];
}

export interface SmartReply {
  text: string;
  tone: 'professional' | 'casual' | 'friendly' | 'formal';
  confidence: number;
}

/**
 * Prioritize messages based on content and context
 */
export async function prioritizeMessages(messages: Message[]): Promise<MessagePriority[]> {
  if (messages.length === 0) return [];

  const prompt = `Analyze these messages and assign priority levels. Consider urgency, action requirements, and importance.

Messages:
${messages.map((m, i) => `[${i + 1}] From: ${m.senderName || m.sender} (${m.channel})
Time: ${m.timestamp.toISOString()}
Content: ${m.content}
`).join('\n')}

For each message, respond with JSON array:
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
- normal: Regular conversations, informational messages
- low: FYI, newsletters, automated notifications

Return only valid JSON array.`;

  try {
    const result = await model.generateContent(prompt);
    const response = result.response.text();

    // Extract JSON from response
    const jsonMatch = response.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      console.error('Failed to parse priority response:', response);
      return messages.map(m => ({
        messageId: m.id,
        priority: 'normal' as const,
        reason: 'Unable to analyze',
      }));
    }

    const priorities = JSON.parse(jsonMatch[0]);
    return priorities
      .filter((p: { index: number }) => {
        const idx = p.index - 1;
        return idx >= 0 && idx < messages.length && messages[idx]?.id;
      })
      .map((p: { index: number; priority: string; reason: string; suggestedAction?: string }) => ({
        messageId: messages[p.index - 1].id,
        priority: p.priority as MessagePriority['priority'],
        reason: p.reason,
        suggestedAction: p.suggestedAction,
      }));
  } catch (error) {
    console.error('Error prioritizing messages:', error);
    return messages.map(m => ({
      messageId: m.id,
      priority: 'normal' as const,
      reason: 'Analysis failed',
    }));
  }
}

/**
 * Summarize a conversation thread
 */
export async function summarizeConversation(messages: Message[]): Promise<ConversationSummary> {
  if (messages.length === 0) {
    return {
      summary: 'No messages to summarize',
      keyPoints: [],
      actionItems: [],
      sentiment: 'neutral',
      participants: [],
    };
  }

  const prompt = `Summarize this conversation concisely.

Conversation:
${messages.map(m => `${m.senderName || m.sender}: ${m.content}`).join('\n')}

Respond with JSON:
{
  "summary": "2-3 sentence summary of the conversation",
  "keyPoints": ["key point 1", "key point 2"],
  "actionItems": ["action item if any"],
  "sentiment": "positive|neutral|negative|mixed",
  "participants": ["list of participant names"]
}

Return only valid JSON.`;

  try {
    const result = await model.generateContent(prompt);
    const response = result.response.text();

    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('Invalid response format');
    }

    return JSON.parse(jsonMatch[0]);
  } catch (error) {
    console.error('Error summarizing conversation:', error);
    const participants = [...new Set(messages.map(m => m.senderName || m.sender))];
    return {
      summary: 'Unable to generate summary',
      keyPoints: [],
      actionItems: [],
      sentiment: 'neutral',
      participants,
    };
  }
}

/**
 * Generate smart reply suggestions
 */
export async function generateSmartReplies(
  messages: Message[],
  userContext?: { name?: string; role?: string }
): Promise<SmartReply[]> {
  if (messages.length === 0) return [];

  const lastMessage = messages[messages.length - 1];
  const contextMessages = messages.slice(-5); // Last 5 messages for context

  const prompt = `Generate 3 smart reply suggestions for this conversation.

Context:
${contextMessages.map(m => `${m.senderName || m.sender}: ${m.content}`).join('\n')}

Last message to reply to:
${lastMessage.senderName || lastMessage.sender}: ${lastMessage.content}

${userContext?.name ? `User's name: ${userContext.name}` : ''}
${userContext?.role ? `User's role: ${userContext.role}` : ''}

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
    const result = await model.generateContent(prompt);
    const response = result.response.text();

    const jsonMatch = response.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      throw new Error('Invalid response format');
    }

    return JSON.parse(jsonMatch[0]);
  } catch (error) {
    console.error('Error generating smart replies:', error);
    return [];
  }
}

/**
 * Detect if message requires urgent attention
 */
export async function detectUrgency(message: Message): Promise<{
  isUrgent: boolean;
  confidence: number;
  indicators: string[];
}> {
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
    const result = await model.generateContent(prompt);
    const response = result.response.text();

    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('Invalid response format');
    }

    return JSON.parse(jsonMatch[0]);
  } catch (error) {
    console.error('Error detecting urgency:', error);
    return {
      isUrgent: false,
      confidence: 0,
      indicators: [],
    };
  }
}

/**
 * Extract action items from messages
 */
export async function extractActionItems(messages: Message[]): Promise<{
  actionItems: Array<{
    task: string;
    assignee?: string;
    deadline?: string;
    source: string;
  }>;
}> {
  const prompt = `Extract action items from these messages.

Messages:
${messages.map(m => `${m.senderName || m.sender}: ${m.content}`).join('\n')}

Identify tasks, assignments, and deadlines mentioned.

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
    const result = await model.generateContent(prompt);
    const response = result.response.text();

    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('Invalid response format');
    }

    return JSON.parse(jsonMatch[0]);
  } catch (error) {
    console.error('Error extracting action items:', error);
    return { actionItems: [] };
  }
}

/**
 * Categorize/tag a message
 */
export async function categorizeMessage(message: Message): Promise<{
  categories: string[];
  tags: string[];
}> {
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
    const result = await model.generateContent(prompt);
    const response = result.response.text();

    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('Invalid response format');
    }

    return JSON.parse(jsonMatch[0]);
  } catch (error) {
    console.error('Error categorizing message:', error);
    return { categories: [], tags: [] };
  }
}
