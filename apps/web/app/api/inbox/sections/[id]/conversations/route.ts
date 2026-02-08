import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import type { Prisma } from "@prisma/client";
import { decryptField } from "@/lib/integrations/gmail/gmail-encryption";

// Rule interface
interface FilterRule {
  field:
    | "platform"
    | "sender"
    | "subject"
    | "label"
    | "starred"
    | "hasAttachment"
    | "isUnread"
    | "aiCategory"
    | "priority";
  operator:
    | "equals"
    | "notEquals"
    | "contains"
    | "notContains"
    | "startsWith"
    | "endsWith"
    | "in"
    | "notIn";
  value: string | boolean | string[];
}

/**
 * Convert a section's rules to Prisma where clause
 */
function rulesToPrismaWhere(
  rules: FilterRule[],
  userId: string,
): Prisma.ConversationWhereInput {
  const conditions: Prisma.ConversationWhereInput[] = [];

  for (const rule of rules) {
    const condition = ruleToCondition(rule);
    if (condition) {
      conditions.push(condition);
    }
  }

  // All rules must match (AND logic)
  return {
    userId,
    AND: conditions,
  };
}

/**
 * Convert a single rule to a Prisma condition
 */
function ruleToCondition(
  rule: FilterRule,
): Prisma.ConversationWhereInput | null {
  const { field, operator, value } = rule;

  switch (field) {
    case "platform":
      return platformCondition(operator, value);

    case "sender":
      return senderCondition(operator, value as string);

    case "subject":
      return subjectCondition(operator, value as string);

    case "starred":
      return { isStarred: value === true || value === "true" };

    case "isUnread":
      return { isRead: !(value === true || value === "true") };

    case "hasAttachment":
      // Check if any message has attachments in metadata
      return {
        messages: {
          some: {
            metadata: {
              path: ["hasAttachments"],
              equals: true,
            },
          },
        },
      };

    case "label":
      return labelCondition(operator, value as string);

    case "aiCategory":
      return aiCategoryCondition(operator, value as string | string[]);

    case "priority":
      return priorityCondition(operator, value as string | string[]);

    default:
      return null;
  }
}

function platformCondition(
  operator: string,
  value: string | string[] | boolean,
): Prisma.ConversationWhereInput {
  const platforms = Array.isArray(value) ? value : [value as string];
  const upperPlatforms = platforms.map((p) => p.toUpperCase());

  switch (operator) {
    case "equals":
    case "in":
      return {
        channel: {
          type: { in: upperPlatforms as any },
        },
      };
    case "notEquals":
    case "notIn":
      return {
        channel: {
          type: { notIn: upperPlatforms as any },
        },
      };
    default:
      return {};
  }
}

function senderCondition(
  operator: string,
  value: string,
): Prisma.ConversationWhereInput {
  // Check sender in the most recent message or conversation participants
  switch (operator) {
    case "equals":
      return {
        messages: {
          some: {
            from: { equals: value, mode: "insensitive" },
          },
        },
      };
    case "contains":
      return {
        messages: {
          some: {
            from: { contains: value, mode: "insensitive" },
          },
        },
      };
    case "startsWith":
      return {
        messages: {
          some: {
            from: { startsWith: value, mode: "insensitive" },
          },
        },
      };
    case "endsWith":
      return {
        messages: {
          some: {
            from: { endsWith: value, mode: "insensitive" },
          },
        },
      };
    case "notContains":
      return {
        messages: {
          none: {
            from: { contains: value, mode: "insensitive" },
          },
        },
      };
    default:
      return {};
  }
}

function subjectCondition(
  operator: string,
  value: string,
): Prisma.ConversationWhereInput {
  switch (operator) {
    case "equals":
      return { title: { equals: value, mode: "insensitive" } };
    case "contains":
      return { title: { contains: value, mode: "insensitive" } };
    case "startsWith":
      return { title: { startsWith: value, mode: "insensitive" } };
    case "endsWith":
      return { title: { endsWith: value, mode: "insensitive" } };
    case "notContains":
      return { NOT: { title: { contains: value, mode: "insensitive" } } };
    default:
      return {};
  }
}

