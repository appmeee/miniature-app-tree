/**
 * Auto-Bcc Settings API
 *
 * GET - Get all auto-bcc rules
 * POST - Create a new auto-bcc rule
 * PUT - Update all auto-bcc rules
 */

import { auth } from '@/auth';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  getAutoBccRules,
  saveAutoBccRules,
  createRule,
  AutoBccRule,
} from '@/lib/email/auto-bcc';

// Schema for condition
const conditionSchema = z.object({
  field: z.enum(['to', 'from', 'subject', 'domain', 'label']),
  operator: z.enum(['contains', 'equals', 'starts_with', 'ends_with', 'matches']),
  value: z.string().min(1),
  negate: z.boolean().optional(),
});

// Schema for creating a new rule
const createRuleSchema = z.object({
  name: z.string().min(1).max(100),
  bccAddress: z.string().email(),
  conditions: z.array(conditionSchema).default([]),
  isEnabled: z.boolean().default(true),
});

// Schema for updating all rules
const updateRulesSchema = z.object({
  rules: z.array(
    z.object({
      id: z.string(),
      name: z.string().min(1).max(100),
      bccAddress: z.string().email(),
      conditions: z.array(conditionSchema),
      isEnabled: z.boolean(),
      createdAt: z.string().or(z.date()),
      updatedAt: z.string().or(z.date()),
    })
  ),
});

/**
 * GET /api/settings/auto-bcc
 * Get all auto-bcc rules for the current user
 */
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const rules = await getAutoBccRules(session.user.id);

    return NextResponse.json({
      rules,
      count: rules.length,
    });
  } catch (error) {
    console.error('Failed to get auto-bcc rules:', error);
    return NextResponse.json(
      { error: 'Failed to get rules' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/settings/auto-bcc
 * Create a new auto-bcc rule
 */
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const result = createRuleSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: 'Invalid request', details: result.error.format() },
        { status: 400 }
      );
    }

    const { name, bccAddress, conditions, isEnabled } = result.data;

    // Get existing rules
    const existingRules = await getAutoBccRules(session.user.id);

    // Check for duplicate BCC addresses
    if (existingRules.some((r) => r.bccAddress.toLowerCase() === bccAddress.toLowerCase())) {
      return NextResponse.json(
        { error: 'A rule with this BCC address already exists' },
        { status: 400 }
      );
    }

    // Create new rule
    const newRule = createRule(name, bccAddress, conditions);
    newRule.isEnabled = isEnabled;

    // Save
    await saveAutoBccRules(session.user.id, [...existingRules, newRule]);

    return NextResponse.json({
      rule: newRule,
      message: 'Rule created successfully',
    });
  } catch (error) {
    console.error('Failed to create auto-bcc rule:', error);
    return NextResponse.json(
      { error: 'Failed to create rule' },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/settings/auto-bcc
 * Update all auto-bcc rules (for reordering, bulk updates)
 */
export async function PUT(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const result = updateRulesSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: 'Invalid request', details: result.error.format() },
        { status: 400 }
      );
    }

    const rules: AutoBccRule[] = result.data.rules.map((r) => ({
      ...r,
      createdAt: new Date(r.createdAt),
      updatedAt: new Date(),
    }));

    await saveAutoBccRules(session.user.id, rules);

    return NextResponse.json({
      rules,
      message: 'Rules updated successfully',
    });
  } catch (error) {
    console.error('Failed to update auto-bcc rules:', error);
    return NextResponse.json(
      { error: 'Failed to update rules' },
      { status: 500 }
    );
  }
}
