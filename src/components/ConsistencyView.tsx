"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChartLegend, LineChart } from "./LineChart";
import { CATEGORIES } from "@/lib/categories";
import { addDays } from "@/lib/dates";
import type { TrendPoint } from "@/lib/services";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
type CatStat = Record<string, { assigned: number; done: number }>;

export function ConsistencyView({ points, cats, today, streak }: { points: TrendPoint[]; cats: CatStat; today: string; streak: number }) {
  const [range, setRange] = useState<7 | 30 | 90>(30);
  const from = addDays(today, -(range - 1));
  const inRange = useMemo(() => points.filter((p) => p.day >= from && p.day <= today), [points, from, today]);
  const all = useMemo(() => points.filter((p) => p.day <= today), [points, today]);

  const totA = inRange.reduce((s, p) => s + p.assigned, 0);
  const totD = inRange.reduce((s, p) => s + p.done, 0);
  const best = all.reduce<TrendPoint | null>((m, p) => (!m || p.done > m.done ? p : m), null);
  const fullDays = all.filter((p) => p.assigned > 0 && p.done === p.assigned).length;
  const last7 = all.slice(-7);
  const todayLabel = `${MONTHS[Number(today.slice(5, 7)) - 1].toUpperCase()} ${today.slice(0, 4)}`;
  const maxCat = Math.max(1, ...CATEGORIES.map((c) => cats[c.id]?.assigned ?? 0));

  return (
    <>
      <div className="top">
        <div>
          <h1 className="date-title" style={{ fontWeight: 700 }}>Consistency</h1>
          <div className="date-sub">{todayLabel} · DAYS WITH AT LEAST ONE TASK</div>
        </div>
        <div className="grow" />
        <div className="seg" role="group" aria-label="Range">
          {([7, 30, 90] as const).map((r) => (
            <button key={r} type="button" className={range === r ? "on" : ""} aria-pressed={range === r} onClick={() => setRange(r)}>{r} days</button>
          ))}
        </div>
      </div>
      <div className="stats-grid">
        <div className="card">
          <h3>Tasks completed per day</h3>
          <p style={{ color: "var(--ink2)", fontSize: 14, marginTop: 6 }}>Y = number of tasks. X = date. Coral line = completed, dashed line = how many you set that day. A rising coral line that stays close to the dashed one means you are keeping your promises.</p>
          <div className="sc-wrap">
            <LineChart points={inRange} height={330} today={today} idPrefix={`big${range}`} showSetLabels={range === 7} />
          </div>
          <ChartLegend showUnderHalf />
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div className="card">
            <h3>Last {range} days</h3>
            <div className="stats" style={{ gridTemplateColumns: "1fr 1fr", marginBottom: 0 }}>
              <div className="stat"><small>Avg completion</small><b>{totA ? Math.round((totD / totA) * 100) : 0}%</b><span>{totD} / {totA}</span></div>
              <div className="stat"><small>Current streak</small><b>{streak}</b><span>days 50%+</span></div>
              <div className="stat"><small>Best day</small><b>{best ? `${best.done} / ${best.assigned}` : "—"}</b><span>{best ? `${Number(best.day.slice(8))} ${MONTHS[Number(best.day.slice(5, 7)) - 1]}` : "no data"}</span></div>
              <div className="stat"><small>Full days</small><b>{fullDays}</b><span>of {all.length} tracked</span></div>
            </div>
          </div>
          <div className="card">
            <h3>By category <span style={{ font: "500 12px/1 var(--mono)", color: "var(--ink2)" }}>ALL TIME</span></h3>
            <div className="catbig">
              {CATEGORIES.map((c) => {
                const v = cats[c.id] ?? { assigned: 0, done: 0 };
                const pc = v.assigned ? Math.round((v.done / v.assigned) * 100) : 0;
                return (
                  <div className="r" key={c.id}>
                    <span className="ic" style={{ background: c.color }}>{c.label[0]}</span>
                    <div style={{ minWidth: 0 }}>
                      <b>{c.label} <small style={{ fontWeight: 500, color: "var(--ink2)" }}>{v.done}/{v.assigned}</small></b>
                      <div className="track" style={{ width: `${Math.max(8, (v.assigned / maxCat) * 100)}%` }}><div className="fill" style={{ width: `${pc}%`, background: c.color }} /></div>
                    </div>
                    <span className="pc">{v.assigned ? `${pc}%` : "—"}</span>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="card">
            <h3>Last 7 days</h3>
            {last7.length === 0 ? (
              <p style={{ color: "var(--ink2)", fontSize: 14, marginTop: 12 }}>No tasks yet. Your first tick starts the graph.</p>
            ) : (
              <div className="week">
                {last7.map((p) => (
                  <Link key={p.day} href={p.day === today ? "/" : `/day/${p.day}`} className="week-link" title={`${p.day} — ${p.done} of ${p.assigned} done`}>
                    <div className={"wd" + (p.day === today ? " hi" : "")}>
                      <small style={{ display: "block", font: "500 10.5px/1 var(--mono)", color: "var(--ink2)", marginBottom: 6 }}>{Number(p.day.slice(8))} {MONTHS[Number(p.day.slice(5, 7)) - 1]}</small>
                      <b style={{ font: "800 18px/1 var(--disp)" }}>{p.done}/{p.assigned}</b>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
