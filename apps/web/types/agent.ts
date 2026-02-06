/**
 * Agentic Framework Type Definitions
 *
 * These types define the agent system's control modes, actions, and settings.
 * They mirror the Prisma schema but are designed for frontend use.
 */

import type {
  ControlMode,
  AgentAction,
  ApprovalStatus,
  ContactRuleType,
  FeedbackType,
  ChannelType,
} from '@prisma/client';

// Re-export Prisma enums for convenience
export type {
  ControlMode,
  AgentAction,
  ApprovalStatus,
  ContactRuleType,
  FeedbackType,
};

// ═══════════════════════════════════════════════════════════════════════════
// AGENT SETTINGS TYPES
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Main agent settings - controls global agent behavior
 */
export interface AgentSettings {
  id: string;
  userId: string;
  controlMode: ControlMode;

  // Thresholds
  minConfidenceThreshold: number;
  autoApprovalThreshold: number;
  maxActionsPerHour: number;
  maxActionsPerDay: number;

  // Kill Switch
  isPaused: boolean;
  pausedAt: Date | null;
  pauseReason: string | null;

  // Operating Hours
  operatingStartHour: number | null;
  operatingEndHour: number | null;
  operatingTimezone: string | null;
  operatingDays: number[];

  // Matrix device
  matrixDeviceId: string | null;

  createdAt: Date;
  updatedAt: Date;
}

/**
 * Per-feature toggle settings
 */
export interface AgentFeatureSettings {
  id: string;
  agentSettingsId: string;
  action: AgentAction;
  enabled: boolean;
  requiresApproval: boolean;
  config: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Per-platform settings
 */
export interface AgentPlatformSettings {
  id: string;
  agentSettingsId: string;
  platform: ChannelType;
  enabled: boolean;
  controlModeOverride: ControlMode | null;
  config: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Per-contact rules
 */
export interface AgentContactRule {
  id: string;
  agentSettingsId: string;
  contactId: string | null;
  emailPattern: string | null;
  ruleType: ContactRuleType;
  allowAutoReply: boolean;
  allowAutoCalendar: boolean;
  requireApproval: boolean;
  contextNotes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

// ═══════════════════════════════════════════════════════════════════════════
// ACTION TYPES
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Pending action awaiting user approval
 */
export interface AgentPendingAction {
  id: string;
  agentSettingsId: string;
  action: AgentAction;
  status: ApprovalStatus;

  proposedContent: string | null;
  reasoning: string;

  confidence: number;
  expiresAt: Date;
  createdAt: Date;
  processedAt: Date | null;

  messageId: string | null;
  conversationId: string | null;
  channelId: string | null;
  platform: ChannelType | null;

  calendarEventData: CalendarEventData | null;
}

/**
 * Calendar event data for AUTO_CALENDAR actions
 */
export interface CalendarEventData {
  title: string;
  description?: string;
  startTime: string; // ISO 8601
  endTime: string; // ISO 8601
  location?: string;
  attendees?: string[];
  reminderMinutes?: number;
}

/**
 * Action history entry
 */
export interface AgentActionHistory {
  id: string;
  agentSettingsId: string;
  action: AgentAction;
  status: ApprovalStatus;

  proposedContent: string | null;
  executedContent: string | null;
  reasoning: string;

  confidence: number;
  wasModified: boolean;
  undoneAt: Date | null;

  proposedAt: Date;
  executedAt: Date | null;

  messageId: string | null;
  conversationId: string | null;
  channelId: string | null;
  platform: ChannelType | null;
}

/**
 * Learning data entry
 */
export interface AgentLearningData {
  id: string;
  agentSettingsId: string;
  action: AgentAction;
  feedbackType: FeedbackType;

  proposedContent: string | null;
  finalContent: string | null;

  confidence: number;
  userRating: number | null;
  metadata: Record<string, unknown> | null;

  createdAt: Date;
}

// ═══════════════════════════════════════════════════════════════════════════
// API REQUEST/RESPONSE TYPES
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Full agent settings with related data
 */
export interface AgentSettingsWithRelations extends AgentSettings {
  featureSettings: AgentFeatureSettings[];
  platformSettings: AgentPlatformSettings[];
  contactRules: AgentContactRule[];
}

/**
 * Request to update agent settings
 */
export interface UpdateAgentSettingsRequest {
  controlMode?: ControlMode;
  minConfidenceThreshold?: number;
  autoApprovalThreshold?: number;
  maxActionsPerHour?: number;
  maxActionsPerDay?: number;
  operatingStartHour?: number | null;
  operatingEndHour?: number | null;
  operatingTimezone?: string | null;
  operatingDays?: number[];
}

/**
 * Request to update feature settings
 */
export interface UpdateFeatureSettingsRequest {
  action: AgentAction;
  enabled?: boolean;
  requiresApproval?: boolean;
  config?: Record<string, unknown>;
}

/**
 * Request to update platform settings
 */
export interface UpdatePlatformSettingsRequest {
  platform: ChannelType;
  enabled?: boolean;
  controlModeOverride?: ControlMode | null;
  config?: Record<string, unknown>;
}

/**
 * Request to create/update contact rule
 */
export interface UpsertContactRuleRequest {
  contactId?: string;
  emailPattern?: string;
  ruleType: ContactRuleType;
  allowAutoReply?: boolean;
  allowAutoCalendar?: boolean;
  requireApproval?: boolean;
  contextNotes?: string;
}

/**
 * Request to pause the agent
 */
export interface PauseAgentRequest {
  reason?: string;
}

/**
 * Request to approve/reject a pending action
 */
export interface ProcessPendingActionRequest {
  status: 'APPROVED' | 'REJECTED';
  editedContent?: string; // If user edits before approving
}

/**
 * Request to submit feedback
 */
export interface SubmitFeedbackRequest {
  action: AgentAction;
  feedbackType: FeedbackType;
  proposedContent?: string;
  finalContent?: string;
  confidence: number;
  userRating?: number;
  metadata?: Record<string, unknown>;
}

// ═══════════════════════════════════════════════════════════════════════════
// AGENT STATUS TYPES
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Agent status summary
 */
export interface AgentStatus {
  controlMode: ControlMode;
  isPaused: boolean;
  pauseReason: string | null;
  isWithinOperatingHours: boolean;
  actionsThisHour: number;
  actionsToday: number;
  pendingActionsCount: number;
  lastActionAt: Date | null;
}

/**
 * Agent statistics
 */
export interface AgentStats {
  totalActionsProposed: number;
  totalActionsApproved: number;
  totalActionsRejected: number;
  totalActionsAuto: number;
  averageConfidence: number;
  approvalRate: number;
  modificationRate: number; // How often users edit before approving
  undoRate: number;

