import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { z } from "zod";
import { randomBytes } from "crypto";

const shareSchema = z.object({
  allowComments: z.boolean().default(true),
  allowEdits: z.boolean().default(false),
  expiresIn: z.enum(["1h", "24h", "7d", "30d", "never"]).default("never"),
  teamId: z.string().optional(),
});

/**
 * Generate a secure, URL-safe share code
 * Uses 16 bytes (128 bits) of entropy for strong security
 */
function generateShareUrl(): string {
  return randomBytes(16).toString("base64url");
}

/**
 * Calculate expiration date from duration string
 */
function calculateExpiry(expiresIn: string): Date | null {
  const now = Date.now();
  switch (expiresIn) {
    case "1h":
      return new Date(now + 60 * 60 * 1000);
    case "24h":
      return new Date(now + 24 * 60 * 60 * 1000);
    case "7d":
      return new Date(now + 7 * 24 * 60 * 60 * 1000);
    case "30d":
      return new Date(now + 30 * 24 * 60 * 60 * 1000);
    default:
      return null;
  }
}

/**
 * POST /api/conversations/[id]/share
 *
 * Share a conversation with team members.
 * Returns a shareable URL that team members can use to view and comment.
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
    const result = shareSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid request", details: result.error.errors },
        { status: 400 },
      );
    }

    // Verify conversation ownership
    const conversation = await prisma.conversation.findFirst({
      where: {
        id,
        userId: session.user.id,
      },
      select: {
        id: true,
        title: true,
      },
    });

    if (!conversation) {
      return NextResponse.json(
        { error: "Conversation not found" },
        { status: 404 },
      );
    }

    // Check if already shared
    const existing = await prisma.sharedConversation.findFirst({
      where: {
        conversationId: id,
        sharedById: session.user.id,
      },
    });

    if (existing) {
      // Return existing share
      return NextResponse.json({
        id: existing.id,
        shareUrl: existing.shareUrl,
        fullUrl: `${getBaseUrl()}/shared/${existing.shareUrl}`,
        allowComments: existing.allowComments,
        allowEdits: existing.allowEdits,
        expiresAt: existing.expiresAt?.toISOString() || null,
        createdAt: existing.createdAt.toISOString(),
        isExisting: true,
      });
    }

    const { allowComments, allowEdits, expiresIn, teamId } = result.data;

    // Create share
    const shareUrl = generateShareUrl();
    const share = await prisma.sharedConversation.create({
      data: {
        conversationId: id,
        sharedById: session.user.id,
        shareUrl,
        allowComments,
        allowEdits,
        expiresAt: calculateExpiry(expiresIn),
        teamId,
      },
    });

    console.log("[SharedConversation] Created share:", {
      conversationId: id,
      shareUrl,
      sharedBy: session.user.id,
    });

    return NextResponse.json({
      id: share.id,
      shareUrl: share.shareUrl,
      fullUrl: `${getBaseUrl()}/shared/${share.shareUrl}`,
      allowComments: share.allowComments,
      allowEdits: share.allowEdits,
      expiresAt: share.expiresAt?.toISOString() || null,
      createdAt: share.createdAt.toISOString(),
      isExisting: false,
    });
  } catch (error) {
    console.error("[SharedConversation] Share error:", error);
    return NextResponse.json(
      { error: "Failed to share conversation" },
      { status: 500 },
    );
  }
}

/**
 * GET /api/conversations/[id]/share
 *
 * Get share status for a conversation.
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

    // Verify ownership
    const conversation = await prisma.conversation.findFirst({
      where: {
        id,
        userId: session.user.id,
      },
    });

    if (!conversation) {
      return NextResponse.json(
        { error: "Conversation not found" },
        { status: 404 },
      );
    }

    // Get share info
    const share = await prisma.sharedConversation.findFirst({
      where: {
        conversationId: id,
        sharedById: session.user.id,
      },
      include: {
        _count: {
          select: { comments: true },
        },
      },
    });

    if (!share) {
      return NextResponse.json({
        isShared: false,
      });
    }

    // Check if expired
    const isExpired = share.expiresAt && share.expiresAt < new Date();

    return NextResponse.json({
      isShared: true,
      shareUrl: share.shareUrl,
      fullUrl: `${getBaseUrl()}/shared/${share.shareUrl}`,
      allowComments: share.allowComments,
      allowEdits: share.allowEdits,
      expiresAt: share.expiresAt?.toISOString() || null,
      isExpired,
      commentCount: share._count.comments,
      createdAt: share.createdAt.toISOString(),
    });
  } catch (error) {
    console.error("[SharedConversation] Get share status error:", error);
    return NextResponse.json(
      { error: "Failed to get share status" },
      { status: 500 },
    );
  }
}

/**
 * DELETE /api/conversations/[id]/share
 *
 * Revoke sharing for a conversation.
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

    // Verify ownership
    const conversation = await prisma.conversation.findFirst({
      where: {
        id,
        userId: session.user.id,
      },
    });

    if (!conversation) {
      return NextResponse.json(
        { error: "Conversation not found" },
        { status: 404 },
      );
    }

    // Delete share (cascade deletes comments)
    const result = await prisma.sharedConversation.deleteMany({
      where: {
        conversationId: id,
        sharedById: session.user.id,
      },
    });

    if (result.count === 0) {
      return NextResponse.json({
        success: true,
        message: "Conversation was not shared",
      });
    }

    console.log("[SharedConversation] Revoked share:", {
      conversationId: id,
    });

    return NextResponse.json({
      success: true,
      message: "Share revoked",
    });
  } catch (error) {
    console.error("[SharedConversation] Revoke error:", error);
    return NextResponse.json(
      { error: "Failed to revoke share" },
      { status: 500 },
    );
  }
}

function getBaseUrl(): string {
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  return process.env.NEXTAUTH_URL || "http://localhost:3000";
}
