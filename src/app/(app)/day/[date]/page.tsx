import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DayView } from "@/components/DayView";
import { requireUser } from "@/lib/auth";
import { isValidDay } from "@/lib/dates";
import { loadDay } from "@/lib/day-page";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Day" };

export default async function DayPage({ params }: { params: Promise<{ date: string }> }) {
  const { date } = await params;
  if (!isValidDay(date)) notFound();
  const { user } = await requireUser();
  const data = await loadDay(user, date);
  return <DayView day={date} today={data.today} tasks={data.tasks} note={data.note} trend={data.trend} />;
}
