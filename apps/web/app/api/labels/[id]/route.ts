import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { z } from "zod";
import {
  getLabelById,
  updateLabel,
  deleteLabel,
  getLabelStats,
  updateLabelSchema,
} from "@/lib/labels";

// GET /api/labels/[id] - Get a single label with stats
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

    const label = await getLabelById(id, session.user.id);

    if (!label) {
      return NextResponse.json({ error: "Label not found" }, { status: 404 });
    }

    // Include usage stats
    const stats = await getLabelStats(id, session.user.id);

    return NextResponse.json({
      label: {
        ...label,
        conversationCount: stats.conversationCount,
      },
    });
  } catch (error) {
    console.error("Label GET error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

// PATCH /api/labels/[id] - Update a label
export async function PATCH(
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
    const result = updateLabelSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid request data", details: result.error.issues },
        { status: 400 },
      );
    }

    const label = await updateLabel(id, session.user.id, result.data);

    return NextResponse.json({ label });
  } catch (error) {
    console.error("Label PATCH error:", error);

    if (error instanceof Error) {
      if (error.message === "Label not found") {
        return NextResponse.json({ error: error.message }, { status: 404 });
      }
      if (error.message.includes("already exists")) {
        return NextResponse.json({ error: error.message }, { status: 409 });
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

// DELETE /api/labels/[id] - Delete a label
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

    await deleteLabel(id, session.user.id);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Label DELETE error:", error);

    if (error instanceof Error && error.message === "Label not found") {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
