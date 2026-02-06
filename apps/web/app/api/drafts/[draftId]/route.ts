import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { GmailClient } from "@/lib/integrations/gmail/client";
import { ChannelType } from "@prisma/client";
import { z } from "zod";

// Validates comma-separated email addresses
const commaSeparatedEmails = z.string().refine(
  (val) => {
    if (!val.trim()) return false;
    const emails = val
      .split(",")
      .map((e) => e.trim())
      .filter(Boolean);
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emails.length > 0 && emails.every((email) => emailRegex.test(email));
  },
  { message: "Invalid email address(es)" },
);

// Optional comma-separated emails (empty string or valid emails)
const optionalCommaSeparatedEmails = z
  .string()
  .refine(
    (val) => {
      if (!val || !val.trim()) return true;
      const emails = val
        .split(",")
        .map((e) => e.trim())
        .filter(Boolean);
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      return emails.every((email) => emailRegex.test(email));
    },
    { message: "Invalid email address(es)" },
  )
  .optional();

// Schema for updating a draft
const updateDraftSchema = z.object({
  to: commaSeparatedEmails,
  subject: z.string().min(1),
  body: z.string().min(1),
  cc: optionalCommaSeparatedEmails,
  bcc: optionalCommaSeparatedEmails,
  htmlBody: z.string().optional(),
});

type RouteContext = {
  params: Promise<{ draftId: string }>;
};

// GET /api/drafts/[draftId] - Get a specific draft
export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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
    const draft = await client.getDraft(draftId);

    return NextResponse.json({ draft });
  } catch (error) {
    console.error("Draft get error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to get draft" },
      { status: 500 },
    );
  }
}

// PATCH /api/drafts/[draftId] - Update a draft
export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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

    const body = await request.json();
    const parsed = updateDraftSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request", details: parsed.error.errors },
        { status: 400 },
      );
    }

    const client = new GmailClient(session.user.id);
    const updatedDraftId = await client.updateDraft(
      draftId,
      parsed.data.to,
      parsed.data.subject,
      parsed.data.body,
      {
        cc: parsed.data.cc,
        bcc: parsed.data.bcc,
        htmlBody: parsed.data.htmlBody,
      },
    );

    return NextResponse.json({ success: true, draftId: updatedDraftId });
  } catch (error) {
    console.error("Draft update error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to update draft",
      },
      { status: 500 },
    );
  }
}

// DELETE /api/drafts/[draftId] - Delete a draft
export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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
    await client.deleteDraft(draftId);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Draft delete error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to delete draft",
      },
      { status: 500 },
    );
  }
}
