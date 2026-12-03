import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // The CLI (migrate, studio) needs a direct connection; Neon's pooled URL is for the app.
    // Falls back to "" so `prisma generate` works before .env exists.
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "",
  },
});
