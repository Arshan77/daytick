import { and, count, eq, gt } from "drizzle-orm";
import type { DB } from "@/db";
import { authAttempts } from "@/db/schema";

export type RateRule = { kind: "login" | "register" | "admin_reauth"; max: number; windowMs: number; by: "email" | "ip" };

export const RULES = {
  loginEmail: { kind: "login", max: 5, windowMs: 15 * 60_000, by: "email" } as RateRule,
  loginIp: { kind: "login", max: 30, windowMs: 15 * 60_000, by: "ip" } as RateRule,
  registerIp: { kind: "register", max: 5, windowMs: 60 * 60_000, by: "ip" } as RateRule,
  adminReauth: { kind: "admin_reauth", max: 5, windowMs: 15 * 60_000, by: "ip" } as RateRule,
};

export async function recordAttempt(db: DB, kind: RateRule["kind"], email: string | null, ip: string | null, success: boolean) {
  await db.insert(authAttempts).values({ kind, email: email?.toLowerCase() ?? null, ip: ip ?? null, success });
}

/** True when the caller has already used up the rule's budget of failed attempts inside the window. */
export async function isLocked(db: DB, rule: RateRule, key: { email?: string | null; ip?: string | null }): Promise<boolean> {
  const since = new Date(Date.now() - rule.windowMs);
  const col = rule.by === "email" ? authAttempts.email : authAttempts.ip;
  const value = rule.by === "email" ? key.email?.toLowerCase() : key.ip;
  if (!value) return false;
  const rows = await db
    .select({ n: count() })
    .from(authAttempts)
    .where(and(eq(authAttempts.kind, rule.kind), eq(col, value), eq(authAttempts.success, false), gt(authAttempts.createdAt, since)));
  return (rows[0]?.n ?? 0) >= rule.max;
}

export async function clearFailures(db: DB, kind: RateRule["kind"], email: string) {
  await db.delete(authAttempts).where(and(eq(authAttempts.kind, kind), eq(authAttempts.email, email.toLowerCase()), eq(authAttempts.success, false)));
}
