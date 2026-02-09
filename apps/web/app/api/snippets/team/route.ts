import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { z } from "zod";
import { checkRateLimit } from "@/lib/security/rate-limit";

const createTeamSnippetSchema = z.object({
  name: z.string().min(1).max(100),
  content: z.string().min(1).max(10000),
  shortcut: z
    .string()
    .max(20)
    .regex(/^[a-z0-9_-]+$/i, "Shortcut must be alphanumeric with _ or -")
    .optional()
    .nullable(),
  category: z.string().max(50).optional().nullable(),
  teamId: z.string().optional().nullable(),
});

/**
 * Extract variable names from snippet content.
 */
function extractVariables(content: string): string[] {
  const matches = content.match(/\{([a-zA-Z_][a-zA-Z0-9_]*)\}/g);
  if (!matches) return [];
  const variables = new Set(matches.map((m) => m.slice(1, -1)));
  return [...variables];
}

/**
 * POST /api/snippets/team
 *
 * Create a new team snippet.
 * Team snippets are visible to all team members and tracked for analytics.
 */
export async function POST(request: NextRequest) {
  // Rate limiting
  const rateLimitResponse = await checkRateLimit(request);
  if (rateLimitResponse) return rateLimitResponse;

  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const result = createTeamSnippetSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid request", details: result.error.errors },
        { status: 400 },
      );
    }

    const { name, content, shortcut, category, teamId } = result.data;

    // Check for duplicate shortcut in team snippets
    if (shortcut) {
      const existing = await prisma.snippet.findFirst({
        where: {
          isTeam: true,
          shortcut,
          ...(teamId ? { teamId } : {}),
        },
      });

      if (existing) {
        return NextResponse.json(
          { error: `Team shortcut "${shortcut}" is already in use` },
          { status: 409 },
        );
      }
    }

    const variables = extractVariables(content);

    const snippet = await prisma.snippet.create({
      data: {
        userId: session.user.id, // Creator
        name,
        content,
        shortcut: shortcut || null,
        category: category || null,
        isTeam: true,
        teamId: teamId || null,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            image: true,
          },
        },
      },
    });

    console.log("[TeamSnippets] Created:", {
      id: snippet.id,
      name: snippet.name,
      createdBy: session.user.id,
    });

    return NextResponse.json({
      snippet: {
        ...snippet,
        variables,
        createdBy: snippet.user,
      },
    });
  } catch (error) {
    console.error("[TeamSnippets] Create error:", error);
    return NextResponse.json(
      { error: "Failed to create team snippet" },
      { status: 500 },
    );
  }
}

/**
 * GET /api/snippets/team
 *
 * List team snippets.
 * Returns all team snippets, optionally filtered by teamId or category.
 *
 * Query params:
 * - teamId: Filter by specific team
 * - category: Filter by category
 * - search: Search in name and content
 * - sortBy: 'usage' | 'recent' | 'name' (default: usage)
 */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const teamId = searchParams.get("teamId");
    const category = searchParams.get("category");
    const search = searchParams.get("search");
    const sortBy = searchParams.get("sortBy") || "usage";

    // Build where clause
    // SECURITY: Team snippets require membership validation
    // When Team model is added, verify user belongs to the team
    // For now, only return snippets the user created OR snippets with no teamId (global team)
    const where: Record<string, unknown> = {
      isTeam: true,
    };

    if (teamId) {
      // Verify user has access to this team's snippets
      // TODO: Replace with proper Team membership check when Team model is added
      const userHasTeamAccess = await prisma.snippet.findFirst({
        where: {
          teamId,
          userId: session.user.id,
          isTeam: true,
        },
      });

      if (!userHasTeamAccess) {
        return NextResponse.json(
          { error: "You do not have access to this team's snippets" },
          { status: 403 },
        );
      }
      where.teamId = teamId;
    } else {
      // Without teamId filter, only show user's team snippets or global team snippets
      where.OR = [
        { userId: session.user.id },
        { teamId: null }, // Global team snippets
      ];
    }

    if (category) {
      where.category = category;
    }

    if (search) {
      const accessFilter = where.OR;
      where.AND = [
        ...(accessFilter ? [{ OR: accessFilter }] : []),
        {
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { content: { contains: search, mode: "insensitive" } },
            { shortcut: { contains: search, mode: "insensitive" } },
          ],
        },
      ];
      delete where.OR;
    }

    // Sort order
    type OrderBy = { usageCount?: "desc"; updatedAt?: "desc"; name?: "asc" };
    let orderBy: OrderBy[];
    switch (sortBy) {
      case "recent":
        orderBy = [{ updatedAt: "desc" }];
        break;
      case "name":
        orderBy = [{ name: "asc" }];
        break;
      case "usage":
      default:
        orderBy = [{ usageCount: "desc" }, { updatedAt: "desc" }];
    }

    const snippets = await prisma.snippet.findMany({
      where,
      orderBy,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            image: true,
          },
        },
      },
    });

    // Extract variables and format
    const snippetsWithMeta = snippets.map((snippet) => ({
      id: snippet.id,
      name: snippet.name,
      content: snippet.content,
      shortcut: snippet.shortcut,
      category: snippet.category,
      teamId: snippet.teamId,
      usageCount: snippet.usageCount,
      variables: extractVariables(snippet.content),
      createdBy: snippet.user,
      createdAt: snippet.createdAt.toISOString(),
      updatedAt: snippet.updatedAt.toISOString(),
    }));

    // Get category counts
    const categories = await prisma.snippet.groupBy({
      by: ["category"],
      where: { isTeam: true, category: { not: null } },
      _count: true,
    });

    const categoryStats = categories
      .filter((c) => c.category)
      .map((c) => ({
        name: c.category!,
        count: c._count,
      }));

    // Get total usage
    const totalUsage = snippets.reduce((sum, s) => sum + s.usageCount, 0);

    return NextResponse.json({
      snippets: snippetsWithMeta,
      categories: categoryStats,
      stats: {
        total: snippets.length,
        totalUsage,
      },
    });
  } catch (error) {
    console.error("[TeamSnippets] List error:", error);
    return NextResponse.json(
      { error: "Failed to list team snippets" },
      { status: 500 },
    );
  }
}
