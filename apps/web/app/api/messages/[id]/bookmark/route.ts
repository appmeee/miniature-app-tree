import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { z } from "zod";

const updateSchema = z.object({
  isBookmarked: z.boolean(),
});

/**
 * PATCH /api/messages/[id]/bookmark
 *
 * Toggle bookmark status for a message.
 */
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
    const result = updateSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: result.error.message },
        { status: 400 },
      );
    }

    const { isBookmarked } = result.data;

    // Look up by Prisma id first, then by externalId (Matrix event IDs)
    let message = await prisma.message.findFirst({
      where: {
        id,
        userId: session.user.id,
      },
      select: { id: true },
    });

    if (!message) {
      message = await prisma.message.findFirst({
        where: {
          externalId: id,
          userId: session.user.id,
        },
        select: { id: true },
      });
    }

    if (!message) {
      return NextResponse.json(
        { error: "Message not found" },
        { status: 404 },
      );
    }

    await prisma.message.update({
      where: { id: message.id },
      data: { isBookmarked },
    });

    return NextResponse.json({
      success: true,
      message: { id, isBookmarked },
    });
  } catch (error) {
    console.error("Update message bookmark error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
