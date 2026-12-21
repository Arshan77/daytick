import { NextResponse } from "next/server";
import { and, asc, eq, gte, lte } from "drizzle-orm";
import { getDb } from "@/db";
import { days, tasks } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { monthBounds } from "@/lib/dates";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const url = new URL(req.url);
  const year = Number(url.searchParams.get("year"));
  const month = Number(url.searchParams.get("month"));
  if (!Number.isInteger(year) || !Number.isInteger(month) || year < 2000 || year > 2100 || month < 1 || month > 12) {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  const { start, end } = monthBounds(year, month);
  const db = getDb();
  const [taskRows, dayRows] = await Promise.all([
    db.select({ id: tasks.id, day: tasks.dayDate, title: tasks.title, category: tasks.category, completed: tasks.completed, missed: tasks.missed, reason: tasks.incompleteReason }).from(tasks).where(and(eq(tasks.userId, s.user.id), gte(tasks.dayDate, start), lte(tasks.dayDate, end))).orderBy(asc(tasks.createdAt), asc(tasks.id)),
    db.select({ day: days.dayDate, note: days.note }).from(days).where(and(eq(days.userId, s.user.id), gte(days.dayDate, start), lte(days.dayDate, end))),
  ]);
  const outDays: Record<string, { assigned: number; done: number; missed: number; note: string }> = {};
  const outTasks: Record<string, { id: string; title: string; category: string; completed: boolean; missed: boolean; reason: string | null }[]> = {};
  for (const t of taskRows) {
    const d = (outDays[t.day] ??= { assigned: 0, done: 0, missed: 0, note: "" });
    d.assigned++;
    if (t.completed) d.done++;
    if (t.missed && !t.completed) d.missed++;
    (outTasks[t.day] ??= []).push({ id: t.id, title: t.title, category: t.category, completed: t.completed, missed: t.missed, reason: t.reason });
  }
  for (const r of dayRows) {
    if (r.note) (outDays[r.day] ??= { assigned: 0, done: 0, missed: 0, note: "" }).note = r.note;
  }
  return NextResponse.json({ year, month, days: outDays, tasks: outTasks }, { headers: { "Cache-Control": "no-store" } });
}
