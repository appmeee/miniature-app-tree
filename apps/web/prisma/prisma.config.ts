import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "./schema.prisma",
  datasource: {
    // Use DIRECT_URL if available, fallback for CI client generation
    url:
      process.env.DIRECT_URL ||
      process.env.DATABASE_URL ||
      "postgresql://localhost:5432/appmeee",
  },
  migrations: {
    path: "./migrations",
  },
});
