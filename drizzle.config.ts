import { defineConfig } from "drizzle-kit";

/**
 * Migrations Drizzle. DATABASE_URL n'est lue que par drizzle-kit
 * (commandes db:generate / db:migrate), jamais committée.
 */
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/lib/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
});
