import type { Metadata } from "next";
import { and, asc, eq, gte, lte } from "drizzle-orm";
import { getDb } from "@/db";
import { days, tasks } from "@/db/schema";
import { CalendarView, type MonthData } from "@/components/CalendarView";
import { requireUser } from "@/lib/auth";
import { monthBounds, todayIn } from "@/lib/dates";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Calendar" };

export default async function CalendarPage() {
  const { user } = await requireUser();
  const today = todayIn(user.timezone);
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  const { start, end } = monthBounds(year, month);
  const db = getDb();
  const [taskRows, dayRows] = await Promise.all([
    db.select({ id: tasks.id, day: tasks.dayDate, title: tasks.title, category: tasks.category, completed: tasks.completed, missed: tasks.missed, reason: tasks.incompleteReason }).from(tasks).where(and(eq(tasks.userId, user.id), gte(tasks.dayDate, start), lte(tasks.dayDate, end))).orderBy(asc(tasks.createdAt), asc(tasks.id)),
    db.select({ day: days.dayDate, note: days.note }).from(days).where(and(eq(days.userId, user.id), gte(days.dayDate, start), lte(days.dayDate, end))),
  ]);
  const outDays: MonthData["days"] = {};
  const outTasks: MonthData["tasks"] = {};
  for (const t of taskRows) {
    const d = (outDays[t.day] ??= { assigned: 0, done: 0, missed: 0, note: "" });
    d.assigned++;
    if (t.completed) d.done++;
    if (t.missed && !t.completed) d.missed++;
    (outTasks[t.day] ??= []).push({ id: t.id, title: t.title, category: t.category, completed: t.completed, missed: t.missed, reason: t.reason });
  }
  for (const r of dayRows) if (r.note) (outDays[r.day] ??= { assigned: 0, done: 0, missed: 0, note: "" }).note = r.note;
  return <CalendarView initial={{ year, month, days: outDays, tasks: outTasks }} today={today} />;
}
