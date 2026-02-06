/**
 * Smart Send - AI-powered optimal send time suggestions
 *
 * Analyzes recipient engagement patterns to suggest the best times to send messages.
 * Works across all platforms: Email (Gmail, Outlook), Matrix bridges, Slack, Discord.
 * Uses historical response data to determine when recipients are most likely to engage.
 */

import { prisma } from "@/lib/db/prisma";

interface EngagementWindow {
  dayOfWeek: number; // 0 = Sunday, 6 = Saturday
  hour: number; // 0-23
  score: number; // 0-100 engagement score
  openRate: number;
  replyRate: number;
  sampleSize: number;
}

interface SmartSendSuggestion {
  suggestedTime: Date;
  confidence: "high" | "medium" | "low";
  reason: string;
  alternativeTimes: Date[];
  engagementScore: number;
}

interface RecipientEngagement {
  email: string;
  bestHours: number[];
  bestDays: number[];
  timezone?: string;
  avgResponseTime?: number; // hours
  openRate: number;
  replyRate: number;
}

// Default engagement patterns when no historical data exists
const DEFAULT_BUSINESS_HOURS: EngagementWindow[] = [
  {
    dayOfWeek: 1,
    hour: 9,
    score: 85,
    openRate: 0.42,
    replyRate: 0.18,
    sampleSize: 0,
  },
  {
    dayOfWeek: 1,
    hour: 10,
    score: 90,
    openRate: 0.45,
    replyRate: 0.2,
    sampleSize: 0,
  },
  {
    dayOfWeek: 1,
    hour: 14,
    score: 75,
    openRate: 0.38,
    replyRate: 0.15,
    sampleSize: 0,
  },
  {
    dayOfWeek: 2,
    hour: 9,
    score: 88,
    openRate: 0.44,
    replyRate: 0.19,
    sampleSize: 0,
  },
  {
    dayOfWeek: 2,
    hour: 10,
    score: 92,
    openRate: 0.47,
    replyRate: 0.21,
    sampleSize: 0,
  },
  {
    dayOfWeek: 2,
    hour: 14,
    score: 78,
    openRate: 0.4,
    replyRate: 0.16,
    sampleSize: 0,
  },
  {
    dayOfWeek: 3,
    hour: 9,
    score: 86,
    openRate: 0.43,
    replyRate: 0.18,
    sampleSize: 0,
  },
  {
    dayOfWeek: 3,
    hour: 10,
    score: 89,
    openRate: 0.45,
    replyRate: 0.19,
    sampleSize: 0,
  },
  {
    dayOfWeek: 4,
    hour: 9,
    score: 84,
    openRate: 0.42,
    replyRate: 0.17,
    sampleSize: 0,
  },
  {
    dayOfWeek: 4,
    hour: 10,
    score: 87,
    openRate: 0.44,
    replyRate: 0.18,
    sampleSize: 0,
  },
  {
    dayOfWeek: 5,
    hour: 9,
    score: 70,
    openRate: 0.35,
    replyRate: 0.12,
    sampleSize: 0,
  },
  {
    dayOfWeek: 5,
    hour: 10,
    score: 72,
    openRate: 0.36,
    replyRate: 0.13,
    sampleSize: 0,
  },
];

/**
 * Analyze recipient engagement patterns from historical data
 */
