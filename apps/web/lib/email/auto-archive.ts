/**
 * Auto Archive - Automatic conversation archiving rules
 *
 * Automatically archives conversations based on configurable rules:
 * - Age-based (archive read conversations older than X days)
 * - Sender-based (archive newsletters, notifications)
 * - Label-based (archive with specific labels)
 * - Domain-based (archive from specific domains)
 */

import { prisma } from '@/lib/db/prisma';
import { ChannelType } from '@prisma/client';

export interface AutoArchiveRule {
  id: string;
  name: string;
  isEnabled: boolean;
  conditions: AutoArchiveCondition[];
  action: 'archive' | 'delete' | 'mark_read';
  applyTo: ChannelType[] | 'all';
  runSchedule: 'realtime' | 'hourly' | 'daily';
  createdAt: Date;
  updatedAt: Date;
  lastRunAt?: Date;
  archivedCount: number;
}

export interface AutoArchiveCondition {
  field: 'age' | 'sender' | 'subject' | 'domain' | 'label' | 'is_read' | 'has_attachment' | 'is_starred';
  operator: 'equals' | 'contains' | 'greater_than' | 'less_than' | 'matches' | 'is';
  value: string | number | boolean;
  unit?: 'days' | 'hours' | 'weeks';
}

// Rules are stored as JSON in UserPreferences customLabels field (we'll use metadata)
// Since there's no dedicated autoArchiveRules field, we store in localStorage on client
// and pass rules to the API for execution

/**
 * Get all auto-archive rules for a user
 * Note: Rules are stored client-side and passed to API for execution
 */
export async function getAutoArchiveRules(_userId: string): Promise<AutoArchiveRule[]> {
  // Rules are stored client-side in localStorage
  // This function is a placeholder for API-based storage if needed later
  return [];
}

/**
 * Save auto-archive rules for a user
 * Note: Rules are stored client-side and passed to API for execution
 */
export async function saveAutoArchiveRules(
  _userId: string,
  _rules: AutoArchiveRule[]
): Promise<void> {
  // Rules are stored client-side in localStorage
  // This function is a placeholder for API-based storage if needed later
}

/**
 * Run auto-archive rules for a user
 * Returns the number of messages affected
 */
export async function runAutoArchiveRules(
  userId: string,
  schedule: 'realtime' | 'hourly' | 'daily' = 'realtime'
): Promise<{ archived: number; deleted: number; markedRead: number }> {
  const rules = await getAutoArchiveRules(userId);
  const activeRules = rules.filter(
    (r) => r.isEnabled && (r.runSchedule === schedule || schedule === 'realtime')
  );

  let archived = 0;
  let deleted = 0;
  let markedRead = 0;

  for (const rule of activeRules) {
    const result = await executeRule(userId, rule);
    archived += result.archived;
    deleted += result.deleted;
    markedRead += result.markedRead;

    // Update rule stats
    rule.lastRunAt = new Date();
    rule.archivedCount += result.archived + result.deleted + result.markedRead;
  }

  // Save updated rule stats
  await saveAutoArchiveRules(userId, rules);

  return { archived, deleted, markedRead };
}

/**
 * Execute a single auto-archive rule
 */
async function executeRule(
  userId: string,
  rule: AutoArchiveRule
): Promise<{ archived: number; deleted: number; markedRead: number }> {
  // Build the Prisma where clause from conditions
  const whereClause = buildWhereClause(userId, rule);

  // Find matching conversations
  const conversations = await prisma.conversation.findMany({
    where: whereClause,
    take: 100, // Process in batches
    select: { id: true },
  });

  if (conversations.length === 0) {
    return { archived: 0, deleted: 0, markedRead: 0 };
  }

  const conversationIds = conversations.map((c) => c.id);

  // Execute the action
  switch (rule.action) {
    case 'archive':
      await prisma.conversation.updateMany({
        where: { id: { in: conversationIds } },
        data: { isArchived: true },
      });
      return { archived: conversationIds.length, deleted: 0, markedRead: 0 };

    case 'delete':
      // Soft delete by archiving - actual deletion handled separately
      await prisma.conversation.updateMany({
        where: { id: { in: conversationIds } },
        data: { isArchived: true },
      });
      return { archived: 0, deleted: conversationIds.length, markedRead: 0 };

    case 'mark_read':
      await prisma.conversation.updateMany({
        where: { id: { in: conversationIds } },
        data: { isRead: true },
      });
      return { archived: 0, deleted: 0, markedRead: conversationIds.length };

    default:
      return { archived: 0, deleted: 0, markedRead: 0 };
  }
}

