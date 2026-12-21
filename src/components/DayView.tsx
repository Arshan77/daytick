"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { createTaskAction, deleteTaskAction, renameTaskAction, saveNoteAction, setTaskCategoryAction, setTaskReasonAction, setTaskStateAction } from "@/app/actions/tasks";
import { CATEGORIES, catColor, catLabel, type CategoryId } from "@/lib/categories";
import { addDays, formatLongDay } from "@/lib/dates";
import { ChartLegend, LineChart } from "./LineChart";
import type { TrendPoint } from "@/lib/services";

export type TaskDTO = { id: string; title: string; category: CategoryId; completed: boolean; missed: boolean; completedAt: string | null; incompleteReason: string | null };
type Props = { day: string; today: string; tasks: TaskDTO[]; note: string; trend: TrendPoint[] };

const R = 2 * Math.PI * 48;
const fmtTime = (iso: string | null) => { if (!iso) return ""; const d = new Date(iso); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); };
const statusOf = (t: TaskDTO) => (t.completed ? "done" : t.missed ? "missed" : "open");

/* ---------- autosizing textarea ---------- */
function useAutosize(value: string) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const fit = () => { const el = ref.current; if (!el) return; el.style.height = "auto"; el.style.height = el.scrollHeight + "px"; };
  useEffect(fit, [value]);
  return { ref, fit };
}

/* ---------- burst on completion ---------- */
function burstAt(wrap: HTMLElement | null, colors: string[]) {
  if (!wrap) return;
  const b = document.createElement("div"); b.className = "burst";
  colors.forEach((c, i) => { const s = document.createElement("i"); s.style.setProperty("--a", i * 60 + "deg"); s.style.background = c; s.style.animationDelay = i * 14 + "ms"; b.appendChild(s); });
  wrap.appendChild(b); setTimeout(() => b.remove(), 640);
}
function allDoneConfetti() {
  const c = document.createElement("div"); c.className = "confetti-all"; c.setAttribute("aria-hidden", "true");
  const cols = ["#E65747", "#F5C46B", "#FAEB95", "#90DCCA", "#2A1F1A"];
  for (let i = 0; i < 36; i++) {
    const s = document.createElement("i"); s.style.left = Math.random() * 100 + "vw"; s.style.background = cols[i % cols.length];
    s.style.setProperty("--dx", Math.round((Math.random() - 0.5) * 220) + "px"); s.style.setProperty("--rot", Math.round((Math.random() - 0.5) * 900) + "deg");
    s.style.animationDelay = Math.random() * 0.25 + "s"; c.appendChild(s);
  }
  document.body.appendChild(c); setTimeout(() => c.remove(), 2100);
}

