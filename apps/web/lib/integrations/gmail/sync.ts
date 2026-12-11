import { GmailClient, GmailMessage } from "./client";
import { prisma } from "@/lib/db/prisma";
import { MessageDirection, ChannelType } from "@prisma/client";
import { auditLogger } from "@/lib/monitoring/audit-logger";
import {
  encryptField,
  encryptJsonField,
  decryptField,
  decryptJsonField,
} from "./gmail-encryption";
import {
  classifyEmail,
  isConfidentClassification,
  unclassified,
  type EmailCategory,
} from "@/lib/ai/email-classifier";
import {
  fallBackOnConnectionFailure,
  inBackgroundRun,
} from "@/lib/ai/connection-failure-log";
import {
  classifyWithCustomLabels,
  noCustomLabelMatches,
  type CustomLabel,
} from "@/lib/ai/custom-classifier";
import {
  addLabelToConversation,
  getUserLabels,
  createLabel,
} from "@/lib/labels";
import {
  prioritizeCapability,
  type PrioritizeOutput,
} from "@/lib/agent/capabilities/prioritize";
import { ControlMode, ContactRole } from "@prisma/client";

interface SyncResult {
  synced: number;
  errors: number;
}

export class GmailSyncService {
  private client: GmailClient;
  private userId: string;

  constructor(userId: string) {
    this.userId = userId;
    this.client = new GmailClient(userId);
  }

  syncMessages(since?: Date): Promise<SyncResult> {
    return inBackgroundRun(() => this.syncNewMessages(since));
  }

