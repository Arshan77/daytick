// Local smoke-test DB: serves PGlite (in-process Postgres) over the Neon HTTP protocol.
// Usage: node scripts/dev-db.mjs   → DATABASE_URL=http://localhost:5433/daytick  (dev only, never deploy)
import { PGlite } from "@electric-sql/pglite";
import http from "node:http";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const PORT = Number(process.env.DEV_DB_PORT ?? 5433);
const db = new PGlite();

// apply migrations once
const dir = join(process.cwd(), "drizzle");
for (const f of readdirSync(dir).filter((x) => x.endsWith(".sql")).sort()) {
  const body = readFileSync(join(dir, f), "utf8");
  for (const stmt of body.split("--> statement-breakpoint").map((s) => s.trim()).filter(Boolean)) await db.exec(stmt);
}

function toText(v, typeId) {
  if (v === null || v === undefined) return null;
  // PGlite returns DATE columns as JS Date at UTC midnight; the real Neon HTTP driver returns plain YYYY-MM-DD strings.
  if (typeId === 1082) return v instanceof Date ? v.toISOString().slice(0, 10) : String(v).slice(0, 10);
  if (v instanceof Date) return v.toISOString();
  if (typeof v === "boolean") return v ? "t" : "f";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

async function runOne(query, params) {
  const res = await db.query(query, params ?? [], { rowMode: "array" });
  const fields = (res.fields ?? []).map((f) => ({ name: f.name, dataTypeID: f.dataTypeID ?? 25 }));
  // rowMode:"array" keeps true column order and survives duplicate names (e.g. two count(*)).
  const rows = (res.rows ?? []).map((r) => fields.map((f, i) => toText(r[i], f.dataTypeID)));
  return { command: res.command ?? "SELECT", rowCount: res.affectedRows ?? res.rows?.length ?? 0, rows, fields, rowAsArray: true };
}

const server = http.createServer(async (req, res) => {
  if (req.method !== "POST") { res.writeHead(405); return res.end(); }
  let body = "";
  for await (const chunk of req) body += chunk;
  try {
    const payload = JSON.parse(body || "{}");
    const queries = Array.isArray(payload.queries) ? payload.queries : [{ query: payload.query, params: payload.params }];
    const out = [];
    for (const q of queries) out.push(await runOne(q.query, q.params));
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(Array.isArray(payload.queries) ? out : out[0]));
  } catch (e) {
    res.writeHead(400, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ message: e.message, code: e.code ?? "XX000" }));
  }
});
server.listen(PORT, () => console.log("dev-db on http://localhost:" + PORT));
