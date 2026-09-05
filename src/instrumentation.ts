/**
 * Runs once per server instance, before any request is handled.
 *
 * Migrations also run at build time (scripts/migrate.ts), but a project whose
 * DATABASE_URL is marked *sensitive* on Vercel doesn't expose it to the build —
 * only to the runtime. This makes the schema exist no matter how the variable
 * was created: the first request to a fresh deployment finds the tables ready,
 * and sign-in (which needs them) never 500s on a cold database.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (!process.env.DATABASE_URL) return;

  try {
    const { neon } = await import("@neondatabase/serverless");
    const { drizzle } = await import("drizzle-orm/neon-http");
    const { migrate } = await import("drizzle-orm/neon-http/migrator");
    const started = Date.now();
    await migrate(drizzle(neon(process.env.DATABASE_URL)), { migrationsFolder: "./drizzle" });
    console.log(`migrate(runtime): schema is up to date (${Date.now() - started} ms)`);
  } catch (err) {
    // Don't take the instance down: every DB-backed route will surface the
    // real failure on its own, with a stack trace, instead of a boot loop.
    console.error("migrate(runtime): failed —", err instanceof Error ? err.message : err);
  }
}
