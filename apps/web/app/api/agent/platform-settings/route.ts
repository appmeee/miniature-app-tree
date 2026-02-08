import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ChannelType, ControlMode } from "@prisma/client";

const upsertSchema = z.object({
  platform: z.nativeEnum(ChannelType),
  enabled: z.boolean().default(true),
  controlModeOverride: z.nativeEnum(ControlMode).nullable().default(null),
  config: z.record(z.string(), z.any()).nullable().default(null),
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
    return NextResponse.json({ platformSettings: [] });
  }

  const platformSettings = await prisma.agentPlatformSettings.findMany({
    where: { agentSettingsId: settings.id },
    orderBy: { platform: "asc" },
  });

  return NextResponse.json({ platformSettings });
}

export async function PUT(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const result = upsertSchema.safeParse(body);

  if (!result.success) {
    return NextResponse.json(
      { error: "Invalid input", details: result.error.flatten() },
      { status: 400 },
    );
  }

  const { platform, enabled, controlModeOverride, config } = result.data;

  // Ensure agent settings exist
  const settings = await prisma.agentSettings.upsert({
    where: { userId: session.user.id },
    create: { userId: session.user.id },
    update: {},
    select: { id: true },
  });

  const platformSetting = await prisma.agentPlatformSettings.upsert({
    where: {
      agentSettingsId_platform: {
        agentSettingsId: settings.id,
        platform,
      },
    },
    create: {
      agentSettingsId: settings.id,
      platform,
      enabled,
      controlModeOverride,
      config: config === null ? Prisma.JsonNull : (config as Prisma.InputJsonValue),
    },
    update: {
      enabled,
      controlModeOverride,
      config: config === null ? Prisma.JsonNull : (config as Prisma.InputJsonValue),
    },
  });

  return NextResponse.json({ platformSetting });
}

export async function DELETE(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const platform = request.nextUrl.searchParams.get("platform");
  if (!platform) {
    return NextResponse.json(
      { error: "Platform required" },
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

  const deleted = await prisma.agentPlatformSettings.deleteMany({
    where: {
      agentSettingsId: settings.id,
      platform: platform as ChannelType,
    },
  });

  if (deleted.count === 0) {
    return NextResponse.json({ error: "Setting not found" }, { status: 404 });
  }

  return NextResponse.json({ success: true });
}
