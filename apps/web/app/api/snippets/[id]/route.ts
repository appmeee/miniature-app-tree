import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { z } from "zod";

const updateSnippetSchema = z.object({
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
 * GET /api/snippets/[id]
 *
 * Get a single snippet by ID.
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
        OR: [{ userId: session.user.id }, { isTeam: true }],
      },
    });

    if (!snippet) {
      return NextResponse.json({ error: "Snippet not found" }, { status: 404 });
    }

    // Extract variables from content
    const variables = extractVariables(snippet.content);

    return NextResponse.json({
      snippet: {
        ...snippet,
        variables,
      },
    });
  } catch (error) {
    console.error("[Snippets] Get error:", error);
    return NextResponse.json(
      { error: "Failed to get snippet" },
      { status: 500 },
    );
  }
}

/**
 * PATCH /api/snippets/[id]
 *
 * Update a snippet.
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
    const result = updateSnippetSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid request", details: result.error.issues },
        { status: 400 },
      );
    }

    // Verify ownership
    const existing = await prisma.snippet.findFirst({
      where: {
        id,
        userId: session.user.id,
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Snippet not found or not owned by you" },
        { status: 404 },
      );
    }

    // Check for duplicate shortcut if changing it
    if (result.data.shortcut && result.data.shortcut !== existing.shortcut) {
      const duplicate = await prisma.snippet.findUnique({
        where: {
          userId_shortcut: {
            userId: session.user.id,
            shortcut: result.data.shortcut,
          },
        },
      });

      if (duplicate) {
        return NextResponse.json(
          { error: `Shortcut "${result.data.shortcut}" is already in use` },
          { status: 409 },
        );
      }
    }

    const snippet = await prisma.snippet.update({
      where: { id },
      data: result.data,
    });

    const variables = extractVariables(snippet.content);

    return NextResponse.json({
      snippet: {
        ...snippet,
        variables,
      },
    });
  } catch (error) {
    console.error("[Snippets] Update error:", error);
    return NextResponse.json(
      { error: "Failed to update snippet" },
      { status: 500 },
    );
  }
}

/**
 * DELETE /api/snippets/[id]
 *
 * Delete a snippet.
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

    // Verify ownership before deleting
    const snippet = await prisma.snippet.findFirst({
      where: {
        id,
        userId: session.user.id,
      },
    });

    if (!snippet) {
      return NextResponse.json(
        { error: "Snippet not found or not owned by you" },
        { status: 404 },
      );
    }

    await prisma.snippet.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[Snippets] Delete error:", error);
    return NextResponse.json(
      { error: "Failed to delete snippet" },
      { status: 500 },
    );
  }
}

/**
 * POST /api/snippets/[id]
 *
 * Track snippet usage (increment usage count).
 * Call this when a snippet is actually used to help with sorting by popularity.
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

    // Verify access (user owns it or it's a team snippet)
    const existing = await prisma.snippet.findFirst({
      where: {
        id,
        OR: [{ userId: session.user.id }, { isTeam: true }],
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Snippet not found" }, { status: 404 });
    }

    // Increment usage count
    const snippet = await prisma.snippet.update({
      where: { id },
      data: {
        usageCount: { increment: 1 },
      },
    });

    return NextResponse.json({
      success: true,
      usageCount: snippet.usageCount,
    });
  } catch (error) {
    console.error("[Snippets] Usage tracking error:", error);
    return NextResponse.json(
      { error: "Failed to track usage" },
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
  const variables = new Set(matches.map((m) => m.slice(2, -2)));
  return [...variables];
}
