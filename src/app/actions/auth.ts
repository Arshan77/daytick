"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { getClientMeta, getSession } from "@/lib/auth";
import { loginUser, logoutSession, registerUser, RateLimitError } from "@/lib/services";
import { RULES, isLocked, recordAttempt } from "@/lib/rate";
import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/session";

export type AuthState = { error?: string; fieldErrors?: Record<string, string>; values?: { name?: string; email?: string } };

export async function registerAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const meta = await getClientMeta();
  const raw = { name: formData.get("name"), email: formData.get("email"), password: formData.get("password"), confirm: formData.get("confirm") };
  const values = { name: String(raw.name ?? "").slice(0, 80), email: String(raw.email ?? "").slice(0, 254) };
  const db = getDb();
  try {
    if (await isLocked(db, RULES.registerIp, { ip: meta.ip })) return { error: "Too many sign-ups from this network. Try again later.", values };
    const user = await registerUser(db, raw);
    await recordAttempt(db, "register", user.email, meta.ip, true);
  } catch (e) {
    if (e instanceof RateLimitError) return { error: e.message, values };
    if (e instanceof Error && e.name === "ValidationError") {
      await recordAttempt(db, "register", values.email || null, meta.ip, false);
      return { error: e.message, values };
    }
    console.error("register failed", e);
    return { error: "Something went wrong. Try again.", values };
  }
  redirect("/login?registered=1");
}

export async function loginAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const meta = await getClientMeta();
  const raw = { email: formData.get("email"), password: formData.get("password"), remember: formData.get("remember") === "on" };
  const values = { email: String(raw.email ?? "").slice(0, 254) };
  const db = getDb();
  try {
    const { token, days } = await loginUser(db, raw, meta);
    const jar = await cookies();
    jar.set(SESSION_COOKIE, token, sessionCookieOptions(days));
  } catch (e) {
    if (e instanceof RateLimitError) return { error: e.message, values };
    if (e instanceof Error && (e.name === "AuthError" || e.name === "ValidationError")) return { error: "Invalid email or password.", values };
    console.error("login failed", e);
    return { error: "Something went wrong. Try again.", values };
  }
  redirect("/today");
}

export async function logoutAction() {
  const s = await getSession();
  if (s) await logoutSession(getDb(), s.sessionId);
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  redirect("/login");
}
