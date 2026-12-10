/**
 * AI Usage Tracking Service
 *
 * Tracks AI usage by category (email vs messaging) for billing and quota enforcement.
 * Provides functions to record usage, check quotas, and get usage statistics.
 *
 * Categories:
 * - email: Gmail, Outlook - longer content, higher cost per analysis
 * - messaging: Discord, Slack, iMessage, WhatsApp, etc. - shorter content, lower cost
 */

import { prisma } from "@/lib/db/prisma";
import { getUserLimits } from "./subscription";
import { isUnlimited } from "./plans";
import type { ChannelType } from "@prisma/client";

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

export type AiCategory = "email" | "messaging";
export type AiOperation =
  | "prioritize"
  | "summarize"
  | "categorize"
  | "smart_reply";

export interface QuotaCheckResult {
  allowed: boolean;
  used: number;
  limit: number;
  remaining: number;
  category: AiCategory;
  reason?: string;
}

export interface UsageStats {
  email: number;
  messaging: number;
  byDay: Record<string, { email: number; messaging: number }>;
  totalOperations: number;
}

// ═══════════════════════════════════════════════════════════════════════════
// CHANNEL CATEGORY MAPPING
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Email channel types (longer content, higher cost per analysis)
 */
const EMAIL_CHANNEL_TYPES: ChannelType[] = ["GMAIL", "OUTLOOK"];

/**
 * Map a channel type to its AI billing category
 */
export function getAiCategory(channelType: ChannelType): AiCategory {
  if (EMAIL_CHANNEL_TYPES.includes(channelType)) {
    return "email";
  }
  return "messaging";
}

/**
 * Check if a channel type is an email channel
 */
export function isEmailChannel(channelType: ChannelType): boolean {
  return EMAIL_CHANNEL_TYPES.includes(channelType);
}

// ═══════════════════════════════════════════════════════════════════════════
// USAGE RECORDING
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Record an AI usage event
 *
 * @param userId - The user ID
 * @param category - 'email' or 'messaging'
 * @param operation - The type of AI operation performed
 * @param tokensUsed - Optional token count for future cost analysis
 */
export async function recordAiUsage(
  userId: string,
  category: AiCategory,
  operation: AiOperation,
  tokensUsed?: number,
): Promise<void> {
  try {
    // Get date-only for daily aggregation (strip time component)
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    await prisma.aiUsageRecord.create({
      data: {
        userId,
        category,
        operation,
        tokensUsed,
        date: today,
      },
    });

    console.log(`[Usage] Recorded ${category}/${operation} for user ${userId}`);
  } catch (error) {
    // Log but don't fail the operation - usage tracking is non-critical
    console.error("[Usage] Failed to record AI usage:", error);
  }
}

/**
 * Record usage with channel type (convenience wrapper)
 */
export async function recordAiUsageByChannel(
  userId: string,
  channelType: ChannelType,
  operation: AiOperation,
  tokensUsed?: number,
): Promise<void> {
  const category = getAiCategory(channelType);
  return recordAiUsage(userId, category, operation, tokensUsed);
}

// ═══════════════════════════════════════════════════════════════════════════
// QUOTA CHECKING
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Get usage count for today for a specific category
 */
export async function getUsageToday(
  userId: string,
  category: AiCategory,
): Promise<number> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const count = await prisma.aiUsageRecord.count({
    where: {
      userId,
      category,
      date: today,
    },
  });

  return count;
}

/**
 * Get usage count for the last hour for a specific category
 */
export async function getUsageLastHour(
  userId: string,
  category: AiCategory,
): Promise<number> {
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

  const count = await prisma.aiUsageRecord.count({
    where: {
      userId,
      category,
      createdAt: {
        gte: oneHourAgo,
      },
    },
  });

  return count;
}

/**
 * Check if user has quota remaining for a category
 *
 * Returns detailed quota information including whether the operation is allowed.
 */
