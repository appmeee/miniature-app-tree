export function isDatabaseConfigured(): boolean {
  const databaseUrl = process.env.DATABASE_URL;
  return typeof databaseUrl === "string" && databaseUrl.length > 0;
}
