/**
 * Smart Send Time AI Service
 *
 * Analyzes recipient email activity patterns to predict optimal send times.
 * Uses historical email opens, replies, and interaction data to learn
 * when recipients are most likely to engage with emails.
 */

import { prisma } from "@/lib/db/prisma";
import type { Message, EmailTracking, EmailOpen } from "@prisma/client";

// Types for send time analysis
export interface RecipientActivity {
  email: string;
  totalInteractions: number;
  openRate: number;
  averageResponseTimeMinutes: number;
  peakHours: number[];
  peakDays: number[]; // 0 = Sunday, 6 = Saturday
  timezone: string | null;
  lastInteraction: Date | null;
}

export interface OptimalSendTime {
  suggestedTime: Date;
  confidence: number;
  reasoning: string;
  alternativeTimes: Date[];
  metrics: {
    predictedOpenRate: number;
    predictedResponseRate: number;
    recipientActiveHours: string;
  };
}

export interface AggregatedSendTime {
  suggestedTime: Date;
  confidence: number;
  reasoning: string;
  recipientBreakdown: Array<{
    email: string;
    optimalTime: Date;
    confidence: number;
  }>;
}

// Hour weights for typical business engagement (0-23)
const HOUR_WEIGHTS: Record<number, number> = {
  0: 0.1,
  1: 0.05,
  2: 0.02,
  3: 0.01,
  4: 0.02,
  5: 0.05,
  6: 0.3,
  7: 0.5,
  8: 0.8,
  9: 0.95,
  10: 1.0,
  11: 0.9,
  12: 0.6,
  13: 0.7,
  14: 0.85,
  15: 0.8,
  16: 0.7,
  17: 0.5,
  18: 0.4,
  19: 0.35,
  20: 0.3,
  21: 0.25,
  22: 0.2,
  23: 0.15,
};

// Day weights (0 = Sunday, 6 = Saturday)
const DAY_WEIGHTS: Record<number, number> = {
  0: 0.3, // Sunday
  1: 0.9, // Monday
  2: 1.0, // Tuesday - typically best
  3: 0.95, // Wednesday
  4: 0.85, // Thursday
  5: 0.6, // Friday
  6: 0.2, // Saturday
};

// Batch data structure for recipient activity
interface RecipientData {
  messages: Message[];
  trackingRecords: EmailTracking[];
  opens: EmailOpen[];
}

export class SmartSendTimeService {
  /**
   * Batch fetch all recipient activity data in a single query
   * Returns data for multiple recipients at once to avoid N+1 queries
   */
  private async batchFetchRecipientData(
    recipientEmails: string[],
    userId: string,
  ): Promise<Map<string, RecipientData>> {
    // Normalize emails for case-insensitive matching
    const normalizedEmails = recipientEmails.map((e: string) =>
      e.toLowerCase(),
    );

    // Single query to get all messages for all recipients
    const allMessages: Message[] = await prisma.message.findMany({
      where: {
        userId,
        OR: normalizedEmails.flatMap((email: string) => [
          { from: { contains: email, mode: "insensitive" } },
          { metadata: { path: ["to"], array_contains: email } },
        ]),
      },
      orderBy: { sentAt: "desc" },
    });

    // Get all outbound message IDs
    const allOutboundMessageIds = allMessages
      .filter((m: Message) => m.direction === "OUTBOUND")
      .map((m: Message) => m.id);

    // Single query for all tracking records
    const allTrackingRecords: EmailTracking[] =
      allOutboundMessageIds.length > 0
        ? await prisma.emailTracking.findMany({
            where: {
              messageId: { in: allOutboundMessageIds },
            },
          })
        : [];

    // Single query for all opens
    const allTrackingIds = allTrackingRecords.map(
      (t: EmailTracking) => t.trackingId,
    );
    const allOpens: EmailOpen[] =
      allTrackingIds.length > 0
        ? await prisma.emailOpen.findMany({
            where: {
              trackingId: { in: allTrackingIds },
            },
          })
        : [];

    // Group data by recipient email
    const result = new Map<string, RecipientData>();

    for (const email of recipientEmails) {
      const normalizedEmail = email.toLowerCase();

      // Filter messages for this recipient (limit to 200 per recipient)
      const recipientMessages = allMessages
        .filter((m: Message) => {
          const fromMatch = m.from?.toLowerCase().includes(normalizedEmail);
          const toMatch = (m.metadata as { to?: string[] } | null)?.to?.some(
            (t: string) => t.toLowerCase().includes(normalizedEmail),
          );
          return fromMatch || toMatch;
        })
        .slice(0, 200);

      // Get tracking records for this recipient's outbound messages
      const recipientOutboundIds = new Set(
        recipientMessages
          .filter((m: Message) => m.direction === "OUTBOUND")
          .map((m: Message) => m.id),
      );
      const recipientTracking = allTrackingRecords.filter((t: EmailTracking) =>
        recipientOutboundIds.has(t.messageId),
      );

      // Get opens for this recipient's tracking records
      const recipientTrackingIds = new Set(
        recipientTracking.map((t: EmailTracking) => t.trackingId),
      );
      const recipientOpens = allOpens.filter((o: EmailOpen) =>
        recipientTrackingIds.has(o.trackingId),
      );

      result.set(email, {
        messages: recipientMessages,
        trackingRecords: recipientTracking,
        opens: recipientOpens,
      });
    }

    return result;
  }

