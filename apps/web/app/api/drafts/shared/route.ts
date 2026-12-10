/**
 * Shared Drafts API
 *
 * GET - Get all shared drafts (owned and shared with user)
 * POST - Create a new shared draft
 */

import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { getSharedDrafts, createSharedDraft } from "@/lib/email/shared-drafts";

// Schema for creating a new shared draft
const createDraftSchema = z.object({
  channelId: z.string().min(1),
  subject: z.string().max(500).optional(),
  body: z.string().min(1),
  to: z.array(z.string().email()).min(1),
  cc: z.array(z.string().email()).optional(),
  reviewers: z.array(z.string()).optional(),
});

/**
 * GET /api/drafts/shared
 * Get all shared drafts
 */
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const drafts = await getSharedDrafts(session.user.id);

    // Separate owned vs shared with me
    const owned = drafts.filter((d) => d.userId === session.user.id);
    const sharedWithMe = drafts.filter((d) => d.userId !== session.user.id);

    return NextResponse.json({
      drafts,
      owned,
      sharedWithMe,
      total: drafts.length,
    });
  } catch (error) {
    console.error("Failed to get shared drafts:", error);
    return NextResponse.json(
      { error: "Failed to get drafts" },
      { status: 500 },
    );
  }
}

/**
 * POST /api/drafts/shared
 * Create a new shared draft
 */
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const result = createDraftSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid request", details: z.formatError(result.error) },
        { status: 400 },
      );
    }

    // Verify channel belongs to the user
    const channel = await prisma.channel.findFirst({
      where: {
        id: result.data.channelId,
        userId: session.user.id,
      },
      select: { id: true },
    });

    if (!channel) {
      return NextResponse.json(
        { error: "Channel not found" },
        { status: 404 },
      );
    }

    const draft = await createSharedDraft(
      session.user.id,
      result.data.channelId,
      {
        subject: result.data.subject,
        body: result.data.body,
        to: result.data.to,
        cc: result.data.cc,
        reviewers: result.data.reviewers,
      },
    );

    return NextResponse.json({
      draft,
      message: "Draft created successfully",
    });
  } catch (error) {
    console.error("Failed to create shared draft:", error);
    return NextResponse.json(
      { error: "Failed to create draft" },
      { status: 500 },
    );
  }
}
