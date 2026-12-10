/**
 * Email Signatures API
 *
 * GET - List all email signatures for the current user
 * POST - Create a new email signature
 */

import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getSignatures, createSignature } from "@/lib/email/signatures";

// ═══════════════════════════════════════════════════════════════════════════
// VALIDATION SCHEMAS
// ═══════════════════════════════════════════════════════════════════════════

// Strip dangerous HTML tags/attributes to prevent stored XSS
function sanitizeSignatureHtml(html: string): string {
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    .replace(/<iframe\b[^>]*>.*?<\/iframe>/gi, "")
    .replace(/<object\b[^>]*>.*?<\/object>/gi, "")
    .replace(/<embed\b[^>]*\/?>/gi, "")
    .replace(/<form\b[^>]*>.*?<\/form>/gi, "")
    .replace(/\bon\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]*)/gi, "")
    .replace(/javascript\s*:/gi, "")
    .replace(/data\s*:\s*text\/html/gi, "");
}

const createSignatureSchema = z.object({
  name: z
    .string()
    .min(1, "Signature name is required")
    .max(100, "Name too long"),
  content: z
    .string()
    .min(1, "Signature content is required")
    .max(50000)
    .transform(sanitizeSignatureHtml),
  isDefault: z.boolean().default(false),
  channelId: z.string().nullable().optional(),
});

// ═══════════════════════════════════════════════════════════════════════════
// GET /api/settings/signatures
// List all email signatures for the current user
// ═══════════════════════════════════════════════════════════════════════════

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const signatures = await getSignatures(session.user.id);

    return NextResponse.json({
      signatures,
      count: signatures.length,
    });
  } catch (error) {
    console.error("Failed to get signatures:", error);
    return NextResponse.json(
      { error: "Failed to retrieve signatures" },
      { status: 500 },
    );
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// POST /api/settings/signatures
// Create a new email signature
// ═══════════════════════════════════════════════════════════════════════════

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const result = createSignatureSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid request", details: z.formatError(result.error) },
        { status: 400 },
      );
    }

    const { name, content, isDefault, channelId } = result.data;

    const signature = await createSignature(session.user.id, {
      name,
      content,
      isDefault,
      channelId: channelId ?? null,
    });

    return NextResponse.json({
      signature,
      message: "Signature created successfully",
    });
  } catch (error) {
    console.error("Failed to create signature:", error);
    return NextResponse.json(
      { error: "Failed to create signature" },
      { status: 500 },
    );
  }
}
