import { DayView } from "@/components/DayView";
import { requireUser } from "@/lib/auth";
import { todayIn } from "@/lib/dates";
import { loadDay } from "@/lib/day-page";

export const dynamic = "force-dynamic";

export default async function TodayPage() {
  const { user } = await requireUser();
  const today = todayIn(user.timezone);
  const data = await loadDay(user, today);
  return <DayView day={today} today={today} tasks={data.tasks} note={data.note} trend={data.trend} />;
}
