import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { decryptCredentials } from "@/lib/security/encryption";
import { AIConnectionError } from "./connection-errors";
import {
  aiConnectionChoiceSchema,
  aiConnectionKindSchema,
  type AIConnectionChoice,
} from "./connection-options";

export type PersonAIConnection = AIConnectionChoice & { apiKey: string };

const storedCredentialsSchema = z.object({ apiKey: z.string().min(1) });

async function decryptApiKey(credentials: string): Promise<string> {
  let decrypted: unknown;
  try {
    decrypted = await decryptCredentials(credentials);
  } catch {
    throw new AIConnectionError("unreadable");
  }
  const parsed = storedCredentialsSchema.safeParse(decrypted);
  if (!parsed.success) throw new AIConnectionError("unreadable");
  return parsed.data.apiKey;
}

export async function loadAIConnection(
  userId: string,
): Promise<PersonAIConnection | null> {
  const row = await prisma.aiConnection.findUnique({
    where: { userId },
    select: {
      userId: true,
      kind: true,
      provider: true,
      model: true,
      credentials: true,
    },
  });
  if (!row) return null;
  if (row.userId !== userId) throw new AIConnectionError("unreadable");

  const kind = aiConnectionKindSchema.safeParse(row.kind);
  const choice = aiConnectionChoiceSchema.safeParse({
    provider: row.provider,
    model: row.model,
  });
  if (!kind.success || !choice.success || !row.credentials) {
    throw new AIConnectionError("unreadable");
  }

  const apiKey = await decryptApiKey(row.credentials);
  return { ...choice.data, apiKey };
}
