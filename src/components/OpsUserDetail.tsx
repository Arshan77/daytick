"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { adminDeleteUserAction, adminSetRoleAction, adminSetStatusAction } from "@/app/actions/admin";

type U = { id: string; name: string; email: string; role: "user" | "admin"; status: "active" | "disabled" };
type Props = { variant: "head" | "side"; user: U; self: boolean; base: string };

const Check = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
const Arr = () => <svg className="arr" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 12h15M13 6l6 6-6 6" /></svg>;
const Trash = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 12.5h9l1-12.5M10 11v5M14 11v5" /></svg>;

export function OpsUserDetail({ variant, user, self, base }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [pwOpen, setPwOpen] = useState(false);
  const [pw, setPw] = useState("");
  const [pwErr, setPwErr] = useState("");

  async function setStatus(status: "active" | "disabled") {
    setBusy("status"); setErr("");
    const res = await adminSetStatusAction({ userId: user.id, status });
    setBusy(null);
    if (!res.ok) { setErr(res.error); return; }
    router.refresh();
  }
  async function setRole(role: "admin" | "user") {
    setBusy("role"); setErr("");
    const res = await adminSetRoleAction({ userId: user.id, role });
    setBusy(null);
    if (!res.ok) { setErr(res.error); return; }
    router.refresh();
  }
  async function doDelete(e: React.FormEvent) {
    e.preventDefault();
    setBusy("delete"); setPwErr("");
    const res = await adminDeleteUserAction({ userId: user.id, password: pw });
    setBusy(null);
    if (!res.ok) { setPwErr(res.error); return; }
    router.push(`${base}/users?deleted=${encodeURIComponent(user.email)}`);
    router.refresh();
  }

  const banner = err ? <div className="err" role="alert" style={{ marginBottom: 12 }}>{err}</div> : null;

  if (variant === "head") {
    return (
      <>
        {self ? <span className="pill-s adm" style={{ height: 34, padding: "0 16px", fontSize: 14 }}>This is you</span> : (
          <button type="button" className={"btn btn-sm " + (user.status === "active" ? "btn-danger" : "btn-mint")} disabled={busy !== null} onClick={() => setStatus(user.status === "active" ? "disabled" : "active")}>
            {busy === "status" ? "Working…" : user.status === "active" ? "Disable account" : "Re-enable account"} <Check />
          </button>
        )}
        {err && <div style={{ flexBasis: "100%" }}>{banner}</div>}
      </>
    );
  }

  return (
    <>
      <div className="panel">
        <h3>Role</h3>
        <p style={{ fontSize: 14, color: "var(--ink2)", marginBottom: 14 }}>User can only see their own data. Admin can open this console.</p>
        {banner}
        {self ? <span className="pill-s adm">Admin · you</span> : (
          <button type="button" className="btn btn-sm btn-butter" disabled={busy !== null} onClick={() => setRole(user.role === "admin" ? "user" : "admin")}>
            {busy === "role" ? "Working…" : user.role === "admin" ? "Demote to user" : "Promote to admin"} {user.role === "admin" ? <Check /> : <Arr />}
          </button>
        )}
      </div>
      {!self && (
        <div className="danger-zone">
          <h3 style={{ font: "600 20px/1.2 var(--disp)" }}>Danger zone</h3>
          <p>Deleting removes the account and all tasks, notes and reasons. This cannot be undone. You’ll be asked to re-enter your admin password.</p>
          <button type="button" className="btn btn-sm btn-danger-solid" onClick={() => { setPwOpen(true); setPw(""); setPwErr(""); }}>Delete user <Trash /></button>
        </div>
      )}
      {pwOpen && (
        <div className="modal-back" role="dialog" aria-modal="true" aria-labelledby="del-u-title" onClick={(e) => { if (e.target === e.currentTarget && busy !== "delete") setPwOpen(false); }}>
          <form className="modal" onSubmit={doDelete} style={{ borderColor: "var(--coralD)", boxShadow: "6px 6px 0 var(--coralD)" }}>
            <h3 id="del-u-title">Delete {user.name}?</h3>
            <p>This permanently removes <b>{user.email}</b> and every task, note and reason they created. Re-enter your admin password to confirm.</p>
            <div className="field"><label htmlFor="adm-pw">Your admin password</label><input className="inp" id="adm-pw" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus required maxLength={200} /></div>
            {pwErr && <div className="err" role="alert" style={{ marginTop: 10, marginBottom: 0 }}>{pwErr}</div>}
            <div className="row-btns">
              <button type="button" className="btn btn-sm" onClick={() => setPwOpen(false)} disabled={busy === "delete"}>Cancel</button>
              <button type="submit" className="btn btn-sm btn-danger-solid" disabled={busy === "delete" || !pw}>{busy === "delete" ? "Deleting…" : "Delete forever"}</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