  /**
   * Analyze a recipient's email activity patterns from pre-fetched data
   */
  private analyzeRecipientActivityFromData(
    recipientEmail: string,
    messages: Message[],
    trackingRecords: EmailTracking[],
    opens: EmailOpen[],
  ): RecipientActivity {
    // Get outbound message IDs for tracking lookup
    const outboundMessageIds = messages
      .filter((m: Message) => m.direction === "OUTBOUND")
      .map((m: Message) => m.id);

    // Build O(1) lookup map: trackingId -> messageId
    const trackingToMessageMap = new Map<string, string>();
    for (const tracking of trackingRecords) {
      trackingToMessageMap.set(tracking.trackingId, tracking.messageId);
    }

    // Analyze open patterns with O(1) lookups
    const totalSent = outboundMessageIds.length;
    const uniqueMessageOpens = new Set(
      opens.map((o: EmailOpen) => trackingToMessageMap.get(o.trackingId)),
    ).size;
    const openRate = totalSent > 0 ? uniqueMessageOpens / totalSent : 0;

    // Analyze response times
    const outboundMessages = messages.filter(
      (m: Message) => m.direction === "OUTBOUND",
    );
    const inboundMessages = messages.filter(
      (m: Message) => m.direction === "INBOUND",
    );

    // Sort inbound messages by sentAt for O(n log n) instead of O(n²)
    const sortedInbound = [...inboundMessages].sort(
      (a, b) => new Date(a.sentAt).getTime() - new Date(b.sentAt).getTime(),
    );

    const responseTimes: number[] = [];
    const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

    for (const outbound of outboundMessages) {
      const outboundTime = new Date(outbound.sentAt).getTime();

      // Binary search for first inbound message after outbound
      let left = 0;
      let right = sortedInbound.length;
      while (left < right) {
        const mid = Math.floor((left + right) / 2);
        if (new Date(sortedInbound[mid].sentAt).getTime() <= outboundTime) {
          left = mid + 1;
        } else {
          right = mid;
        }
      }

      // Check if the found message is within 7 days
      if (left < sortedInbound.length) {
        const response = sortedInbound[left];
        const responseTime = new Date(response.sentAt).getTime();
        const diff = responseTime - outboundTime;
        if (diff < SEVEN_DAYS_MS) {
          responseTimes.push(diff / (1000 * 60)); // Convert to minutes
        }
      }
    }
    const averageResponseTimeMinutes =
      responseTimes.length > 0
        ? responseTimes.reduce((a: number, b: number) => a + b, 0) /
          responseTimes.length
        : 0;

    // Analyze peak activity hours and days
    const activityByHour: Record<number, number> = {};
    const activityByDay: Record<number, number> = {};

    // Count opens by hour/day
    for (const open of opens) {
      const openDate = new Date(open.openedAt);
      const hour = openDate.getHours();
      const day = openDate.getDay();
      activityByHour[hour] = (activityByHour[hour] || 0) + 1;
      activityByDay[day] = (activityByDay[day] || 0) + 1;
    }

    // Also count inbound messages (replies) by hour/day
    for (const msg of inboundMessages) {
      const msgDate = new Date(msg.sentAt);
      const hour = msgDate.getHours();
      const day = msgDate.getDay();
      activityByHour[hour] = (activityByHour[hour] || 0) + 1;
      activityByDay[day] = (activityByDay[day] || 0) + 1;
    }

    // Find peak hours (top 3)
    const sortedHours = Object.entries(activityByHour)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 3)
      .map(([hour]) => parseInt(hour));

