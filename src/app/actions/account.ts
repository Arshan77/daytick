"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { requireUser } from "@/lib/auth";
import { AuthError, ForbiddenError, NotFoundError, RateLimitError, ValidationError } from "@/lib/errors";
import * as svc from "@/lib/services";
import { SESSION_COOKIE } from "@/lib/session";
import type { ActionResult } from "@/lib/action-result";

function toError(e: unknown): { ok: false; error: string } {
  if (e instanceof ValidationError || e instanceof AuthError || e instanceof ForbiddenError || e instanceof RateLimitError) return { ok: false, error: e.message };
  if (e instanceof NotFoundError) return { ok: false, error: "Not found" };
  console.error("account action error", e);
  return { ok: false, error: "Something went wrong. Try again." };
}

export async function updateProfileAction(input: { name: string; timezone: string }): Promise<ActionResult> {
  try {
    const { user } = await requireUser();
    await svc.updateProfile(getDb(), user, input);
    return { ok: true };
  } catch (e) { return toError(e); }
}

export async function changePasswordAction(input: { current: string; next: string; confirm: string }): Promise<ActionResult> {
  try {
    const { user, sessionId } = await requireUser();
    await svc.changePassword(getDb(), user, input, sessionId);
    return { ok: true };
  } catch (e) { return toError(e); }
}

export async function deleteAccountAction(input: { password: string }): Promise<ActionResult> {
  try {
    const { user } = await requireUser();
    await svc.deleteOwnAccount(getDb(), user, input);
  } catch (e) { return toError(e); }
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  redirect("/login?deleted=1");
}
