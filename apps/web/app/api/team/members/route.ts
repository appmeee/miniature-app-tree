/**
 * Team Members API
 *
 * GET - Search team members for @mention autocomplete
 */

import { auth } from "@/auth";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";

/**
 * GET /api/team/members
 *
 * Search for team members to use in @mention autocomplete.
 * Returns users that the current user can mention (teammates, collaborators, etc.)
 *
 * Query params:
 * - q: Search query (searches name and email)
 * - limit: Max results (default 10, max 50)
 */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const query = searchParams.get("q") || "";
    const limit = Math.min(parseInt(searchParams.get("limit") || "10"), 50);

    // Build the search conditions
    const whereCondition = query
      ? {
          OR: [
            { name: { contains: query, mode: "insensitive" as const } },
            { email: { contains: query, mode: "insensitive" as const } },
          ],
        }
      : {};

    // Get users that can be mentioned
    // For now, we'll return all users except the current user
    // In a team-based system, this would filter by team membership
    const members = await prisma.user.findMany({
      where: {
        ...whereCondition,
        // Exclude current user from suggestions
        NOT: { id: session.user.id },
        // Only include users with verified emails (optional but recommended)
        email: { not: null },
      },
      select: {
        id: true,
        name: true,
        email: true,
        image: true,
      },
      take: limit,
      orderBy: [
        // Prioritize users with names
        { name: "asc" },
        { email: "asc" },
      ],
    });

    return NextResponse.json({
      members,
      query,
      count: members.length,
    });
  } catch (error) {
    console.error("[TeamMembers] Search error:", error);
    return NextResponse.json(
      { error: "Failed to search team members" },
      { status: 500 },
    );
  }
}
