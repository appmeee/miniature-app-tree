/**
 * Auto-Archive Settings API
 *
 * GET - Get all auto-archive rules
 * POST - Create a new auto-archive rule
 * PUT - Update all rules (bulk update)
 */

import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  getAutoArchiveRules,
  saveAutoArchiveRules,
  createAutoArchiveRule,
} from "@/lib/email/auto-archive";

// Schema for condition
const conditionSchema = z.object({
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
});

// Schema for creating a new rule
const createRuleSchema = z.object({
  name: z.string().min(1).max(100),
  conditions: z.array(conditionSchema).min(1),
  action: z.enum(["archive", "delete", "mark_read"]).default("archive"),
  applyTo: z.union([z.array(z.string()), z.literal("all")]).default("all"),
  runSchedule: z.enum(["realtime", "hourly", "daily"]).default("daily"),
  isEnabled: z.boolean().default(true),
});

/**
 * GET /api/settings/auto-archive
 * Get all auto-archive rules
 */
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const rules = await getAutoArchiveRules(session.user.id);

    return NextResponse.json({
      rules,
      count: rules.length,
      totalArchived: rules.reduce((sum, r) => sum + r.archivedCount, 0),
    });
  } catch (error) {
    console.error("Failed to get auto-archive rules:", error);
    return NextResponse.json({ error: "Failed to get rules" }, { status: 500 });
  }
}

/**
 * POST /api/settings/auto-archive
 * Create a new auto-archive rule
 */
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const result = createRuleSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid request", details: z.formatError(result.error) },
        { status: 400 },
      );
    }

    const { name, conditions, action, applyTo, runSchedule, isEnabled } =
      result.data;

    // Get existing rules
    const existingRules = await getAutoArchiveRules(session.user.id);

    // Create new rule
    const newRule = createAutoArchiveRule(
      name,
      conditions,
      action,
      applyTo as any,
    );
    newRule.runSchedule = runSchedule;
    newRule.isEnabled = isEnabled;

    // Save
    await saveAutoArchiveRules(session.user.id, [...existingRules, newRule]);

    return NextResponse.json({
      rule: newRule,
      message: "Rule created successfully",
    });
  } catch (error) {
    console.error("Failed to create auto-archive rule:", error);
    return NextResponse.json(
      { error: "Failed to create rule" },
      { status: 500 },
    );
  }
}

/**
 * PUT /api/settings/auto-archive
 * Update all rules
 */
export async function PUT(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();

    if (!body.rules || !Array.isArray(body.rules)) {
      return NextResponse.json(
        { error: "Invalid request: rules array required" },
        { status: 400 },
      );
    }

    const ruleSchema = createRuleSchema.extend({
      id: z.string().optional(),
      createdAt: z.string().or(z.date()).optional(),
      lastRunAt: z.string().or(z.date()).nullable().optional(),
      archivedCount: z.number().optional(),
    });
    const parsed = z.array(ruleSchema).safeParse(body.rules);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid rule data" },
        { status: 400 },
      );
    }
    const rules = parsed.data.map((r) => ({
      ...r,
      id: r.id || crypto.randomUUID(),
      createdAt: r.createdAt ? new Date(r.createdAt) : new Date(),
      updatedAt: new Date(),
      lastRunAt: r.lastRunAt ? new Date(r.lastRunAt) : undefined,
      archivedCount: r.archivedCount || 0,
    }));

    await saveAutoArchiveRules(session.user.id, rules as Parameters<typeof saveAutoArchiveRules>[1]);

    return NextResponse.json({
      rules,
      message: "Rules updated successfully",
    });
  } catch (error) {
    console.error("Failed to update auto-archive rules:", error);
    return NextResponse.json(
      { error: "Failed to update rules" },
      { status: 500 },
    );
  }
}
