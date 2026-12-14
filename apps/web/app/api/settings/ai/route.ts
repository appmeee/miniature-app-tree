import { NextResponse } from "next/server";
import { checkAIConnection } from "@/lib/ai/connection-check";
import {
  connectionFailureResponse,
  databaseUpdateNeededResponse,
  invalidConnectionRequestResponse,
  readConnectionRequest,
} from "@/lib/ai/connection-request";
import {
  canStoreAIConnections,
  getAIConnectionSummary,
  isMissingAIConnectionTable,
  removeAIConnection,
  saveAIConnection,
} from "@/lib/ai/connection-store";
import { auditLogger } from "@/lib/monitoring/audit-logger";
import { checkRateLimit, rateLimiters } from "@/lib/security/rate-limit";
import { requireSecureSession } from "@/lib/security/session-guard";

export async function GET(request: Request) {
  const guard = await requireSecureSession(request);
  if (!guard.valid) return guard.response;

  const limited = await checkRateLimit(
    request,
    rateLimiters.apiRead,
    guard.userId,
  );
  if (limited) return limited;

  try {
    const connection = await getAIConnectionSummary(guard.userId);
    return NextResponse.json({ connection });
  } catch (error) {
    if (!isMissingAIConnectionTable(error)) throw error;
    return NextResponse.json({ connection: null, databaseUpdateNeeded: true });
  }
}

export async function PUT(request: Request) {
  const guard = await requireSecureSession(request);
  if (!guard.valid) return guard.response;

  const limited = await checkRateLimit(
    request,
    rateLimiters.aiConnectionKeys,
    guard.userId,
  );
  if (limited) return limited;

  const connection = await readConnectionRequest(request);
  if (!connection) return invalidConnectionRequestResponse();

  if (!(await canStoreAIConnections(guard.userId))) {
    return databaseUpdateNeededResponse();
  }

  try {
    await checkAIConnection(connection);
  } catch (error) {
    return connectionFailureResponse(error, "checking");
  }

  let saved;
  try {
    saved = await saveAIConnection(guard.userId, connection);
  } catch (error) {
    return connectionFailureResponse(error, "saving");
  }

  await auditLogger.log({
    userId: guard.userId,
    action: "SETTINGS_CHANGED",
    level: "SECURITY",
    message: "Connected their own AI",
    resource: "aiConnection",
    metadata: { provider: saved.provider, model: saved.model },
  });

  return NextResponse.json({ connection: saved });
}

export async function DELETE(request: Request) {
  const guard = await requireSecureSession(request);
  if (!guard.valid) return guard.response;

  const limited = await checkRateLimit(
    request,
    rateLimiters.apiWrite,
    guard.userId,
  );
  if (limited) return limited;

  let removed: boolean;
  try {
    removed = await removeAIConnection(guard.userId);
  } catch (error) {
    if (!isMissingAIConnectionTable(error)) throw error;
    return databaseUpdateNeededResponse();
  }

  if (removed) {
    await auditLogger.log({
      userId: guard.userId,
      action: "SETTINGS_CHANGED",
      level: "SECURITY",
      message: "Removed their own AI connection",
      resource: "aiConnection",
    });
  }

  return NextResponse.json({ removed });
}
