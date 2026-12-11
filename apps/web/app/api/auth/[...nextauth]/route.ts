import type { NextRequest } from "next/server";
import { handlers } from "@/auth";
import { requestForSignInHandlers } from "@/lib/auth/current-session-cookie";

export async function GET(request: NextRequest): Promise<Response> {
  return handlers.GET(await requestForSignInHandlers(request));
}

export async function POST(request: NextRequest): Promise<Response> {
  return handlers.POST(await requestForSignInHandlers(request));
}
