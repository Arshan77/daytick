"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { requireUser } from "@/lib/auth";
import { AuthError, ForbiddenError, NotFoundError, RateLimitError, ValidationError } from "@/lib/errors";
import * as svc from "@/lib/services";
import type { ActionResult, CreateTaskResult } from "@/lib/action-result";

function toError(e: unknown): { ok: false; error: string } {
  if (e instanceof ValidationError || e instanceof AuthError || e instanceof ForbiddenError || e instanceof RateLimitError) return { ok: false, error: e.message };
  if (e instanceof NotFoundError) return { ok: false, error: "Task not found" };
  console.error("action error", e);
  return { ok: false, error: "Something went wrong. Try again." };
}

const isDay = (d?: string): d is string => !!d && /^\d{4}-\d{2}-\d{2}$/.test(d);
// Page-level only: keeps /, /login, /register and other cached pages untouched.
function revalidate(day?: string) {
  revalidatePath("/today");
  revalidatePath("/calendar");
  revalidatePath("/consistency");
  revalidatePath("/settings");
  if (isDay(day)) revalidatePath(`/day/${day}`);
}

export async function createTaskAction(input: unknown): Promise<CreateTaskResult> {
  try {
    const { user } = await requireUser();
    const t = await svc.createTask(getDb(), user, input);
    revalidate(t.dayDate);
    // Return the row so the client can append it without a router.refresh() round trip.
    return { ok: true, task: { id: t.id, title: t.title, category: t.category, completed: t.completed, missed: t.missed, completedAt: t.completedAt ? t.completedAt.toISOString() : null, incompleteReason: t.incompleteReason } };
  } catch (e) { return toError(e); }
}

export async function setTaskStateAction(input: { id: string; status: "open" | "done" | "missed"; reason?: string }): Promise<ActionResult> {
  try {
    const { user } = await requireUser();
    if (!input || typeof input !== "object" || !["open", "done", "missed"].includes(input.status)) return { ok: false, error: "Invalid state" };
    const t = await svc.setTaskState(getDb(), user, { id: input.id }, { status: input.status, reason: typeof input.reason === "string" ? input.reason : "" });
    revalidate(t.dayDate);
    return { ok: true };
  } catch (e) { return toError(e); }
}

export async function renameTaskAction(input: { id: string; title: string }): Promise<ActionResult> {
  try {
    const { user } = await requireUser();
    const t = await svc.renameTask(getDb(), user, input);
    revalidate(t.dayDate);
    return { ok: true };
  } catch (e) { return toError(e); }
}

export async function setTaskCategoryAction(input: { id: string; category: string }): Promise<ActionResult> {
  try {
    const { user } = await requireUser();
    const t = await svc.setTaskCategory(getDb(), user, input);
    revalidate(t.dayDate);
    return { ok: true };
  } catch (e) { return toError(e); }
}

export async function setTaskReasonAction(input: { id: string; reason: string }): Promise<ActionResult> {
  try {
    const { user } = await requireUser();
    const t = await svc.setTaskReason(getDb(), user, input);
    revalidate(t.dayDate);
    return { ok: true };
  } catch (e) { return toError(e); }
}

export async function deleteTaskAction(input: { id: string }): Promise<ActionResult> {
  try {
    const { user } = await requireUser();
    const t = await svc.deleteTask(getDb(), user, input);
    revalidate();
    return { ok: true };
  } catch (e) { return toError(e); }
}

export async function saveNoteAction(input: { dayDate: string; note: string }): Promise<ActionResult> {
  try {
    const { user } = await requireUser();
    const d = await svc.saveNote(getDb(), user, input);
    revalidate(d.dayDate);
    return { ok: true };
  } catch (e) { return toError(e); }
}
