# New API Endpoint

Create a new API endpoint: $ARGUMENTS

## Template

```typescript
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
import { z } from "zod";

// 1. Define schema
const schema = z.object({
  // Add fields here
});

export async function POST(request: Request) {
  // 2. Auth check
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // 3. Parse and validate input
  const body = await request.json();
  const result = schema.safeParse(body);
  if (!result.success) {
    return NextResponse.json({ error: result.error.message }, { status: 400 });
  }

  // 4. Business logic
  try {
    const data = await prisma.model.create({
      data: {
        userId: session.user.id,
        ...result.data,
      },
    });

    return NextResponse.json(data);
  } catch (error) {
    console.error("API error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
```

## Checklist

- [ ] Auth check at the start
- [ ] Zod schema for input validation
- [ ] Proper error responses (400, 401, 500)
- [ ] Audit logging for sensitive operations
- [ ] Rate limiting if needed
- [ ] TypeScript types are correct
