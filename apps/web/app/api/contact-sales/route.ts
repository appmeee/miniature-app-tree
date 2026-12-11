import { NextRequest, NextResponse } from "next/server";
import { Resend, type CreateEmailOptions } from "resend";
import { z } from "zod";
import {
  contactSalesConfirmationEmail,
  contactSalesAdminEmail,
} from "@/lib/emails/templates";
import {
  rateLimiters,
  getClientIP,
  rateLimitResponse,
  refusalWithoutAddress,
  confirmationMailAllowed,
} from "@/lib/security/rate-limit";

const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

const interestValues = [
  "enterprise",
  "business",
  "demo",
  "partnership",
  "setup",
  "setup-team",
  "other",
] as const;

type Interest = (typeof interestValues)[number];

const interestLabels: Record<Interest, string> = {
  enterprise: "Enterprise Plan",
  business: "Business Plan",
  demo: "Request a Demo",
  setup: "Set it up for me",
  "setup-team": "Set it up for my team",
  partnership: "Partnership",
  other: "Something else",
};

const contactSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  email: z.string().max(254).email("Please enter a valid email address"),
  company: z.string().max(100).optional(),
  teamSize: z.preprocess(
    (teamSize) => (teamSize === "" ? undefined : teamSize),
    z.enum(["1-10", "11-50", "51-200", "201-500", "500+"]).optional(),
  ),
  message: z.string().max(2000).optional(),
  interest: z.enum(interestValues).optional(),
});

async function sendEmail(
  client: Resend,
  email: CreateEmailOptions,
  failureMessage: string,
): Promise<boolean> {
  try {
    const { error } = await client.emails.send(email);
    if (!error) {
      return true;
    }
    console.error(failureMessage, error);
    return false;
  } catch (sendError) {
    console.error(failureMessage, sendError);
    return false;
  }
}

function messageNotSent(): NextResponse {
  const supportEmail = process.env.SUPPORT_EMAIL;
  return NextResponse.json(
    {
      error: "Your message could not be sent.",
      ...(supportEmail ? { supportEmail } : {}),
    },
    { status: 503 },
  );
}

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
        { error: result.error.issues[0]?.message || "Invalid input" },
        { status: 400 },
      );
    }

    const sharedRefusal = await refusalWithoutAddress(
      ip,
      rateLimiters.contactSalesWithoutAddress,
      "contact-sales:address-not-available",
    );
    if (sharedRefusal) {
      return sharedRefusal;
    }

    const { name, email, company, teamSize, message, interest } = result.data;

    // Send notification email to sales team
    const salesEmail = process.env.SALES_EMAIL || process.env.ADMIN_EMAIL;

    if (!resend || !salesEmail) {
      return messageNotSent();
    }

    const salesTeamNotified = await sendEmail(
      resend,
      {
        from: "AppMeee <sales@mail.appmeee.com>",
        to: salesEmail,
        replyTo: email,
        subject: `Contact request: ${company || name} (${teamSize || "Team size not specified"})`,
        html: contactSalesAdminEmail({
          name,
          email,
          company,
          teamSize,
          message,
          currentPlan: interest && interestLabels[interest],
        }),
      },
      "Failed to send sales notification email:",
    );

    if (!salesTeamNotified) {
      return messageNotSent();
    }

    // Send confirmation email to user
    if (await confirmationMailAllowed(email)) {
      await sendEmail(
        resend,
        {
          from: "AppMeee Sales <sales@mail.appmeee.com>",
          to: email,
          subject: "We received your inquiry - AppMeee",
          html: contactSalesConfirmationEmail(name),
        },
        "Failed to send contact confirmation email:",
      );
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
