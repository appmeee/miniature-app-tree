import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ContactRuleType } from "@prisma/client";

const createRuleSchema = z.object({
  contactId: z.string().optional(),
  emailPattern: z.string().max(255).optional(),
  ruleType: z.enum(ContactRuleType),
  allowAutoReply: z.boolean().default(false),
  allowAutoCalendar: z.boolean().default(false),
  requireApproval: z.boolean().default(true),
  contextNotes: z.string().max(1000).optional(),
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const settings = await prisma.agentSettings.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });

  if (!settings) {
    return NextResponse.json({ contactRules: [] });
  }

  const contactRules = await prisma.agentContactRule.findMany({
    where: { agentSettingsId: settings.id },
    include: {
      contact: { select: { id: true, name: true, email: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ contactRules });
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const result = createRuleSchema.safeParse(body);

  if (!result.success) {
    return NextResponse.json(
      { error: "Invalid input", details: z.flattenError(result.error) },
      { status: 400 },
    );
  }

  const { contactId, emailPattern, ...ruleData } = result.data;

  if (!contactId && !emailPattern) {
    return NextResponse.json(
      { error: "Either contactId or emailPattern is required" },
      { status: 400 },
    );
  }

  // Verify contact belongs to user if contactId provided
  if (contactId) {
    const contact = await prisma.contact.findFirst({
      where: { id: contactId, userId: session.user.id },
    });
    if (!contact) {
      return NextResponse.json(
        { error: "Contact not found" },
        { status: 404 },
      );
    }
  }

  // Ensure agent settings exist
  const settings = await prisma.agentSettings.upsert({
    where: { userId: session.user.id },
    create: { userId: session.user.id },
    update: {},
    select: { id: true },
  });

  // Check for duplicate rules
  const existing = await prisma.agentContactRule.findFirst({
    where: {
      agentSettingsId: settings.id,
      ...(contactId ? { contactId } : { emailPattern }),
    },
  });

  if (existing) {
    return NextResponse.json(
      { error: "A rule already exists for this contact/pattern" },
      { status: 409 },
    );
  }

  const rule = await prisma.agentContactRule.create({
    data: {
      agentSettingsId: settings.id,
      contactId: contactId || null,
      emailPattern: emailPattern || null,
      ...ruleData,
    },
    include: {
      contact: { select: { id: true, name: true, email: true } },
    },
  });

  return NextResponse.json({ contactRule: rule }, { status: 201 });
}

export async function DELETE(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const ruleId = request.nextUrl.searchParams.get("id");
  if (!ruleId) {
    return NextResponse.json(
      { error: "Rule ID required" },
      { status: 400 },
    );
  }

  const settings = await prisma.agentSettings.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });

  if (!settings) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const deleted = await prisma.agentContactRule.deleteMany({
    where: { id: ruleId, agentSettingsId: settings.id },
  });

  if (deleted.count === 0) {
    return NextResponse.json({ error: "Rule not found" }, { status: 404 });
  }

  return NextResponse.json({ success: true });
}
