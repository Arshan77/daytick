import type { Metadata } from "next";
import { count, countDistinct, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { tasks } from "@/db/schema";
import { SettingsForm } from "@/components/SettingsForm";
import { requireUser } from "@/lib/auth";
import { avatarTone, initials } from "@/lib/categories";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { user } = await requireUser();
  const rows = await getDb().select({ n: count(), days: countDistinct(tasks.dayDate) }).from(tasks).where(eq(tasks.userId, user.id));
  const tracked = Number(rows[0]?.days ?? 0);
  const joined = user.createdAt.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return (
    <>
      <div className="top">
        <div>
          <h1 className="date-title" style={{ fontWeight: 700 }}>Settings</h1>
          <div className="date-sub">PROFILE · SECURITY · ACCOUNT</div>
        </div>
      </div>
      <SettingsForm
        user={{ name: user.name, email: user.email, timezone: user.timezone, role: user.role }}
        avatar={{ initials: initials(user.name), tone: avatarTone(user.email) }}
        meta={{ joined, tracked }}
      />
    </>
  );
}