  // Breakdown by action type
  byAction: Record<
    AgentAction,
    {
      proposed: number;
      approved: number;
      rejected: number;
      auto: number;
    }
  >;

  // Breakdown by platform
  byPlatform: Record<
    ChannelType,
    {
      proposed: number;
      approved: number;
      rejected: number;
    }
  >;

  // Time-based metrics
  actionsLast24Hours: number;
  actionsLast7Days: number;
  actionsLast30Days: number;
}

// ═══════════════════════════════════════════════════════════════════════════
// DECISION ENGINE TYPES (for internal use)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Decision context passed to the AI
 */
export interface DecisionContext {
  message: {
    id: string;
    content: string;
    from: string;
    platform: ChannelType;
    conversationId: string;
    timestamp: Date;
  };
  conversation: {
    id: string;
    title: string | null;
    messageCount: number;
    participants: string[];
  };
  contact: {
    name: string | null;
    email: string | null;
    rule: AgentContactRule | null;
  };
  history: Array<{
    role: 'user' | 'assistant';
    content: string;
    timestamp: Date;
  }>;
  calendar?: {
    upcomingEvents: CalendarEventData[];
    availability: Array<{
      start: string;
      end: string;
    }>;
  };
}

/**
 * Decision result from the AI
 */
export interface DecisionResult {
  shouldAct: boolean;
  action: AgentAction | null;
  proposedContent: string | null;
  confidence: number;
  reasoning: string;
  requiresApproval: boolean;

  // For calendar actions
  calendarEventData?: CalendarEventData;
}

/**
 * Safety check result
 */
export interface SafetyCheckResult {
  passed: boolean;
  failures: Array<{
    validator: string;
    reason: string;
    severity: 'block' | 'warn';
  }>;
}

// ═══════════════════════════════════════════════════════════════════════════
// UI STATE TYPES
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Control mode display info
 */
export const CONTROL_MODE_INFO: Record<
  ControlMode,
  {
    label: string;
    description: string;
    icon: string;
    color: string;
  }
> = {
  MANUAL: {
    label: 'Manual',
    description: 'AI assists only when you use /ai commands',
    icon: 'hand',
    color: 'gray',
  },
  SEMI_AUTO: {
    label: 'Semi-Auto',
    description: 'You control which features run automatically',
    icon: 'sliders',
    color: 'blue',
  },
  FULL_AUTO: {
    label: 'Full Auto',
    description: '24/7 autonomous operation with safety guardrails',
    icon: 'bot',
    color: 'green',
  },
};

/**
 * Agent action display info
 */
export const AGENT_ACTION_INFO: Record<
  AgentAction,
  {
    label: string;
    description: string;
    icon: string;
  }
> = {
  AUTO_REPLY: {
    label: 'Auto Reply',
    description: 'Generate and send contextual replies',
    icon: 'reply',
  },
  AUTO_PRIORITIZE: {
    label: 'Auto Prioritize',
    description: 'Rank messages by importance',
    icon: 'arrow-up-down',
  },
  AUTO_SUMMARIZE: {
    label: 'Auto Summarize',
    description: 'Create conversation summaries',
    icon: 'file-text',
  },
  AUTO_CALENDAR: {
    label: 'Auto Calendar',
    description: 'Create calendar events from messages',
    icon: 'calendar',
  },
  AUTO_REMINDER: {
    label: 'Auto Reminder',
    description: 'Set follow-up reminders',
    icon: 'bell',
  },
  AUTO_LABEL: {
    label: 'Auto Label',
    description: 'Apply labels and categories',
    icon: 'tag',
  },
  AUTO_ARCHIVE: {
    label: 'Auto Archive',
    description: 'Archive old or low-priority messages',
    icon: 'archive',
  },
  AUTO_DRAFT: {
    label: 'Auto Draft',
    description: 'Create draft responses for review',
    icon: 'edit',
  },
};
