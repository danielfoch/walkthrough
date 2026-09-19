/**
 * Runs once per server instance, before any request is handled.
 *
 * Migrations also run at build time (scripts/migrate.ts). This runtime check
 * is a second opportunity to apply pending migrations before serving requests.
 * Vercel supplies configured sensitive variables to both builds and functions;
 * marking DATABASE_URL sensitive does not replace setting a real value.
 */
export async function register() {
  // A positive runtime branch lets the bundler exclude Node-only migration
  // imports from Edge instrumentation, including in local webpack development.
  if (process.env.NEXT_RUNTIME === "nodejs") {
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
}
