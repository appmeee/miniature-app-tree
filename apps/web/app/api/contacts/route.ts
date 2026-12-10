import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { decryptAny } from "@/lib/security/encryption";
import { z } from "zod";

// Input validation schemas
const createContactSchema = z.object({
  email: z.string().email().optional(),
  name: z.string().min(1).max(100),
  avatarUrl: z.string().url().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

const updateContactSchema = z.object({
  id: z.string(),
  email: z.string().email().optional(),
  name: z.string().min(1).max(100).optional(),
  avatarUrl: z.string().url().optional().nullable(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

// GET /api/contacts - List all contacts for the user
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search");
    const sortBy = searchParams.get("sortBy") || "name"; // name, email, recent
    const limit = Math.min(parseInt(searchParams.get("limit") || "100"), 500);
    const offset = parseInt(searchParams.get("offset") || "0");

    // Build where clause
    const where: any = { userId: session.user.id };

    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
      ];
    }

    // Build orderBy
    let orderBy: any = { name: "asc" };
    if (sortBy === "email") {
      orderBy = { email: "asc" };
    } else if (sortBy === "recent") {
      orderBy = { updatedAt: "desc" };
    } else if (sortBy === "frequent") {
      orderBy = { conversations: { _count: "desc" } };
    }

    // Fetch contacts with conversation count
    const [contacts, total] = await Promise.all([
      prisma.contact.findMany({
        where,
        orderBy,
        take: limit,
        skip: offset,
        include: {
          _count: {
            select: { conversations: true },
          },
        },
      }),
      prisma.contact.count({ where }),
    ]);

    // Format response — decrypt encrypted fields
    const formattedContacts = await Promise.all(
      contacts.map(async (contact) => {
        let name = contact.name;
        let email = contact.email;
        try {
          if (name) name = await decryptAny(name);
        } catch {
          // Keep original value if decryption fails
        }
        try {
          if (email) email = await decryptAny(email);
        } catch {
          // Keep original value if decryption fails
        }
        return {
          id: contact.id,
          name,
          email,
          avatarUrl: contact.avatarUrl,
          metadata: contact.metadata,
          conversationCount: contact._count.conversations,
          createdAt: contact.createdAt,
          updatedAt: contact.updatedAt,
        };
      }),
    );

    return NextResponse.json({
      contacts: formattedContacts,
      total,
      hasMore: offset + contacts.length < total,
    });
  } catch (error) {
    console.error("Contacts API error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

// POST /api/contacts - Create a new contact
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const data = createContactSchema.parse(body);

    // Check for duplicate email
    if (data.email) {
      const existing = await prisma.contact.findUnique({
        where: {
          userId_email: {
            userId: session.user.id,
            email: data.email,
          },
        },
      });
      if (existing) {
        return NextResponse.json(
          {
            error: "Contact with this email already exists",
            existingId: existing.id,
          },
          { status: 409 },
        );
      }
    }

    const contact = await prisma.contact.create({
      data: {
        userId: session.user.id,
        name: data.name,
        email: data.email,
        avatarUrl: data.avatarUrl,
        metadata: data.metadata as any,
      },
    });

    return NextResponse.json({ contact }, { status: 201 });
  } catch (error) {
    console.error("Create contact error:", error);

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

// PUT /api/contacts - Update a contact
export async function PUT(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const data = updateContactSchema.parse(body);

    // Verify ownership
    const existing = await prisma.contact.findFirst({
      where: {
        id: data.id,
        userId: session.user.id,
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Contact not found" }, { status: 404 });
    }

    // Check for duplicate email if changing email
    if (data.email && data.email !== existing.email) {
      const duplicate = await prisma.contact.findUnique({
        where: {
          userId_email: {
            userId: session.user.id,
            email: data.email,
          },
        },
      });
      if (duplicate) {
        return NextResponse.json(
          { error: "Another contact with this email already exists" },
          { status: 409 },
        );
      }
    }

    const contact = await prisma.contact.update({
      where: { id: data.id },
      data: {
        ...(data.name && { name: data.name }),
        ...(data.email !== undefined && { email: data.email }),
        ...(data.avatarUrl !== undefined && { avatarUrl: data.avatarUrl }),
        ...(data.metadata && { metadata: data.metadata as any }),
      },
    });

    return NextResponse.json({ contact });
  } catch (error) {
    console.error("Update contact error:", error);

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

// DELETE /api/contacts - Delete a contact
export async function DELETE(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { error: "Contact ID required" },
        { status: 400 },
      );
    }

    // Verify ownership
    const existing = await prisma.contact.findFirst({
      where: {
        id,
        userId: session.user.id,
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Contact not found" }, { status: 404 });
    }

    await prisma.contact.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Delete contact error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
