/**
 * Classify Existing Inbox Emails
 *
 * Runs AI classification on unprocessed emails that were synced
 * before auto-labeling was enabled.
 */

import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
import {
  decryptField,
  decryptJsonField,
} from "@/lib/integrations/gmail/gmail-encryption";
import {
  classifyEmail,
  isConfidentClassification,
  type EmailCategory,
} from "@/lib/ai/email-classifier";
import { getUserLabels, createLabel } from "@/lib/labels";
import { ChannelType, MessageDirection } from "@prisma/client";
import { GmailClient } from "@/lib/integrations/gmail/client";
import { rateLimiters, rateLimitResponse } from "@/lib/security/rate-limit";
import { aiConnectionFailureResponse } from "@/lib/ai/connection-failure-response";
import {
  AIConnectionError,
  throwIfConnectionFailure,
} from "@/lib/ai/connection-errors";

const BATCH_SIZE = 10; // Process 10 emails at a time

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rateLimit = await rateLimiters.ai.check(session.user.id);
  if (!rateLimit.allowed) {
    return rateLimitResponse(rateLimit.resetAt);
  }

  const userId = session.user.id;

  try {
    // Check user preferences
    const preferences = await prisma.userPreferences.findUnique({
      where: { userId },
    });

    if (!preferences?.autoLabelsEnabled) {
      return NextResponse.json(
        {
          error: "Auto-labeling is not enabled",
          hint: "Enable auto-labeling in Settings → Automation",
        },
        { status: 400 },
      );
    }

    // Get enabled categories
    const enabledCategories: Record<EmailCategory, boolean> = {
      Marketing: preferences.autoLabelMarketing,
      News: preferences.autoLabelNews,
      Pitch: preferences.autoLabelPitch,
      Social: preferences.autoLabelSocial,
    };

    if (!Object.values(enabledCategories).some(Boolean)) {
      return NextResponse.json(
        {
          error: "No label categories enabled",
          hint: "Enable at least one category (Marketing, News, Pitch, Social)",
        },
        { status: 400 },
      );
    }

    // Find unprocessed inbound messages
    const unprocessedMessages = await prisma.message.findMany({
      where: {
        userId,
        aiProcessedAt: null,
        direction: MessageDirection.INBOUND,
        channel: {
          type: ChannelType.GMAIL,
          isActive: true,
        },
      },
      include: {
        channel: true,
        conversation: true,
      },
      orderBy: { sentAt: "desc" },
      take: BATCH_SIZE,
    });

    if (unprocessedMessages.length === 0) {
      return NextResponse.json({
        message: "All emails have been processed",
        classified: 0,
        remaining: 0,
      });
    }

    // Get total unprocessed count
    const totalUnprocessed = await prisma.message.count({
      where: {
        userId,
        aiProcessedAt: null,
        direction: MessageDirection.INBOUND,
        channel: {
          type: ChannelType.GMAIL,
          isActive: true,
        },
      },
    });

    // Prepare labels
    const labelColors: Record<EmailCategory, string> = {
      Marketing: "#f59e0b",
      News: "#3b82f6",
      Pitch: "#8b5cf6",
      Social: "#10b981",
    };

    const userLabels = await getUserLabels(userId);
    const labelCache: Record<string, { id: string }> = {};

    for (const [category, color] of Object.entries(labelColors)) {
      let label = userLabels.find(
        (l) => l.name.toLowerCase() === category.toLowerCase(),
      );
      if (!label && enabledCategories[category as EmailCategory]) {
        label = await createLabel(userId, { name: category, color });
      }
      if (label) {
        labelCache[category] = label;
      }
    }

    // Classify emails in parallel batches to improve throughput
    const results: Array<{
      subject: string;
      category: string | null;
      confidence: number;
    }> = [];
    const messageUpdates: Array<{ id: string; aiCategory: string | null }> = [];
    const labelAssignments: Array<{ conversationId: string; labelId: string }> =
      [];
    const processedAt = new Date();

    // Initialize Gmail client for live content fetching
    const gmailClient = new GmailClient(userId);

    // Process in batches of 5 to respect API rate limits
    const AI_BATCH_SIZE = 5;
    const connectionFailures: AIConnectionError[] = [];
    for (
      let i = 0;
      i < unprocessedMessages.length && connectionFailures.length === 0;
      i += AI_BATCH_SIZE
    ) {
      const batch = unprocessedMessages.slice(i, i + AI_BATCH_SIZE);

      const batchResults = await Promise.all(
        batch.map(async (message) => {
          // Decrypt metadata and from (may be encrypted)
          const metadata = await decryptJsonField<{ subject?: string }>(
            message.metadata,
          );
          const sender = await decryptField(message.from || "unknown");
          const subject = metadata?.subject || "(no subject)";

          try {
            console.log(`[AI Classify] Processing: "${subject}"`);

            // Fetch email body live from Gmail API (not stored in DB)
            let body = "";
            if (message.externalId) {
              try {
                const gmailMsg = await gmailClient.getMessage(
                  message.externalId,
                );
                body = gmailMsg.body || gmailMsg.snippet || "";
              } catch {
                body = "";
              }
            }

            const classification = await classifyEmail(
              { userId },
              {
                subject,
                body,
                sender,
              },
            );

            console.log(
              `[AI Classify] Result: ${classification.category} (${(classification.confidence * 100).toFixed(0)}%)`,
            );

            return {
              message,
              subject,
              classification,
              success: true as const,
            };
          } catch (error) {
            throwIfConnectionFailure(error);
            console.error(
              `[AI Classify] Error classifying "${subject}":`,
              error,
            );
            return {
              message,
              subject,
              success: false as const,
            };
          }
        }),
      ).catch((error: unknown) => {
        if (!(error instanceof AIConnectionError)) throw error;
        connectionFailures.push(error);
        return [];
      });

      // Process batch results
      for (const result of batchResults) {
        if (result.success) {
          const { message, subject, classification } = result;

          // Collect update data
          messageUpdates.push({
            id: message.id,
            aiCategory: classification.category,
          });

          // Collect label assignment if confident and category is enabled
          if (
            isConfidentClassification(classification) &&
            classification.category &&
            enabledCategories[classification.category] &&
            labelCache[classification.category] &&
            message.conversationId
          ) {
            labelAssignments.push({
              conversationId: message.conversationId,
              labelId: labelCache[classification.category].id,
            });
          }

          results.push({
            subject,
            category: classification.category,
            confidence: classification.confidence,
          });
        } else {
          // Collect failed message update (still mark as processed)
          messageUpdates.push({
            id: result.message.id,
            aiCategory: null,
          });

          results.push({
            subject: result.subject,
            category: null,
            confidence: 0,
          });
        }
      }
    }

    // Batch all database operations in a single transaction
    if (messageUpdates.length > 0) {
      await prisma.$transaction(async (tx) => {
        // Batch update all messages
        await Promise.all(
          messageUpdates.map((update) =>
            tx.message.update({
              where: { id: update.id },
              data: {
                aiProcessedAt: processedAt,
                aiCategory: update.aiCategory,
              },
            }),
          ),
        );

        // Batch create label assignments (skip duplicates)
        if (labelAssignments.length > 0) {
          await tx.conversationLabel.createMany({
            data: labelAssignments,
            skipDuplicates: true,
          });
        }
      });
    }

    const connectionFailure = aiConnectionFailureResponse(
      connectionFailures[0],
    );
    if (connectionFailure) return connectionFailure;

    const classified = labelAssignments.length;

    const remaining = totalUnprocessed - unprocessedMessages.length;

    return NextResponse.json({
      message: `Classified ${classified} of ${unprocessedMessages.length} emails`,
      classified,
      processed: unprocessedMessages.length,
      remaining,
      results,
    });
  } catch (error) {
    const connectionFailure = aiConnectionFailureResponse(error);
    if (connectionFailure) return connectionFailure;
    console.error("Failed to classify inbox:", error);
    return NextResponse.json(
      { error: "Failed to classify inbox" },
      { status: 500 },
    );
  }
}

// GET: Check how many unprocessed emails remain
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const count = await prisma.message.count({
    where: {
      userId: session.user.id,
      aiProcessedAt: null,
      direction: MessageDirection.INBOUND,
      channel: {
        type: ChannelType.GMAIL,
        isActive: true,
      },
    },
  });

  return NextResponse.json({ unprocessedCount: count });
}
