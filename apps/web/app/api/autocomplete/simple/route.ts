import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const simpleAutocompleteSchema = z.object({
  text: z.string().min(3),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = simpleAutocompleteSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ completion: "" });
  }

  // TODO: Integrate with OpenAI for real ghost text completions
  return NextResponse.json({ completion: "" });
}
