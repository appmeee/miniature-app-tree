import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { GmailClient } from "@/lib/integrations/gmail/client";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ threadId: string }> },
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { threadId } = await params;

    const gmailClient = new GmailClient(session.user.id);
    const thread = await gmailClient.getThread(threadId, "full");

    const parseEmailHeader = (header: string) => {
      const match = header.match(/^(.+?)\s*<([^>]+)>$/);
      if (match) {
        return {
          name: match[1].trim().replace(/^["']|["']$/g, ""),
          email: match[2].trim(),
        };
      }
      if (header.includes("@")) {
        return { name: header.split("@")[0], email: header };
      }
      return { name: header, email: "" };
    };

    const messages = thread.messages.map((msg) => ({
      id: msg.id,
      from: parseEmailHeader(msg.from),
      to: msg.to
        ? msg.to
            .split(",")
            .map((e: string) => e.trim())
            .filter(Boolean)
        : undefined,
      cc: msg.cc
        ? msg.cc
            .split(",")
            .map((e: string) => e.trim())
            .filter(Boolean)
        : undefined,
      content: msg.body,
      htmlContent: msg.htmlBody || undefined,
      timestamp: msg.date,
      isRead: !msg.labels.includes("UNREAD"),
    }));

    return NextResponse.json({
      threadId,
      subject: thread.messages[0]?.subject || "No Subject",
      messageCount: messages.length,
      messages,
    });
  } catch (error) {
    console.error("Gmail thread messages error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to fetch thread messages",
      },
      { status: 500 },
    );
  }
}
