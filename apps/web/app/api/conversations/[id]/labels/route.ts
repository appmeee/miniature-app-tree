import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { z } from 'zod'
import {
  addLabelToConversation,
  removeLabelFromConversation,
  getLabelsForConversation,
  setConversationLabels,
} from '@/lib/labels'

const addLabelSchema = z.object({
  labelId: z.string().min(1, 'Label ID is required'),
})

const setLabelsSchema = z.object({
  labelIds: z.array(z.string()),
})

const removeLabelSchema = z.object({
  labelId: z.string().min(1, 'Label ID is required'),
})

// GET /api/conversations/[id]/labels - Get all labels for a conversation
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id: conversationId } = await params

    const labels = await getLabelsForConversation(conversationId, session.user.id)

    return NextResponse.json({ labels })
  } catch (error) {
    console.error('Conversation labels GET error:', error)

    if (error instanceof Error && error.message === 'Conversation not found') {
      return NextResponse.json({ error: error.message }, { status: 404 })
    }

    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// POST /api/conversations/[id]/labels - Add a label to a conversation
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id: conversationId } = await params
    const body = await request.json()
    const result = addLabelSchema.safeParse(body)

    if (!result.success) {
      return NextResponse.json(
        { error: 'Invalid request data', details: result.error.errors },
        { status: 400 }
      )
    }

    const conversationLabel = await addLabelToConversation(
      conversationId,
      result.data.labelId,
      session.user.id
    )

    return NextResponse.json({ conversationLabel }, { status: 201 })
  } catch (error) {
    console.error('Conversation labels POST error:', error)

    if (error instanceof Error) {
      if (
        error.message === 'Label not found' ||
        error.message === 'Conversation not found'
      ) {
        return NextResponse.json({ error: error.message }, { status: 404 })
      }
    }

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid request data', details: error.errors },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// PUT /api/conversations/[id]/labels - Set all labels for a conversation (bulk)
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id: conversationId } = await params
    const body = await request.json()
    const result = setLabelsSchema.safeParse(body)

    if (!result.success) {
      return NextResponse.json(
        { error: 'Invalid request data', details: result.error.errors },
        { status: 400 }
      )
    }

    await setConversationLabels(
      conversationId,
      result.data.labelIds,
      session.user.id
    )

    // Return updated labels
    const labels = await getLabelsForConversation(conversationId, session.user.id)

    return NextResponse.json({ labels })
  } catch (error) {
    console.error('Conversation labels PUT error:', error)

    if (error instanceof Error) {
      if (error.message === 'Conversation not found') {
        return NextResponse.json({ error: error.message }, { status: 404 })
      }
      if (error.message.includes('Invalid label IDs')) {
        return NextResponse.json({ error: error.message }, { status: 400 })
      }
    }

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid request data', details: error.errors },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// DELETE /api/conversations/[id]/labels - Remove a label from a conversation
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id: conversationId } = await params
    const { searchParams } = new URL(request.url)
    const labelId = searchParams.get('labelId')

    if (!labelId) {
      // Try to get from body as fallback
      try {
        const body = await request.json()
        const result = removeLabelSchema.safeParse(body)
        if (result.success) {
          await removeLabelFromConversation(
            conversationId,
            result.data.labelId,
            session.user.id
          )
          return NextResponse.json({ success: true })
        }
      } catch {
        // Body parsing failed, labelId is required in query
      }
      return NextResponse.json(
        { error: 'labelId query parameter or body is required' },
        { status: 400 }
      )
    }

    await removeLabelFromConversation(conversationId, labelId, session.user.id)

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Conversation labels DELETE error:', error)

    if (error instanceof Error) {
      if (
        error.message === 'Label not found' ||
        error.message === 'Conversation not found'
      ) {
        return NextResponse.json({ error: error.message }, { status: 404 })
      }
    }

    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
