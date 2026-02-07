import { auth } from "@/auth";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const text = body.text as string | undefined;

  if (!text || text.trim().length < 3) {
    return NextResponse.json({ completion: "" });
  }

  // TODO: Integrate with OpenAI for real ghost text completions
  // For now, return empty to indicate no suggestion available
  return NextResponse.json({ completion: "" });
}
