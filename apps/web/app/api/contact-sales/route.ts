import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { z } from "zod";
import {
  contactSalesConfirmationEmail,
  contactSalesAdminEmail,
} from "@/lib/emails/templates";
import {
  rateLimiters,
  getClientIP,
  rateLimitResponse,
} from "@/lib/security/rate-limit";

const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

const contactSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  email: z.string().email("Please enter a valid email address"),
  company: z.string().max(100).optional(),
  teamSize: z.enum(["1-10", "11-50", "51-200", "201-500", "500+"]).optional(),
  message: z.string().max(2000).optional(),
  interest: z
    .enum(["enterprise", "business", "demo", "partnership"])
    .optional(),
});

export async function POST(request: NextRequest) {
  // Rate limit by IP - use waitlist limiter (similar use case)
  const ip = getClientIP(request);
  const rateLimit = await rateLimiters.waitlist.check(ip);
  if (!rateLimit.allowed) {
    return rateLimitResponse(rateLimit.resetAt);
  }

  try {
    const body = await request.json();
    const result = contactSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: result.error.errors[0]?.message || "Invalid input" },
        { status: 400 },
      );
    }

    const { name, email, company, teamSize, message, interest } = result.data;

    // Send confirmation email to user
    if (resend) {
      try {
        await resend.emails.send({
          from: "AppMeee Sales <sales@mail.appmeee.com>",
          to: email,
          subject: "We received your inquiry - AppMeee",
          html: contactSalesConfirmationEmail(name),
        });
      } catch (emailError) {
        console.error("Failed to send contact confirmation email:", emailError);
      }
    }

    // Send notification email to sales team
    const salesEmail = process.env.SALES_EMAIL || process.env.ADMIN_EMAIL;

    if (resend && salesEmail) {
      try {
        await resend.emails.send({
          from: "AppMeee <sales@mail.appmeee.com>",
          to: salesEmail,
          replyTo: email,
          subject: `Enterprise Inquiry: ${company || name} (${teamSize || "Team size not specified"})`,
          html: contactSalesAdminEmail({
            name,
            email,
            company,
            teamSize,
            message,
            currentPlan: interest,
          }),
        });
      } catch (emailError) {
        console.error("Failed to send sales notification email:", emailError);
      }
    }

    return NextResponse.json({
      success: true,
      message:
        "Thanks for reaching out! We'll be in touch within 1 business day.",
    });
  } catch (error) {
    console.error("Contact sales error:", error);
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 },
    );
  }
}