/**
 * Build Prisma where clause from rule conditions
 */
function buildWhereClause(userId: string, rule: AutoArchiveRule): any {
  const conditions: any[] = [
    {
      userId,
      isArchived: false,
    },
  ];

  // Apply channel type filter
  if (rule.applyTo !== 'all') {
    conditions.push({
      channel: {
        type: { in: rule.applyTo },
      },
    });
  }

  // Apply conditions
  for (const condition of rule.conditions) {
    const conditionClause = buildConditionClause(condition);
    if (conditionClause) {
      conditions.push(conditionClause);
    }
  }

  return { AND: conditions };
}

/**
 * Build a single condition clause for Conversation model
 */
function buildConditionClause(condition: AutoArchiveCondition): any {
  switch (condition.field) {
    case 'age': {
      const value = Number(condition.value);
      const unit = condition.unit || 'days';
      const multiplier = unit === 'hours' ? 1 : unit === 'days' ? 24 : 168;
      const hoursAgo = value * multiplier;
      const cutoff = new Date(Date.now() - hoursAgo * 60 * 60 * 1000);

      if (condition.operator === 'greater_than') {
        return { lastMessageAt: { lt: cutoff } };
      } else if (condition.operator === 'less_than') {
        return { lastMessageAt: { gt: cutoff } };
      }
      break;
    }

    case 'subject': {
      const value = String(condition.value);
      if (condition.operator === 'contains') {
        return {
          title: { contains: value, mode: 'insensitive' },
        };
      }
      break;
    }

    case 'is_read': {
      return { isRead: condition.value === true || condition.value === 'true' };
    }

    case 'is_starred': {
      return { isStarred: condition.value === true || condition.value === 'true' };
    }

    case 'sender':
    case 'domain':
    case 'has_attachment': {
      // These require joining to messages or checking metadata
      // For now, filter on metadata if available
      const value = String(condition.value);
      return {
        metadata: {
          path: [condition.field],
          string_contains: value,
        },
      };
    }

    default:
      return null;
  }

  return null;
}

/**
 * Create a new auto-archive rule
 */
export function createAutoArchiveRule(
  name: string,
  conditions: AutoArchiveCondition[],
  action: 'archive' | 'delete' | 'mark_read' = 'archive',
  applyTo: ChannelType[] | 'all' = 'all'
): AutoArchiveRule {
  return {
    id: crypto.randomUUID(),
    name,
    isEnabled: true,
    conditions,
    action,
    applyTo,
    runSchedule: 'daily',
    createdAt: new Date(),
    updatedAt: new Date(),
    archivedCount: 0,
  };
}

/**
 * Preset rules for common use cases
 */
export const PRESET_ARCHIVE_RULES = {
  // Archive old read messages
  oldReadMessages: (daysOld: number = 30): AutoArchiveRule =>
    createAutoArchiveRule(
      `Archive read messages older than ${daysOld} days`,
      [
        { field: 'is_read', operator: 'is', value: true },
        { field: 'age', operator: 'greater_than', value: daysOld, unit: 'days' },
      ],
      'archive'
    ),

  // Archive newsletters
  newsletters: (): AutoArchiveRule =>
    createAutoArchiveRule(
      'Archive newsletters',
      [
        { field: 'subject', operator: 'contains', value: 'unsubscribe' },
        { field: 'is_read', operator: 'is', value: true },
        { field: 'age', operator: 'greater_than', value: 7, unit: 'days' },
      ],
      'archive'
    ),

  // Archive notifications
  notifications: (domains: string[]): AutoArchiveRule =>
    createAutoArchiveRule(
      'Archive notification emails',
      domains.map((domain) => ({
        field: 'domain' as const,
        operator: 'equals' as const,
        value: domain,
      })),
      'archive'
    ),

  // Mark promotional emails as read
  promotionalEmails: (): AutoArchiveRule => ({
    ...createAutoArchiveRule(
      'Mark promotional emails as read',
      [
        { field: 'subject', operator: 'contains', value: '% off' },
        { field: 'age', operator: 'greater_than', value: 1, unit: 'days' },
      ],
      'mark_read'
    ),
    runSchedule: 'hourly',
  }),
};
