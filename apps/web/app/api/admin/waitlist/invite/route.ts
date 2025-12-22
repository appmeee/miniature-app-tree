import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db/prisma';
import { Resend } from 'resend';
import { z } from 'zod';

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

// Admin emails that can send invites (add your email here or use env var)
const ADMIN_EMAILS = (process.env.ADMIN_EMAILS || '').split(',').filter(Boolean);

const inviteSchema = z.object({
  email: z.string().email(),
  customMessage: z.string().max(500).optional(),
});

export async function POST(request: Request) {
  try {
    // Check auth - must be logged in admin
    const session = await auth();
    if (!session?.user?.email || !ADMIN_EMAILS.includes(session.user.email)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const result = inviteSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: result.error.errors[0]?.message || 'Invalid input' },
        { status: 400 }
      );
    }

    const { email, customMessage } = result.data;

    // Find waitlist entry
    const entry = await prisma.waitlist.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (!entry) {
      return NextResponse.json(
        { error: 'Email not found on waitlist' },
        { status: 404 }
      );
    }

    if (entry.status === 'INVITED') {
      return NextResponse.json(
        { error: 'User has already been invited' },
        { status: 400 }
      );
    }

    // Update status to INVITED
    await prisma.waitlist.update({
      where: { email: email.toLowerCase() },
      data: {
        status: 'INVITED',
        invitedAt: new Date(),
      },
    });

    // Send invite email to user
    if (resend) {
      try {
        await resend.emails.send({
          from: 'AppMeee <welcome@mail.appmeee.com>',
          to: email,
          subject: "You're Invited to AppMeee!",
          html: `
            <!DOCTYPE html>
            <html>
            <head>
              <meta charset="utf-8">
              <meta name="viewport" content="width=device-width, initial-scale=1.0">
            </head>
            <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
              <div style="text-align: center; margin-bottom: 30px;">
                <div style="width: 60px; height: 60px; background: linear-gradient(135deg, #14b8a6, #0d9488); border-radius: 16px; margin: 0 auto 20px; display: flex; align-items: center; justify-content: center;">
                  <span style="font-size: 28px;">💬</span>
                </div>
                <h1 style="color: #0d9488; margin: 0;">You're In!</h1>
              </div>

              <p>Hi${entry.name ? ` ${entry.name}` : ''},</p>

              <p>Great news! You've been invited to download <strong>AppMeee for Mac</strong> — the unified inbox that brings all your messages together.</p>

              ${customMessage ? `<p style="background: #f0fdfa; padding: 15px; border-radius: 8px; border-left: 4px solid #14b8a6;">${customMessage}</p>` : ''}

              <div style="text-align: center; margin: 30px 0;">
                <a href="https://appmeee.com/download" style="display: inline-block; background: linear-gradient(135deg, #14b8a6, #0d9488); color: white; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-weight: 600;">
                  Download AppMeee
                </a>
              </div>

              <p><strong>What's included:</strong></p>
              <ul style="color: #555;">
                <li>Native iMessage integration</li>
                <li>Discord, Slack, Gmail bridges</li>
                <li>AI-powered smart replies</li>
                <li>End-to-end encryption via Matrix</li>
              </ul>

              <p style="color: #888; font-size: 14px; margin-top: 30px;">
                Questions? Just reply to this email — we'd love to hear from you.
              </p>

              <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">

              <p style="color: #999; font-size: 12px; text-align: center;">
                © ${new Date().getFullYear()} AppMeee. All rights reserved.<br>
                You received this because you signed up for the AppMeee waitlist.
              </p>
            </body>
            </html>
          `,
        });
      } catch (emailError) {
        console.error('Failed to send invite email:', emailError);
        return NextResponse.json(
          { error: 'Failed to send invite email. Status updated but email not sent.' },
          { status: 500 }
        );
      }
    } else {
      return NextResponse.json(
        { error: 'Email service not configured (RESEND_API_KEY missing)' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Invite sent to ${email}`,
    });
  } catch (error) {
    console.error('Invite error:', error);
    return NextResponse.json(
      { error: 'Something went wrong' },
      { status: 500 }
    );
  }
}