    // Find peak days (top 3)
    const sortedDays = Object.entries(activityByDay)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 3)
      .map(([day]) => parseInt(day));

    // Infer timezone from activity patterns
    const timezone = this.inferTimezone(activityByHour);

    const lastInteraction =
      messages.length > 0 ? new Date(messages[0].sentAt) : null;

    return {
      email: recipientEmail,
      totalInteractions: messages.length,
      openRate,
      averageResponseTimeMinutes,
      peakHours: sortedHours.length > 0 ? sortedHours : [9, 10, 14], // Default business hours
      peakDays: sortedDays.length > 0 ? sortedDays : [1, 2, 3], // Default Mon-Wed
      timezone,
      lastInteraction,
    };
  }

  /**
   * Analyze a recipient's email activity patterns
   * Uses batch fetching internally for a single recipient (1 query instead of 3)
   */
  async analyzeRecipientActivity(
    recipientEmail: string,
    userId: string,
  ): Promise<RecipientActivity> {
    const dataMap = await this.batchFetchRecipientData(
      [recipientEmail],
      userId,
    );
    const data = dataMap.get(recipientEmail);

    if (!data) {
      // Return default activity if no data found
      return {
        email: recipientEmail,
        totalInteractions: 0,
        openRate: 0,
        averageResponseTimeMinutes: 0,
        peakHours: [9, 10, 14],
        peakDays: [1, 2, 3],
        timezone: null,
        lastInteraction: null,
      };
    }

    return this.analyzeRecipientActivityFromData(
      recipientEmail,
      data.messages,
      data.trackingRecords,
      data.opens,
    );
  }

  /**
   * Predict optimal send time from pre-computed activity data
   * Internal helper for batched predictions
   */
  private predictOptimalTimeFromActivity(
    activity: RecipientActivity,
  ): OptimalSendTime {
    const now = new Date();
    const candidates: Array<{ time: Date; score: number }> = [];

    // Generate candidate times for the next 7 days
    for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
      const day = new Date(now);
      day.setDate(day.getDate() + dayOffset);
      const dayOfWeek = day.getDay();

      // Check each hour
      for (let hour = 6; hour <= 20; hour++) {
        const candidate = new Date(day);
        candidate.setHours(hour, 0, 0, 0);

        // Skip times in the past
        if (candidate <= now) continue;

        // Calculate score based on historical patterns and weights
        let score = 0;

        // Base weights
        score += HOUR_WEIGHTS[hour] * 0.3;
        score += DAY_WEIGHTS[dayOfWeek] * 0.2;

        // Historical activity boost
        if (activity.peakHours.includes(hour)) {
          score += 0.3;
        }
        if (activity.peakDays.includes(dayOfWeek)) {
          score += 0.2;
        }

        // Recency bonus (sooner is slightly better if scores are close)
        const hoursFromNow =
          (candidate.getTime() - now.getTime()) / (1000 * 60 * 60);
        if (hoursFromNow < 24) {
          score += 0.05;
        }

        candidates.push({ time: candidate, score });
      }
    }

    // Sort by score and get top candidates
    candidates.sort((a, b) => b.score - a.score);
    const best = candidates[0];
    const alternatives = candidates.slice(1, 4).map((c) => c.time);

    // Calculate confidence based on data quality
    let confidence = 0.5; // Base confidence
    if (activity.totalInteractions > 10) confidence += 0.1;
    if (activity.totalInteractions > 50) confidence += 0.1;
    if (activity.peakHours.length > 0) confidence += 0.1;
    if (activity.openRate > 0.3) confidence += 0.1;
    if (activity.openRate > 0.5) confidence += 0.1;
    confidence = Math.min(confidence, 0.95);

    // Generate reasoning
    const dayNames = [
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ];
    const peakDayNames = activity.peakDays
      .slice(0, 2)
      .map((d) => dayNames[d])
      .join(" and ");
    const peakHourStr =
      activity.peakHours.length > 0 ? `${activity.peakHours[0]}:00` : "9:00 AM";

    const reasoning =
      activity.totalInteractions > 5
        ? `Based on ${activity.totalInteractions} past interactions, this recipient is most active on ${peakDayNames} around ${peakHourStr}. Open rate: ${Math.round(activity.openRate * 100)}%.`
        : `Limited interaction history. Using optimal general business hours for best engagement.`;

    // Calculate predicted rates
    const predictedOpenRate = Math.min(
      activity.openRate > 0 ? activity.openRate * (1 + best.score * 0.2) : 0.35,
      0.95,
    );
    const predictedResponseRate = Math.min(
      activity.averageResponseTimeMinutes > 0
        ? 0.4 * (1 + best.score * 0.3)
        : 0.25,
      0.75,
    );

    return {
      suggestedTime: best.time,
      confidence,
      reasoning,
      alternativeTimes: alternatives,
      metrics: {
        predictedOpenRate,
        predictedResponseRate,
        recipientActiveHours:
          activity.peakHours.map((h) => `${h}:00`).join(", ") ||
          "9:00, 10:00, 14:00",
      },
    };
  }

  /**
   * Predict the optimal send time for a recipient
   * Uses batch fetching internally (1 query instead of 3)
   */
  async predictOptimalTime(
    recipientEmail: string,
    userId: string,
  ): Promise<OptimalSendTime> {
    const activity = await this.analyzeRecipientActivity(
      recipientEmail,
      userId,
    );
    return this.predictOptimalTimeFromActivity(activity);
  }

  /**
   * Get aggregated optimal send time for multiple recipients
   * Uses batch fetching to avoid N+1 queries (1 query instead of 3N)
   */
  async getOptimalTimeForMultiple(
    recipientEmails: string[],
    userId: string,
  ): Promise<AggregatedSendTime> {
    // Batch fetch all recipient data in a single set of queries
    const dataMap = await this.batchFetchRecipientData(recipientEmails, userId);

    // Process all recipients in memory
    const predictions = recipientEmails.map((email) => {
      const data = dataMap.get(email);

      let activity: RecipientActivity;
      if (data) {
        activity = this.analyzeRecipientActivityFromData(
          email,
          data.messages,
          data.trackingRecords,
          data.opens,
        );
      } else {
        // Default activity for unknown recipients
        activity = {
          email,
          totalInteractions: 0,
          openRate: 0,
          averageResponseTimeMinutes: 0,
          peakHours: [9, 10, 14],
          peakDays: [1, 2, 3],
          timezone: null,
          lastInteraction: null,
        };
      }

      return {
        email,
        prediction: this.predictOptimalTimeFromActivity(activity),
      };
    });

    // Aggregate predictions by finding overlapping optimal windows
    const timeScores: Map<
      string,
      { time: Date; totalScore: number; count: number }
    > = new Map();

    for (const { prediction } of predictions) {
      // Add the main suggestion and alternatives
      const times = [prediction.suggestedTime, ...prediction.alternativeTimes];
      for (const time of times) {
        // Round to nearest hour for grouping
        const roundedTime = new Date(time);
        roundedTime.setMinutes(0, 0, 0);
        const key = roundedTime.toISOString();

        const existing = timeScores.get(key);
        if (existing) {
          existing.totalScore += prediction.confidence;
          existing.count += 1;
        } else {
          timeScores.set(key, {
            time: roundedTime,
            totalScore: prediction.confidence,
            count: 1,
          });
        }
      }
    }

    // Find the time that works best for most recipients
    const sortedTimes = Array.from(timeScores.values()).sort((a, b) => {
      // Prioritize times that work for more recipients
      const countDiff = b.count - a.count;
      if (countDiff !== 0) return countDiff;
      // Then by total confidence score
      return b.totalScore - a.totalScore;
    });

    const bestTime = sortedTimes[0] || {
      time: this.getDefaultOptimalTime(),
      totalScore: 0.5,
      count: 1,
    };

    // Calculate overall confidence
    const avgConfidence =
      predictions.reduce((sum, p) => sum + p.prediction.confidence, 0) /
      predictions.length;
    const coverageBonus = (bestTime.count / recipientEmails.length) * 0.1;
    const confidence = Math.min(avgConfidence + coverageBonus, 0.95);

    // Generate reasoning
    const reasoning =
      predictions.length > 1
        ? `Analyzed ${predictions.length} recipients. This time works best for ${bestTime.count} of them based on their activity patterns.`
        : predictions[0]?.prediction.reasoning ||
          "Using optimal general business hours.";

    return {
      suggestedTime: bestTime.time,
      confidence,
      reasoning,
      recipientBreakdown: predictions.map((p) => ({
        email: p.email,
        optimalTime: p.prediction.suggestedTime,
        confidence: p.prediction.confidence,
      })),
    };
  }

  /**
   * Infer timezone from recipient's email activity patterns
   */
  async getTimezoneForRecipient(
    email: string,
    userId: string,
  ): Promise<string | null> {
    const activity = await this.analyzeRecipientActivity(email, userId);
    return activity.timezone;
  }

  /**
   * Infer timezone from activity hour patterns
   */
  private inferTimezone(activityByHour: Record<number, number>): string | null {
    if (Object.keys(activityByHour).length < 5) return null;

    // Find the peak activity window
    const sortedHours = Object.entries(activityByHour).sort(
      ([, a], [, b]) => b - a,
    );

    if (sortedHours.length === 0) return null;

    const peakHour = parseInt(sortedHours[0][0]);

    // Infer timezone based on peak hour (assuming business hours 9-17)
    // If peak is at 9 (9 AM), they're likely in the server's timezone
    // If peak is at 14 (2 PM), they might be 5 hours behind (EST if server is UTC)

    // This is a simplified heuristic - in production, you'd use more sophisticated analysis
    const hourDiff = peakHour - 10; // Assuming 10 AM is typical peak

    const timezones: Record<number, string> = {
      [-5]: "America/New_York",
      [-6]: "America/Chicago",
      [-7]: "America/Denver",
      [-8]: "America/Los_Angeles",
      [0]: "Europe/London",
      [1]: "Europe/Paris",
      [2]: "Europe/Helsinki",
      [5]: "Asia/Kolkata",
      [8]: "Asia/Shanghai",
      [9]: "Asia/Tokyo",
    };

    // Find closest matching timezone
    const closestOffset = Object.keys(timezones)
      .map(Number)
      .reduce((prev, curr) =>
        Math.abs(curr - hourDiff) < Math.abs(prev - hourDiff) ? curr : prev,
      );

    return timezones[closestOffset] || null;
  }

  /**
   * Get a default optimal send time (Tuesday 9:30 AM local)
   */
  private getDefaultOptimalTime(): Date {
    const now = new Date();
    const result = new Date(now);

    // Find next Tuesday
    const daysUntilTuesday = (2 - now.getDay() + 7) % 7 || 7;
    result.setDate(result.getDate() + daysUntilTuesday);
    result.setHours(9, 30, 0, 0);

    // If that's in the past, add a week
    if (result <= now) {
      result.setDate(result.getDate() + 7);
    }

    return result;
  }
}

// Singleton instance
let smartSendTimeService: SmartSendTimeService | null = null;

export function getSmartSendTimeService(): SmartSendTimeService {
  if (!smartSendTimeService) {
    smartSendTimeService = new SmartSendTimeService();
  }
  return smartSendTimeService;
}
