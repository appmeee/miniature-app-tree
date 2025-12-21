'use client';

import { useState, useCallback } from 'react';

interface Message {
  id: string;
  content: string;
  sender: string;
  senderName?: string;
  timestamp: Date;
  channel: string;
  isFromMe?: boolean;
}

interface MessagePriority {
  messageId: string;
  priority: 'urgent' | 'high' | 'normal' | 'low';
  reason: string;
  suggestedAction?: string;
}

interface ConversationSummary {
  summary: string;
  keyPoints: string[];
  actionItems: string[];
  sentiment: 'positive' | 'neutral' | 'negative' | 'mixed';
  participants: string[];
}

interface ActionItem {
  task: string;
  assignee?: string;
  deadline?: string;
  source: string;
}

interface SmartReply {
  text: string;
  tone: 'professional' | 'casual' | 'friendly' | 'formal';
  confidence: number;
}

export interface DashboardConfig {
  type: 'kanban' | 'metrics';
  title: string;
  description: string;
  data: any;
}

/**
 * Hook for AI-powered message features
 * Uses Gemini Flash for fast, cost-effective processing
 */
export function useAI() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * Prioritize a list of messages by urgency
   */
  const prioritizeMessages = useCallback(async (messages: Message[]): Promise<MessagePriority[]> => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/ai/prioritize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: messages.map(m => ({
            ...m,
            timestamp: m.timestamp.toISOString(),
          })),
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to prioritize messages');
      }

      const data = await response.json();
      return data.priorities;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Prioritization failed';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  /**
   * Summarize a conversation thread
   */
  const summarizeConversation = useCallback(async (messages: Message[]): Promise<ConversationSummary> => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/ai/summarize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: messages.map(m => ({
            ...m,
            timestamp: m.timestamp.toISOString(),
          })),
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to summarize conversation');
      }

      const data = await response.json();
      return data.summary;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Summarization failed';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  /**
   * Extract action items from messages
   */
  const extractActionItems = useCallback(async (messages: Message[]): Promise<ActionItem[]> => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/ai/action-items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: messages.map(m => ({
            ...m,
            timestamp: m.timestamp.toISOString(),
          })),
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to extract action items');
      }

      const data = await response.json();
      return data.actionItems;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Extraction failed';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  /**
   * Generate smart reply suggestions
   * Supports both database messages (messageId) and client-side messages (messageContent)
   */
  const generateSmartReplies = useCallback(async (
    messageIdOrContent: string,
    options?: {
      tone?: 'professional' | 'friendly' | 'casual' | 'formal';
      length?: 'short' | 'medium' | 'long';
      // For Matrix/client-side messages, pass content directly
      messageContent?: string;
      senderName?: string;
      conversationContext?: Array<{ content: string; sender: string; isFromMe?: boolean }>;
    }
  ): Promise<SmartReply[]> => {
    setIsLoading(true);
    setError(null);

    try {
      // Build request body - support both messageId and direct content
      const hasDirectContent = options?.messageContent && options.messageContent.trim().length > 0;

      console.log('[Smart Reply Hook] Building request:', {
        hasDirectContent,
        messageContent: options?.messageContent?.substring(0, 50),
        senderName: options?.senderName,
      });

      const requestBody = hasDirectContent
        ? {
            messageContent: options!.messageContent,
            senderName: options!.senderName,
            conversationContext: options!.conversationContext,
            options: { tone: options!.tone, length: options!.length },
          }
        : {
            messageId: messageIdOrContent,
            options: { tone: options?.tone, length: options?.length },
          };

      console.log('[Smart Reply Hook] Sending:', JSON.stringify(requestBody).substring(0, 200));

      const response = await fetch('/api/ai/smart-reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to generate replies');
      }

      const data = await response.json();
      return data.replies.map((r: { suggestion: string; confidence: number }) => ({
        text: r.suggestion,
        tone: options?.tone || 'professional',
        confidence: r.confidence,
      }));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Reply generation failed';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  /**
   * Generate a dashboard configuration based on query and messages
   */
  const generateDashboard = useCallback(async (query: string, messages: Message[]): Promise<DashboardConfig> => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/ai/dashboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query,
          messages: messages.map(m => ({
            ...m,
            timestamp: m.timestamp.toISOString(),
          })),
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to generate dashboard');
      }

      const data = await response.json();
      return data.config;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Dashboard generation failed';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  return {
    isLoading,
    error,
    prioritizeMessages,
    summarizeConversation,
    extractActionItems,
    generateSmartReplies,
    generateDashboard,
  };
}

/**
 * Hook for real-time inbox prioritization
 * Automatically prioritizes new messages as they arrive
 */
export function useInboxPrioritization(messages: Message[]) {
  const [priorities, setPriorities] = useState<Map<string, MessagePriority>>(new Map());
  const { prioritizeMessages, isLoading } = useAI();

  const refreshPriorities = useCallback(async () => {
    if (messages.length === 0) return;

    try {
      const results = await prioritizeMessages(messages);
      const newPriorities = new Map<string, MessagePriority>();
      results.forEach(p => newPriorities.set(p.messageId, p));
      setPriorities(newPriorities);
    } catch (error) {
      console.error('Failed to prioritize messages:', error);
    }
  }, [messages, prioritizeMessages]);

  const getPriority = useCallback((messageId: string): MessagePriority | undefined => {
    return priorities.get(messageId);
  }, [priorities]);

  const getUrgentMessages = useCallback((): string[] => {
    return Array.from(priorities.entries())
      .filter(([_, p]) => p.priority === 'urgent')
      .map(([id]) => id);
  }, [priorities]);

  const getHighPriorityMessages = useCallback((): string[] => {
    return Array.from(priorities.entries())
      .filter(([_, p]) => p.priority === 'urgent' || p.priority === 'high')
      .map(([id]) => id);
  }, [priorities]);

  return {
    priorities,
    isLoading,
    refreshPriorities,
    getPriority,
    getUrgentMessages,
    getHighPriorityMessages,
  };
}
