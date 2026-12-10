import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { z } from "zod";

const expandSchema = z.object({
  variables: z.record(z.string(), z.string()),
});

/**
 * POST /api/snippets/[id]/expand
 *
 * Expand a snippet with variable values.
 *
 * Example:
 * Snippet content: "Hi {name}, Thanks for reaching out about {topic}."
 * Request: { variables: { name: "John", topic: "the proposal" } }
 * Response: { expanded: "Hi John, Thanks for reaching out about the proposal." }
 */
export async function POST(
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
    const result = expandSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid request", details: result.error.issues },
        { status: 400 },
      );
    }

    // Find snippet
    const snippet = await prisma.snippet.findFirst({
      where: {
        id,
        OR: [{ userId: session.user.id }, { isTeam: true }],
      },
    });

    if (!snippet) {
      return NextResponse.json({ error: "Snippet not found" }, { status: 404 });
    }

    // Expand variables in content
    let expanded = snippet.content;
    const providedVars = result.data.variables;
    const missingVars: string[] = [];

    // Find all variables in the content
    const matches = expanded.match(/\{([a-zA-Z_][a-zA-Z0-9_]*)\}/g);
    if (matches) {
      for (const match of matches) {
        const varName = match.slice(1, -1);
        if (providedVars[varName] !== undefined) {
          expanded = expanded.replace(match, providedVars[varName]);
        } else {
          missingVars.push(varName);
        }
      }
    }

    // Increment usage count
    await prisma.snippet.update({
      where: { id },
      data: { usageCount: { increment: 1 } },
    });

    return NextResponse.json({
      expanded,
      originalContent: snippet.content,
      missingVariables: missingVars.length > 0 ? missingVars : undefined,
      usageCount: snippet.usageCount + 1,
    });
  } catch (error) {
    console.error("[Snippets] Expand error:", error);
    return NextResponse.json(
      { error: "Failed to expand snippet" },
      { status: 500 },
    );
  }
}
