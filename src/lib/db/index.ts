import { drizzle, type NeonHttpDatabase } from "drizzle-orm/neon-http";
import { neon } from "@neondatabase/serverless";
import * as schema from "./schema";
import { env } from "../env";

type DB = NeonHttpDatabase<typeof schema>;

let instance: DB | null = null;

/**
 * The real Drizzle instance. Use this where a library inspects the object to
 * detect its dialect (the Auth.js adapter does); use `db` everywhere else.
 */
export function dbClient(): DB {
  if (!instance) instance = drizzle(neon(env.databaseUrl), { schema });
  return instance;
}

/**
 * Connecting is deferred to the first query rather than to module import.
 * Next's build collects page data by importing every route's module graph, so
 * an eager `neon(env.databaseUrl)` would make `DATABASE_URL` a build-time
 * requirement and break builds in CI or a fresh clone that has no secrets.
 */
export const db = new Proxy({} as DB, {
  get(_target, prop, receiver) {
    const value = Reflect.get(dbClient() as object, prop, receiver);
    return typeof value === "function" ? value.bind(dbClient()) : value;
  },
}) as DB;

export * from "./schema";
