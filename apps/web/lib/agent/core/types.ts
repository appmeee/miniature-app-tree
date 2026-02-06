/**
 * Core Agent Framework Types
 *
 * These types define the contract for the agentic system - how events flow
 * through context building, decision making, and action execution.
 */

import type { ControlMode, AgentAction, ChannelType } from "@prisma/client";
import type { AgentSettingsWithRelations } from "@/types/agent";

/**
 * Incoming event that triggers agent processing
 */
export interface AgentEvent {
  id: string;
  type: "message" | "mention" | "scheduled" | "webhook";
  source: {
    platform: ChannelType;
    channelId: string;
    conversationId: string;
  };
  payload: {
    messageId?: string;
    content: string;
    sender: {
      id: string;
      name: string;
      email?: string;
    };
    timestamp: Date;
    metadata?: Record<string, unknown>;
  };
  userId: string;
}

/**
 * Context built for AI decision-making
 */
export interface AgentContext {
  // User settings and preferences
  settings: AgentSettingsWithRelations;
  controlMode: ControlMode;

  // Conversation context
  conversation: {
    id: string;
    platform: ChannelType;
    recentMessages: ConversationMessage[];
    summary?: string;
    sentiment?: "positive" | "neutral" | "negative" | "mixed";
  };

  // Relationship context
  contact?: {
    id: string;
    name: string;
    email?: string;
    ruleType?: string;
    notes?: string;
    interactionHistory?: {
      totalMessages: number;
      lastInteraction?: Date;
      averageResponseTime?: number;
    };
  };

  // User context
  user: {
    id: string;
    name?: string;
    email?: string;
    timezone?: string;
  };

  // Time context (for scheduling awareness)
  time: {
    current: Date;
    isWithinOperatingHours: boolean;
    userLocalTime: Date;
  };

  // Additional signals
  signals: {
    urgencyScore?: number;
    urgencyIndicators?: string[];
    categories?: string[];
    tags?: string[];
  };

  // Cross-platform context for unified relationship awareness
  crossPlatform?: CrossPlatformContext;
}

/**
 * Message in conversation context
 */
export interface ConversationMessage {
  id: string;
  content: string;
  sender: string;
  senderName?: string;
  isFromUser: boolean;
  timestamp: Date;
}

/**
 * Cross-platform context for unified relationship awareness
 * Aggregates contact info and conversations across all platforms
 */
export interface CrossPlatformContext {
  contact: {
    id: string;
    name: string;
    email?: string;
    phone?: string;
    platforms: ChannelType[];
  };

  relatedConversations: CrossPlatformConversation[];

  relationshipSignals: RelationshipSignals;
}

/**
 * Conversation from another platform with the same contact
 */
export interface CrossPlatformConversation {
  id: string;
  platform: ChannelType;
  title?: string;
  lastMessageAt: Date;
  messageCount: number;
  recentMessages: ConversationMessage[];
}

/**
 * Aggregated signals about the relationship with this contact
 */
export interface RelationshipSignals {
  totalInteractions: number;
  lastInteraction?: Date;
  primaryPlatform?: ChannelType;
  averageResponseTime?: number;
  pendingCommitments?: string[];
  recentTopics?: string[];
}

/**
 * Decision made by the agent
 */
export interface AgentDecision {
  // What action to take
  action: AgentAction;

  // Should this execute immediately or queue for approval?
  requiresApproval: boolean;

  // Confidence in this decision
  confidence: number;

  // Reasoning for audit trail
  reasoning: string;

  // The proposed content/data for the action
  proposedContent?: string;
  proposedMetadata?: Record<string, unknown>;

  // Safety check results
  safetyChecks: {
    passed: boolean;
    failedChecks: string[];
    warnings: string[];
  };
}

/**
 * Action ready for execution
 */
export interface AgentActionPayload {
  id: string;
  action: AgentAction;
  targetPlatform: ChannelType;
  targetConversationId: string;
  targetMessageId?: string;

  content?: string;
  metadata?: Record<string, unknown>;

  // Execution context
  confidence: number;
  reasoning: string;
  createdAt: Date;
  expiresAt: Date;
}

/**
 * Result of action execution
 */
export interface ActionResult {
  success: boolean;
  actionId: string;
  executedAt?: Date;
  platformMessageId?: string;
  error?: string;
  undoable: boolean;
  undoData?: Record<string, unknown>;
}

/**
 * Capability interface - each AI feature implements this
 */
export interface AgentCapability<TInput = unknown, TOutput = unknown> {
  name: string;
  action: AgentAction;
  description: string;

  // Check if this capability can handle the current context
  canHandle(context: AgentContext, event: AgentEvent): boolean;

  // Execute the capability
  execute(input: TInput, context: AgentContext): Promise<TOutput>;

  // Estimate confidence before full execution
  estimateConfidence?(
    context: AgentContext,
    event: AgentEvent,
  ): Promise<number>;
}

/**
 * Platform adapter for sending actions
 */
export interface PlatformAdapter {
  platform: ChannelType;

  sendMessage(
    channelId: string,
    conversationId: string,
    content: string,
    metadata?: Record<string, unknown>,
  ): Promise<{ messageId: string }>;

  canUndo(action: AgentAction): boolean;

  undoAction?(
    actionId: string,
    undoData: Record<string, unknown>,
  ): Promise<boolean>;
}

/**
 * Safety validator interface
 */
export interface SafetyValidator {
  name: string;
  priority: number; // Lower = runs first

  validate(
    decision: AgentDecision,
    context: AgentContext,
    event: AgentEvent,
  ): Promise<SafetyValidationResult>;
}

export interface SafetyValidationResult {
  passed: boolean;
  reason?: string;
  severity: "block" | "warn" | "info";
}

/**
 * Event emitted by agent for real-time updates
 */
export type AgentEventType =
  | "processing_started"
  | "context_built"
  | "decision_made"
  | "approval_required"
  | "action_executed"
  | "action_failed"
  | "safety_blocked";

export interface AgentEmittedEvent {
  type: AgentEventType;
  timestamp: Date;
  userId: string;
  data: Record<string, unknown>;
}
