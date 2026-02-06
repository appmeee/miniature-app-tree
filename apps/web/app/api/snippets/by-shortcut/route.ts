import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";

/**
 * GET /api/snippets/by-shortcut?s=followup
 *
 * Look up a snippet by its shortcut.
 * Used for quick insertion (e.g., type ";followup" → expands to snippet).
 */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const shortcut = searchParams.get("s");

    if (!shortcut) {
      return NextResponse.json(
        { error: 'Shortcut parameter "s" is required' },
        { status: 400 },
      );
    }

    // Look up by shortcut - user's own snippets first, then team snippets
    const snippet = await prisma.snippet.findFirst({
      where: {
        shortcut,
        OR: [{ userId: session.user.id }, { isTeam: true }],
      },
      orderBy: {
        // Prefer user's own snippet over team snippets with same shortcut
        userId: "desc",
      },
    });

    if (!snippet) {
      return NextResponse.json({ error: "Snippet not found" }, { status: 404 });
    }

    // Extract variables from content (using {{variableName}} syntax)
    const matches = snippet.content.match(/\{\{([a-zA-Z_][a-zA-Z0-9_]*)\}\}/g);
    const variables = matches
      ? [...new Set(matches.map((m) => m.slice(2, -2)))]
      : [];

    return NextResponse.json({
      snippet: {
        id: snippet.id,
        name: snippet.name,
        content: snippet.content,
        shortcut: snippet.shortcut,
        category: snippet.category,
        isTeam: snippet.isTeam,
        variables,
      },
    });
  } catch (error) {
    console.error("[Snippets] Shortcut lookup error:", error);
    return NextResponse.json(
      { error: "Failed to look up snippet" },
      { status: 500 },
    );
  }
}