  private async syncNewMessages(since?: Date): Promise<SyncResult> {
    const result: SyncResult = { synced: 0, errors: 0 };

    try {
      await this.client.initialize();

      // Get the channel to find existing messages
      const channel = await prisma.channel.findFirst({
        where: {
          userId: this.userId,
          type: ChannelType.GMAIL,
          isActive: true,
        },
      });

      if (!channel) {
        throw new Error("Gmail channel not found");
      }

      // Load or create GmailState for incremental sync tracking
      const gmailState = await prisma.gmailState.upsert({
        where: { userId: this.userId },
        create: { userId: this.userId },
        update: {},
      });

      // Try incremental sync via History API if we have a historyId
      let messageIds: Array<{ id: string; threadId: string }>;
      let newHistoryId: string | null = null;

      if (gmailState.historyId && !since) {
        const historyResult = await this.client.getHistory(
          gmailState.historyId,
        );

        if (historyResult.newHistoryId) {
          // Incremental sync succeeded
          messageIds = historyResult.messageIds;
          newHistoryId = historyResult.newHistoryId;
          console.log(
            `[Gmail] Incremental sync: ${messageIds.length} new messages since historyId ${gmailState.historyId}`,
          );
        } else {
          // historyId expired (404) — fall back to full sync
          console.log(
            "[Gmail] HistoryId expired, falling back to full sync",
          );
          messageIds = await this.client.listMessageIds(
            "in:inbox OR in:sent",
            100,
          );
          newHistoryId = await this.client.getProfileHistoryId();
        }
      } else {
        // No historyId yet or explicit date filter — use query-based sync
        let query = "in:inbox OR in:sent";
        if (since) {
          const dateString = since.toISOString().split("T")[0];
          query = `(in:inbox OR in:sent) after:${dateString}`;
        }
        messageIds = await this.client.listMessageIds(query, 100);
        newHistoryId = await this.client.getProfileHistoryId();
      }

      if (messageIds.length === 0) {
        return result;
      }

      // Step 2: Check which messages already exist in our database (bulk query)
      const existingMessages = await prisma.message.findMany({
        where: {
          channelId: channel.id,
          externalId: { in: messageIds.map((m) => m.id) },
        },
        select: { externalId: true },
      });

      const existingIds = new Set(existingMessages.map((m) => m.externalId));

      // Step 3: Only fetch full content for NEW messages
      const newMessageIds = messageIds.filter((m) => !existingIds.has(m.id));

      console.log(
        `[Gmail] Found ${messageIds.length} messages, ${newMessageIds.length} are new`,
      );

      if (newMessageIds.length === 0) {
        return result;
      }

      // Step 4: Fetch new messages in parallel batches (limited concurrency)
      const newMessages = await this.client.getMessagesBatch(
        newMessageIds.map((m) => m.id),
        10, // Fetch 10 at a time
      );

      // Step 5: Pre-fetch all conversations we might need (bulk query)
      const threadIds = Array.from(new Set(newMessages.map((m) => m.threadId)));
      const existingConversations = await prisma.conversation.findMany({
        where: {
          channelId: channel.id,
          externalId: { in: threadIds },
        },
      });
      const conversationMap = new Map<string, { id: string; externalId: string | null }>(
        existingConversations.map((c) => [c.externalId ?? "", c]),
      );

      // Get user's email from channel for direction detection
      const userEmail = channel.accountId?.toLowerCase() || "";

      // Step 6: Save each new message with retry logic for transient DB errors
      for (const gmailMessage of newMessages) {
        let retries = 3;
        let saved = false;

        while (retries > 0 && !saved) {
          try {
            await this.saveMessage(
              gmailMessage,
              channel,
              conversationMap,
              userEmail,
            );
            result.synced++;
            saved = true;

            // Link contacts to conversation
            await this.linkContactsToConversation(
              gmailMessage,
              conversationMap,
              userEmail,
            ).catch((err) => {
              console.error("[Gmail] Contact linking failed:", err);
            });

            // Apply AI auto-labeling if enabled
            await this.applyAutoLabels(
              gmailMessage,
              channel,
              this.userId,
            ).catch((err) => {
              console.error("[Gmail] Auto-labeling failed:", err);
            });

            // Run priority scoring on inbound messages
            const fromLower = gmailMessage.from.toLowerCase();
            const isFromUser = userEmail && fromLower.includes(userEmail);
            if (!isFromUser) {
              await this.scorePriority(gmailMessage, channel).catch((err) => {
                console.error("[Gmail] Priority scoring failed:", err);
              });
            }
          } catch (error) {
            const isTimeout =
              error instanceof Error &&
              (error.message.includes("timeout") ||
                error.message.includes("connect"));

            if (isTimeout && retries > 1) {
              retries--;
              console.log(`[Gmail] DB timeout, retrying... (${retries} left)`);
              await new Promise((r) => setTimeout(r, 1000 * (3 - retries))); // Exponential backoff
            } else {
              console.error(`Error processing Gmail message:`, error);
              result.errors++;
              break;
            }
          }
        }
      }

      // Update sync state: historyId for incremental sync + lastSyncAt
      await prisma.gmailState.update({
        where: { userId: this.userId },
        data: {
          historyId: newHistoryId ?? gmailState.historyId,
          lastSyncAt: new Date(),
        },
      });

      await prisma.channel.update({
        where: { id: channel.id },
        data: { lastSyncAt: new Date() },
      });

      // Log successful sync
      await auditLogger.log({
        userId: this.userId,
        action: "CHANNEL_CONNECTED",
        level: "INFO",
        message: `Gmail sync completed: ${result.synced} messages synced, ${result.errors} errors`,
        metadata: {
          channelType: "GMAIL",
          synced: result.synced,
          errors: result.errors,
        },
      });
    } catch (error) {
      console.error("Gmail sync error:", error);

      // Log sync error
      await auditLogger.logError(
        "CHANNEL_ERROR",
        `Gmail sync failed: ${error instanceof Error ? error.message : "Unknown error"}`,
        error instanceof Error ? error : undefined,
        { channelType: "GMAIL" },
      );

      throw error;
    }

    return result;
  }

