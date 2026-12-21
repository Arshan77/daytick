import { OpsTabSync } from "./OpsTabSync";

const nf = new Intl.NumberFormat("en-US");
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

type Audit = { id: number; action: string; meta: unknown; ip: string | null; createdAt: string; adminName: string | null; adminEmail: string | null };
type Ov = { totalUsers: number; active7: number; disabled: number; tasksTotal: number; tasksDone: number; tasksDone30: number; tasks30: number; signups30: number; signupsByDay: Record<string, number> };

export function auditLine(a: Pick<Audit, "action" | "meta">): { text: string; verb: string; who: string; dot: string } {
  const meta = (a.meta ?? {}) as { email?: string };
  const who = meta.email ?? "a user";
  switch (a.action) {
    case "user.disable": return { verb: "Disabled", who, text: `Disabled ${who}`, dot: "r" };
    case "user.enable": return { verb: "Re-enabled", who, text: `Re-enabled ${who}`, dot: "g" };
    case "user.delete": return { verb: "Deleted", who, text: `Deleted ${who}`, dot: "y" };
    case "user.promote": return { verb: "Promoted", who, text: `Promoted ${who} to admin`, dot: "" };
    case "user.demote": return { verb: "Demoted", who, text: `Demoted ${who} to user`, dot: "" };
    default: return { verb: a.action, who, text: `${a.action} ${who}`, dot: "" };
  }
}
export function auditWhen(iso: string): string {
  const d = new Date(iso);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} · ${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")} UTC`;
}
const maskIp = (ip: string | null) => (ip ? ip.replace(/^(\d+\.\d+)\..*$/, "$1.x.x").replace(/^([0-9a-f]{4}):.*$/i, "$1:…") : "unknown IP");

export function OpsOverview({ ov, audit }: { ov: Ov; audit: Audit[] }) {
  // last 30 days series, oldest → newest
  const days: { day: string; n: number }[] = [];
  const now = new Date();
  for (let i = 29; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i));
    const k = d.toISOString().slice(0, 10);
    days.push({ day: k, n: ov.signupsByDay[k] ?? 0 });
  }
  const max = Math.max(1, ...days.map((d) => d.n));
  const pctActive = ov.totalUsers ? Math.round((ov.active7 / ov.totalUsers) * 100) : 0;
  const pctDisabled = ov.totalUsers ? ((ov.disabled / ov.totalUsers) * 100).toFixed(1) : "0.0";
  return (
    <>
      <OpsTabSync />
      <h1>Overview</h1>
      <p className="lead">Everything happening on DayTick right now · updated just now</p>
      <div className="kpis">
        <div className="kpi k1"><span className="glyph"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><circle cx="9" cy="8.5" r="3.5" /><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5" /></svg></span><small>Total users</small><b>{nf.format(ov.totalUsers)}</b><span>↑ {nf.format(ov.signups30)} in last 30 days</span></div>
        <div className="kpi k2"><span className="glyph"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></svg></span><small>Active · last 7 days</small><b>{nf.format(ov.active7)}</b><span>{pctActive}% of all users</span></div>
        <div className="kpi k3"><span className="glyph"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M12 3l1.8 5.4L19 10l-5.2 1.6L12 17l-1.8-5.4L5 10l5.2-1.6L12 3z" fill="currentColor" /></svg></span><small>Tasks completed</small><b>{nf.format(ov.tasksDone)}</b><span>of {nf.format(ov.tasksTotal)} set · {nf.format(ov.tasksDone30)} in last 30 days</span></div>
        <div className="kpi k4"><span className="glyph"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><rect x="4.5" y="10.5" width="15" height="10" rx="3" /><path d="M8 10.5V8a4 4 0 018 0v2.5" /></svg></span><small>Disabled accounts</small><b>{nf.format(ov.disabled)}</b><span>{pctDisabled}% of all users</span></div>
      </div>
      <div className="two">
        <div className="panel">
          <h3>New signups · last 30 days <span className="mono" style={{ font: "500 12px/1 var(--mono)", color: "var(--ink2)" }}>TOTAL {nf.format(ov.signups30)}</span></h3>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 6, height: 180, paddingTop: 10 }} role="img" aria-label={`Signups per day for the last 30 days, total ${ov.signups30}`}>
            {days.map((d, i) => (
              <div key={d.day} title={`${Number(d.day.slice(8))} ${MONTHS[Number(d.day.slice(5, 7)) - 1]} — ${d.n} signup${d.n === 1 ? "" : "s"}`} style={{ flex: 1, height: `${Math.max(3, (d.n / max) * 100)}%`, background: i === 29 ? "var(--coral)" : i % 2 ? "var(--butter)" : "var(--amber)", border: "1.5px solid var(--ink)", borderRadius: "6px 6px 3px 3px", opacity: d.n === 0 ? 0.45 : 1 }} />
            ))}
          </div>
        </div>
        <div className="panel">
          <h3>Recent admin activity</h3>
          {audit.length === 0 ? (
            <p style={{ color: "var(--ink2)", fontSize: 14 }}>No admin actions yet.</p>
          ) : (
            <ul className="audit">
              {audit.map((a) => {
                const l = auditLine(a);
                return (
                  <li key={a.id}>
                    <span className={`dot ${l.dot}`} />
                    <div>{l.verb} <b>{l.who}</b>{a.action === "user.promote" ? " to admin" : a.action === "user.demote" ? " to user" : ""}<small style={{ display: "block", color: "var(--ink2)", fontSize: 12.5, marginTop: 2 }}>{auditWhen(a.createdAt)} · IP {maskIp(a.ip)}</small></div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}
