import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { instantIntroService } from "@/lib/ai/instant-intro";
import { z } from "zod";
import { aiConnectionFailureResponse } from "@/lib/ai/connection-failure-response";

/**
 * Schema for generating an intro
 */
const generateIntroSchema = z.object({
  contactId1: z.string().min(1, "First contact ID is required"),
  contactId2: z.string().min(1, "Second contact ID is required"),
  context: z.string().max(500).optional(),
  tone: z.enum(["professional", "friendly", "casual", "formal"]).optional(),
  includeConversationContext: z.boolean().optional(),
  senderName: z.string().max(100).optional(),
});

/**
 * Schema for inline contact data (when contacts aren't in the database)
 */
const inlineContactSchema = z.object({
  name: z.string().min(1).max(100),
  email: z.string().email(),
  company: z.string().max(100).optional(),
  role: z.string().max(100).optional(),
  bio: z.string().max(500).optional(),
});

const generateIntroWithInlineSchema = z.object({
  contact1: inlineContactSchema,
  contact2: inlineContactSchema,
  context: z.string().max(500).optional(),
  tone: z.enum(["professional", "friendly", "casual", "formal"]).optional(),
  senderName: z.string().max(100).optional(),
});

/**
 * POST /api/ai/instant-intro
 *
 * Generate an introduction email between two contacts.
 *
 * Supports two modes:
 * 1. Database contacts: Provide contactId1 and contactId2
 * 2. Inline contacts: Provide contact1 and contact2 objects directly
 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();

    // Check if using inline contacts or database IDs
    if ("contact1" in body && "contact2" in body) {
      // Inline contact mode
      const { contact1, contact2, context, tone, senderName } =
        generateIntroWithInlineSchema.parse(body);

      const intro = await instantIntroService.generateIntro(
        session.user.id,
        {
          id: "inline-1",
          name: contact1.name,
          email: contact1.email,
          metadata: {
            company: contact1.company,
            role: contact1.role,
            bio: contact1.bio,
          },
        },
        {
          id: "inline-2",
          name: contact2.name,
          email: contact2.email,
          metadata: {
            company: contact2.company,
            role: contact2.role,
            bio: contact2.bio,
          },
        },
        {
          context,
          tone,
          senderName: senderName || session.user.name || undefined,
          includeConversationContext: false,
        },
      );

      return NextResponse.json({
        intro,
        recipients: [contact1.email, contact2.email],
      });
    }

    // Database contact mode
    const {
      contactId1,
      contactId2,
      context,
      tone,
      includeConversationContext,
      senderName,
    } = generateIntroSchema.parse(body);

    // Prevent introducing someone to themselves
    if (contactId1 === contactId2) {
      return NextResponse.json(
        { error: "Cannot introduce a contact to themselves" },
        { status: 400 },
      );
    }

    // Fetch contacts
    const [contact1, contact2] = await instantIntroService.getContactsForIntro(
      session.user.id,
      [contactId1, contactId2],
    );

    if (!contact1) {
      return NextResponse.json(
        { error: "First contact not found" },
        { status: 404 },
      );
    }

    if (!contact2) {
      return NextResponse.json(
        { error: "Second contact not found" },
        { status: 404 },
      );
    }

    if (!contact1.email) {
      return NextResponse.json(
        {
          error: `${contact1.name || "First contact"} does not have an email address`,
        },
        { status: 400 },
      );
    }

    if (!contact2.email) {
      return NextResponse.json(
        {
          error: `${contact2.name || "Second contact"} does not have an email address`,
        },
        { status: 400 },
      );
    }

    // Generate the intro
    const intro = await instantIntroService.generateIntro(
      session.user.id,
      contact1,
      contact2,
      {
        context,
        tone,
        includeConversationContext,
        senderName: senderName || session.user.name || undefined,
      },
    );

    return NextResponse.json({
      intro,
      contact1: {
        id: contact1.id,
        name: contact1.name,
        email: contact1.email,
        avatarUrl: contact1.avatarUrl,
        metadata: contact1.metadata,
      },
      contact2: {
        id: contact2.id,
        name: contact2.name,
        email: contact2.email,
        avatarUrl: contact2.avatarUrl,
        metadata: contact2.metadata,
      },
      recipients: [contact1.email, contact2.email],
    });
  } catch (error) {
    const connectionFailure = aiConnectionFailureResponse(error);
    if (connectionFailure) return connectionFailure;
    console.error("Instant intro error:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request data", details: error.issues },
        { status: 400 },
      );
    }

    return NextResponse.json(
      { error: "Generation failed" },
      { status: 500 },
    );
  }
}
