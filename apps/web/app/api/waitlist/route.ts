import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { Resend } from 'resend';
import { z } from 'zod';

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

const waitlistSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  name: z.string().min(1).max(100).optional(),
  source: z.string().max(50).optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const result = waitlistSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: result.error.errors[0]?.message || 'Invalid input' },
        { status: 400 }
      );
    }

    const { email, name, source } = result.data;

    // Check if already on waitlist
    const existing = await prisma.waitlist.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (existing) {
      return NextResponse.json(
        { message: "You're already on the waitlist! We'll be in touch soon." },
        { status: 200 }
      );
    }

    // Add to waitlist
    const waitlistEntry = await prisma.waitlist.create({
      data: {
        email: email.toLowerCase(),
        name: name || null,
        source: source || 'download_page',
      },
    });

    // Send notification email to admin
    const adminEmail = process.env.WAITLIST_NOTIFICATION_EMAIL || process.env.ADMIN_EMAIL;

    if (resend && adminEmail) {
      try {
        await resend.emails.send({
          from: 'AppMeee <notifications@appmeee.com>',
          to: adminEmail,
          subject: `New Waitlist Signup: ${email}`,
          html: `
            <h2>New Waitlist Signup</h2>
            <p><strong>Email:</strong> ${email}</p>
            ${name ? `<p><strong>Name:</strong> ${name}</p>` : ''}
            <p><strong>Source:</strong> ${source || 'download_page'}</p>
            <p><strong>Time:</strong> ${new Date().toISOString()}</p>
            <hr />
            <p><a href="https://appmeee.com/admin/waitlist">View Waitlist</a></p>
          `,
        });
      } catch (emailError) {
        // Log but don't fail the request if email fails
        console.error('Failed to send waitlist notification email:', emailError);
      }
    }

    // Get waitlist position
    const position = await prisma.waitlist.count({
      where: {
        createdAt: { lte: waitlistEntry.createdAt },
      },
    });

    return NextResponse.json({
      message: "You're on the list! We'll notify you when AppMeee is ready.",
      position,
    });
  } catch (error) {
    console.error('Waitlist signup error:', error);
    return NextResponse.json(
      { error: 'Something went wrong. Please try again.' },
      { status: 500 }
    );
  }
}

// GET endpoint to check waitlist status
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const email = searchParams.get('email');

  if (!email) {
    return NextResponse.json({ error: 'Email required' }, { status: 400 });
  }

  const entry = await prisma.waitlist.findUnique({
    where: { email: email.toLowerCase() },
    select: {
      status: true,
      createdAt: true,
    },
  });

  if (!entry) {
    return NextResponse.json({ onWaitlist: false });
  }

  const position = await prisma.waitlist.count({
    where: {
      createdAt: { lte: entry.createdAt },
    },
  });

  return NextResponse.json({
    onWaitlist: true,
    status: entry.status,
    position,
  });
}
