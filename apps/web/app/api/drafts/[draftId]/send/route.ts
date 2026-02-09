import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { GmailClient } from "@/lib/integrations/gmail/client";
import { ChannelType } from "@prisma/client";
import { rateLimiters, rateLimitResponse } from "@/lib/security/rate-limit";

type RouteContext = {
  params: Promise<{ draftId: string }>;
};

// POST /api/drafts/[draftId]/send - Send a draft
export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rateLimit = await rateLimiters.apiWrite.check(session.user.id);
    if (!rateLimit.allowed) {
      return rateLimitResponse(rateLimit.resetAt);
    }

    const { draftId } = await context.params;

    // Check for Gmail channel
    const channel = await prisma.channel.findFirst({
      where: {
        userId: session.user.id,
        type: ChannelType.GMAIL,
        isActive: true,
      },
    });

    if (!channel) {
      return NextResponse.json(
        { error: "Gmail not connected" },
        { status: 400 },
      );
    }

    const client = new GmailClient(session.user.id);
    const messageId = await client.sendDraft(draftId);

    return NextResponse.json({ success: true, messageId });
  } catch (error) {
    console.error("Draft send error:", error);
    return NextResponse.json(
      {
        error: "Failed to send draft",
      },
      { status: 500 },
    );
  }
}
