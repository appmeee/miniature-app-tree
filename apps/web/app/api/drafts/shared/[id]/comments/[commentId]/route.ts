/**
 * Individual Comment API
 *
 * DELETE - Delete a comment
 */

import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { deleteDraftComment } from "@/lib/email/shared-drafts";

interface RouteContext {
  params: Promise<{ id: string; commentId: string }>;
}

/**
 * DELETE /api/drafts/shared/[id]/comments/[commentId]
 * Delete a comment
 */
export async function DELETE(request: Request, context: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { commentId } = await context.params;

  try {
    const deleted = await deleteDraftComment(session.user.id, commentId);

    if (!deleted) {
      return NextResponse.json(
        { error: "Comment not found or no permission to delete" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      message: "Comment deleted successfully",
    });
  } catch (error) {
    console.error("Failed to delete comment:", error);
    return NextResponse.json(
      { error: "Failed to delete comment" },
      { status: 500 },
    );
  }
}