function aiCategoryCondition(
  operator: string,
  value: string | string[],
): Prisma.ConversationWhereInput {
  const categories = Array.isArray(value) ? value : [value];

  switch (operator) {
    case "equals":
    case "in":
      return {
        messages: {
          some: {
            aiCategory: { in: categories },
          },
        },
      };
    case "notEquals":
    case "notIn":
      return {
        messages: {
          none: {
            aiCategory: { in: categories },
          },
        },
      };
    default:
      return {};
  }
}

function priorityCondition(
  operator: string,
  value: string | string[],
): Prisma.ConversationWhereInput {
  // Priority is stored as JSON string in aiPriorityResult
  // Filter by checking if aiPriorityResult contains the priority level
  const levels = Array.isArray(value) ? value : [value];

  switch (operator) {
    case "equals":
    case "in":
      return {
        messages: {
          some: {
            OR: levels.map((level) => ({
              aiPriorityResult: { contains: `"priority":"${level}"` },
            })),
          },
        },
      };
    case "notEquals":
    case "notIn":
      return {
        messages: {
          none: {
            OR: levels.map((level) => ({
              aiPriorityResult: { contains: `"priority":"${level}"` },
            })),
          },
        },
      };
    default:
      return {};
  }
}

function labelCondition(
  operator: string,
  value: string,
): Prisma.ConversationWhereInput {
  // Labels are stored in metadata
  switch (operator) {
    case "equals":
    case "contains":
      return {
        metadata: {
          path: ["labels"],
          array_contains: [value],
        },
      };
    default:
      return {};
  }
}

/**
 * GET /api/inbox/sections/[id]/conversations
 *
 * Get conversations matching a section's filter rules.
 *
 * Query params:
 * - limit: Max results (default 50)
 * - cursor: Pagination cursor (conversation ID)
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const parsedLimit = parseInt(searchParams.get("limit") || "50", 10);
    const limit = Math.min(Math.max(Number.isFinite(parsedLimit) ? parsedLimit : 50, 1), 100);
    const cursor = searchParams.get("cursor");

    // Get the section
    const section = await prisma.splitInboxSection.findFirst({
      where: {
        id,
        userId: session.user.id,
      },
    });

    if (!section) {
      return NextResponse.json({ error: "Section not found" }, { status: 404 });
    }

    // Parse rules (cast through unknown for type safety)
    const rules = section.rules as unknown as FilterRule[];

    // Build where clause from rules
    const whereClause = rulesToPrismaWhere(rules, session.user.id);

    // Query conversations
    const conversations = await prisma.conversation.findMany({
      where: {
        ...whereClause,
        isArchived: false, // Don't show archived in split inbox
      },
      include: {
        channel: {
          select: {
            type: true,
            name: true,
          },
        },
        messages: {
          select: {
            id: true,
            content: true,
            from: true,
            sentAt: true,
            direction: true,
          },
          orderBy: { sentAt: "desc" },
          take: 1,
        },
      },
      orderBy: { lastMessageAt: "desc" },
      take: limit,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });

    // Get next cursor
    const nextCursor =
      conversations.length === limit
        ? conversations[conversations.length - 1].id
        : null;

    return NextResponse.json({
      conversations: await Promise.all(
        conversations.map(async (conv) => {
          const isGmail = conv.channel.type === "GMAIL";
          return {
            id: conv.id,
            title: isGmail ? await decryptField(conv.title) : conv.title,
            isStarred: conv.isStarred,
            isRead: conv.isRead,
            lastMessageAt: conv.lastMessageAt,
            channel: {
              type: conv.channel.type.toLowerCase(),
              name: conv.channel.name,
            },
            lastMessage: conv.messages[0]
              ? {
                  ...conv.messages[0],
                  from: isGmail
                    ? await decryptField(conv.messages[0].from)
                    : conv.messages[0].from,
                }
              : null,
          };
        }),
      ),
      nextCursor,
      section: {
        id: section.id,
        name: section.name,
        icon: section.icon,
        color: section.color,
      },
    });
  } catch (error) {
    console.error("[SplitInbox] Query error:", error);
    return NextResponse.json(
      { error: "Failed to query conversations" },
      { status: 500 },
    );
  }
}
