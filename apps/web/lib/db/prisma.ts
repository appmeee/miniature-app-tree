import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool, type PoolClient } from "pg";
import { isDatabaseConfigured } from "@/lib/site/database-configured";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

type ConnectCallback = (
  err: Error | undefined,
  client: PoolClient | undefined,
  done: (release?: unknown) => void,
) => void;

const missingAddressError = () =>
  new Error("DATABASE_URL environment variable is not set");

class PoolWithoutAddress extends Pool {
  override connect(): Promise<PoolClient>;
  override connect(callback: ConnectCallback): void;
  override connect(callback?: ConnectCallback): Promise<PoolClient> | void {
    if (!callback) {
      return Promise.reject(missingAddressError());
    }
    callback(missingAddressError(), undefined, () => undefined);
  }
}

function createPool() {
  const connectionString = process.env.DATABASE_URL;
  if (!isDatabaseConfigured()) {
    return new PoolWithoutAddress();
  }

  return new Pool({
    connectionString,
    max: 50, // Increase connection pool size (default was 10)
    idleTimeoutMillis: 30000, // Close idle connections after 30s
    connectionTimeoutMillis: 10000, // Fail after 10s if no connection available
    ssl: {
      rejectUnauthorized: false, // For development with self-signed certs
    },
  });
}

function createPrismaClient() {
  const adapter = new PrismaPg(createPool());
  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
