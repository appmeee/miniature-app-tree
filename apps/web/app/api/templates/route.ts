import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import {
  createTemplate,
  listTemplates,
  addMissingDefaultTemplates,
  createTemplateSchema,
  listTemplatesSchema,
} from "@/lib/email/templates";

/**
 * GET /api/templates
 *
 * List email templates for the current user.
 *
 * Query params:
 * - search: Search in name, subject, and body
 * - category: Filter by category
 * - limit: Max templates to return (default: 50)
 * - offset: Pagination offset (default: 0)
 */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const rawParams = {
      search: searchParams.get("search") ?? undefined,
      category: searchParams.get("category") ?? undefined,
      limit: searchParams.get("limit")
        ? parseInt(searchParams.get("limit")!, 10)
        : undefined,
      offset: searchParams.get("offset")
        ? parseInt(searchParams.get("offset")!, 10)
        : undefined,
    };

    const result = listTemplatesSchema.safeParse(rawParams);

    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid parameters", details: z.flattenError(result.error) },
        { status: 400 },
      );
    }

    // Seed missing default templates on first access (lazy migration)
    await addMissingDefaultTemplates(session.user.id);

    const { templates, total, categories } = await listTemplates(
      session.user.id,
      result.data,
    );

    return NextResponse.json({
      templates,
      total,
      categories,
    });
  } catch (error) {
    console.error("[Templates] List error:", error);
    return NextResponse.json(
      { error: "Failed to list templates" },
      { status: 500 },
    );
  }
}

/**
 * POST /api/templates
 *
 * Create a new email template.
 *
 * Body:
 * - name: string (required)
 * - subject: string (optional, default: "")
 * - body: string (required)
 * - category: string | null (optional)
 *
 * Variables are automatically extracted from {variableName} syntax
 * in subject and body.
 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const result = createTemplateSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid request", details: z.flattenError(result.error) },
        { status: 400 },
      );
    }

    const template = await createTemplate(session.user.id, result.data);

    return NextResponse.json({ template }, { status: 201 });
  } catch (error) {
    console.error("[Templates] Create error:", error);
    return NextResponse.json(
      { error: "Failed to create template" },
      { status: 500 },
    );
  }
}
