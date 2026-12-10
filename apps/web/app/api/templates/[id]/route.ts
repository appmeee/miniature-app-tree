import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import {
  getTemplate,
  updateTemplate,
  deleteTemplate,
  duplicateTemplate,
  updateTemplateSchema,
} from "@/lib/email/templates";

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/templates/[id]
 *
 * Get a single email template by ID.
 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const template = await getTemplate(session.user.id, id);

    if (!template) {
      return NextResponse.json(
        { error: "Template not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ template });
  } catch (error) {
    console.error("[Templates] Get error:", error);
    return NextResponse.json(
      { error: "Failed to get template" },
      { status: 500 },
    );
  }
}

/**
 * PATCH /api/templates/[id]
 *
 * Update an existing email template.
 *
 * Body (all optional):
 * - name: string
 * - subject: string
 * - body: string
 * - category: string | null
 *
 * Variables are recalculated if subject or body changes.
 */
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const result = updateTemplateSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid request", details: z.flattenError(result.error) },
        { status: 400 },
      );
    }

    const template = await updateTemplate(session.user.id, id, result.data);

    if (!template) {
      return NextResponse.json(
        { error: "Template not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ template });
  } catch (error) {
    console.error("[Templates] Update error:", error);
    return NextResponse.json(
      { error: "Failed to update template" },
      { status: 500 },
    );
  }
}

/**
 * DELETE /api/templates/[id]
 *
 * Delete an email template.
 */
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const deleted = await deleteTemplate(session.user.id, id);

    if (!deleted) {
      return NextResponse.json(
        { error: "Template not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[Templates] Delete error:", error);
    return NextResponse.json(
      { error: "Failed to delete template" },
      { status: 500 },
    );
  }
}

/**
 * PUT /api/templates/[id]
 *
 * Track template usage. Increments usageCount.
 */
export async function PUT(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const template = await prisma.emailTemplate.updateMany({
      where: { id, userId: session.user.id },
      data: { usageCount: { increment: 1 } },
    });

    if (template.count === 0) {
      return NextResponse.json(
        { error: "Template not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[Templates] Usage tracking error:", error);
    return NextResponse.json(
      { error: "Failed to track usage" },
      { status: 500 },
    );
  }
}

/**
 * POST /api/templates/[id]
 *
 * Duplicate an email template.
 * Creates a copy with "(Copy)" appended to the name.
 */
export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const template = await duplicateTemplate(session.user.id, id);

    if (!template) {
      return NextResponse.json(
        { error: "Template not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ template }, { status: 201 });
  } catch (error) {
    console.error("[Templates] Duplicate error:", error);
    return NextResponse.json(
      { error: "Failed to duplicate template" },
      { status: 500 },
    );
  }
}
