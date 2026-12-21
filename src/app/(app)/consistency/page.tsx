import type { Metadata } from "next";
import { ConsistencyView } from "@/components/ConsistencyView";
import { getDb } from "@/db";
import { requireUser } from "@/lib/auth";
import { addDays, todayIn } from "@/lib/dates";
import { computeStreak, getCategoryStats, getStats } from "@/lib/services";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Consistency" };

export default async function ConsistencyPage() {
  const { user } = await requireUser();
  const today = todayIn(user.timezone);
  const db = getDb();
  const from = addDays(today, -364);
  const [points, cats] = await Promise.all([
    getStats(db, user.id, addDays(today, -400), today),
    getCategoryStats(db, user.id, "2000-01-01", today),
  ]);
  const streak = computeStreak(points, today, addDays);
  return <ConsistencyView points={points.filter((p) => p.day >= from && p.day <= today)} cats={cats} today={today} streak={streak} />;
}
