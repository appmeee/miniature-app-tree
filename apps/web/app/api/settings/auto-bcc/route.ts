/**
 * Auto-BCC Rules API
 *
 * GET - List all auto-BCC rules for the current user
 * POST - Create a new auto-BCC rule
 */

import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  getAutoBccRules,
  createAutoBccRule,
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

const createRuleSchema = z.object({
  name: z
    .string()
    .min(1, "Rule name is required")
    .max(100, "Rule name too long"),
  bccAddresses: z
    .array(z.string().email("Invalid email address"))
    .min(1, "At least one BCC address is required"),
  conditions: z.array(conditionSchema).default([]),
  enabled: z.boolean().default(true),
});

// ═══════════════════════════════════════════════════════════════════════════
// GET /api/settings/auto-bcc
// List all auto-BCC rules for the current user
// ═══════════════════════════════════════════════════════════════════════════

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const rules = await getAutoBccRules(session.user.id);

    return NextResponse.json({
      rules,
      count: rules.length,
    });
  } catch (error) {
    console.error("Failed to get auto-BCC rules:", error);
    return NextResponse.json(
      { error: "Failed to retrieve rules" },
      { status: 500 },
    );
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// POST /api/settings/auto-bcc
// Create a new auto-BCC rule
// ═══════════════════════════════════════════════════════════════════════════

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

    const { name, bccAddresses, conditions, enabled } = result.data;

    const rule = await createAutoBccRule(session.user.id, {
      name,
      bccAddresses,
      conditions: conditions as AutoBccCondition[],
      enabled,
    });

    return NextResponse.json({
      rule,
      message: "Rule created successfully",
    });
  } catch (error) {
    console.error("Failed to create auto-BCC rule:", error);
    return NextResponse.json(
      { error: "Failed to create rule" },
      { status: 500 },
    );
  }
}
