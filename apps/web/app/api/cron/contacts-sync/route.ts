import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { SlackClient } from "@/lib/integrations/slack/client";
import { verifyCronSecret } from "@/lib/security/cron-auth";

export const dynamic = "force-dynamic"; // Prevent caching

/**
 * GET /api/cron/contacts-sync
 *
 * Cron job to automatically sync contacts for all users.
 * Extracts contacts from conversations and messages across all connected platforms.
 *
 * Should be called periodically (e.g., every hour via Vercel cron).
 */
export async function GET(request: NextRequest) {
  // Verify cron secret (skip in development for testing)
  if (process.env.NODE_ENV !== "development") {
    const authHeader = request.headers.get("authorization");
    if (!process.env.CRON_SECRET) {
      console.error("[ContactsSync] CRON_SECRET not configured");
      return NextResponse.json(
        { error: "Server misconfiguration" },
        { status: 500 },
      );
    }
    if (!verifyCronSecret(authHeader)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  try {
    // Find all users who have at least one active channel
    const users = await prisma.user.findMany({
      where: {
        channels: {
          some: { isActive: true },
        },
      },
      select: { id: true },
    });

    console.log(`[Cron] Starting contacts sync for ${users.length} users`);

    const results = await Promise.allSettled(
      users.map((user) => syncContactsForUser(user.id)),
    );

    const successful = results.filter((r) => r.status === "fulfilled").length;
    const failed = results.filter((r) => r.status === "rejected").length;

    console.log(
      `[Cron] Contacts sync completed. Success: ${successful}, Failed: ${failed}`,
    );

    return NextResponse.json({
      success: true,
      syncedUsers: successful,
      failedUsers: failed,
      total: users.length,
    });
  } catch (error) {
    console.error("Contacts Cron Sync Error:", error);
    return NextResponse.json(
      { success: false, error: "Sync failed" },
      { status: 500 },
    );
  }
}

/**
 * Sync contacts for a single user
 */
async function syncContactsForUser(
  userId: string,
): Promise<{ created: number; updated: number }> {
  const senderMap = new Map<
    string,
    {
      name: string;
      email: string | null;
      phone: string | null;
      platforms: Set<string>;
      avatarUrl: string | null;
    }
  >();

  // === Source 1: Conversations (primary source) ===
  // Exclude GMAIL - emails are senders, not contacts
  const conversations = await prisma.conversation.findMany({
    where: {
      userId,
      channel: {
        type: { not: "GMAIL" },
      },
    },
    select: {
      id: true,
      title: true,
      metadata: true,
      channel: {
        select: { type: true },
      },
    },
  });

  for (const conv of conversations) {
    // Skip system/bot conversations
    if (conv.title?.toLowerCase().includes("bot")) continue;

    // Skip Slack channels
    if (conv.title?.startsWith("#")) continue;

    const metadata = (conv.metadata as Record<string, unknown>) || null;
    const participants =
      (metadata?.members as Array<{ userId?: string; displayName?: string }>) ||
      null;

    // Skip channel-type conversations
    const convType = metadata?.type as string | undefined;
    if (
      convType === "channel" ||
      convType === "public_channel" ||
      convType === "private_channel"
    ) {
      continue;
    }

    const avatarUrl = (metadata?.avatarUrl as string) || null;
    const channelPlatform = conv.channel.type;
    const bridgeType = metadata?.bridgeType as string | undefined;

    // Parse contact info from conversation title
    if (conv.title) {
      const phoneMatch = conv.title.match(/^\+?(\d{10,15})/);
      const platformMatch = conv.title.match(/\((\w+)\)/);
      const platform =
        platformMatch?.[1]?.toUpperCase() || bridgeType || channelPlatform;

      let name = conv.title
        .replace(/\s*\([^)]+\)\s*$/, "")
        .replace(/^[\d+\-\s]+/, "")
        .trim();

      if (!name) name = conv.title.replace(/\s*\([^)]+\)\s*$/, "").trim();

      if (phoneMatch) {
        const phone = `+${phoneMatch[1].replace(/\D/g, "")}`;
        const key = phone;

        if (senderMap.has(key)) {
          const existing = senderMap.get(key)!;
          existing.platforms.add(platform);
          if (
            name &&
            name.length > 2 &&
            (!existing.name || name.length > existing.name.length)
          ) {
            existing.name = name;
          }
        } else {
          senderMap.set(key, {
            name: name || phone,
            email: null,
            phone,
            platforms: new Set([platform]),
            avatarUrl,
          });
        }
      } else if (name && name.length >= 2) {
        const key = name.toLowerCase();

        if (senderMap.has(key)) {
          senderMap.get(key)!.platforms.add(platform);
        } else {
          senderMap.set(key, {
            name,
            email: null,
            phone: null,
            platforms: new Set([platform]),
            avatarUrl,
          });
        }
      }
    }

    // Process explicit participants array
    if (participants && Array.isArray(participants)) {
      for (const participant of participants) {
        const participantName = participant?.displayName || participant?.userId;
        if (!participantName || participantName === "Unknown") continue;
        if (participantName.includes("bot:")) continue;

        const key = participantName.toLowerCase();
        const platform = bridgeType || channelPlatform;
        if (!senderMap.has(key)) {
          senderMap.set(key, {
            name: participantName,
            email: null,
            phone: null,
            platforms: new Set([platform]),
            avatarUrl: null,
          });
        } else {
          senderMap.get(key)!.platforms.add(platform);
        }
      }
    }
  }

  // === Source 2: Messages (additional contacts) ===
  const messages = await prisma.message.findMany({
    where: {
      userId,
      direction: "INBOUND",
      channel: {
        type: { not: "GMAIL" },
      },
    },
    select: {
      from: true,
      channel: {
        select: { type: true },
      },
    },
    distinct: ["from"],
  });

  for (const msg of messages) {
    const from = msg.from;
    if (!from || from === "Unknown" || from === "System") continue;
    if (from.includes("@") || from.includes("<")) continue;
    if (from.match(/newsletter|update|digest|notification|noreply|no-reply/i))
      continue;

    const name = from.trim();
    if (!name || name.length < 2) continue;
    if (name.match(/^[A-Z]{2,3}$/)) continue;

    const key = name.toLowerCase();

    if (senderMap.has(key)) {
      const existing = senderMap.get(key)!;
      existing.platforms.add(msg.channel.type);
      if (name.length > existing.name.length) {
        existing.name = name;
      }
    } else {
      senderMap.set(key, {
        name,
        email: null,
        phone: null,
        platforms: new Set([msg.channel.type]),
        avatarUrl: null,
      });
    }
  }

  // === Source 3: Slack workspace members ===
  try {
    const slackChannel = await prisma.channel.findFirst({
      where: {
        userId,
        type: "SLACK",
        isActive: true,
      },
    });

    if (slackChannel) {
      const slackClient = new SlackClient(userId);
      await slackClient.initialize();

      const channels = await slackClient.listChannels();
      const dmChannels = channels.filter((c) => c.is_im);

      const userIds = dmChannels
        .map((c) => (c as unknown as { user?: string }).user)
        .filter(Boolean) as string[];
      if (userIds.length > 0) {
        const userInfo = await slackClient.getUsersInfo(userIds);

        for (const [, user] of Object.entries(userInfo)) {
          if (!user || user.is_bot) continue;

          const name = user.real_name || user.name || user.profile?.real_name;
          if (!name) continue;

          const key = name.toLowerCase();
          const avatarUrl = user.profile?.image_72 || user.profile?.image_48;

          if (senderMap.has(key)) {
            senderMap.get(key)!.platforms.add("SLACK");
            if (avatarUrl && !senderMap.get(key)!.avatarUrl) {
              senderMap.get(key)!.avatarUrl = avatarUrl;
            }
          } else {
            senderMap.set(key, {
              name,
              email: user.profile?.email || null,
              phone: null,
              platforms: new Set(["SLACK"]),
              avatarUrl,
            });
          }
        }
      }
    }
  } catch {
    // Continue without Slack contacts
  }

  // === Upsert contacts ===
  let created = 0;
  let updated = 0;

  for (const [, sender] of senderMap) {
    try {
      if (!sender.name || sender.name.length < 2) continue;

      const metadata = {
        platforms: Array.from(sender.platforms),
        phone: sender.phone,
        autoCreated: true,
        syncedAt: new Date().toISOString(),
      };

      let existing = null;

      if (sender.phone) {
        existing = await prisma.contact.findFirst({
          where: {
            userId,
            metadata: { path: ["phone"], equals: sender.phone },
          },
        });
      }

      if (!existing && sender.email) {
        existing = await prisma.contact.findUnique({
          where: {
            userId_email: {
              userId,
              email: sender.email,
            },
          },
        });
      }

      if (!existing) {
        existing = await prisma.contact.findFirst({
          where: {
            userId,
            name: { equals: sender.name, mode: "insensitive" },
          },
        });
      }

      if (existing) {
        const existingMeta =
          (existing.metadata as Record<string, unknown>) || {};
        const existingPlatforms = new Set<string>(
          (existingMeta.platforms as string[]) || [],
        );
        sender.platforms.forEach((p) => existingPlatforms.add(p));
        const existingPhone = (existingMeta.phone as string | null) || null;

        await prisma.contact.update({
          where: { id: existing.id },
          data: {
            name:
              sender.name.length > (existing.name?.length || 0)
                ? sender.name
                : existing.name,
            avatarUrl: sender.avatarUrl || existing.avatarUrl,
            metadata: {
              ...existingMeta,
              platforms: Array.from(existingPlatforms),
              phone: sender.phone || existingPhone,
              lastSyncedAt: new Date().toISOString(),
            },
          },
        });
        updated++;
      } else {
        await prisma.contact.create({
          data: {
            userId,
            name: sender.name,
            email: sender.email,
            avatarUrl: sender.avatarUrl,
            metadata,
          },
        });
        created++;
      }
    } catch {
      // Continue with next contact
    }
  }

  return { created, updated };
}
