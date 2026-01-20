/**
 * Auto-Bcc Rule API
 *
 * PATCH - Update a specific rule
 * DELETE - Delete a specific rule
 */

import { auth } from '@/auth';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAutoBccRules, saveAutoBccRules } from '@/lib/email/auto-bcc';

// Schema for updating a rule
const updateRuleSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  bccAddress: z.string().email().optional(),
  isEnabled: z.boolean().optional(),
  conditions: z
    .array(
      z.object({
        field: z.enum(['to', 'from', 'subject', 'domain', 'label']),
        operator: z.enum(['contains', 'equals', 'starts_with', 'ends_with', 'matches']),
        value: z.string().min(1),
        negate: z.boolean().optional(),
      })
    )
    .optional(),
});

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * PATCH /api/settings/auto-bcc/[id]
 * Update a specific auto-bcc rule
 */
export async function PATCH(request: Request, context: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    const body = await request.json();
    const result = updateRuleSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: 'Invalid request', details: result.error.format() },
        { status: 400 }
      );
    }

    const rules = await getAutoBccRules(session.user.id);
    const ruleIndex = rules.findIndex((r) => r.id === id);

    if (ruleIndex === -1) {
      return NextResponse.json({ error: 'Rule not found' }, { status: 404 });
    }

    // Update the rule
    const updatedRule = {
      ...rules[ruleIndex],
      ...result.data,
      updatedAt: new Date(),
    };

    rules[ruleIndex] = updatedRule;
    await saveAutoBccRules(session.user.id, rules);

    return NextResponse.json({
      rule: updatedRule,
      message: 'Rule updated successfully',
    });
  } catch (error) {
    console.error('Failed to update auto-bcc rule:', error);
    return NextResponse.json(
      { error: 'Failed to update rule' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/settings/auto-bcc/[id]
 * Delete a specific auto-bcc rule
 */
export async function DELETE(request: Request, context: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    const rules = await getAutoBccRules(session.user.id);
    const ruleIndex = rules.findIndex((r) => r.id === id);

    if (ruleIndex === -1) {
      return NextResponse.json({ error: 'Rule not found' }, { status: 404 });
    }

    // Remove the rule
    rules.splice(ruleIndex, 1);
    await saveAutoBccRules(session.user.id, rules);

    return NextResponse.json({
      message: 'Rule deleted successfully',
    });
  } catch (error) {
    console.error('Failed to delete auto-bcc rule:', error);
    return NextResponse.json(
      { error: 'Failed to delete rule' },
      { status: 500 }
    );
  }
}