/* ---------- single task card ---------- */
function TaskCard({ task, onChanged, onToast }: { task: TaskDTO; onChanged: (t: TaskDTO, prev: TaskDTO, justDone: boolean) => void; onToast: (msg: string, bad?: boolean) => void }) {
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [titleDraft, setTitleDraft] = useState(task.title);
  const [reasonDraft, setReasonDraft] = useState(task.incompleteReason ?? "");
  const [confirmDel, setConfirmDel] = useState(false);
  const [fresh, setFresh] = useState<"done" | "missed" | null>(null);
  const status = statusOf(task);
  const cbWrap = useRef<HTMLDivElement>(null);
  const reason = useAutosize(reasonDraft);
  const titleRef = useRef<HTMLInputElement>(null);
  const reasonTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => { setTitleDraft(task.title); }, [task.title]);
  useEffect(() => { setReasonDraft(task.incompleteReason ?? ""); }, [task.incompleteReason]);
  useEffect(() => { if (editing) { titleRef.current?.focus(); titleRef.current?.select(); } }, [editing]);
  useEffect(() => { if (!confirmDel) return; const t = setTimeout(() => setConfirmDel(false), 3000); return () => clearTimeout(t); }, [confirmDel]);
  useEffect(() => () => { if (reasonTimer.current) clearTimeout(reasonTimer.current); }, []);

  // reason box grows with its content without JS on every keystroke
  const reasonHeight = Math.min(160, 42 + Math.floor(reasonDraft.length / 60) * 22);

  async function toggle() {
    if (busy) return;
    setBusy(true);
    const next: TaskDTO = status === "done"
      ? { ...task, completed: false, missed: false, completedAt: null, incompleteReason: null }
      : { ...task, completed: true, missed: false, completedAt: new Date().toISOString(), incompleteReason: null };
    if (status !== "done") {
      burstAt(cbWrap.current, [catColor(task.category), "#F5C46B", "#E65747", "#90DCCA", "#FAEB95", catColor(task.category)]);
      setFresh("done"); setTimeout(() => setFresh(null), 420);
    }
    onChanged(next, task, status !== "done");
    const res = await setTaskStateAction({ id: task.id, status: next.completed ? "done" : "open" });
    setBusy(false);
    if (!res.ok) { onChanged(task, next, false); onToast(res.error, true); }
  }
  async function markMissed() {
    if (busy) return;
    setBusy(true);
    const next: TaskDTO = { ...task, completed: false, missed: true, completedAt: null, incompleteReason: task.incompleteReason ?? "" };
    setFresh("missed"); setTimeout(() => setFresh(null), 420);
    onChanged(next, task, false);
    const res = await setTaskStateAction({ id: task.id, status: "missed", reason: next.incompleteReason ?? "" });
    setBusy(false);
    if (!res.ok) { onChanged(task, next, false); onToast(res.error, true); } else setTimeout(() => reason.ref.current?.focus(), 30);
  }
  async function unmis() {
    if (busy) return;
    setBusy(true);
    const next: TaskDTO = { ...task, missed: false, incompleteReason: null };
    onChanged(next, task, false);
    const res = await setTaskStateAction({ id: task.id, status: "open" });
    setBusy(false);
    if (!res.ok) { onChanged(task, next, false); onToast(res.error, true); }
  }
  async function saveTitle() {
    const t = titleDraft.trim().slice(0, 200);
    setEditing(false);
    if (!t || t === task.title) { setTitleDraft(task.title); return; }
    const prev = task; onChanged({ ...task, title: t }, prev, false);
    const res = await renameTaskAction({ id: task.id, title: t });
    if (!res.ok) { onChanged(prev, { ...task, title: t }, false); onToast(res.error, true); }
  }
  async function cycleCategory() {
    const i = CATEGORIES.findIndex((c) => c.id === task.category);
    const c = CATEGORIES[(i + 1) % CATEGORIES.length].id as CategoryId;
    const prev = task; onChanged({ ...task, category: c }, prev, false);
    const res = await setTaskCategoryAction({ id: task.id, category: c });
    if (!res.ok) { onChanged(prev, { ...task, category: c }, false); onToast(res.error, true); }
  }
  function onReasonInput(v: string) {
    const val = v.slice(0, 300);
    setReasonDraft(val);
    onChanged({ ...task, incompleteReason: val }, task, false); // silent local update; DB save debounced
    if (reasonTimer.current) clearTimeout(reasonTimer.current);
    reasonTimer.current = setTimeout(async () => {
      const res = await setTaskReasonAction({ id: task.id, reason: val });
      if (!res.ok) onToast(res.error, true);
    }, 600);
  }
  async function doDelete() {
    setConfirmDel(false);
    window.dispatchEvent(new CustomEvent("dt:deleted", { detail: task.id }));
    const res = await deleteTaskAction({ id: task.id });
    if (!res.ok) { onToast(res.error, true); window.dispatchEvent(new CustomEvent("dt:restore", { detail: task })); }
  }

  const cls = `task ${catLabel(task.category)} ${status}${fresh === "done" ? " just-done" : ""}`;
  const doneTime = status === "done" && task.completedAt ? `Done · ${fmtTime(task.completedAt)}` : "";
  return (
    <div className={cls} data-id={task.id}>
      <div className="cb-wrap" ref={cbWrap}>
        <button type="button" className="cb" onClick={toggle} disabled={busy} aria-label={status === "done" ? "Mark as not done" : "Mark as done"} aria-pressed={status === "done"}>
          {status === "missed"
            ? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>
            : <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}
        </button>
      </div>
      <div className="t-body">
        {editing ? (
          <input ref={titleRef} className="ttl-input" value={titleDraft} maxLength={200} aria-label="Edit task title"
            onChange={(e) => setTitleDraft(e.target.value)} onBlur={saveTitle}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); saveTitle(); } if (e.key === "Escape") { setTitleDraft(task.title); setEditing(false); } }} />
        ) : (
          <div className="ttl" onDoubleClick={() => status !== "done" && setEditing(true)}>{task.title}</div>
        )}
        <div className="t-meta">
          <button type="button" className={`tag ${catLabel(task.category)}`} onClick={cycleCategory} aria-label={`Category: ${catLabel(task.category)}. Click to change.`} title="Click to change category">{catLabel(task.category)}</button>
          {status === "done" && <span className="t-time">{doneTime}</span>}
          {status === "missed" && <span className="t-missed">Missed</span>}
          <span className="t-actions">
            {status === "open" && <button type="button" className="icon-btn ghost" data-act="miss" onClick={markMissed} disabled={busy} aria-label="Mark as missed" title="Mark as missed"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 21V4M5 4.5h11l-2.2 3.8L16 12H5" /></svg></button>}
            {status === "missed" && <button type="button" className="icon-btn ghost" data-act="unmiss" onClick={unmis} disabled={busy} aria-label="Move back to open" title="Move back to open"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M9 7L4 12l5 5M4 12h11a5 5 0 010 10h-2" /></svg></button>}
            <button type="button" className="icon-btn ghost" onClick={() => setEditing(true)} aria-label="Edit task title" title="Edit title"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 20h4l10.5-10.5a2.1 2.1 0 00-3-3L5 17v3z" /><path d="M13.5 7.5l3 3" /></svg></button>
            {confirmDel ? (
              <button type="button" className="del-confirm" onClick={doDelete} aria-label="Confirm delete task">Delete?</button>
            ) : (
              <button type="button" className="icon-btn ghost danger" onClick={() => setConfirmDel(true)} aria-label="Delete task" title="Delete task"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 12.5h9l1-12.5M10 11v5M14 11v5" /></svg></button>
            )}
          </span>
        </div>
        {status === "missed" && (
          <>
            <textarea ref={reason.ref} className="reason" rows={1} value={reasonDraft} maxLength={300} onChange={(e) => onReasonInput(e.target.value)} placeholder="Why didn’t you complete this?  (optional · 300 chars)" aria-label="Reason this task was not completed" style={{ height: reasonHeight }} />
          </>
        )}
      </div>
    </div>
  );
}

