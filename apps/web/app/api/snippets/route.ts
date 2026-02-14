import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { z } from "zod";
import { getUserPlanId } from "@/lib/billing/subscription";
import { getPlan } from "@/lib/billing/plans";

const createSnippetSchema = z.object({
  name: z.string().min(1).max(100),
  content: z.string().min(1).max(10000),
  shortcut: z
    .string()
    .max(20)
    .regex(/^[a-z0-9_-]+$/i, "Shortcut must be alphanumeric with _ or -")
    .optional()
    .nullable(),
  category: z.string().max(50).optional().nullable(),
  isTeam: z.boolean().default(false),
  teamId: z.string().optional().nullable(),
});

/**
 * POST /api/snippets
 *
 * Create a new snippet (text template with optional variables).
 *
 * Variables use {{variableName}} syntax:
 * "Hi {{name}}, Thanks for your message about {{topic}}..."
 *
 * Tier limits:
 * - Free: 3 snippets
 * - Pro: 20 snippets
 * - Business: 100 snippets
 * - Enterprise: unlimited
 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const result = createSnippetSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid request", details: result.error.errors },
        { status: 400 },
      );
    }

    const { name, content, shortcut, category, isTeam, teamId } = result.data;

    // Check tier limit (skip for team snippets)
    if (!isTeam) {
      const planId = await getUserPlanId(session.user.id);
      const plan = getPlan(planId);
      const snippetLimit = plan.limits.desktop.messageTemplates;

      if (snippetLimit !== -1) {
        const currentCount = await prisma.snippet.count({
          where: { userId: session.user.id, isTeam: false },
        });

        if (currentCount >= snippetLimit) {
          return NextResponse.json(
            {
              error: "Snippet limit reached",
              code: "LIMIT_REACHED",
              limit: snippetLimit,
              current: currentCount,
              planId,
            },
            { status: 403 },
          );
        }
      }
    }

    // Check for duplicate shortcut
    if (shortcut) {
      const existing = await prisma.snippet.findUnique({
        where: {
          userId_shortcut: {
            userId: session.user.id,
            shortcut,
          },
        },
      });

      if (existing) {
        return NextResponse.json(
          { error: `Shortcut "${shortcut}" is already in use` },
          { status: 409 },
        );
      }
    }

    // Extract variable names from content
    const variables = extractVariables(content);

    const snippet = await prisma.snippet.create({
      data: {
        userId: session.user.id,
        name,
        content,
        shortcut: shortcut || null,
        category: category || null,
        isTeam,
        teamId: isTeam ? teamId : null,
      },
    });

    return NextResponse.json({
      snippet: {
        ...snippet,
        variables,
      },
    });
  } catch (error) {
    console.error("[Snippets] Create error:", error);
    return NextResponse.json(
      { error: "Failed to create snippet" },
      { status: 500 },
    );
  }
}

/**
 * GET /api/snippets
 *
 * List all snippets for the current user.
 * Query params:
 * - category: Filter by category
 * - search: Search in name and content
 * - includeTeam: Include team snippets (default: true)
 */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Seed missing default snippets on first access (lazy migration)
    await addMissingDefaultSnippets(session.user.id);

    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category");
    const search = searchParams.get("search");
    const includeTeam = searchParams.get("includeTeam") !== "false";

    // Build ownership filter
    const ownershipFilter = includeTeam
      ? { OR: [{ userId: session.user.id }, { isTeam: true }] }
      : { userId: session.user.id };

    // Build search filter
    const searchFilter = search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" as const } },
            { content: { contains: search, mode: "insensitive" as const } },
            { shortcut: { contains: search, mode: "insensitive" as const } },
          ],
        }
      : {};

    const snippets = await prisma.snippet.findMany({
      where: {
        ...ownershipFilter,
        ...searchFilter,
        ...(category && { category }),
      },
      orderBy: [{ usageCount: "desc" }, { updatedAt: "desc" }],
    });

    // Extract variables for each snippet
    const snippetsWithVars = snippets.map((snippet) => ({
      ...snippet,
      variables: extractVariables(snippet.content),
    }));

    // Group by category for UI
    const categories = [
      ...new Set(snippets.map((s) => s.category).filter(Boolean)),
    ];

    // Get user's snippet limit
    const planId = await getUserPlanId(session.user.id);
    const plan = getPlan(planId);
    const snippetLimit = plan.limits.desktop.messageTemplates;
    const userSnippetCount = await prisma.snippet.count({
      where: { userId: session.user.id, isTeam: false },
    });

    return NextResponse.json({
      snippets: snippetsWithVars,
      categories,
      total: snippets.length,
      limit: snippetLimit,
      count: userSnippetCount,
      canCreate: snippetLimit === -1 || userSnippetCount < snippetLimit,
    });
  } catch (error) {
    console.error("[Snippets] List error:", error);
    return NextResponse.json(
      { error: "Failed to list snippets" },
      { status: 500 },
    );
  }
}

/**
 * Extract variable names from snippet content.
 * Variables use {{variableName}} syntax (double braces).
 */
function extractVariables(content: string): string[] {
  const matches = content.match(/\{\{([a-zA-Z_][a-zA-Z0-9_]*)\}\}/g);
  if (!matches) return [];

  // Extract unique variable names
  const variables = new Set(matches.map((m) => m.slice(2, -2)));
  return [...variables];
}

const DEFAULT_SNIPPETS = [
  {
    name: "Quick Follow-up",
    content:
      "Hi {{firstName}}, just following up on our earlier conversation. Let me know if you have any questions!",
    shortcut: "followup",
    category: "follow-up",
  },
  {
    name: "Thank You",
    content:
      "Thanks for getting back to me, {{firstName}}! I appreciate the quick response.",
    shortcut: "thanks",
    category: "general",
  },
  {
    name: "Running Late",
    content:
      "Hi {{firstName}}, I'm running about {{minutes}} minutes late. Will be there shortly — sorry for the delay!",
    shortcut: "late",
    category: "general",
  },
  {
    name: "Meeting Confirmation",
    content:
      "Confirming our meeting on {{date}} at {{time}}. Looking forward to it!",
    shortcut: "confirm",
    category: "scheduling",
  },
  {
    name: "Intro Connection",
    content:
      "Hi {{firstName}}, I'd like to introduce you to {{contactName}}. I think you two would have a lot to talk about regarding {{topic}}. I'll let you take it from here!",
    shortcut: "intro",
    category: "introduction",
  },
  {
    name: "Out of Office",
    content:
      "Thanks for your message! I'm currently out of the office and will be back on {{returnDate}}. I'll get back to you then.",
    shortcut: "ooo",
    category: "general",
  },
  {
    name: "Schedule Request",
    content:
      "Hi {{firstName}}, would you be available for a quick call this week? I'm free {{availability}}. Let me know what works!",
    shortcut: "schedule",
    category: "scheduling",
  },
  {
    name: "Quick Check-in",
    content:
      "Hey {{firstName}}, just checking in — how's everything going on your end?",
    shortcut: "checkin",
    category: "follow-up",
  },
];

/**
 * Seed missing default snippets for a user. Checks by name to avoid duplicates.
 */
async function addMissingDefaultSnippets(userId: string): Promise<number> {
  const existing = await prisma.snippet.findMany({
    where: { userId },
    select: { name: true },
  });

  const existingNames = new Set(existing.map((s) => s.name));
  const missing = DEFAULT_SNIPPETS.filter((s) => !existingNames.has(s.name));

  if (missing.length === 0) return 0;

  await prisma.snippet.createMany({
    data: missing.map((s) => ({ ...s, userId, isTeam: false })),
  });

  return missing.length;
}
