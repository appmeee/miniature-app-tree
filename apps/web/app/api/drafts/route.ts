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

// Schema for creating a draft
const createDraftSchema = z.object({
  to: commaSeparatedEmails,
  subject: z.string().min(1),
  body: z.string().min(1),
  cc: optionalCommaSeparatedEmails,
  bcc: optionalCommaSeparatedEmails,
  htmlBody: z.string().optional(),
});

// GET /api/drafts - List all drafts with full details
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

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

    // Parse query params
    const { searchParams } = new URL(request.url);
    const maxResults = Math.min(
      parseInt(searchParams.get("limit") || "20", 10),
      100,
    );

    const client = new GmailClient(session.user.id);
    const draftList = await client.listDrafts(maxResults);

    // Fetch full details for each draft
    const drafts = await Promise.all(
      draftList.map(async (draft) => {
        try {
          const fullDraft = await client.getDraft(draft.id);
          const msg = fullDraft.message;
          return {
            id: fullDraft.id,
            to: msg.to || "",
            cc: msg.cc,
            subject: msg.subject || "",
            body: msg.body || "",
            createdAt: msg.date.toISOString(),
            updatedAt: msg.date.toISOString(),
          };
        } catch {
          // Skip drafts that fail to load
          return null;
        }
      }),
    );

    // Filter out nulls from failed fetches
    const validDrafts = drafts.filter(
      (d): d is NonNullable<typeof d> => d !== null,
    );

    return NextResponse.json({ drafts: validDrafts });
  } catch (error) {
    console.error("Drafts list error:", error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to list drafts",
      },
      { status: 500 },
    );
  }
}

// POST /api/drafts - Create a new draft
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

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
    const parsed = createDraftSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request", details: parsed.error.errors },
        { status: 400 },
      );
    }

    const client = new GmailClient(session.user.id);
    const draftId = await client.createDraft(
      parsed.data.to,
      parsed.data.subject,
      parsed.data.body,
      {
        cc: parsed.data.cc,
        bcc: parsed.data.bcc,
        htmlBody: parsed.data.htmlBody,
      },
    );

    return NextResponse.json({ success: true, draftId });
  } catch (error) {
    console.error("Draft create error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to create draft",
      },
      { status: 500 },
    );
  }
}
