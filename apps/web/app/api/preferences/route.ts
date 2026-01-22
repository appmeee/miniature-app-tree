import { auth } from '@/auth'
import { prisma } from '@/lib/db/prisma'
import { NextResponse } from 'next/server'
import { z } from 'zod'

// ═══════════════════════════════════════════════════════════════════════════
// VALIDATION SCHEMAS
// ═══════════════════════════════════════════════════════════════════════════

const customLabelSchema = z.object({
  name: z.string().min(1).max(50),
  prompt: z.string().min(1).max(500),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
})

const updatePreferencesSchema = z.object({
  // Timezone (IANA format, e.g., "America/Los_Angeles")
  timezone: z.string().nullable().optional(),

  // Auto Bcc
  autoBccEnabled: z.boolean().optional(),
  autoBccEmail: z.string().email().nullable().optional(),
  autoBccExcludeDomains: z.array(z.string()).optional(),
  autoBccExcludeEmails: z.array(z.string().email()).optional(),

  // Auto Labels - Built-in
  autoLabelsEnabled: z.boolean().optional(),
  autoLabelMarketing: z.boolean().optional(),
  autoLabelNews: z.boolean().optional(),
  autoLabelPitch: z.boolean().optional(),
  autoLabelSocial: z.boolean().optional(),

  // Auto Labels - Custom
  customLabels: z.array(customLabelSchema).optional(),

  // Auto Reminders
  autoRemindersEnabled: z.boolean().optional(),
  defaultReminderDays: z.number().min(1).max(30).optional(),

  // Auto Drafts
  autoDraftsEnabled: z.boolean().optional(),
  autoDraftStyle: z.enum(['professional', 'casual', 'formal']).optional(),
  autoDraftSignature: z.string().max(500).nullable().optional(),
})

// ═══════════════════════════════════════════════════════════════════════════
// GET - Retrieve user preferences
// ═══════════════════════════════════════════════════════════════════════════

export async function GET() {
  const session = await auth()
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    // Get or create preferences for user
    let preferences = await prisma.userPreferences.findUnique({
      where: { userId: session.user.id },
    })

    if (!preferences) {
      // Create default preferences
      preferences = await prisma.userPreferences.create({
        data: {
          userId: session.user.id,
        },
      })
    }

    return NextResponse.json({ preferences })
  } catch (error) {
    console.error('Failed to get preferences:', error)
    return NextResponse.json(
      { error: 'Failed to get preferences' },
      { status: 500 }
    )
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// PATCH - Update user preferences
// ═══════════════════════════════════════════════════════════════════════════

export async function PATCH(request: Request) {
  const session = await auth()
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const body = await request.json()
    const result = updatePreferencesSchema.safeParse(body)

    if (!result.success) {
      return NextResponse.json(
        { error: 'Invalid input', details: result.error.flatten() },
        { status: 400 }
      )
    }

    const data = result.data

    // Upsert preferences
    const preferences = await prisma.userPreferences.upsert({
      where: { userId: session.user.id },
      create: {
        userId: session.user.id,
        ...data,
      },
      update: data,
    })

    return NextResponse.json({ preferences })
  } catch (error) {
    console.error('Failed to update preferences:', error)
    return NextResponse.json(
      { error: 'Failed to update preferences' },
      { status: 500 }
    )
  }
}