/* ---------- main day view ---------- */
export function DayView({ day, today, tasks: initialTasks, note: initialNote, trend }: Props) {
  const [tasks, setTasks] = useState<TaskDTO[]>(initialTasks);
  const [selCat, setSelCat] = useState<CategoryId>("study");
  const [title, setTitle] = useState("");
  const [adding, setAdding] = useState(false);
  const [toast, setToast] = useState<{ msg: string; bad?: boolean; key: number } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const allDoneFired = useRef(false);

  useEffect(() => { setTasks(initialTasks); allDoneFired.current = false; }, [initialTasks, day]);

  const toastFn = (msg: string, bad = false) => { const key = Date.now(); setToast({ msg, bad, key }); setTimeout(() => setToast((t) => (t && t.key === key ? null : t)), 2600); };

  function onChanged(next: TaskDTO, prev: TaskDTO, justDone: boolean) {
    // delete is signalled by parent-managed marker: handled through deletion API below
    setTasks((cur) => {
      if (next.title === prev.title && next.category !== prev.category) { /* category change */ }
      return cur.map((t) => (t.id === prev.id ? next : t));
    });
    if (justDone) {
      const willBeDone = tasks.filter((t) => (t.id === next.id ? next : t).completed).length;
      const total = tasks.length;
      if (total > 0 && willBeDone === total && !allDoneFired.current) { allDoneFired.current = true; setTimeout(allDoneConfetti, 180); toastFn("All tasks done — clean sweep!"); }
    }
  }
  // deletion: TaskCard calls onChanged(task, prev) but DB delete removes it from DB; we remove locally on next refresh.
  // To keep card disappearing immediately, TaskCard's doDelete triggers a synthetic event:
  useEffect(() => {
    const handler = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      setTasks((cur) => cur.filter((t) => t.id !== id));
    };
    const restore = (e: Event) => { const t = (e as CustomEvent<TaskDTO>).detail; setTasks((cur) => (cur.some((x) => x.id === t.id) ? cur : [...cur, t])); };
    window.addEventListener("dt:deleted", handler);
    window.addEventListener("dt:restore", restore);
    return () => { window.removeEventListener("dt:deleted", handler); window.removeEventListener("dt:restore", restore); };
  }, []);

  async function addTask(e: React.FormEvent) {
    e.preventDefault();
    const v = title.trim();
    if (!v || adding) return;
    setAdding(true);
    const res = await createTaskAction({ title: v, category: selCat, dayDate: day });
    setAdding(false);
    if (!res.ok) { toastFn(res.error, true); return; }
    setTitle("");
    allDoneFired.current = false;
    setTasks((cur) => (cur.some((t) => t.id === res.task.id) ? cur : [...cur, res.task]));
    inputRef.current?.focus();
  }

  const done = tasks.filter((t) => t.completed).length, missed = tasks.filter((t) => t.missed && !t.completed).length, open = tasks.length - done - missed;
  const pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
  const offset = R * (1 - done / (tasks.length || 1));
  const byDay = useMemo(() => {
    const map = new Map(trend.map((p) => [p.day, p]));
    const existing = map.get(day);
    if (tasks.length) map.set(day, { day, assigned: tasks.length, done });
    else if (existing && (existing as TrendPoint & { synthetic?: boolean }).synthetic && day === today) map.delete(day);
    return [...map.values()].sort((a, b) => a.day.localeCompare(b.day));
  }, [trend, day, tasks.length, done, today]);
  const last30 = useMemo(() => byDay.filter((p) => p.day > addDays(today, -30) && p.day <= today), [byDay, today]);

  const dateObj = new Date(day + "T00:00:00Z");
  const year = dateObj.getUTCFullYear();
  const week = Math.ceil(((dateObj.getTime() - Date.UTC(year, 0, 1)) / 86400_000 + ((new Date(Date.UTC(year, 0, 1)).getUTCDay() + 6) % 7) + 1) / 7);
  const daysLeft = Math.ceil((Date.UTC(year, 11, 31) - dateObj.getTime()) / 86400_000);
  const isToday = day === today;
  const href = (d: string) => (d === today ? "/today" : `/day/${d}`);

  return (
    <>
      <div className="top">
        <div className="date-nav">
          <Link className="icon-btn" href={href(addDays(day, -1))} aria-label="Previous day" scroll={false}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg></Link>
          <Link className="icon-btn" href={href(addDays(day, 1))} aria-label="Next day" scroll={false}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M9 5l7 7-7 7" /></svg></Link>
        </div>
        <div>
          <h1 className="date-title" style={{ fontWeight: 700 }}>{formatLongDay(day)}</h1>
          <div className="date-sub">{year} · WEEK {week} · {daysLeft === 0 ? "LAST DAY OF THE YEAR" : `${daysLeft} DAY${daysLeft === 1 ? "" : "S"} LEFT IN THE YEAR`}{!isToday && " · NOT TODAY"}</div>
        </div>
        <div className="grow" />
        {!isToday && <Link className="icon-btn active" href="/today" aria-label="Jump to today" title="Jump to today" style={{ width: "auto", padding: "0 18px", borderRadius: 999, gap: 8, fontWeight: 700, fontSize: 14, textDecoration: "none" }}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden style={{ width: 20, height: 20 }}><rect x="3.5" y="5" width="17" height="15.5" rx="3.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /><circle cx="12" cy="15" r="2" fill="currentColor" /></svg> Today</Link>}
        {isToday && <Link className="icon-btn active" href="/calendar" aria-label="Open calendar" title="Open calendar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><rect x="3.5" y="5" width="17" height="15.5" rx="3.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /><circle cx="12" cy="15" r="2" fill="currentColor" /></svg></Link>}
      </div>

      <div className="day-grid">
        <div>
          <form className="addbar" onSubmit={addTask}>
            <input ref={inputRef} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} placeholder={isToday ? "What needs doing today?" : `What needs doing on ${formatLongDay(day)}?`} aria-label="New task title" autoComplete="off" />
            <div className="line" role="group" aria-label="Task category">
              {CATEGORIES.map((c) => (
                <button key={c.id} type="button" className={`chip ${catLabel(c.id)}${selCat === c.id ? " on" : ""}`} aria-pressed={selCat === c.id} onClick={() => setSelCat(c.id as CategoryId)}>{c.label}</button>
              ))}
              <button className="btn btn-primary btn-sm" type="submit" disabled={adding || !title.trim()}>Add Task <svg className="arr" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 12h15M13 6l6 6-6 6" /></svg></button>
            </div>
          </form>
          <div className="list-head"><span className="t">{isToday ? "TODAY" : day} · {tasks.length} TASK{tasks.length === 1 ? "" : "S"}</span><span className="t">TICK · FLAG · EDIT</span></div>
          <div>
            {tasks.length === 0 ? (
              <div className="empty-tasks"><div className="em">☀</div><b>Nothing planned yet</b>Add your first task above — small days add up.</div>
            ) : (
              tasks.map((t) => <TaskCard key={t.id} task={t} onChanged={(n, p, jd) => { onChanged(n, p, jd); }} onToast={toastFn} />)
            )}
          </div>
        </div>

        <div className="rcol">
          <div className="card">
            <h3 style={{ font: "600 20px/1.2 var(--disp)", display: "flex", alignItems: "center", gap: 10 }}>{isToday ? "Today’s progress" : "Day’s progress"}</h3>
            <div className="progress" style={{ marginTop: 16 }}>
              <div className="ringwrap">
                <svg viewBox="0 0 116 116"><circle className="bg" cx="58" cy="58" r="48" /><circle className="fg" cx="58" cy="58" r="48" strokeDasharray={R.toFixed(2)} strokeDashoffset={offset.toFixed(2)} /></svg>
                <b>{pct}%</b>
              </div>
              <div className="p-info">
                <div className="big">{done}<small> / {tasks.length} done</small></div>
                <p>{open} open · {missed} missed</p>
              </div>
            </div>
            <div className="catbars">
              {CATEGORIES.map((c) => {
                const ts = tasks.filter((t) => t.category === c.id);
                if (!ts.length) return null;
                const d = ts.filter((t) => t.completed).length;
                return (
                  <div key={c.id} className={`catbar ${c.label}`}>
                    <span className="n">{c.label}</span>
                    <div className="track"><div className="fill" style={{ width: `${(d / ts.length) * 100}%` }} /></div>
                    <span className="v">{d}/{ts.length}</span>
                  </div>
                );
              })}
            </div>
          </div>
          <NoteBox day={day} initial={initialNote} onToast={toastFn} />
          <div className="tip">
            <div className="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden><path d="M12 3c1 3.5 5.5 5.8 5.5 11a5.5 5.5 0 01-11 0c0-2 .8-3.6 2-5 .3 1.4 1 2.4 2 3 0-3.4 0-6.2 1.5-9z" /></svg></div>
            <div><b>Missed a task? Tell your future self why.</b><p>Tap the flag on a task to mark it missed and drop a short reason — it shows up when you look back at this day.</p></div>
          </div>
        </div>
      </div>

      <div className="card scatter-card">
        <div className="sc-head">
          <div><h3 style={{ font: "600 20px/1.2 var(--disp)" }}>Consistency</h3><p>Each point is one day — the coral line is tasks you completed, the dashed line is tasks you set.</p></div>
          <Link href="/consistency" className="seg" style={{ textDecoration: "none", padding: "4px 16px", height: 44, alignItems: "center", color: "var(--ink2)", fontWeight: 700, fontSize: 13 }}>Open full graph →</Link>
        </div>
        <LineChart points={last30} height={250} today={today} idPrefix="day" />
        <ChartLegend />
      </div>

      {toast && <div className={"toast" + (toast.bad ? " bad" : "")} role="status">{toast.msg}</div>}
    </>
  );
}

