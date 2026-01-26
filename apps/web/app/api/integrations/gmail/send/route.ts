import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { GmailClient } from '@/lib/integrations/gmail/client';
import { z } from 'zod';

// Schema for new email
const sendEmailSchema = z.object({
  to: z.string().email(),
  cc: z.string().email().optional(),
  bcc: z.string().email().optional(),
  subject: z.string().min(1),
  body: z.string().min(1),
  htmlBody: z.string().optional(),
});

// Schema for reply to thread
const replyToThreadSchema = z.object({
  threadId: z.string().min(1),
  body: z.string().min(1),
});

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const gmailClient = new GmailClient(session.user.id);

    // Check if this is a reply or new email
    if (body.threadId) {
      // Reply to existing thread
      const parsed = replyToThreadSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: 'Invalid request', details: parsed.error.errors },
          { status: 400 }
        );
      }

      const messageId = await gmailClient.replyToThread(
        parsed.data.threadId,
        parsed.data.body
      );

      return NextResponse.json({
        success: true,
        messageId,
        type: 'reply',
      });
    } else {
      // Send new email
      const parsed = sendEmailSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: 'Invalid request', details: parsed.error.errors },
          { status: 400 }
        );
      }

      const messageId = await gmailClient.sendMessage(
        parsed.data.to,
        parsed.data.subject,
        parsed.data.body,
        { cc: parsed.data.cc, bcc: parsed.data.bcc, htmlBody: parsed.data.htmlBody }
      );

      return NextResponse.json({
        success: true,
        messageId,
        type: 'new',
      });
    }
  } catch (error) {
    console.error('Gmail send error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to send email' },
      { status: 500 }
    );
  }
}
