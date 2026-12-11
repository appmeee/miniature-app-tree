import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import {
  decryptCredentials,
  encryptCredentials,
} from "@/lib/security/encryption";
import { AIConnectionError } from "./connection-errors";
import {
  AI_CONNECTION_KIND_API_KEY,
  aiConnectionChoiceSchema,
  aiConnectionKindSchema,
  type AIConnectionChoice,
} from "./connection-options";

export type PersonAIConnection = AIConnectionChoice & { apiKey: string };

export type UsableAIConnectionSummary = AIConnectionChoice & {
  state: "usable";
  keyLastFour: string;
  savedAt: string;
};

export type AIConnectionSummary =
  | UsableAIConnectionSummary
  | { state: "unusable"; savedAt: string };

const storedCredentialsSchema = z.object({ apiKey: z.string().min(1) });

const MISSING_TABLE_CODE = "P2021";

export function isMissingAIConnectionTable(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === MISSING_TABLE_CODE
  );
}

const summarySelect = {
  provider: true,
  model: true,
  keyLastFour: true,
  updatedAt: true,
} as const;

interface SummaryRow {
  provider: string;
  model: string | null;
  keyLastFour: string | null;
  updatedAt: Date;
}

function toSummary(row: SummaryRow): UsableAIConnectionSummary | null {
  const choice = aiConnectionChoiceSchema.safeParse({
    provider: row.provider,
    model: row.model,
  });
  if (!choice.success || !row.keyLastFour) return null;
  return {
    state: "usable",
    ...choice.data,
    keyLastFour: row.keyLastFour,
    savedAt: row.updatedAt.toISOString(),
  };
}

const storedConnectionSelect = {
  userId: true,
  kind: true,
  provider: true,
  model: true,
  credentials: true,
} as const;

interface StoredConnectionRow {
  userId: string;
  kind: string;
  provider: string;
  model: string | null;
  credentials: string | null;
}

function lastFour(apiKey: string): string {
  return apiKey.slice(-4);
}

export async function saveAIConnection(
  userId: string,
  connection: PersonAIConnection,
): Promise<UsableAIConnectionSummary> {
  const data = {
    kind: AI_CONNECTION_KIND_API_KEY,
    provider: connection.provider,
    model: connection.model,
    credentials: await encryptCredentials({ apiKey: connection.apiKey }),
    keyLastFour: lastFour(connection.apiKey),
  };
  const row = await prisma.aiConnection.upsert({
    where: { userId },
    create: { userId, ...data },
    update: data,
    select: summarySelect,
  });
  const summary = toSummary(row);
  if (!summary) throw new AIConnectionError("unreadable");
  return summary;
}

export async function getAIConnectionSummary(
  userId: string,
): Promise<AIConnectionSummary | null> {
  const row = await prisma.aiConnection.findUnique({
    where: { userId },
    select: { ...storedConnectionSelect, keyLastFour: true, updatedAt: true },
  });
  if (!row) return null;

  const unusable = {
    state: "unusable",
    savedAt: row.updatedAt.toISOString(),
  } as const;
  let connection: PersonAIConnection;
  try {
    connection = await readStoredConnection(userId, row);
  } catch (error) {
    if (error instanceof AIConnectionError) return unusable;
    throw error;
  }

  const summary = toSummary({
    provider: connection.provider,
    model: connection.model,
    keyLastFour: row.keyLastFour ?? lastFour(connection.apiKey),
    updatedAt: row.updatedAt,
  });
  return summary ?? unusable;
}

export async function removeAIConnection(userId: string): Promise<boolean> {
  const { count } = await prisma.aiConnection.deleteMany({
    where: { userId },
  });
  return count > 0;
}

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

export async function canStoreAIConnections(userId: string): Promise<boolean> {
  try {
    await prisma.aiConnection.findUnique({
      where: { userId },
      select: { userId: true },
    });
    return true;
  } catch (error) {
    if (isMissingAIConnectionTable(error)) return false;
    throw error;
  }
}

async function findStoredConnection(
  userId: string,
): Promise<StoredConnectionRow | null> {
  try {
    return await prisma.aiConnection.findUnique({
      where: { userId },
      select: storedConnectionSelect,
    });
  } catch (error) {
    if (isMissingAIConnectionTable(error)) return null;
    throw error;
  }
}

export async function loadAIConnection(
  userId: string,
): Promise<PersonAIConnection | null> {
  const row = await findStoredConnection(userId);
  if (!row) return null;
  return readStoredConnection(userId, row);
}

async function readStoredConnection(
  userId: string,
  row: StoredConnectionRow,
): Promise<PersonAIConnection> {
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
