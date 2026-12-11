import type { NextRequest } from "next/server";
import { handlers } from "@/auth";
import { answerWithCurrentSessionOnly } from "@/lib/auth/current-session-cookie";

export async function GET(request: NextRequest): Promise<Response> {
  return answerWithCurrentSessionOnly(request, handlers.GET);
}

export async function POST(request: NextRequest): Promise<Response> {
  return answerWithCurrentSessionOnly(request, handlers.POST);
}
