import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { z } from "zod";

const updateTeamSnippetSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  content: z.string().min(1).max(10000).optional(),
  shortcut: z
    .string()
    .max(20)
    .regex(/^[a-z0-9_-]+$/i, "Shortcut must be alphanumeric with _ or -")
    .optional()
    .nullable(),
  category: z.string().max(50).optional().nullable(),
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
 * GET /api/snippets/team/[id]
 *
 * Get a specific team snippet.
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    const snippet = await prisma.snippet.findFirst({
      where: {
        id,
        isTeam: true,
        userId: session.user.id,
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

    if (!snippet) {
      return NextResponse.json(
        { error: "Team snippet not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      snippet: {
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
      },
    });
  } catch (error) {
    console.error("[TeamSnippets] Get error:", error);
    return NextResponse.json(
      { error: "Failed to get team snippet" },
      { status: 500 },
    );
  }
}

/**
 * PATCH /api/snippets/team/[id]
 *
 * Update a team snippet.
 * Only the creator or team admins can update.
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const result = updateTeamSnippetSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid request", details: result.error.errors },
        { status: 400 },
      );
    }

    // Find the snippet - scoped to user
    const existing = await prisma.snippet.findFirst({
      where: {
        id,
        isTeam: true,
        userId: session.user.id,
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Team snippet not found" },
        { status: 404 },
      );
    }

    const { shortcut } = result.data;

    // Check for duplicate shortcut
    if (shortcut && shortcut !== existing.shortcut) {
      const duplicate = await prisma.snippet.findFirst({
        where: {
          isTeam: true,
          shortcut,
          teamId: existing.teamId,
          id: { not: id },
        },
      });

      if (duplicate) {
        return NextResponse.json(
          { error: `Team shortcut "${shortcut}" is already in use` },
          { status: 409 },
        );
      }
    }

    const snippet = await prisma.snippet.update({
      where: { id },
      data: result.data,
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

    console.log("[TeamSnippets] Updated:", {
      id: snippet.id,
      updatedBy: session.user.id,
    });

    return NextResponse.json({
      snippet: {
        id: snippet.id,
        name: snippet.name,
        content: snippet.content,
        shortcut: snippet.shortcut,
        category: snippet.category,
        teamId: snippet.teamId,
        usageCount: snippet.usageCount,
        variables: extractVariables(snippet.content),
        createdBy: snippet.user,
        updatedAt: snippet.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    console.error("[TeamSnippets] Update error:", error);
    return NextResponse.json(
      { error: "Failed to update team snippet" },
      { status: 500 },
    );
  }
}

/**
 * DELETE /api/snippets/team/[id]
 *
 * Delete a team snippet.
 * Only the creator or team admins can delete.
 */
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    // Find the snippet - scoped to user (creator can delete)
    const existing = await prisma.snippet.findFirst({
      where: {
        id,
        isTeam: true,
        userId: session.user.id,
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Team snippet not found" },
        { status: 404 },
      );
    }

    await prisma.snippet.delete({
      where: { id },
    });

    console.log("[TeamSnippets] Deleted:", {
      id,
      deletedBy: session.user.id,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[TeamSnippets] Delete error:", error);
    return NextResponse.json(
      { error: "Failed to delete team snippet" },
      { status: 500 },
    );
  }
}

/**
 * POST /api/snippets/team/[id]
 *
 * Track usage of a team snippet.
 * Call this when a user inserts a team snippet.
 */
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    // Verify the snippet exists and is a team snippet the user has access to
    const existing = await prisma.snippet.findFirst({
      where: {
        id,
        isTeam: true,
        userId: session.user.id,
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Team snippet not found" },
        { status: 404 },
      );
    }

    // Increment usage count
    const snippet = await prisma.snippet.update({
      where: { id },
      data: {
        usageCount: { increment: 1 },
      },
    });

    return NextResponse.json({
      usageCount: snippet.usageCount,
    });
  } catch (error) {
    console.error("[TeamSnippets] Track usage error:", error);
    return NextResponse.json(
      { error: "Failed to track usage" },
      { status: 500 },
    );
  }
}
