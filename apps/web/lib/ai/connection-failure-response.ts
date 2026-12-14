import { NextResponse } from "next/server";
import {
  AI_CONNECTION_FAILURE_MESSAGES,
  AIConnectionError,
} from "./connection-errors";

export function aiConnectionFailureResponse(
  error: unknown,
): NextResponse | null {
  if (!(error instanceof AIConnectionError)) return null;
  return NextResponse.json(
    {
      error: AI_CONNECTION_FAILURE_MESSAGES[error.reason],
      reason: error.reason,
      aiConnection: true,
    },
    { status: 422 },
  );
}
