import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { neon, neonConfig } from "@neondatabase/serverless";
function localDbShim(url: string) { if (url.startsWith("http://localhost") || url.startsWith("http://127.0.0.1")) { neonConfig.fetchEndpoint = url.replace(/\/$/, "") + "/sql"; return "postgresql://local@localhost:5433/daytick"; } return url; }

/** Applies every drizzle/*.sql migration in order, tracked in _daytick_migrations so re-runs are no-ops. */
async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const sql = neon(localDbShim(url));
  await sql`create table if not exists _daytick_migrations (name text primary key, applied_at timestamptz not null default now())`;
  const dir = join(process.cwd(), "drizzle");
  const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
  const done = new Set((await sql`select name from _daytick_migrations`).map((r: Record<string, unknown>) => String(r.name)));
  for (const f of files) {
    if (done.has(f)) { console.log("skip", f); continue; }
    const body = readFileSync(join(dir, f), "utf8");
    for (const stmt of body.split("--> statement-breakpoint").map((s) => s.trim()).filter(Boolean)) {
      await sql.query(stmt);
    }
    await sql`insert into _daytick_migrations (name) values (${f})`;
    console.log("applied", f);
  }
  console.log("migrations up to date");
}
main().catch((e) => { console.error(e); process.exit(1); });
