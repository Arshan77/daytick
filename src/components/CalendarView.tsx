"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { daysInMonth, dowMon } from "@/lib/dates";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export type MonthData = { year: number; month: number; days: Record<string, { assigned: number; done: number; missed: number; note: string }>; tasks: Record<string, { id: string; title: string; category: string; completed: boolean; missed: boolean; reason: string | null }[]> };
type Props = { initial: MonthData; today: string };

const statusOf = (p?: { assigned: number; done: number }) => (!p || !p.assigned ? "none" : p.done === p.assigned ? "done" : p.done === 0 ? "miss" : "part");
const pad = (n: number) => String(n).padStart(2, "0");

export function CalendarView({ initial, today }: Props) {
  const [view, setView] = useState({ year: initial.year, month: initial.month });
  const [cache, setCache] = useState<Record<string, MonthData>>({ [`${initial.year}-${initial.month - 1}`]: initial });
  const [loading, setLoading] = useState(false);
  const [sel, setSel] = useState<string>(today.slice(0, 7) === `${initial.year}-${pad(initial.month)}` ? today : `${initial.year}-${pad(initial.month)}-01`);

  const key = `${view.year}-${view.month - 1}`;
  const data = cache[key];

  async function goMonth(year: number, month: number) {
    if (month < 1) { year--; month = 12; }
    if (month > 12) { year++; month = 1; }
    setView({ year, month });
    const k = `${year}-${month - 1}`;
    if (cache[k]) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/month?year=${year}&month=${month}`, { cache: "no-store" });
      if (res.ok) { const j = (await res.json()) as MonthData; setCache((c) => ({ ...c, [`${j.year}-${j.month - 1}`]: j })); }
    } finally { setLoading(false); }
  }

  const cells = useMemo(() => {
    const first = `${view.year}-${pad(view.month)}-01`;
    const lead = dowMon(first);
    const total = daysInMonth(view.year, view.month);
    const out: (string | null)[] = Array.from({ length: lead }, () => null);
    for (let d = 1; d <= total; d++) out.push(`${view.year}-${pad(view.month)}-${pad(d)}`);
    return out;
  }, [view]);

  const days = data?.days ?? {};
  const monthPrefix = `${view.year}-${pad(view.month)}`;
  const tracked = Object.keys(days).filter((k) => k.startsWith(monthPrefix)).length;
  const full = Object.entries(days).filter(([k, v]) => k.startsWith(monthPrefix) && v.assigned > 0 && v.done === v.assigned).length;
  const selP = days[sel];
  const selSt = statusOf(selP);
  const selTasks = data?.tasks?.[sel] ?? [];
  const selDate = new Date(sel + "T00:00:00Z");
  const [sy, sm, sd] = sel.split("-").map(Number);
  const pillTxt = { done: "All done", part: "Partly done", miss: "Nothing done", none: "No tasks" }[selSt];
  const todayHref = (d: string) => (d === today ? "/" : `/day/${d}`);

  return (
    <>
      <div className="top">
        <div>
          <h1 className="date-title" style={{ fontWeight: 700 }}>Calendar</h1>
          <div className="date-sub">{MONTHS[view.month - 1].toUpperCase()} {view.year} · {tracked} DAYS TRACKED · {full} FULL DAY{full === 1 ? "" : "S"}</div>
        </div>
      </div>
      <div className="cal-grid">
        <div>
          <div className="cal-head">
            <h2>{MONTHS[view.month - 1]} {view.year}</h2>
            <div className="date-nav">
              <button type="button" className="icon-btn" aria-label="Previous month" onClick={() => goMonth(view.year, view.month - 1)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg></button>
              <button type="button" className="btn btn-sm today" onClick={() => goMonth(Number(today.slice(0, 4)), Number(today.slice(5, 7)))}>Today</button>
              <button type="button" className="icon-btn" aria-label="Next month" onClick={() => goMonth(view.year, view.month + 1)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M9 5l7 7-7 7" /></svg></button>
            </div>
          </div>
          <div className="dow" aria-hidden>{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <span key={d}>{d}</span>)}</div>
          <div className="cal" style={loading && !data ? { opacity: 0.5 } : undefined}>
            {cells.map((day, i) => {
              if (!day) return <span key={"out" + i} className="day-empty" aria-hidden />;
              const p = days[day];
              const st = statusOf(p);
              const pct = p && p.assigned ? Math.round((p.done / p.assigned) * 100) : 0;
              const fill = st === "done" ? "#1F8A74" : st === "part" ? "#B97A12" : st === "miss" ? "#E65747" : "transparent";
              const n = Number(day.slice(8));
              const label = !p || !p.assigned ? "No tasks" : `${p.done} / ${p.assigned} done`;
              const fullDay = new Date(day + "T00:00:00Z").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
              return (
                <button key={day} type="button" className={`day ${st}${day === today ? " today" : ""}${day === sel ? " sel" : ""}`} onClick={() => setSel(day)} aria-label={`${fullDay}, ${label}`} aria-pressed={day === sel}>
                  <span className="n">{n}</span>
                  <span className="meta">{label}</span>
                  <span className="bar"><i style={{ width: `${pct}%`, background: fill }} /></span>
                </button>
              );
            })}
          </div>
          <div className="cal-foot">
            <span><i style={{ background: "var(--mintT)", borderColor: "var(--mintD)" }} />All done</span>
            <span><i style={{ background: "var(--amberT)", borderColor: "var(--amberD)" }} />Some done</span>
            <span><i style={{ background: "var(--coralT)", borderColor: "var(--coral)" }} />None done</span>
            <span><i style={{ background: "var(--white)", borderColor: "var(--line)" }} />No tasks</span>
            <span><i style={{ background: "var(--paper)", borderColor: "var(--ink)" }} />Today</span>
          </div>
        </div>

        <div className="cal-side">
          <div className="card">
            <div className="cs-day">{sd}</div>
            <div className="cs-mon">{MONTHS[sm - 1]} {sy} · {selDate.toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" })}</div>
            <div className="cs-pills" style={{ marginTop: 12 }}>
              <span className={`cs-pill${selSt === "miss" ? " m" : selSt === "none" ? " o" : ""}`}>{pillTxt}</span>
              <span className="cs-pill o">{selP && selP.assigned ? `${selP.done} of ${selP.assigned} done` : "0 tasks"}</span>
            </div>
            {selTasks.length > 0 && (
              <div style={{ marginTop: 16 }}>
                <div className="mono" style={{ fontSize: 11, color: "var(--ink2)", letterSpacing: ".06em", marginBottom: 4 }}>TASKS</div>
                {selTasks.map((t) => (
                  <div className="mini" key={t.id}>
                    <span className="d" style={t.completed ? { background: "var(--mintD)", color: "#fff" } : t.missed ? { background: "var(--coral)", color: "#fff" } : { background: "var(--sand)", color: "var(--ink3)" }}>
                      {t.completed ? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" /></svg> : t.missed ? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg> : null}
                    </span>
                    <div>
                      {t.completed ? <s>{t.title}</s> : t.title}{" "}
                      <span style={{ font: "500 11px/1 var(--mono)", color: "var(--ink3)", marginLeft: 4 }}>{t.category.toUpperCase()}</span>
                      {t.missed && !t.completed && <small style={{ display: "block", color: "var(--ink2)", fontSize: 12.5, marginTop: 3 }}>{t.reason ? t.reason : "No reason given"}</small>}
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="side-card-note">
              <b>Daily note</b>
              <p>{selP?.note ? selP.note : "No note for this day."}</p>
            </div>
            <Link href={todayHref(sel)} className="btn btn-primary full" style={{ marginTop: 16, textDecoration: "none" }}>
              {sel === today ? "Open today" : "Open this day"} <svg className="arr" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 12h15M13 6l6 6-6 6" /></svg>
            </Link>
          </div>
          <div className="tip">
            <div className="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden><path d="M5 4h14v11l-5 5H5V4z" /><path d="M14 20v-5h5" /></svg></div>
            <div><b>Looking back?</b><p>Each day keeps its own tasks, missed reasons and note. Click around the month.</p></div>
          </div>
        </div>
      </div>
    </>
  );
}

