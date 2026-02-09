import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { z } from "zod";

const querySchema = z.object({
  limit: z.coerce.number().min(1).max(100).default(20),
  status: z.enum(["all", "active", "resolved"]).default("all"),
});

const createIncidentSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().optional(),
  severity: z.enum(["MINOR", "MAJOR", "CRITICAL"]),
  status: z.enum(["INVESTIGATING", "IDENTIFIED", "MONITORING", "RESOLVED"]),
  services: z.array(z.string()).min(1),
  startedAt: z.string().datetime().optional(),
});

const updateIncidentSchema = z.object({
  id: z.string(),
  message: z.string().min(1),
  status: z.enum(["INVESTIGATING", "IDENTIFIED", "MONITORING", "RESOLVED"]),
});

// GET /api/status/incidents - Public endpoint for incident history
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const result = querySchema.safeParse({
      limit: searchParams.get("limit") || 20,
      status: searchParams.get("status") || "all",
    });

    if (!result.success) {
      return NextResponse.json(
        { error: result.error.message },
        { status: 400 },
      );
    }

    const { limit, status } = result.data;

    const where =
      status === "all"
        ? {}
        : status === "active"
          ? { status: { not: "RESOLVED" as const } }
          : { status: "RESOLVED" as const };

    const incidents = await prisma.incident.findMany({
      where,
      orderBy: { startedAt: "desc" },
      take: limit,
      include: {
        updates: {
          orderBy: { createdAt: "desc" },
          take: 5,
        },
      },
    });

    return NextResponse.json({
      incidents: incidents.map((incident) => ({
        id: incident.id,
        title: incident.title,
        description: incident.description,
        severity: incident.severity.toLowerCase(),
        status: incident.status.toLowerCase(),
        services: incident.services,
        startedAt: incident.startedAt.toISOString(),
        resolvedAt: incident.resolvedAt?.toISOString() || null,
        duration: incident.resolvedAt
          ? Math.round(
              (incident.resolvedAt.getTime() - incident.startedAt.getTime()) /
                60000,
            )
          : null,
        updates: incident.updates.map((update) => ({
          id: update.id,
          message: update.message,
          status: update.status.toLowerCase(),
          createdAt: update.createdAt.toISOString(),
        })),
      })),
    });
  } catch (error) {
    console.error("Incidents fetch error:", error);
    return NextResponse.json(
      { error: "Failed to fetch incidents" },
      { status: 500 },
    );
  }
}

// POST /api/status/incidents - Admin endpoint for creating/updating incidents
export async function POST(request: NextRequest) {
  try {
    // Require authentication for creating/updating incidents
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Restrict to admin users via ADMIN_EMAILS env var
    const adminEmails = (process.env.ADMIN_EMAILS || "").split(",").filter(Boolean);
    if (!session.user.email || !adminEmails.includes(session.user.email)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();

    // Check if this is an update (has id and message) or new incident
    if (body.id && body.message) {
      const result = updateIncidentSchema.safeParse(body);
      if (!result.success) {
        return NextResponse.json(
          { error: result.error.message },
          { status: 400 },
        );
      }

      const { id, message, status } = result.data;

      // Create incident update
      const update = await prisma.incidentUpdate.create({
        data: {
          incidentId: id,
          message,
          status,
        },
      });

      // Update incident status
      const incident = await prisma.incident.update({
        where: { id },
        data: {
          status,
          resolvedAt: status === "RESOLVED" ? new Date() : undefined,
        },
        include: { updates: { orderBy: { createdAt: "desc" } } },
      });

      // TODO: Notify subscribers when status changes

      return NextResponse.json({
        incident: {
          id: incident.id,
          title: incident.title,
          status: incident.status.toLowerCase(),
          resolvedAt: incident.resolvedAt?.toISOString() || null,
        },
        update: {
          id: update.id,
          message: update.message,
          status: update.status.toLowerCase(),
          createdAt: update.createdAt.toISOString(),
        },
      });
    } else {
      // Create new incident
      const result = createIncidentSchema.safeParse(body);
      if (!result.success) {
        return NextResponse.json(
          { error: result.error.message },
          { status: 400 },
        );
      }

      const { title, description, severity, status, services, startedAt } =
        result.data;

      const incident = await prisma.incident.create({
        data: {
          title,
          description,
          severity,
          status,
          services,
          startedAt: startedAt ? new Date(startedAt) : new Date(),
          updates: {
            create: {
              message: `Incident created: ${title}`,
              status,
            },
          },
        },
        include: { updates: true },
      });

      // TODO: Notify subscribers of new incident

      return NextResponse.json(
        {
          incident: {
            id: incident.id,
            title: incident.title,
            description: incident.description,
            severity: incident.severity.toLowerCase(),
            status: incident.status.toLowerCase(),
            services: incident.services,
            startedAt: incident.startedAt.toISOString(),
            createdAt: incident.createdAt.toISOString(),
          },
        },
        { status: 201 },
      );
    }
  } catch (error) {
    console.error("Incident creation error:", error);
    return NextResponse.json(
      { error: "Failed to process incident" },
      { status: 500 },
    );
  }
}
