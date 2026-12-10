/**
 * Auto-BCC Rule API (Single Rule)
 *
 * GET - Get a specific rule by ID
 * PATCH - Update a specific rule
 * DELETE - Delete a specific rule
 */

import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  getAutoBccRule,
  updateAutoBccRule,
  deleteAutoBccRule,
  type AutoBccCondition,
} from "@/lib/email/auto-bcc";

// ═══════════════════════════════════════════════════════════════════════════
// VALIDATION SCHEMAS
// ═══════════════════════════════════════════════════════════════════════════

const conditionSchema = z.object({
  type: z.enum(["domain", "keyword", "label"]),
  field: z.enum(["to", "cc", "subject", "from"]).optional(),
  operator: z.enum([
    "contains",
    "equals",
    "starts_with",
    "ends_with",
    "matches",
    "not_contains",
  ]),
  value: z.string().min(1, "Condition value is required"),
});

const updateRuleSchema = z.object({
  name: z
    .string()
    .min(1, "Rule name is required")
    .max(100, "Rule name too long")
    .optional(),
  bccAddresses: z
    .array(z.string().email("Invalid email address"))
    .min(1, "At least one BCC address is required")
    .optional(),
  conditions: z.array(conditionSchema).optional(),
  enabled: z.boolean().optional(),
});

interface RouteContext {
  params: Promise<{ id: string }>;
}

// ═══════════════════════════════════════════════════════════════════════════
// GET /api/settings/auto-bcc/[id]
// Get a specific auto-BCC rule
// ═══════════════════════════════════════════════════════════════════════════

export async function GET(request: Request, context: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    const rule = await getAutoBccRule(session.user.id, id);

    if (!rule) {
      return NextResponse.json({ error: "Rule not found" }, { status: 404 });
    }

    return NextResponse.json({ rule });
  } catch (error) {
    console.error("Failed to get auto-BCC rule:", error);
    return NextResponse.json(
      { error: "Failed to retrieve rule" },
      { status: 500 },
    );
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// PATCH /api/settings/auto-bcc/[id]
// Update a specific auto-BCC rule
// ═══════════════════════════════════════════════════════════════════════════

export async function PATCH(request: Request, context: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    const body = await request.json();
    const result = updateRuleSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid request", details: z.formatError(result.error) },
        { status: 400 },
      );
    }

    const { name, bccAddresses, conditions, enabled } = result.data;

    const rule = await updateAutoBccRule(session.user.id, id, {
      ...(name !== undefined && { name }),
      ...(bccAddresses !== undefined && { bccAddresses }),
      ...(conditions !== undefined && {
        conditions: conditions as AutoBccCondition[],
      }),
      ...(enabled !== undefined && { enabled }),
    });

    if (!rule) {
      return NextResponse.json({ error: "Rule not found" }, { status: 404 });
    }

    return NextResponse.json({
      rule,
      message: "Rule updated successfully",
    });
  } catch (error) {
    console.error("Failed to update auto-BCC rule:", error);
    return NextResponse.json(
      { error: "Failed to update rule" },
      { status: 500 },
    );
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// DELETE /api/settings/auto-bcc/[id]
// Delete a specific auto-BCC rule
// ═══════════════════════════════════════════════════════════════════════════

export async function DELETE(request: Request, context: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    const deleted = await deleteAutoBccRule(session.user.id, id);

    if (!deleted) {
      return NextResponse.json({ error: "Rule not found" }, { status: 404 });
    }

    return NextResponse.json({
      message: "Rule deleted successfully",
    });
  } catch (error) {
    console.error("Failed to delete auto-BCC rule:", error);
    return NextResponse.json(
      { error: "Failed to delete rule" },
      { status: 500 },
    );
  }
}