  private async saveMessage(
    gmailMessage: GmailMessage,
    channel: { id: string },
    conversationMap: Map<string, { id: string; externalId: string | null }>,
    userEmail: string,
  ): Promise<void> {
    // Get or create conversation (use pre-fetched map to avoid per-message queries)
    let conversation = conversationMap.get(gmailMessage.threadId);

    if (!conversation) {
      const newConversation = await prisma.conversation.upsert({
        where: {
          channelId_externalId: {
            channelId: channel.id,
            externalId: gmailMessage.threadId,
          },
        },
        update: {},
        create: {
          userId: this.userId,
          channelId: channel.id,
          externalId: gmailMessage.threadId,
          title: encryptField(gmailMessage.subject),
          lastMessageAt: gmailMessage.date,
        },
      });
      conversation = newConversation;
      conversationMap.set(gmailMessage.threadId, newConversation);
    }

    const gmailIsRead = !gmailMessage.labels.includes("UNREAD");

    // Determine direction: OUTBOUND if the message is from the user, INBOUND otherwise
    // Check if the 'from' field contains the user's email address
    const fromLower = gmailMessage.from.toLowerCase();
    const isOutbound = userEmail && fromLower.includes(userEmail);
    const direction = isOutbound
      ? MessageDirection.OUTBOUND
      : MessageDirection.INBOUND;

    // Full email body is fetched live from Gmail API when the user opens a thread.
    // Only the snippet (short preview) is stored encrypted for inbox display.
    const messageData = {
      userId: this.userId,
      channelId: channel.id,
      conversationId: conversation.id,
      externalId: gmailMessage.id,
      from: encryptField(gmailMessage.from),
      content: encryptField(gmailMessage.snippet || ""),
      attachments: encryptJsonField(gmailMessage.attachments) as unknown as undefined,
      direction,
      isRead: isOutbound ? true : gmailIsRead,
      platformIsRead: gmailIsRead,
      sentAt: gmailMessage.date,
      metadata: encryptJsonField({
        to: gmailMessage.to,
        cc: gmailMessage.cc,
        subject: gmailMessage.subject,
        labels: gmailMessage.labels,
      }) as unknown as undefined,
    };

    await prisma.$transaction([
      prisma.message.upsert({
        where: {
          channelId_externalId: {
            channelId: channel.id,
            externalId: gmailMessage.id,
          },
        },
        update: {},
        create: messageData,
      }),
      prisma.conversation.update({
        where: { id: conversation.id },
        data: {
          lastMessageAt: gmailMessage.date,
          isRead: gmailIsRead,
        },
      }),
    ]);
  }

  /**
   * Apply AI auto-labeling to a Gmail message if enabled in user preferences
   */
  private async applyAutoLabels(
    gmailMessage: GmailMessage,
    channel: { id: string },
    userId: string,
  ): Promise<void> {
    // Check user preferences for auto-labeling
    const preferences = await prisma.userPreferences.findUnique({
      where: { userId },
    });

    // Skip if auto-labels are disabled
    if (!preferences?.autoLabelsEnabled) {
      return;
    }

    // Process custom labels independently of built-in labels
    const customLabels =
      (preferences.customLabels as unknown as CustomLabel[] | null) ?? [];

    // Get enabled categories from preferences
    const enabledCategories: Record<EmailCategory, boolean> = {
      Marketing: preferences.autoLabelMarketing,
      News: preferences.autoLabelNews,
      Pitch: preferences.autoLabelPitch,
      Social: preferences.autoLabelSocial,
    };

    const hasBuiltInEnabled = Object.values(enabledCategories).some(Boolean);
    const hasCustomLabels = customLabels.length > 0;

    // Skip if nothing to do
    if (!hasBuiltInEnabled && !hasCustomLabels) {
      return;
    }

    // Find the conversation for this message (needed for both built-in and custom labels)
    const conversation = await prisma.conversation.findFirst({
      where: {
        channelId: channel.id,
        externalId: gmailMessage.threadId,
      },
      select: { id: true },
    });

    if (!conversation) {
      console.warn(
        "[Gmail] Conversation not found for auto-labeling:",
        gmailMessage.threadId,
      );
      return;
    }

    // Built-in category classification
    if (hasBuiltInEnabled) {
      const classification = await classifyEmail(
        { userId },
        {
          subject: gmailMessage.subject,
          body: gmailMessage.body || gmailMessage.snippet,
          sender: gmailMessage.from,
        },
      ).catch(fallBackOnConnectionFailure(userId, unclassified));

      if (
        isConfidentClassification(classification) &&
        classification.category &&
        enabledCategories[classification.category]
      ) {
        const labelName = classification.category;
        const labelColors: Record<EmailCategory, string> = {
          Marketing: "#f59e0b",
          News: "#3b82f6",
          Pitch: "#8b5cf6",
          Social: "#10b981",
        };

        let label = (await getUserLabels(userId)).find(
          (l) => l.name.toLowerCase() === labelName.toLowerCase(),
        );

        if (!label) {
          label = await createLabel(userId, {
            name: labelName,
            color: labelColors[classification.category],
          });
        }

        await addLabelToConversation(conversation.id, label.id, userId);

        await prisma.message.updateMany({
          where: {
            channelId: channel.id,
            externalId: gmailMessage.id,
          },
          data: {
            aiProcessedAt: new Date(),
            aiCategory: classification.category,
          },
        });

        console.log(
          `[Gmail] Auto-labeled message "${gmailMessage.subject}" as ${classification.category} ` +
            `(confidence: ${(classification.confidence * 100).toFixed(0)}%)`,
        );
      }
    }

    // Custom label classification (runs independently of built-in labels)
    if (hasCustomLabels) {
      await this.applyCustomLabels(
        gmailMessage,
        customLabels,
        conversation.id,
        userId,
      );
    }
  }

