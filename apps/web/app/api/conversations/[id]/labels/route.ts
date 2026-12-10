import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import {
  addLabelToConversation,
  removeLabelFromConversation,
  getLabelsForConversation,
  setConversationLabels,
} from "@/lib/labels";

const addLabelSchema = z.object({
  labelId: z.string().min(1, "Label ID is required"),
});

const setLabelsSchema = z.object({
  labelIds: z.array(z.string()),
});

const removeLabelSchema = z.object({
  labelId: z.string().min(1, "Label ID is required"),
});

/**
 * Resolve conversation ID from various ID formats
 * - Matrix room IDs: "matrix:!roomId:server" -> look up in MatrixRoomMapping
 * - Direct room IDs: "!roomId:server" -> look up in MatrixRoomMapping
 * - Database IDs: return as-is
 */
async function resolveConversationId(id: string): Promise<string | null> {
  // Handle "matrix:" prefixed IDs
  if (id.startsWith("matrix:")) {
    const matrixRoomId = id.replace("matrix:", "");
    const roomMapping = await prisma.matrixRoomMapping.findUnique({
      where: { matrixRoomId },
      select: { conversationId: true },
    });
    return roomMapping?.conversationId || null;
  }

  // Handle direct Matrix room IDs (start with "!")
  if (id.startsWith("!")) {
    const roomMapping = await prisma.matrixRoomMapping.findUnique({
      where: { matrixRoomId: id },
      select: { conversationId: true },
    });
    return roomMapping?.conversationId || null;
  }

  // Assume it's a database conversation ID
  return id;
}

// GET /api/conversations/[id]/labels - Get all labels for a conversation
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    // Resolve Matrix room IDs to database conversation IDs
    const conversationId = await resolveConversationId(id);
    if (!conversationId) {
      // Matrix room not synced - return empty labels
      return NextResponse.json({ labels: [] });
    }

    const labels = await getLabelsForConversation(
      conversationId,
      session.user.id,
    );

    return NextResponse.json({ labels });
  } catch (error) {
    console.error("Conversation labels GET error:", error);

    if (error instanceof Error && error.message === "Conversation not found") {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

// POST /api/conversations/[id]/labels - Add a label to a conversation
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const result = addLabelSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid request data", details: result.error.issues },
        { status: 400 },
      );
    }

    // Resolve Matrix room IDs to database conversation IDs
    const conversationId = await resolveConversationId(id);
    if (!conversationId) {
      return NextResponse.json(
        { error: "Conversation not found (Matrix room not synced)" },
        { status: 404 },
      );
    }

    const conversationLabel = await addLabelToConversation(
      conversationId,
      result.data.labelId,
      session.user.id,
    );

    return NextResponse.json({ conversationLabel }, { status: 201 });
  } catch (error) {
    console.error("Conversation labels POST error:", error);

    if (error instanceof Error) {
      if (
        error.message === "Label not found" ||
        error.message === "Conversation not found"
      ) {
        return NextResponse.json({ error: error.message }, { status: 404 });
      }
    }

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request data", details: error.issues },
        { status: 400 },
      );
    }

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

// PUT /api/conversations/[id]/labels - Set all labels for a conversation (bulk)
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const result = setLabelsSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid request data", details: result.error.issues },
        { status: 400 },
      );
    }

    // Resolve Matrix room IDs to database conversation IDs
    const conversationId = await resolveConversationId(id);
    if (!conversationId) {
      return NextResponse.json(
        { error: "Conversation not found (Matrix room not synced)" },
        { status: 404 },
      );
    }

    await setConversationLabels(
      conversationId,
      result.data.labelIds,
      session.user.id,
    );

    // Return updated labels
    const labels = await getLabelsForConversation(
      conversationId,
      session.user.id,
    );

    return NextResponse.json({ labels });
  } catch (error) {
    console.error("Conversation labels PUT error:", error);

    if (error instanceof Error) {
      if (error.message === "Conversation not found") {
        return NextResponse.json({ error: error.message }, { status: 404 });
      }
      if (error.message.includes("Invalid label IDs")) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
    }

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request data", details: error.issues },
        { status: 400 },
      );
    }

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

// DELETE /api/conversations/[id]/labels - Remove a label from a conversation
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const labelId = searchParams.get("labelId");

    // Resolve Matrix room IDs to database conversation IDs
    const conversationId = await resolveConversationId(id);
    if (!conversationId) {
      return NextResponse.json(
        { error: "Conversation not found (Matrix room not synced)" },
        { status: 404 },
      );
    }

    if (!labelId) {
      // Try to get from body as fallback
      try {
        const body = await request.json();
        const result = removeLabelSchema.safeParse(body);
        if (result.success) {
          await removeLabelFromConversation(
            conversationId,
            result.data.labelId,
            session.user.id,
          );
          return NextResponse.json({ success: true });
        }
      } catch {
        // Body parsing failed, labelId is required in query
      }
      return NextResponse.json(
        { error: "labelId query parameter or body is required" },
        { status: 400 },
      );
    }

    await removeLabelFromConversation(conversationId, labelId, session.user.id);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Conversation labels DELETE error:", error);

    if (error instanceof Error) {
      if (
        error.message === "Label not found" ||
        error.message === "Conversation not found"
      ) {
        return NextResponse.json({ error: error.message }, { status: 404 });
      }
    }

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
