/**
 * Applies pending Drizzle migrations. Runs before `next build` on every deploy,
 * so the schema is never a manual step and never drifts from the code that's
 * being shipped. A Vercel deployment must have a database; local UI builds can
 * still skip migrations when no database is configured.
 */
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { migrate } from "drizzle-orm/neon-http/migrator";

const url = process.env.DATABASE_URL?.trim();
if (!url) {
  if (process.env.VERCEL === "1") {
    console.error(
      "migrate: DATABASE_URL is missing or empty. Set a working database connection " +
      "in Vercel for this deployment environment, then redeploy. " +
      "Stopping the build because sign-in and reports require a database.",
    );
    process.exit(1);
  }
  console.log("migrate: DATABASE_URL is not set — skipping. Fine for a local build without a database.");
  process.exit(0);
}

const db = drizzle(neon(url));
const started = Date.now();
await migrate(db, { migrationsFolder: "./drizzle" });
console.log(`migrate: schema is up to date (${Date.now() - started} ms).`);
