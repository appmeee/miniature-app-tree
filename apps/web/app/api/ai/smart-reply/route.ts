import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { SmartReplyService } from '@/lib/ai/smart-reply';
import { z } from 'zod';

const generateReplySchema = z.object({
  messageId: z.string(),
  options: z.object({
    tone: z.enum(['professional', 'friendly', 'casual', 'formal']).optional(),
    length: z.enum(['short', 'medium', 'long']).optional(),
    includeContext: z.boolean().optional(),
    language: z.string().optional(),
  }).optional(),
});

const feedbackSchema = z.object({
  replyId: z.string(),
  feedback: z.enum(['helpful', 'not_helpful']),
  improvedVersion: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();

    // Handle feedback
    if ('feedback' in body) {
      const { replyId, feedback, improvedVersion } = feedbackSchema.parse(body);

      const smartReplyService = new SmartReplyService();
      await smartReplyService.trainFromFeedback(
        replyId,
        session.user.id,
        feedback,
        improvedVersion
      );

      return NextResponse.json({ success: true });
    }

    // Handle generation
    const { messageId, options } = generateReplySchema.parse(body);

    const smartReplyService = new SmartReplyService();
    const replies = await smartReplyService.generateReplies(
      messageId,
      session.user.id,
      options
    );

    return NextResponse.json({ replies });
  } catch (error) {
    console.error('Smart reply error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Generation failed' },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { replyId } = await request.json();

    const smartReplyService = new SmartReplyService();
    await smartReplyService.markReplyAsUsed(replyId, session.user.id);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Mark reply as used error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Update failed' },
      { status: 500 }
    );
  }
}