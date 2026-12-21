import { neon, neonConfig } from "@neondatabase/serverless";
function localDbShim(url: string) { if (url.startsWith("http://localhost") || url.startsWith("http://127.0.0.1")) { neonConfig.fetchEndpoint = url.replace(/\/$/, "") + "/sql"; return "postgresql://local@localhost:5433/daytick"; } return url; }
import { randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number, opts: { N: number; r: number; p: number }) => Promise<Buffer>;

/** Promotes (or creates) the admin account from ADMIN_EMAIL / ADMIN_PASSWORD. Never run from the web app. */
async function main() {
  const url = process.env.DATABASE_URL;
  const email = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD ?? "";
  const name = (process.env.ADMIN_NAME ?? "Admin").trim().slice(0, 80) || "Admin";
  if (!url) throw new Error("DATABASE_URL is not set");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("ADMIN_EMAIL is missing or invalid");
  if (password.length < 8) throw new Error("ADMIN_PASSWORD must be at least 8 characters");
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 });
  const passwordHash = `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
  const sql = neon(localDbShim(url));
  const existing = await sql`select id from users where email = ${email} limit 1`;
  if (existing.length) {
    await sql`update users set password_hash = ${passwordHash}, role = 'admin', status = 'active', name = ${name} where email = ${email}`;
    console.log("admin updated:", email);
  } else {
    await sql`insert into users (email, name, password_hash, role, status) values (${email}, ${name}, ${passwordHash}, 'admin', 'active')`;
    console.log("admin created:", email);
  }
  const [stored] = await sql`select password_hash from users where email = ${email} limit 1`;
  const [, s, h] = String(stored.password_hash).split("$");
  const again = await scrypt(password, Buffer.from(s, "hex"), 64, { N: 16384, r: 8, p: 1 });
  if (!timingSafeEqual(again, Buffer.from(h, "hex"))) throw new Error("hash verification failed");
}
main().catch((e) => { console.error(e); process.exit(1); });
