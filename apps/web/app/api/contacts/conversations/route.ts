import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import {
  decryptField,
  decryptJsonField,
} from "@/lib/integrations/gmail/gmail-encryption";

/**
 * GET /api/contacts/conversations?contactId=xxx
 *
 * Find conversations associated with a contact by matching:
 * - Phone number (in conversation title or metadata)
 * - Contact name (exact and partial matches)
 * - Platform-specific identifiers
 */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const contactId = request.nextUrl.searchParams.get("contactId");
    if (!contactId) {
      return NextResponse.json(
        { error: "Contact ID required" },
        { status: 400 },
      );
    }

    // Get the contact
    const contact = await prisma.contact.findUnique({
      where: { id: contactId, userId: session.user.id },
    });

    if (!contact) {
      return NextResponse.json({ error: "Contact not found" }, { status: 404 });
    }

    // Primary lookup: ConversationContact junction table
    const linkedConversations = await prisma.conversation.findMany({
      where: {
        userId: session.user.id,
        contacts: { some: { contactId: contact.id } },
      },
      include: {
        channel: { select: { type: true, name: true } },
        _count: { select: { messages: true } },
      },
      orderBy: { lastMessageAt: "desc" },
      take: 10,
    });

    if (linkedConversations.length > 0) {
      return NextResponse.json({
        conversations: await Promise.all(
          linkedConversations.map(async (conv) => {
            const isGmail = conv.channel.type === "GMAIL";
            const meta = isGmail
              ? await decryptJsonField<Record<string, unknown>>(conv.metadata)
              : (conv.metadata as Record<string, unknown> | null);
            const bridgeType = meta?.bridgeType as string | undefined;
            return {
              id: conv.id,
              title: isGmail ? await decryptField(conv.title) : conv.title,
              platform: conv.channel.type,
              bridgeType:
                conv.channel.type === "MATRIX" ? bridgeType : undefined,
              effectivePlatform:
                conv.channel.type === "MATRIX" && bridgeType
                  ? bridgeType.toUpperCase()
                  : conv.channel.type,
              channelName: conv.channel.name,
              messageCount: conv._count.messages,
              lastMessageAt: conv.lastMessageAt,
              metadata: meta,
            };
          }),
        ),
        contact: {
          id: contact.id,
          name: contact.name,
          phone: (contact.metadata as Record<string, unknown>)?.phone,
          platforms: (contact.metadata as Record<string, unknown>)?.platforms,
        },
      });
    }

    // Fallback: string-matching for conversations not yet linked
    const phone = (contact.metadata as Record<string, unknown>)?.phone as
      | string
      | undefined;
    const platforms = (contact.metadata as Record<string, unknown>)
      ?.platforms as string[] | undefined;
    const contactName = contact.name || "";

    // Build search conditions
    const orConditions: Array<Record<string, unknown>> = [];

    // Search by phone number in title (multiple formats)
    if (phone) {
      const phoneDigits = phone.replace(/\D/g, "");
      // Try full phone number
      orConditions.push({ title: { contains: phoneDigits } });
      // Try with + prefix
      orConditions.push({ title: { contains: `+${phoneDigits}` } });
      // Try last 10 digits (without country code)
      if (phoneDigits.length > 10) {
        orConditions.push({ title: { contains: phoneDigits.slice(-10) } });
      }
    }

    // Extract phone from name if it looks like a phone number
    const phoneInName = contactName.match(/\+?(\d{10,15})/);
    if (phoneInName) {
      const digits = phoneInName[1];
      orConditions.push({ title: { contains: digits } });
      if (digits.length > 10) {
        orConditions.push({ title: { contains: digits.slice(-10) } });
      }
    }

    // Search by contact name in title
    if (contactName && contactName.length >= 2) {
      // Clean name - remove platform suffixes like "(iMessage)", "(WA)", "(Discord)"
      const cleanName = contactName
        .replace(/\s*\([^)]+\)\s*$/, "")
        .replace(/^discord_\d+$/i, "") // Skip discord IDs as names
        .trim();

      if (cleanName && cleanName.length >= 2 && !/^\d+$/.test(cleanName)) {
        orConditions.push({
          title: { contains: cleanName, mode: "insensitive" },
        });

        // For Discord-style names, also search externalId
        if (platforms?.includes("DISCORD")) {
          orConditions.push({
            externalId: { contains: cleanName, mode: "insensitive" },
          });
        }
      }
    }

    // For Discord contacts with ID-style names, search by the ID in metadata
    if (contactName.match(/^discord_\d+$/i)) {
      const discordId = contactName.replace(/^discord_/i, "");
      orConditions.push({ externalId: { contains: discordId } });
    }

    if (orConditions.length === 0) {
      return NextResponse.json({ conversations: [], contact });
    }

    // Build platform filter conditions at database level
    const platformConditions: Array<Record<string, unknown>> = [];
    if (platforms?.length) {
      // Include native platform matches (non-Matrix channels)
      platformConditions.push({
        channel: { type: { in: platforms } },
      });
      // Include Matrix-bridged conversations with matching bridgeType in metadata
      // Use JSON path filtering for bridgeType
      for (const platform of platforms) {
        platformConditions.push({
          channel: { type: "MATRIX" },
          metadata: {
            path: ["bridgeType"],
            string_contains: platform.toLowerCase(),
          },
        });
      }
    }

    // Find matching conversations with filters at database level
    const conversations = await prisma.conversation.findMany({
      where: {
        userId: session.user.id,
        OR: orConditions,
        // Exclude system/bot conversations at database level
        AND: [
          // Exclude bridge bot rooms
          { NOT: { title: { contains: "bridge bot", mode: "insensitive" } } },
          { NOT: { title: { contains: "bridgebot", mode: "insensitive" } } },
          // Exclude system room titles (exact matches, case-insensitive)
          { NOT: { title: { equals: "discord", mode: "insensitive" } } },
          {
            NOT: { title: { equals: "direct messages", mode: "insensitive" } },
          },
          { NOT: { title: { equals: "whatsapp", mode: "insensitive" } } },
          // Apply platform filter if specified
          ...(platformConditions.length > 0
            ? [{ OR: platformConditions }]
            : []),
        ],
      },
      include: {
        channel: {
          select: {
            type: true,
            name: true,
          },
        },
        _count: {
          select: { messages: true },
        },
      },
      orderBy: { lastMessageAt: "desc" },
      take: 10,
    });

    // Helper to get effective platform (bridgeType for Matrix, channel type otherwise)
    const getEffectivePlatform = (conv: (typeof conversations)[0]) => {
      const meta = conv.metadata as Record<string, unknown> | null;
      // For Matrix channels, check bridgeType in metadata
      if (conv.channel.type === "MATRIX") {
        const bridgeType = meta?.bridgeType as string | undefined;
        return bridgeType?.toUpperCase() || "MATRIX";
      }
      return conv.channel.type;
    };

    // Sort by platform priority if platforms specified
    // Sorting requires application-level logic for complex prioritization
    const sortedConversations = platforms?.length
      ? [...conversations].sort((a, b) => {
          // Prioritize native platform over bridged
          const aIsNative =
            a.channel.type !== "MATRIX" && platforms.includes(a.channel.type);
          const bIsNative =
            b.channel.type !== "MATRIX" && platforms.includes(b.channel.type);

          if (aIsNative && !bIsNative) return -1;
          if (!aIsNative && bIsNative) return 1;

          // Then by platform match
          const aPlatform = getEffectivePlatform(a);
          const bPlatform = getEffectivePlatform(b);
          const aMatches = platforms.includes(aPlatform);
          const bMatches = platforms.includes(bPlatform);

          if (aMatches && !bMatches) return -1;
          if (!aMatches && bMatches) return 1;

          return 0;
        })
      : conversations;

    return NextResponse.json({
      conversations: await Promise.all(
        sortedConversations.map(async (conv) => {
          const isGmail = conv.channel.type === "GMAIL";
          const meta = isGmail
            ? await decryptJsonField<Record<string, unknown>>(conv.metadata)
            : (conv.metadata as Record<string, unknown> | null);
          const bridgeType = meta?.bridgeType as string | undefined;
          return {
            id: conv.id,
            title: isGmail ? await decryptField(conv.title) : conv.title,
            platform: conv.channel.type,
            bridgeType:
              conv.channel.type === "MATRIX" ? bridgeType : undefined,
            effectivePlatform:
              conv.channel.type === "MATRIX" && bridgeType
                ? bridgeType.toUpperCase()
                : conv.channel.type,
            channelName: conv.channel.name,
            messageCount: conv._count.messages,
            lastMessageAt: conv.lastMessageAt,
            metadata: meta,
          };
        }),
      ),
      contact: {
        id: contact.id,
        name: contact.name,
        phone,
        platforms,
      },
    });
  } catch (error) {
    console.error("Error finding contact conversations:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
