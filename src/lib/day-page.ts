import "server-only";
import { getDb } from "@/db";
import type { User } from "@/db/schema";
import { addDays, todayIn } from "./dates";
import { getDayData, getStats, type TrendPoint } from "./services";
import type { TaskDTO } from "@/components/DayView";

/** Loads one day's tasks + note + the last 90 days of trend points for the day view. */
export async function loadDay(user: User, day: string): Promise<{ today: string; tasks: TaskDTO[]; note: string; trend: TrendPoint[] }> {
  const db = getDb();
  const today = todayIn(user.timezone);
  const [data, stats] = await Promise.all([
    getDayData(db, user.id, day),
    getStats(db, user.id, addDays(day, -89), day),
  ]);
  return {
    today,
    tasks: data.tasks.map((t) => ({
      id: t.id, title: t.title, category: t.category, completed: t.completed, missed: t.missed,
      completedAt: t.completedAt ? t.completedAt.toISOString() : null, incompleteReason: t.incompleteReason,
    })),
    note: data.note,
    trend: stats,
  };
}
