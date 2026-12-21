import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import type { DB } from "@/db";
import { sessions, users, type User } from "@/db/schema";

export const SESSION_COOKIE = process.env.NODE_ENV === "production" ? "__Host-daytick" : "daytick_session";
export const SESSION_DAYS = 30;
export const REMEMBER_DAYS = 90;

export const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");
export const newSessionToken = () => randomBytes(32).toString("base64url");

export async function createSession(db: DB, userId: string, remember: boolean, ip: string | null, ua: string | null) {
  const token = newSessionToken();
  const days = remember ? REMEMBER_DAYS : SESSION_DAYS;
  const expiresAt = new Date(Date.now() + days * 86400_000);
  await db.insert(sessions).values({ userId, tokenHash: sha256(token), expiresAt, ip, userAgent: ua?.slice(0, 300) ?? null });
  return { token, expiresAt, days };
}

/** Resolve a session token to an active user. Disabled users and expired sessions are rejected. */
export async function resolveSession(db: DB, token: string | undefined | null): Promise<{ user: User; sessionId: string } | null> {
  if (!token || token.length < 20 || token.length > 100) return null;
  const rows = await db
    .select({ sessionId: sessions.id, expiresAt: sessions.expiresAt, user: users })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, sha256(token)), gt(sessions.expiresAt, new Date())))
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  if (row.user.status !== "active") return null;
  return { user: row.user, sessionId: row.sessionId };
}

export async function revokeSession(db: DB, sessionId: string) {
  await db.delete(sessions).where(eq(sessions.id, sessionId));
}

export async function revokeAllForUser(db: DB, userId: string, exceptSessionId?: string) {
  const rows = await db.select({ id: sessions.id }).from(sessions).where(eq(sessions.userId, userId));
  for (const r of rows) if (r.id !== exceptSessionId) await db.delete(sessions).where(eq(sessions.id, r.id));
}

export const sessionCookieOptions = (days: number) => ({
  httpOnly: true,
  // Secure on every deployed environment; localhost http dev overrides via NODE_ENV check below.
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: days * 86400,
});
