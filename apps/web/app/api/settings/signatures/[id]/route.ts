/**
 * Email Signature API (Single Signature)
 *
 * GET - Get a specific signature by ID
 * PATCH - Update a specific signature
 * DELETE - Delete a specific signature
 */

import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  getSignature,
  updateSignature,
  deleteSignature,
} from "@/lib/email/signatures";

// ═══════════════════════════════════════════════════════════════════════════
// VALIDATION SCHEMAS
// ═══════════════════════════════════════════════════════════════════════════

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

const updateSignatureSchema = z.object({
  name: z
    .string()
    .min(1, "Signature name is required")
    .max(100, "Name too long")
    .optional(),
  content: z
    .string()
    .min(1, "Signature content is required")
    .max(50000)
    .transform(sanitizeSignatureHtml)
    .optional(),
  isDefault: z.boolean().optional(),
  channelId: z.string().nullable().optional(),
});

interface RouteContext {
  params: Promise<{ id: string }>;
}

// ═══════════════════════════════════════════════════════════════════════════
// GET /api/settings/signatures/[id]
// Get a specific email signature
// ═══════════════════════════════════════════════════════════════════════════

export async function GET(request: Request, context: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    const signature = await getSignature(session.user.id, id);

    if (!signature) {
      return NextResponse.json(
        { error: "Signature not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ signature });
  } catch (error) {
    console.error("Failed to get signature:", error);
    return NextResponse.json(
      { error: "Failed to retrieve signature" },
      { status: 500 },
    );
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// PATCH /api/settings/signatures/[id]
// Update a specific email signature
// ═══════════════════════════════════════════════════════════════════════════

export async function PATCH(request: Request, context: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    const body = await request.json();
    const result = updateSignatureSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid request", details: z.formatError(result.error) },
        { status: 400 },
      );
    }

    const { name, content, isDefault, channelId } = result.data;

    const signature = await updateSignature(session.user.id, id, {
      ...(name !== undefined && { name }),
      ...(content !== undefined && { content }),
      ...(isDefault !== undefined && { isDefault }),
      ...(channelId !== undefined && { channelId }),
    });

    if (!signature) {
      return NextResponse.json(
        { error: "Signature not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      signature,
      message: "Signature updated successfully",
    });
  } catch (error) {
    console.error("Failed to update signature:", error);
    return NextResponse.json(
      { error: "Failed to update signature" },
      { status: 500 },
    );
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// DELETE /api/settings/signatures/[id]
// Delete a specific email signature
// ═══════════════════════════════════════════════════════════════════════════

export async function DELETE(request: Request, context: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    const deleted = await deleteSignature(session.user.id, id);

    if (!deleted) {
      return NextResponse.json(
        { error: "Signature not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      message: "Signature deleted successfully",
    });
  } catch (error) {
    console.error("Failed to delete signature:", error);
    return NextResponse.json(
      { error: "Failed to delete signature" },
      { status: 500 },
    );
  }
}
