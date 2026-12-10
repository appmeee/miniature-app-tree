/**
 * Share Draft API
 *
 * POST - Share draft with reviewers
 * DELETE - Remove a reviewer
 */

import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  shareDraftWithReviewers,
  removeReviewer,
} from "@/lib/email/shared-drafts";

// Schema for sharing a draft
const shareSchema = z.object({
  reviewerIds: z.array(z.string()).min(1),
});

// Schema for removing a reviewer
const removeSchema = z.object({
  reviewerId: z.string(),
});

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * POST /api/drafts/shared/[id]/share
 * Share draft with reviewers
 */
export async function POST(request: Request, context: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    const body = await request.json();
    const result = shareSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid request", details: z.formatError(result.error) },
        { status: 400 },
      );
    }

    const draft = await shareDraftWithReviewers(
      session.user.id,
      id,
      result.data.reviewerIds,
    );

    if (!draft) {
      return NextResponse.json(
        { error: "Draft not found or not authorized" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      draft,
      message: `Shared with ${result.data.reviewerIds.length} reviewer(s)`,
      reviewers: draft.reviewers,
    });
  } catch (error) {
    console.error("Failed to share draft:", error);
    return NextResponse.json(
      { error: "Failed to share draft" },
      { status: 500 },
    );
  }
}

/**
 * DELETE /api/drafts/shared/[id]/share
 * Remove a reviewer from a draft
 */
export async function DELETE(request: Request, context: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    const body = await request.json();
    const result = removeSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid request", details: z.formatError(result.error) },
        { status: 400 },
      );
    }

    const draft = await removeReviewer(
      session.user.id,
      id,
      result.data.reviewerId,
    );

    if (!draft) {
      return NextResponse.json(
        { error: "Draft not found or not authorized" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      draft,
      message: "Reviewer removed",
      reviewers: draft.reviewers,
    });
  } catch (error) {
    console.error("Failed to remove reviewer:", error);
    return NextResponse.json(
      { error: "Failed to remove reviewer" },
      { status: 500 },
    );
  }
}
