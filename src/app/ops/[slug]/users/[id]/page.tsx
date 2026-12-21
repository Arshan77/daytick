import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "@/db";
import { avatarTone, initials } from "@/lib/categories";
import { opsBase, requireOps } from "@/lib/ops";
import { adminGetUser } from "@/lib/services";
import { OpsUserDetail } from "@/components/OpsUserDetail";

export const dynamic = "force-dynamic";

const fmtDay = (d: string | null) => (d ? new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "—");

export default async function OpsUserPage({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params;
  const { user: admin } = await requireOps(slug);
  let data;
  try { data = await adminGetUser(getDb(), admin, id); } catch { notFound(); }
  const { user: u, stats, recentDays } = data;
  const self = u.id === admin.id;
  const pct = stats.assigned ? Math.round((stats.done / stats.assigned) * 100) : 0;
  return (
    <>
      <div style={{ font: "500 12px/1 var(--mono)", color: "var(--ink2)", marginBottom: 16, letterSpacing: ".04em" }}>
        <Link href={`${opsBase()}/users`} style={{ textDecoration: "none" }}>USERS</Link> / {u.name.toUpperCase()}
      </div>
      <div className="up-head">
        <span className={"avatar avatar-big " + avatarTone(u.email)}>{initials(u.name)}</span>
        <div style={{ flex: 1, minWidth: 200 }}>
          <h1>{u.name}</h1>
          <p>{u.email} · joined {fmtDay(u.createdAt.toISOString().slice(0, 10))} · last active {u.lastLoginAt ? fmtDay(u.lastLoginAt.toISOString().slice(0, 10)) : "never"} · {u.timezone}</p>
        </div>
        <span className={"pill-s " + (u.status === "active" ? "ok" : "off")} style={{ height: 34, padding: "0 16px", fontSize: 14 }}>{u.status === "active" ? "Active" : "Disabled"}</span>
        <OpsUserDetail
          variant="head"
          user={{ id: u.id, name: u.name, email: u.email, role: u.role, status: u.status }}
          self={self}
          base={opsBase()}
        />
      </div>
      <div className="kpis">
        <div className="kpi k1" style={{ boxShadow: "none" }}><small>Tasks completed</small><b style={{ fontSize: 34 }}>{stats.done}</b><span>of {stats.assigned} set · {pct}%</span></div>
        <div className="kpi k2" style={{ boxShadow: "none" }}><small>Days tracked</small><b style={{ fontSize: 34 }}>{stats.daysTracked}</b><span>{stats.minDay ? `${fmtDay(stats.minDay)} – ${fmtDay(stats.maxDay)}` : "no tasks yet"}</span></div>
        <div className="kpi k3" style={{ boxShadow: "none" }}><small>Daily notes</small><b style={{ fontSize: 34 }}>{stats.notes}</b><span>{stats.lastNote ? `last: ${fmtDay(stats.lastNote)}` : "none yet"}</span></div>
        <div className="kpi k4" style={{ boxShadow: "none" }}><small>Active sessions</small><b style={{ fontSize: 34 }}>{stats.activeSessions}</b><span>{u.status === "disabled" ? "revoked on disable" : "devices signed in"}</span></div>
      </div>
      <div className="two">
        <div className="panel">
          <h3>Recent days</h3>
          {recentDays.length === 0 ? (
            <p style={{ color: "var(--ink2)", fontSize: 14 }}>This user has not added any tasks yet.</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead><tr><th>Date</th><th>Done</th><th>Missed</th><th>Open</th><th>Note</th></tr></thead>
                <tbody>
                  {recentDays.map((d) => (
                    <tr key={d.day}>
                      <td className="mono">{d.day}</td>
                      <td>{d.done} / {d.assigned}</td>
                      <td>{d.missed}</td>
                      <td>{d.assigned - d.done - d.missed}</td>
                      <td style={{ maxWidth: 280, overflowWrap: "anywhere" }}>{d.note ? `“${d.note.length > 120 ? d.note.slice(0, 120) + "…" : d.note}”` : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <OpsUserDetail variant="side" user={{ id: u.id, name: u.name, email: u.email, role: u.role, status: u.status }} self={self} base={opsBase()} />
        </div>
      </div>
    </>
  );
}
