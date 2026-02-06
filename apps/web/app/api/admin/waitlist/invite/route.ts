import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { Resend } from "resend";
import { z } from "zod";
import { waitlistInviteEmail } from "@/lib/emails/templates";

const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

// Admin emails that can send invites (add your email here or use env var)
const ADMIN_EMAILS = (process.env.ADMIN_EMAILS || "")
  .split(",")
  .filter(Boolean);

// Reply-to for onboarding emails - uses SUPPORT_EMAIL or first admin email
const SUPPORT_EMAIL =
  process.env.SUPPORT_EMAIL || ADMIN_EMAILS[0] || "support@appmeee.com";

const inviteSchema = z.object({
  email: z.string().email(),
});

export async function POST(request: Request) {
  try {
    // Check auth - must be logged in admin
    const session = await auth();
    if (!session?.user?.email || !ADMIN_EMAILS.includes(session.user.email)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const result = inviteSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: result.error.errors[0]?.message || "Invalid input" },
        { status: 400 },
      );
    }

    const { email } = result.data;

    // Find waitlist entry
    const entry = await prisma.waitlist.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (!entry) {
      return NextResponse.json(
        { error: "Email not found on waitlist" },
        { status: 404 },
      );
    }

    if (entry.status === "INVITED") {
      return NextResponse.json(
        { error: "User has already been invited" },
        { status: 400 },
      );
    }

    // Update status to INVITED
    await prisma.waitlist.update({
      where: { email: email.toLowerCase() },
      data: {
        status: "INVITED",
        invitedAt: new Date(),
      },
    });

    // Send invite email to user
    if (resend) {
      try {
        await resend.emails.send({
          from: "AppMeee <welcome@mail.appmeee.com>",
          to: email,
          subject: "You're Invited to AppMeee! 🎉",
          replyTo: SUPPORT_EMAIL,
          html: waitlistInviteEmail(entry.name || undefined),
        });
      } catch (emailError) {
        console.error("Failed to send invite email:", emailError);
        return NextResponse.json(
          {
            error:
              "Failed to send invite email. Status updated but email not sent.",
          },
          { status: 500 },
        );
      }
    } else {
      return NextResponse.json(
        { error: "Email service not configured (RESEND_API_KEY missing)" },
        { status: 500 },
      );
    }

    return NextResponse.json({
      success: true,
      message: `Invite sent to ${email}`,
    });
  } catch (error) {
    console.error("Invite error:", error);
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 },
    );
  }
}