  private async applyCustomLabels(
    gmailMessage: GmailMessage,
    customLabels: CustomLabel[],
    conversationId: string,
    userId: string,
  ): Promise<void> {
    try {
      const matches = await classifyWithCustomLabels(
        { userId },
        {
          subject: gmailMessage.subject,
          body: gmailMessage.body || gmailMessage.snippet,
          sender: gmailMessage.from,
        },
        customLabels,
      ).catch(fallBackOnConnectionFailure(userId, noCustomLabelMatches));

      if (matches.length === 0) return;

      const existingLabels = await getUserLabels(userId);

      for (const match of matches) {
        let label = existingLabels.find(
          (l) => l.name.toLowerCase() === match.name.toLowerCase(),
        );

        if (!label) {
          const customDef = customLabels.find((cl) => cl.name === match.name);
          label = await createLabel(userId, {
            name: match.name,
            color: customDef?.color || "#6b7280",
          });
        }

        await addLabelToConversation(conversationId, label.id, userId);
      }

      console.log(
        `[Gmail] Custom labels applied to "${gmailMessage.subject}": ${matches.map((m) => m.name).join(", ")}`,
      );
    } catch (error) {
      console.error("[Gmail] Error applying custom labels:", error);
    }
  }

  /**
   * Link email participants to the conversation via ConversationContact.
   * Resolves from/to/cc addresses to existing Contact records.
   */
  private async linkContactsToConversation(
    gmailMessage: GmailMessage,
    conversationMap: Map<string, { id: string; externalId: string | null }>,
    userEmail: string,
  ): Promise<void> {
    const conversation = conversationMap.get(gmailMessage.threadId);
    if (!conversation) return;

    // Extract email addresses from From, To, CC
    const extractEmail = (field: string): string[] => {
      if (!field) return [];
      // Match email inside angle brackets or bare email
      const matches = field.match(/[\w.+-]+@[\w.-]+\.\w+/g);
      return matches ? matches.map((e) => e.toLowerCase()) : [];
    };

    const fromEmails = extractEmail(gmailMessage.from);
    const toEmails = extractEmail(gmailMessage.to);
    const ccEmails = extractEmail(gmailMessage.cc || "");

    // Collect all unique addresses with their roles (exclude user's own email)
    const addressRoles = new Map<string, ContactRole>();
    for (const email of fromEmails) {
      if (email !== userEmail) addressRoles.set(email, ContactRole.SENDER);
    }
    for (const email of toEmails) {
      if (email !== userEmail && !addressRoles.has(email))
        addressRoles.set(email, ContactRole.RECIPIENT);
    }
    for (const email of ccEmails) {
      if (email !== userEmail && !addressRoles.has(email))
        addressRoles.set(email, ContactRole.CC);
    }

    if (addressRoles.size === 0) return;

    // Find existing contacts matching these emails
    const contacts = await prisma.contact.findMany({
      where: {
        userId: this.userId,
        email: { in: Array.from(addressRoles.keys()), mode: "insensitive" },
      },
      select: { id: true, email: true },
    });

    if (contacts.length === 0) return;

    // Create ConversationContact records (skip duplicates)
    const data = contacts
      .filter((c) => c.email)
      .map((c) => ({
        conversationId: conversation.id,
        contactId: c.id,
        role: addressRoles.get(c.email!.toLowerCase()) || ContactRole.PARTICIPANT,
      }));

    if (data.length > 0) {
      await prisma.conversationContact.createMany({
        data,
        skipDuplicates: true,
      });
    }
  }

