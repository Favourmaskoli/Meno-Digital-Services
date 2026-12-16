import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  // Not required for `prisma generate`, so a fresh install works before .env exists.
  datasource: { url: process.env.DATABASE_URL ?? "" },
});
