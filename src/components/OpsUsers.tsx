"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { adminSetRoleAction, adminSetStatusAction } from "@/app/actions/admin";
import { avatarTone, initials } from "@/lib/categories";

export type UserRow = { id: string; name: string; email: string; role: "user" | "admin"; status: "active" | "disabled"; createdAt: string; lastLoginAt: string | null; tasksDone: number };
type Props = { rows: UserRow[]; total: number; page: number; perPage: number; q: string; filter: string; base: string; meId: string; auditEmail: string | null };

function ago(iso: string | null): string {
  if (!iso) return "Never";
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "Just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} hour${h === 1 ? "" : "s"} ago`;
  const d = Math.floor(h / 24);
  if (d === 1) return "Yesterday";
  if (d < 30) return `${d} days ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export function OpsUsers({ rows, total, page, perPage, q, filter, base, meId, auditEmail }: Props) {
  const router = useRouter();
  const [query, setQuery] = useState(q);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [confirm, setConfirm] = useState<{ user: UserRow; next: "active" | "disabled" } | null>(null);
  const pages = Math.max(1, Math.ceil(total / perPage));
  const start = total === 0 ? 0 : (page - 1) * perPage + 1;
  const end = Math.min(total, page * perPage);

  useEffect(() => { setQuery(q); }, [q]);

  function navigate(next: { q?: string; filter?: string; page?: number }) {
    const p = new URLSearchParams();
    const nq = next.q ?? q, nf = next.filter ?? filter, np = next.page ?? 1;
    if (nq.trim()) p.set("q", nq.trim());
    if (nf && nf !== "all") p.set("filter", nf);
    if (np > 1) p.set("page", String(np));
    const s = p.toString();
    router.push(base + "/users" + (s ? "?" + s : ""));
  }

  async function doStatus(u: UserRow, status: "active" | "disabled") {
    setBusy(u.id); setErr("");
    const res = await adminSetStatusAction({ userId: u.id, status });
    setBusy(null); setConfirm(null);
    if (!res.ok) { setErr(res.error); return; }
    router.refresh();
  }
  async function doRole(u: UserRow, role: "admin" | "user") {
    setBusy(u.id); setErr("");
    const res = await adminSetRoleAction({ userId: u.id, role });
    setBusy(null);
    if (!res.ok) { setErr(res.error); return; }
    router.refresh();
  }

  const pageNums: number[] = [];
  for (let i = Math.max(1, page - 2); i <= Math.min(pages, page + 2); i++) pageNums.push(i);

  return (
    <div className="panel">
      {auditEmail && <div className="banner" role="status" style={{ marginBottom: 14 }}>Deleted <b>{auditEmail}</b> and all of their data.</div>}
      {err && <div className="err" role="alert" style={{ marginBottom: 14 }}>{err}</div>}
      <div className="toolbar">
        <form className="search" onSubmit={(e) => { e.preventDefault(); navigate({ q: query, page: 1 }); }} role="search">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5L20.5 20.5" /></svg>
          <input placeholder="Search name or email…" value={query} onChange={(e) => setQuery(e.target.value)} maxLength={100} aria-label="Search users by name or email" />
        </form>
        <div className="seg" role="group" aria-label="Filter users">
          {([["all", "All"], ["active", "Active"], ["disabled", "Disabled"], ["admins", "Admins"]] as const).map(([f, label]) => (
            <button key={f} type="button" className={filter === f ? "on" : ""} aria-pressed={filter === f} onClick={() => navigate({ filter: f, page: 1 })}>{label}</button>
          ))}
        </div>
      </div>
      <div className="table-scroll">
        <table>
          <thead><tr><th>User</th><th>Role</th><th>Status</th><th>Tasks done</th><th>Last active</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={6} style={{ textAlign: "center", padding: "32px 12px", color: "var(--ink2)" }}>No users match{q ? ` “${q}”` : ""}.</td></tr>
            )}
            {rows.map((u) => {
              const self = u.id === meId;
              return (
                <tr key={u.id} style={u.status === "disabled" ? { background: "#FFF8F5" } : undefined}>
                  <td><div className="u"><span className={"avatar " + avatarTone(u.email)}>{initials(u.name)}</span><div><b>{u.name}</b>{self && <span className="pill-s adm" style={{ height: 20, fontSize: 10.5, marginLeft: 6, padding: "0 7px" }}>You</span>}<small style={{ display: "block", color: "var(--ink2)", fontSize: 13 }}>{u.email}</small></div></div></td>
                  <td><span className={"pill-s " + (u.role === "admin" ? "adm" : "")} style={u.role === "admin" ? undefined : { border: 0, paddingLeft: 0 }}>{u.role === "admin" ? "Admin" : "User"}</span></td>
                  <td><span className={"pill-s " + (u.status === "active" ? "ok" : "off")}>{u.status === "active" ? "Active" : "Disabled"}</span></td>
                  <td className="mono">{u.tasksDone}</td>
                  <td>{ago(u.lastLoginAt)}</td>
                  <td>
                    <div className="row-act">
                      <Link className="icon-btn ghost" href={`${base}/users/${u.id}`} aria-label={`View ${u.name}`} title="View user"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M9 5l7 7-7 7" /></svg></Link>
                      {!self && u.status === "active" && <button type="button" className="icon-btn ghost danger" disabled={busy === u.id} onClick={() => setConfirm({ user: u, next: "disabled" })} aria-label={`Disable ${u.name}`} title="Disable account"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><circle cx="12" cy="12" r="8.5" /><path d="M6 6l12 12" /></svg></button>}
                      {!self && u.status === "disabled" && <button type="button" className="icon-btn ghost" disabled={busy === u.id} onClick={() => doStatus(u, "active")} aria-label={`Enable ${u.name}`} title="Re-enable account"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></button>}
                      {!self && <button type="button" className="icon-btn ghost" disabled={busy === u.id} onClick={() => doRole(u, u.role === "admin" ? "user" : "admin")} aria-label={u.role === "admin" ? `Demote ${u.name} to user` : `Promote ${u.name} to admin`} title={u.role === "admin" ? "Demote to user" : "Promote to admin"}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 3l2.4 5 5.6.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.6-.8L12 3z" /></svg></button>}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="pager">
        <span>Showing {start}–{end} of {total}{q ? ` for “${q}”` : ""}</span>
        {pages > 1 && (
          <div className="pg">
            <button type="button" disabled={page <= 1} onClick={() => navigate({ page: page - 1 })} aria-label="Previous page">‹</button>
            {pageNums.map((n) => <button key={n} type="button" className={n === page ? "on" : ""} aria-current={n === page ? "page" : undefined} onClick={() => navigate({ page: n })}>{n}</button>)}
            <button type="button" disabled={page >= pages} onClick={() => navigate({ page: page + 1 })} aria-label="Next page">›</button>
          </div>
        )}
      </div>

      {confirm && (
        <div className="modal-back" role="dialog" aria-modal="true" aria-labelledby="dis-title" onClick={(e) => { if (e.target === e.currentTarget) setConfirm(null); }}>
          <div className="modal">
            <h3 id="dis-title">Disable {confirm.user.name}?</h3>
            <p>They will be signed out everywhere and unable to log in. Their tasks and notes are kept, and you can re-enable the account later.</p>
            <div className="row-btns">
              <button type="button" className="btn btn-sm" onClick={() => setConfirm(null)}>Cancel</button>
              <button type="button" className="btn btn-sm btn-danger-solid" disabled={busy === confirm.user.id} onClick={() => doStatus(confirm.user, "disabled")}>{busy === confirm.user.id ? "Disabling…" : "Disable account"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