  /**
   * Score priority on an inbound email using heuristic + AI analysis
   */
  private async scorePriority(
    gmailMessage: GmailMessage,
    channel: { id: string },
  ): Promise<void> {
    const content = `${gmailMessage.subject}\n\n${gmailMessage.body || gmailMessage.snippet}`;
    if (content.trim().length < 10) return;

    const event = {
      id: gmailMessage.id,
      type: "scheduled" as const,
      source: {
        platform: ChannelType.GMAIL,
        channelId: channel.id,
        conversationId: gmailMessage.threadId,
      },
      payload: {
        messageId: gmailMessage.id,
        content,
        sender: {
          id: gmailMessage.from,
          name: gmailMessage.from.split("@")[0],
          email: gmailMessage.from,
        },
        timestamp: gmailMessage.date,
      },
      userId: this.userId,
    };

    const now = new Date();
    const context = {
      settings: {} as any,
      controlMode: ControlMode.SEMI_AUTO,
      conversation: {
        id: gmailMessage.threadId,
        platform: ChannelType.GMAIL,
        recentMessages: [],
      },
      user: { id: this.userId, name: "", email: "" },
      time: {
        current: now,
        isWithinOperatingHours: true,
        userLocalTime: now,
      },
      signals: {},
    };

    const result: PrioritizeOutput = await prioritizeCapability.execute(
      { event },
      context,
    );

    await prisma.message.updateMany({
      where: {
        channelId: channel.id,
        externalId: gmailMessage.id,
      },
      data: {
        aiPriorityResult: JSON.stringify({
          priority: result.priority,
          score: result.score,
          reason: result.reasoning,
        }),
      },
    });

    console.log(
      `[Gmail] Priority: "${gmailMessage.subject}" → ${result.priority} (${result.score})`,
    );
  }

  /**
   * @deprecated Don't use in serverless - intervals don't work properly
   * Background sync is handled by frontend polling (useBackgroundSync hook)
   * For production real-time, use Gmail Push Notifications (Pub/Sub)
   */
  async startRealtimeSync(): Promise<void> {
    console.warn(
      "[Gmail] startRealtimeSync is deprecated - use frontend polling instead",
    );
    // Removed: setInterval loops that caused excessive API usage
    // Background sync is now handled by:
    // 1. Frontend: useBackgroundSync hook (every 5 minutes)
    // 2. Production: Gmail Pub/Sub push notifications (recommended)
  }

  async markMessageAsRead(messageId: string): Promise<void> {
    // Find the message in our database
    const message = await prisma.message.findFirst({
      where: {
        externalId: messageId,
        channel: {
          userId: this.userId,
          type: ChannelType.GMAIL,
        },
      },
      include: {
        conversation: true,
      },
    });

    if (!message) {
      throw new Error("Message not found");
    }

    // Mark as read in Gmail
    await this.client.markAsRead(messageId);

    // Update local database
    await prisma.message.update({
      where: { id: message.id },
      data: { isRead: true },
    });

    // Update conversation read status if this was the latest message
    if (message.conversation) {
      const unreadCount = await prisma.message.count({
        where: {
          conversationId: message.conversationId,
          isRead: false,
        },
      });

      if (unreadCount === 0) {
        await prisma.conversation.update({
          where: { id: message.conversationId },
          data: { isRead: true },
        });
      }
    }
  }

  async sendReply(messageId: string, replyContent: string): Promise<void> {
    // Get original message with metadata
    const originalMessage = await prisma.message.findFirst({
      where: {
        externalId: messageId,
        channel: {
          userId: this.userId,
          type: ChannelType.GMAIL,
        },
      },
    });

    if (!originalMessage || !originalMessage.metadata) {
      throw new Error("Original message not found");
    }

    // Decrypt original message fields (may be encrypted or plaintext)
    const decryptedFrom = await decryptField(originalMessage.from);
    const metadata = await decryptJsonField<{
      subject?: string;
      to?: string;
    }>(originalMessage.metadata);
    const subject = metadata?.subject || "No Subject";
    const to = metadata?.to || decryptedFrom;

    // Send reply via Gmail
    const sentMessageId = await this.client.sendMessage(
      decryptedFrom,
      `Re: ${subject}`,
      replyContent,
    );

    // Save sent message to database (encrypt fields)
    await prisma.message.create({
      data: {
        userId: this.userId,
        channelId: originalMessage.channelId,
        conversationId: originalMessage.conversationId,
        externalId: sentMessageId,
        from: encryptField(typeof to === "string" ? to : decryptedFrom),
        content: replyContent,
        direction: MessageDirection.OUTBOUND,
        isRead: true,
        sentAt: new Date(),
        metadata: encryptJsonField({
          inReplyTo: messageId,
          subject: `Re: ${subject}`,
        }) as unknown as undefined,
      },
    });
  }
}
