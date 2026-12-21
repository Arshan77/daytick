import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import type { User } from "@/db/schema";
import { getDb } from "@/db";
import { SESSION_COOKIE, resolveSession } from "./session";

export type SessionInfo = { user: User; sessionId: string };

/** Cached per request so layout + page + actions share one DB lookup. */
export const getSession = cache(async (): Promise<SessionInfo | null> => {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return resolveSession(getDb(), token);
});

export async function requireUser(): Promise<SessionInfo> {
  const s = await getSession();
  if (!s) redirect("/login");
  return s;
}

export async function getClientMeta() {
  const h = await headers();
  const fwd = h.get("x-forwarded-for");
  const ip = (fwd ? fwd.split(",")[0] : h.get("x-real-ip"))?.trim().slice(0, 64) || null;
  const ua = h.get("user-agent")?.slice(0, 300) ?? null;
  return { ip, ua };
}