export async function analyzeRecipientEngagement(
  userId: string,
  recipientEmail: string,
): Promise<RecipientEngagement | null> {
  // Get messages sent to this recipient with tracking data
  const messages = await prisma.message.findMany({
    where: {
      conversation: {
        userId,
      },
      direction: "OUTBOUND",
      // Check if recipient is in metadata
      metadata: {
        path: ["to"],
        array_contains: recipientEmail,
      },
    },
    include: {
      // @ts-expect-error - EmailTracking relation exists
      EmailTracking: {
        include: {
          opens: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 100, // Last 100 emails to this recipient
  });

  if (messages.length < 5) {
    return null; // Not enough data
  }

  const hourCounts: Record<number, { opens: number; total: number }> = {};
  const dayCounts: Record<number, { opens: number; total: number }> = {};
  let totalOpens = 0;
  const totalReplies = 0;
  let totalResponseTime = 0;
  let responseCount = 0;

  for (const msg of messages) {
    const sentDate = new Date(msg.createdAt);
    const hour = sentDate.getHours();
    const day = sentDate.getDay();

    // Initialize if needed
    if (!hourCounts[hour]) hourCounts[hour] = { opens: 0, total: 0 };
    if (!dayCounts[day]) dayCounts[day] = { opens: 0, total: 0 };

    hourCounts[hour].total++;
    dayCounts[day].total++;

    // Check for opens
    const tracking = (msg as any).EmailTracking?.[0];
    if (tracking?.opens?.length > 0) {
      totalOpens++;
      hourCounts[hour].opens++;
      dayCounts[day].opens++;

      // Calculate response time if there was a reply
      const firstOpen = new Date(tracking.opens[0].openedAt);
      const responseTime =
        (firstOpen.getTime() - sentDate.getTime()) / (1000 * 60 * 60);
      if (responseTime > 0 && responseTime < 72) {
        totalResponseTime += responseTime;
        responseCount++;
      }
    }
  }

  // Find best hours and days
  const bestHours = Object.entries(hourCounts)
    .filter(([_, data]) => data.total >= 3)
    .sort((a, b) => b[1].opens / b[1].total - a[1].opens / a[1].total)
    .slice(0, 3)
    .map(([hour]) => parseInt(hour));

  const bestDays = Object.entries(dayCounts)
    .filter(([_, data]) => data.total >= 3)
    .sort((a, b) => b[1].opens / b[1].total - a[1].opens / a[1].total)
    .slice(0, 3)
    .map(([day]) => parseInt(day));

  return {
    email: recipientEmail,
    bestHours: bestHours.length > 0 ? bestHours : [9, 10, 14],
    bestDays: bestDays.length > 0 ? bestDays : [1, 2, 3],
    avgResponseTime:
      responseCount > 0 ? totalResponseTime / responseCount : undefined,
    openRate: messages.length > 0 ? totalOpens / messages.length : 0,
    replyRate: messages.length > 0 ? totalReplies / messages.length : 0,
  };
}

/**
 * Get smart send suggestions for a list of recipients
 */
export async function getSmartSendSuggestions(
  userId: string,
  recipients: string[],
  options?: {
    preferredTimezone?: string;
    urgency?: "normal" | "urgent" | "low";
    avoidWeekends?: boolean;
  },
): Promise<SmartSendSuggestion> {
  const { urgency = "normal", avoidWeekends = true } = options || {};

  // Analyze engagement for each recipient
  const engagementData: RecipientEngagement[] = [];
  for (const email of recipients.slice(0, 5)) {
    // Limit to first 5 recipients
    const engagement = await analyzeRecipientEngagement(userId, email);
    if (engagement) {
      engagementData.push(engagement);
    }
  }

  // If urgent, suggest sending immediately
  if (urgency === "urgent") {
    return {
      suggestedTime: new Date(),
      confidence: "high",
      reason: "Urgent email - sending immediately",
      alternativeTimes: [],
      engagementScore: 100,
    };
  }

  // Determine optimal windows
  let windows: EngagementWindow[];

  if (engagementData.length > 0) {
    // Use recipient-specific data
    windows = calculatePersonalizedWindows(engagementData);
  } else {
    // Fall back to default business hours
    windows = DEFAULT_BUSINESS_HOURS;
  }

  // Filter out weekends if requested
  if (avoidWeekends) {
    windows = windows.filter((w) => w.dayOfWeek >= 1 && w.dayOfWeek <= 5);
  }

  // Sort by engagement score
  windows.sort((a, b) => b.score - a.score);

  // Find the next occurrence of the best window
  const now = new Date();
  const bestWindow = windows[0];
  const suggestedTime = getNextOccurrence(
    bestWindow.dayOfWeek,
    bestWindow.hour,
    now,
  );

  // Calculate alternatives
  const alternativeTimes = windows
    .slice(1, 4)
    .map((w) => getNextOccurrence(w.dayOfWeek, w.hour, now))
    .filter((t) => t.getTime() !== suggestedTime.getTime());

  // Determine confidence level
  const confidence =
    engagementData.length >= 3
      ? "high"
      : engagementData.length >= 1
        ? "medium"
        : "low";

  // Generate reason
  const reason = generateReason(engagementData, bestWindow, confidence);

  return {
    suggestedTime,
    confidence,
    reason,
    alternativeTimes,
    engagementScore: bestWindow.score,
  };
}

/**
 * Calculate personalized engagement windows from recipient data
 */
function calculatePersonalizedWindows(
  engagementData: RecipientEngagement[],
): EngagementWindow[] {
  const windows: EngagementWindow[] = [];

  // Aggregate best hours and days across recipients
  const hourScores: Record<number, number[]> = {};
  const dayScores: Record<number, number[]> = {};

  for (const data of engagementData) {
    for (let i = 0; i < data.bestHours.length; i++) {
      const hour = data.bestHours[i];
      const score = 100 - i * 20; // First choice = 100, second = 80, etc.
      if (!hourScores[hour]) hourScores[hour] = [];
      hourScores[hour].push(score);
    }

    for (let i = 0; i < data.bestDays.length; i++) {
      const day = data.bestDays[i];
      const score = 100 - i * 20;
      if (!dayScores[day]) dayScores[day] = [];
      dayScores[day].push(score);
    }
  }

  // Create windows for best combinations
  const avgOpenRate =
    engagementData.reduce((sum, d) => sum + d.openRate, 0) /
    engagementData.length;
  const avgReplyRate =
    engagementData.reduce((sum, d) => sum + d.replyRate, 0) /
    engagementData.length;

  for (const [hourStr, hourScoreArr] of Object.entries(hourScores)) {
    const hour = parseInt(hourStr);
    const avgHourScore =
      hourScoreArr.reduce((a, b) => a + b, 0) / hourScoreArr.length;

    for (const [dayStr, dayScoreArr] of Object.entries(dayScores)) {
      const day = parseInt(dayStr);
      const avgDayScore =
        dayScoreArr.reduce((a, b) => a + b, 0) / dayScoreArr.length;

      windows.push({
        dayOfWeek: day,
        hour,
        score: Math.round((avgHourScore + avgDayScore) / 2),
        openRate: avgOpenRate,
        replyRate: avgReplyRate,
        sampleSize: engagementData.length,
      });
    }
  }

  return windows;
}

/**
 * Get the next occurrence of a specific day and hour
 */
function getNextOccurrence(dayOfWeek: number, hour: number, from: Date): Date {
  const result = new Date(from);
  result.setHours(hour, 0, 0, 0);

  // If we're past this time today, or it's not the right day, find the next occurrence
  const currentDay = result.getDay();
  let daysToAdd = dayOfWeek - currentDay;

  if (daysToAdd < 0 || (daysToAdd === 0 && from.getHours() >= hour)) {
    daysToAdd += 7;
  }

  result.setDate(result.getDate() + daysToAdd);
  return result;
}

/**
 * Generate a human-readable reason for the suggestion
 */
function generateReason(
  engagementData: RecipientEngagement[],
  window: EngagementWindow,
  confidence: "high" | "medium" | "low",
): string {
  const dayNames = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ];
  const dayName = dayNames[window.dayOfWeek];
  const timeStr = `${window.hour}:00`;

  if (confidence === "high" && engagementData.length > 0) {
    const avgOpenRate = Math.round(
      (engagementData.reduce((sum, d) => sum + d.openRate, 0) /
        engagementData.length) *
        100,
    );
    return `Based on ${engagementData.length} recipient(s) engagement history: ${avgOpenRate}% open rate on ${dayName}s around ${timeStr}`;
  }

  if (confidence === "medium") {
    return `Recipients typically engage on ${dayName}s around ${timeStr}`;
  }

  return `${dayName} ${timeStr} is generally a good time for business emails`;
}

/**
 * Quick suggestion without deep analysis (for UI responsiveness)
 */
export function getQuickSendSuggestion(): SmartSendSuggestion {
  const now = new Date();
  const currentHour = now.getHours();
  const currentDay = now.getDay();

  // Simple heuristics
  let suggestedTime: Date;
  let reason: string;

  // If it's a weekend, suggest Monday 9am
  if (currentDay === 0 || currentDay === 6) {
    suggestedTime = getNextOccurrence(1, 9, now);
    reason = "Scheduled for Monday morning when recipients are most active";
  }
  // If before 9am, suggest 9am today
  else if (currentHour < 9) {
    suggestedTime = new Date(now);
    suggestedTime.setHours(9, 0, 0, 0);
    reason = "Morning is typically best for email engagement";
  }
  // If after 6pm, suggest tomorrow 9am
  else if (currentHour >= 18) {
    suggestedTime = getNextOccurrence((currentDay + 1) % 7, 9, now);
    if (suggestedTime.getDay() === 0 || suggestedTime.getDay() === 6) {
      suggestedTime = getNextOccurrence(1, 9, now);
    }
    reason = "Scheduled for tomorrow morning for better engagement";
  }
  // If during lunch, suggest 2pm
  else if (currentHour >= 12 && currentHour < 14) {
    suggestedTime = new Date(now);
    suggestedTime.setHours(14, 0, 0, 0);
    reason = "Afternoon send avoids the lunch lull";
  }
  // Otherwise, send now is fine
  else {
    suggestedTime = now;
    reason = "Good time to send - recipients are likely active";
  }

  return {
    suggestedTime,
    confidence: "low",
    reason,
    alternativeTimes: [],
    engagementScore: 70,
  };
}
