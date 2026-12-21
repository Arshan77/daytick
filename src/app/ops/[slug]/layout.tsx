import type { Metadata } from "next";
import Link from "next/link";
import { avatarTone, initials } from "@/lib/categories";
import { opsBase, requireOps } from "@/lib/ops";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  // Gate runs before any title is emitted, so a wrong slug or non-admin never sees an ops page title.
  await requireOps((await params).slug);
  return { title: "Ops console", robots: { index: false, follow: false } };
}

const TABS = [
  { key: "overview", label: "Overview", path: "" },
  { key: "users", label: "Users", path: "/users" },
  { key: "audit", label: "Audit log", path: "/audit" },
] as const;

export default async function OpsLayout({ children, params }: { children: React.ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  // Every ops page (and this layout) re-checks slug + admin role. Non-admins never see this shell.
  const { user } = await requireOps(slug);
  const base = opsBase();
  return (
    <div style={{ minHeight: "100vh" }}>
      <div className="admin-top">
        <Link className="logo" href="/today" style={{ color: "var(--paper)" }}>DayTick<i /></Link>
        <span className="role">Ops console</span>
        <div className="grow" style={{ flex: 1 }} />
        <Link className="ops-top-link" href="/today">← Back to app</Link>
        <div className="who"><span className={"avatar " + avatarTone(user.email)} style={{ borderColor: "var(--paper)" }}>{initials(user.name)}</span> <span className="who-name">{user.name} · admin</span></div>
      </div>
      <div className="admin-body" style={{ background: "var(--paper)", maxWidth: 1440, margin: "0 auto" }}>
        <nav className="ops-tabs" aria-label="Ops console">
          {TABS.map((t) => (
            <Link key={t.key} className="ops-tab" href={base + t.path} data-tab={t.key}>
              {t.key === "overview" && <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="3.5" y="5" width="17" height="15.5" rx="3.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /><path d="M8.5 14.5l2.2 2.2 4.3-4.5" strokeWidth="2.2" /></svg>}
              {t.key === "users" && <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><circle cx="9" cy="8.5" r="3.5" /><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5" /><path d="M16.5 5.2a3.4 3.4 0 010 6.6M18 14.8c2 .8 3.2 2.6 3.5 5.2" /></svg>}
              {t.key === "audit" && <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 20V4M4 20h16" /><path d="M7 15l4-4.5 3.2 3L19 7.5" strokeWidth="2.3" /><circle cx="19" cy="7.5" r="1.6" fill="currentColor" stroke="none" /></svg>}
              {t.label}
            </Link>
          ))}
        </nav>
        <div className="ops-note">Every admin action is logged with time and IP · self-disable and deleting the last admin are blocked</div>
        {children}
      </div>
    </div>
  );
}
