import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Pool, PoolConfig } from "pg";

const { createdPools } = vi.hoisted(() => {
  const pools: Array<{ config: PoolConfig | undefined; pool: Pool }> = [];
  return { createdPools: pools };
});

vi.mock("pg", async (importOriginal) => {
  const actual = await importOriginal<typeof import("pg")>();
  class RecordingPool extends actual.Pool {
    constructor(config?: PoolConfig) {
      super(config);
      createdPools.push({ config, pool: this });
    }
  }
  return { ...actual, Pool: RecordingPool };
});

const missingAddressMessage = "DATABASE_URL environment variable is not set";
const testAddress = "postgresql://app@db.example.test:5432/app";

const loadPrismaModule = () => import("../prisma");

describe("lib/db/prisma", () => {
  beforeEach(() => {
    Reflect.deleteProperty(globalThis, "prisma");
    createdPools.length = 0;
    vi.resetModules();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    Reflect.deleteProperty(globalThis, "prisma");
  });

  describe("with no DATABASE_URL", () => {
    beforeEach(() => {
      vi.stubEnv("DATABASE_URL", undefined);
    });

    it("imports without throwing", async () => {
      await expect(loadPrismaModule()).resolves.toHaveProperty("prisma");
    });

    it("rejects a query with the missing address message", async () => {
      const { prisma } = await loadPrismaModule();
      await expect(
        prisma.user.findUnique({ where: { id: "nobody" } }),
      ).rejects.toThrow(missingAddressMessage);
    });

    it("rejects a transaction with the missing address message", async () => {
      const { prisma } = await loadPrismaModule();
      await expect(
        prisma.$transaction((tx) => tx.user.findUnique({ where: { id: "nobody" } })),
      ).rejects.toThrow(missingAddressMessage);
    });

    it("opens no connection when a query is made", async () => {
      const { prisma } = await loadPrismaModule();
      await prisma.user.findUnique({ where: { id: "nobody" } }).catch(() => null);
      expect(createdPools).toHaveLength(1);
      expect(createdPools[0].pool.totalCount).toBe(0);
    });
  });

  describe("with DATABASE_URL set", () => {
    beforeEach(() => {
      vi.stubEnv("DATABASE_URL", testAddress);
    });

    it("builds the pool with the same options as before", async () => {
      await loadPrismaModule();
      expect(createdPools.map(({ config }) => config)).toEqual([
        {
          connectionString: testAddress,
          max: 50,
          idleTimeoutMillis: 30000,
          connectionTimeoutMillis: 10000,
          ssl: {
            rejectUnauthorized: false,
          },
        },
      ]);
    });

    it("opens no connection at import", async () => {
      await loadPrismaModule();
      expect(createdPools[0].pool.totalCount).toBe(0);
    });
  });
});
