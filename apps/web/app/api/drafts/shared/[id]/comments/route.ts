/**
 * Draft Comments API
 *
 * POST - Add a comment to a draft
 */

import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { addDraftComment, getSharedDraft } from "@/lib/email/shared-drafts";
import { sendMentionNotifications } from "@/lib/notifications/mention-notification";

// Schema for adding a comment
const addCommentSchema = z.object({
  content: z.string().min(1).max(2000),
  lineNumber: z.number().optional(),
});

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * POST /api/drafts/shared/[id]/comments
 * Add a comment to a draft
 */
export async function POST(request: Request, context: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    const body = await request.json();
    const result = addCommentSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid request", details: z.formatError(result.error) },
        { status: 400 },
      );
    }

    const comment = await addDraftComment(
      session.user.id,
      id,
      result.data.content,
      result.data.lineNumber,
    );

    if (!comment) {
      return NextResponse.json(
        { error: "Draft not found or no access" },
        { status: 404 },
      );
    }

    // Send mention notifications (non-blocking)
    const baseUrl = process.env.NEXTAUTH_URL || "https://www.appmeee.com";
    const draftLink = `${baseUrl}/drafts/${id}`;

    // Get draft info for the notification title
    const draft = await getSharedDraft(session.user.id, id);
    const draftTitle = draft?.subject || "Draft Email";

    // Fire and forget - don't block the response
    sendMentionNotifications(
      result.data.content,
      session.user.id,
      draftTitle,
      draftLink,
    )
      .then((notifiedIds) => {
        if (notifiedIds.length > 0) {
          console.log(
            "[DraftComments] Mention notifications sent to:",
            notifiedIds,
          );
        }
      })
      .catch((error) => {
        console.error(
          "[DraftComments] Failed to send mention notifications:",
          error,
        );
      });

    return NextResponse.json({
      comment,
      message: "Comment added successfully",
    });
  } catch (error) {
    console.error("Failed to add comment:", error);
    return NextResponse.json(
      { error: "Failed to add comment" },
      { status: 500 },
    );
  }
}
