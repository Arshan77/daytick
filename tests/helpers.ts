import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url));
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { sql } from "drizzle-orm";
import * as schema from "@/db/schema";
import type { DB } from "@/db";

/** Fresh in-memory Postgres with the real generated migrations applied. */
export async function makeDb(): Promise<DB> {
  const client = new PGlite();
  const db = drizzle(client, { schema });
  const dir = path.resolve(here, "../drizzle");
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    const text = readFileSync(path.join(dir, f), "utf8");
    for (const stmt of text.split("--> statement-breakpoint")) {
      if (stmt.trim()) await db.execute(sql.raw(stmt));
    }
  }
  return db as unknown as DB;
}

export const IP = "203.0.113.7";
export const META = { ip: IP, ua: "vitest" };
