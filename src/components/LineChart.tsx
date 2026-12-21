import type { TrendPoint } from "@/lib/services";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const fmtShort = (day: string) => { const [, m, d] = day.split("-"); return `${Number(d)} ${MONTHS[Number(m) - 1]}`; };
const fmtLong = (day: string) => { const [y, m, d] = day.split("-"); return `${Number(d)} ${MONTHS[Number(m) - 1]} ${y}`; };

function dayNum(day: string) { return Math.round(new Date(day + "T00:00:00Z").getTime() / 86400_000); }

/** Hand-rolled SVG line graph: coral = completed, dashed = assigned. Dots colored by ratio. */
export function LineChart({ points, height, today, idPrefix, showSetLabels = false }: { points: TrendPoint[]; height: number; today: string; idPrefix: string; showSetLabels?: boolean }) {
  if (!points.length) {
    return <div className="empty-tasks" style={{ marginTop: 16 }}><b>No data in this range yet</b>Add a task on any day and your line starts here.</div>;
  }
  const W = 1000, padL = 42, padR = 24, padT = 25, padB = 38;
  const maxA = Math.max(5, ...points.map((p) => p.assigned));
  const top = Math.ceil((maxA + 0.01) / 3) * 3;
  const y = (v: number) => padT + (1 - v / top) * (height - padT - padB);
  const d0 = dayNum(points[0].day), d1 = dayNum(points[points.length - 1].day), span = Math.max(1, d1 - d0);
  const x = (day: string) => padL + ((dayNum(day) - d0) / span) * (W - padL - padR);
  const line = (fn: (p: TrendPoint) => number) => points.map((p, i) => `${i ? "L" : "M"}${x(p.day).toFixed(1)} ${y(fn(p)).toFixed(1)}`).join(" ");
  const doneD = line((p) => p.done), setD = line((p) => p.assigned);
  const base = y(0);
  const x0 = x(points[0].day).toFixed(1), xN = x(points[points.length - 1].day).toFixed(1);
  const areaD = `${doneD} L${xN} ${base} L${x0} ${base} Z`;
  const many = points.length > 12;
  const step = many ? Math.ceil(points.length / 10) : 1;
  const gid = `ag-${idPrefix}`;
  const last = points[points.length - 1];

  return (
    <svg viewBox={`0 0 ${W} ${height}`} role="img" aria-label={`Line graph of tasks completed and tasks set per day. Latest: ${fmtLong(last.day)}, ${last.done} of ${last.assigned} done.`} style={{ width: "100%", height: "auto", marginTop: 16 }}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#E65747" stopOpacity=".22" />
          <stop offset="1" stopColor="#E65747" stopOpacity="0" />
        </linearGradient>
      </defs>
      {Array.from({ length: Math.floor(top / 3) + 1 }, (_, i) => i * 3).map((v) => (
        <g key={v}>
          <line x1={padL} x2={W - padR} y1={y(v)} y2={y(v)} stroke="#EADBC8" strokeWidth="1.5" strokeDasharray={v === 0 ? undefined : "3 6"} />
          <text x={padL - 12} y={y(v) + 4} textAnchor="end" fontFamily="JetBrains Mono,monospace" fontSize="12" fill="#A3907F">{v}</text>
        </g>
      ))}
      <text x={padL} y={y(top) - 6} fontFamily="JetBrains Mono,monospace" fontSize="11" fill="#A3907F" letterSpacing="1">TASKS</text>
      <path d={areaD} fill={`url(#${gid})`} />
      <path d={setD} fill="none" stroke="#A3907F" strokeWidth="2.5" strokeDasharray="2 7" strokeLinecap="round" strokeLinejoin="round" />
      <path d={doneD} fill="none" stroke="#E65747" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      {points.map((p, i) => {
        const ratio = p.assigned ? p.done / p.assigned : 0;
        const col = ratio === 1 ? "#1F8A74" : ratio >= 0.5 ? "#B97A12" : "#E65747";
        const isToday = p.day === today;
        const tip = `${fmtLong(p.day)} — ${p.done} of ${p.assigned} done (${Math.round(ratio * 100)}%)${isToday ? " · today" : ""}`;
        const cx = x(p.day), cyDone = y(p.done), cySet = y(p.assigned);
        const showLabel = !many || i % step === 0 || isToday || i === points.length - 1;
        return (
          <g key={p.day}>
            <circle cx={cx} cy={cySet} r="3.4" fill="#FFF8EC" stroke="#A3907F" strokeWidth="2"><title>{`${fmtShort(p.day)} — set ${p.assigned}`}</title></circle>
            {showSetLabels && <text x={cx} y={cySet - 9} textAnchor="middle" fontFamily="JetBrains Mono,monospace" fontSize="10.5" fill="#6E5B4E">{p.assigned}</text>}
            <circle cx={cx} cy={cySet} r="13" fill="transparent"><title>{tip}</title></circle>
            <circle cx={cx} cy={cyDone} r="13" fill="transparent"><title>{tip}</title></circle>
            <circle cx={cx} cy={cyDone} r={isToday ? 6.5 : 4.6} fill={col} stroke={isToday ? "#2A1F1A" : "#FFF8EC"} strokeWidth={isToday ? 2.6 : 2}><title>{tip}</title></circle>
            {showLabel && <text x={cx} y={height - 12} textAnchor="middle" fontFamily="JetBrains Mono,monospace" fontSize={many ? 10 : 11.5} fill={isToday ? "#2A1F1A" : "#6E5B4E"} fontWeight={isToday ? 700 : 400}>{Number(p.day.slice(8))}</text>}
          </g>
        );
      })}
    </svg>
  );
}

export function ChartLegend({ showUnderHalf = false }: { showUnderHalf?: boolean }) {
  return (
    <div className="legend">
      <span><i className="sw-line" />Tasks completed</span>
      <span><i className="sw-line dash" />Tasks set</span>
      <span><i className="sw-line mint" />All done day</span>
      <span><i className="sw-line amber" />Partly done day</span>
      {showUnderHalf && <span><i className="sw-line" style={{ borderColor: "var(--coral)" }} />Under half</span>}
      <span style={{ marginLeft: "auto" }}>Hover a point for the full day</span>
    </div>
  );
}