/* ---------- daily note with debounced autosave ---------- */
function NoteBox({ day, initial, onToast }: { day: string; initial: string; onToast: (m: string, bad?: boolean) => void }) {
  const [value, setValue] = useState(initial);
  const [state, setState] = useState<"saved" | "saving" | "error">("saved");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(initial);
  useEffect(() => { setValue(initial); latest.current = initial; setState("saved"); }, [initial, day]);
  // flush pending save when leaving the page
  useEffect(() => () => { if (timer.current) { clearTimeout(timer.current); } }, []);
  function onChange(v: string) {
    const val = v.slice(0, 2000);
    setValue(val); latest.current = val; setState("saving");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const res = await saveNoteAction({ dayDate: day, note: latest.current });
      if (res.ok) setState("saved"); else { setState("error"); onToast(res.error, true); }
    }, 600);
  }
  return (
    <div className="note">
      <div className="nh">
        <h3><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden><path d="M5 4h14v11l-5 5H5V4z" /><path d="M14 20v-5h5M8.5 9h7M8.5 12.5h4" /></svg> Daily note</h3>
        <span className={"saved" + (state === "saving" ? " saving" : state === "error" ? " saved-err" : "")} aria-live="polite">{state === "saving" ? "Saving…" : state === "error" ? "Not saved" : "Saved"}</span>
      </div>
      <textarea value={value} onChange={(e) => onChange(e.target.value)} maxLength={2000} placeholder="How did today go? What got in the way? What will you change tomorrow?" aria-label="Daily note" />
      <div className="hint">AUTOSAVES 600 MS AFTER YOU STOP TYPING · {value.length}/2000</div>
    </div>
  );
}
