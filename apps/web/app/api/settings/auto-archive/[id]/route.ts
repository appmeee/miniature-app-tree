/**
 * Auto-Archive Rule API
 *
 * PATCH - Update a specific rule
 * DELETE - Delete a specific rule
 */

import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  getAutoArchiveRules,
  saveAutoArchiveRules,
} from "@/lib/email/auto-archive";

// Schema for updating a rule
const updateRuleSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  isEnabled: z.boolean().optional(),
  conditions: z
    .array(
      z.object({
        field: z.enum([
          "age",
          "sender",
          "subject",
          "domain",
          "label",
          "is_read",
          "has_attachment",
          "is_starred",
        ]),
        operator: z.enum([
          "equals",
          "contains",
          "greater_than",
          "less_than",
          "matches",
          "is",
        ]),
        value: z.union([z.string(), z.number(), z.boolean()]),
        unit: z.enum(["days", "hours", "weeks"]).optional(),
      }),
    )
    .optional(),
  action: z.enum(["archive", "delete", "mark_read"]).optional(),
  runSchedule: z.enum(["realtime", "hourly", "daily"]).optional(),
});

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * PATCH /api/settings/auto-archive/[id]
 * Update a specific rule
 */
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

    const rules = await getAutoArchiveRules(session.user.id);
    const ruleIndex = rules.findIndex((r) => r.id === id);

    if (ruleIndex === -1) {
      return NextResponse.json({ error: "Rule not found" }, { status: 404 });
    }

    // Update the rule
    const updatedRule = {
      ...rules[ruleIndex],
      ...result.data,
      updatedAt: new Date(),
    };

    rules[ruleIndex] = updatedRule;
    await saveAutoArchiveRules(session.user.id, rules);

    return NextResponse.json({
      rule: updatedRule,
      message: "Rule updated successfully",
    });
  } catch (error) {
    console.error("Failed to update auto-archive rule:", error);
    return NextResponse.json(
      { error: "Failed to update rule" },
      { status: 500 },
    );
  }
}

/**
 * DELETE /api/settings/auto-archive/[id]
 * Delete a specific rule
 */
export async function DELETE(request: Request, context: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    const rules = await getAutoArchiveRules(session.user.id);
    const ruleIndex = rules.findIndex((r) => r.id === id);

    if (ruleIndex === -1) {
      return NextResponse.json({ error: "Rule not found" }, { status: 404 });
    }

    // Remove the rule
    rules.splice(ruleIndex, 1);
    await saveAutoArchiveRules(session.user.id, rules);

    return NextResponse.json({
      message: "Rule deleted successfully",
    });
  } catch (error) {
    console.error("Failed to delete auto-archive rule:", error);
    return NextResponse.json(
      { error: "Failed to delete rule" },
      { status: 500 },
    );
  }
}
