const LOCAL_HOSTS: ReadonlySet<string> = new Set(["127.0.0.1", "localhost"]);

const POSTGRES_PROTOCOLS: ReadonlySet<string> = new Set([
  "postgres:",
  "postgresql:",
]);

export interface SeedTargetEnv {
  DATABASE_URL?: string;
  NODE_ENV?: string;
}

function parseDatabaseUrl(databaseUrl: string | undefined): URL {
  if (!databaseUrl) {
    throw new Error("Refusing to seed: DATABASE_URL is not set");
  }
  try {
    return new URL(databaseUrl);
  } catch {
    throw new Error("Refusing to seed: DATABASE_URL is not a valid URL");
  }
}

export function assertLocalSeedTarget(env: SeedTargetEnv): void {
  const target = parseDatabaseUrl(env.DATABASE_URL);
  if (!POSTGRES_PROTOCOLS.has(target.protocol)) {
    throw new Error(
      `Refusing to seed: DATABASE_URL protocol "${target.protocol}" is not postgres or postgresql`,
    );
  }
  if (!LOCAL_HOSTS.has(target.hostname)) {
    throw new Error(
      `Refusing to seed: database host "${target.hostname}" is not local (127.0.0.1 or localhost)`,
    );
  }
  if (target.searchParams.has("host")) {
    throw new Error(
      "Refusing to seed: DATABASE_URL has a host query parameter, which overrides the hostname the driver connects to",
    );
  }
  if (env.NODE_ENV === "production") {
    throw new Error("Refusing to seed: NODE_ENV is production");
  }
}
