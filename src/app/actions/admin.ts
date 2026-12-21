"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { getClientMeta, getSession } from "@/lib/auth";
import { AuthError, ForbiddenError, NotFoundError, RateLimitError, ValidationError } from "@/lib/errors";
import * as svc from "@/lib/services";
import type { ActionResult } from "@/lib/action-result";

function toError(e: unknown): { ok: false; error: string } {
  // Non-admins and anonymous callers always see the same generic failure.
  if (e instanceof NotFoundError) return { ok: false, error: "Not found" };
  if (e instanceof ValidationError || e instanceof AuthError || e instanceof ForbiddenError || e instanceof RateLimitError) return { ok: false, error: e.message };
  console.error("admin action error", e);
  return { ok: false, error: "Something went wrong. Try again." };
}

/** Re-resolve the session from the DB on every admin action; never trust the page that rendered the button. */
async function adminActor() {
  const s = await getSession();
  if (!s || s.user.role !== "admin" || s.user.status !== "active") throw new NotFoundError();
  return s.user;
}

export async function adminSetStatusAction(input: { userId: string; status: "active" | "disabled" }): Promise<ActionResult> {
  try {
    const actor = await adminActor();
    if (!input || !["active", "disabled"].includes(input.status)) return { ok: false, error: "Invalid status" };
    const { ip } = await getClientMeta();
    await svc.adminSetUserStatus(getDb(), actor, { userId: input.userId }, input.status, ip);
    revalidatePath("/ops", "layout");
    return { ok: true };
  } catch (e) { return toError(e); }
}

export async function adminSetRoleAction(input: { userId: string; role: "admin" | "user" }): Promise<ActionResult> {
  try {
    const actor = await adminActor();
    if (!input || !["admin", "user"].includes(input.role)) return { ok: false, error: "Invalid role" };
    const { ip } = await getClientMeta();
    await svc.adminSetUserRole(getDb(), actor, { userId: input.userId }, input.role, ip);
    revalidatePath("/ops", "layout");
    return { ok: true };
  } catch (e) { return toError(e); }
}

export async function adminDeleteUserAction(input: { userId: string; password: string }): Promise<ActionResult> {
  try {
    const actor = await adminActor();
    const { ip } = await getClientMeta();
    await svc.adminDeleteUser(getDb(), actor, input, ip);
    revalidatePath("/ops", "layout");
    return { ok: true };
  } catch (e) { return toError(e); }
}
