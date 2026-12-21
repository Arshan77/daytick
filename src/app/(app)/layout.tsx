import { AppDock } from "@/components/AppDock";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/db";
import { addDays, todayIn } from "@/lib/dates";
import { computeStreak, getStats } from "@/lib/services";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireUser();
  const today = todayIn(user.timezone);
  const points = await getStats(getDb(), user.id, addDays(today, -400), today);
  const streak = computeStreak(points, today, addDays);
  return (
    <div className="app">
      <div className="wrap page-pad">{children}</div>
      <AppDock streak={streak} user={{ name: user.name, email: user.email, isAdmin: user.role === "admin" }} />
    </div>
  );
}
