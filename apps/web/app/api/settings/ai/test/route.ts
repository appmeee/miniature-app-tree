import { NextResponse } from "next/server";
import { checkAIConnection } from "@/lib/ai/connection-check";
import {
  connectionFailureResponse,
  databaseUpdateNeededResponse,
  invalidConnectionRequestResponse,
  readConnectionRequest,
} from "@/lib/ai/connection-request";
import { canStoreAIConnections } from "@/lib/ai/connection-store";
import { checkRateLimit, rateLimiters } from "@/lib/security/rate-limit";
import { requireSecureSession } from "@/lib/security/session-guard";

export async function POST(request: Request) {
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

  return NextResponse.json({
    ok: true,
    provider: connection.provider,
    model: connection.model,
  });
}
