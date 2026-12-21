import { drizzle } from "drizzle-orm/neon-http";
import { neon, neonConfig } from "@neondatabase/serverless";
import type { PgDatabase } from "drizzle-orm/pg-core";
import * as schema from "./schema";

export type DB = PgDatabase<any, typeof schema>;

let _db: DB | null = null;
export function getDb(): DB {
  if (!_db) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    const local = url.startsWith("http://localhost") || url.startsWith("http://127.0.0.1");
    // Smoke-test shim only: local http:// URLs talk to scripts/dev-db.mjs instead of Neon.
    if (local) neonConfig.fetchEndpoint = url.replace(/\/$/, "") + "/sql";
    _db = drizzle(neon(local ? "postgresql://local@localhost:5433/daytick" : url), { schema }) as unknown as DB;
  }
  return _db;
}
