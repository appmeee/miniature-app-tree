import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";

// Default sections for new users
const DEFAULT_SECTIONS = [
  {
    name: "Important",
    icon: "star",
    color: "#F59E0B",
    order: 0,
    rules: [{ field: "starred", operator: "equals", value: true }],
  },
  {
    name: "Unread",
    icon: "mail",
    color: "#3B82F6",
    order: 1,
    rules: [{ field: "isUnread", operator: "equals", value: true }],
  },
  {
    name: "Team",
    icon: "users",
    color: "#8B5CF6",
    order: 2,
    rules: [
      {
        field: "platform",
        operator: "in",
        value: ["SLACK", "TEAMS", "DISCORD"],
      },
    ],
  },
  {
    name: "Personal",
    icon: "message-circle",
    color: "#10B981",
    order: 3,
    rules: [
      {
        field: "platform",
        operator: "in",
        value: ["IMESSAGE", "WHATSAPP", "SIGNAL"],
      },
    ],
  },
  {
    name: "Email",
    icon: "inbox",
    color: "#EF4444",
    order: 4,
    rules: [{ field: "platform", operator: "in", value: ["GMAIL", "OUTLOOK"] }],
  },
];

/**
 * POST /api/inbox/sections/initialize
 *
 * Initialize default inbox sections for the current user.
 * Safe to call multiple times - will not overwrite existing sections.
 */
export async function POST(_request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Check if user already has sections
    const existingCount = await prisma.splitInboxSection.count({
      where: { userId: session.user.id },
    });

    if (existingCount > 0) {
      // User already has sections, fetch and return them
      const sections = await prisma.splitInboxSection.findMany({
        where: { userId: session.user.id },
        orderBy: { order: "asc" },
      });

      return NextResponse.json({
        sections,
        initialized: false,
        message: "Sections already exist",
      });
    }

    // Create default sections
    const sections = await prisma.$transaction(
      DEFAULT_SECTIONS.map((section) =>
        prisma.splitInboxSection.create({
          data: {
            userId: session.user.id,
            name: section.name,
            icon: section.icon,
            color: section.color,
            order: section.order,
            rules: section.rules,
            isDefault: true,
            isVisible: true,
          },
        }),
      ),
    );

    console.log(
      "[SplitInbox] Initialized default sections for user:",
      session.user.id,
    );

    return NextResponse.json({
      sections,
      initialized: true,
      message: "Default sections created",
    });
  } catch (error) {
    console.error("[SplitInbox] Initialize error:", error);
    return NextResponse.json(
      { error: "Failed to initialize sections" },
      { status: 500 },
    );
  }
}