export async function checkQuota(
  userId: string,
  category: AiCategory,
): Promise<QuotaCheckResult> {
  const limits = await getUserLimits(userId);

  // Get the appropriate limits based on category
  const dailyLimit =
    category === "email"
      ? limits.emailAiAnalysesPerDay
      : limits.messageAiAnalysesPerDay;

  const hourlyLimit =
    category === "email"
      ? limits.emailAiAnalysesPerHour
      : limits.messageAiAnalysesPerHour;

  // Check daily usage
  const usedToday = await getUsageToday(userId, category);

  // Check if daily limit exceeded
  if (!isUnlimited(dailyLimit) && usedToday >= dailyLimit) {
    return {
      allowed: false,
      used: usedToday,
      limit: dailyLimit,
      remaining: 0,
      category,
      reason: `Daily ${category} AI quota exceeded (${usedToday}/${dailyLimit})`,
    };
  }

  // Check hourly usage
  const usedLastHour = await getUsageLastHour(userId, category);

  if (!isUnlimited(hourlyLimit) && usedLastHour >= hourlyLimit) {
    return {
      allowed: false,
      used: usedLastHour,
      limit: hourlyLimit,
      remaining: 0,
      category,
      reason: `Hourly ${category} AI quota exceeded (${usedLastHour}/${hourlyLimit})`,
    };
  }

  const headroom = [
    ...(isUnlimited(dailyLimit) ? [] : [dailyLimit - usedToday]),
    ...(isUnlimited(hourlyLimit) ? [] : [hourlyLimit - usedLastHour]),
  ];
  const remaining = headroom.length === 0 ? -1 : Math.min(...headroom);

  return {
    allowed: true,
    used: usedToday,
    limit: dailyLimit,
    remaining,
    category,
  };
}

/**
 * Check quota by channel type (convenience wrapper)
 */
export async function checkQuotaByChannel(
  userId: string,
  channelType: ChannelType,
): Promise<QuotaCheckResult> {
  const category = getAiCategory(channelType);
  return checkQuota(userId, category);
}

/**
 * Check if a specific feature is enabled for the user's category
 */
export async function isFeatureEnabled(
  userId: string,
  category: AiCategory,
  feature: "prioritization" | "summarization",
): Promise<boolean> {
  const limits = await getUserLimits(userId);

  if (category === "email") {
    return feature === "summarization"
      ? limits.emailSummarizationEnabled
      : true;
  }

  // Messaging category
  return feature === "prioritization"
    ? limits.messagePrioritizationEnabled
    : limits.messageSummarizationEnabled;
}

// ═══════════════════════════════════════════════════════════════════════════
// USAGE STATISTICS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Get usage statistics for a user over a period of days
 *
 * @param userId - The user ID
 * @param days - Number of days to look back (default 30)
 * @returns Usage stats broken down by category and day
 */
export async function getUsageStats(
  userId: string,
  days: number = 30,
): Promise<UsageStats> {
  const startDate = new Date();
  startDate.setHours(0, 0, 0, 0);
  startDate.setDate(startDate.getDate() - days + 1);

  // Get all records for the period
  const records = await prisma.aiUsageRecord.findMany({
    where: {
      userId,
      date: {
        gte: startDate,
      },
    },
    select: {
      category: true,
      date: true,
    },
  });

  // Aggregate by category and day
  const byDay: Record<string, { email: number; messaging: number }> = {};
  let emailTotal = 0;
  let messagingTotal = 0;

  for (const record of records) {
    const dateKey = record.date.toISOString().split("T")[0];

    if (!byDay[dateKey]) {
      byDay[dateKey] = { email: 0, messaging: 0 };
    }

    if (record.category === "email") {
      byDay[dateKey].email++;
      emailTotal++;
    } else {
      byDay[dateKey].messaging++;
      messagingTotal++;
    }
  }

  return {
    email: emailTotal,
    messaging: messagingTotal,
    byDay,
    totalOperations: emailTotal + messagingTotal,
  };
}

/**
 * Get today's usage summary for both categories
 */
export async function getTodayUsageSummary(userId: string): Promise<{
  email: { used: number; limit: number; remaining: number };
  messaging: { used: number; limit: number; remaining: number };
}> {
  const [emailQuota, messagingQuota] = await Promise.all([
    checkQuota(userId, "email"),
    checkQuota(userId, "messaging"),
  ]);

  return {
    email: {
      used: emailQuota.used,
      limit: emailQuota.limit,
      remaining: emailQuota.remaining,
    },
    messaging: {
      used: messagingQuota.used,
      limit: messagingQuota.limit,
      remaining: messagingQuota.remaining,
    },
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// CLEANUP
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Clean up old usage records (for data retention)
 * Should be run as a cron job
 *
 * @param retentionDays - Number of days to retain (default 90)
 */
export async function cleanupOldUsageRecords(
  retentionDays: number = 90,
): Promise<number> {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - retentionDays);

  const result = await prisma.aiUsageRecord.deleteMany({
    where: {
      date: {
        lt: cutoffDate,
      },
    },
  });

  console.log(
    `[Usage] Cleaned up ${result.count} records older than ${retentionDays} days`,
  );
  return result.count;
}
