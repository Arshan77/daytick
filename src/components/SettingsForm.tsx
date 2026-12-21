"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { changePasswordAction, deleteAccountAction, updateProfileAction } from "@/app/actions/account";
import { passwordStrength } from "@/lib/categories";

type Props = {
  user: { name: string; email: string; timezone: string; role: string };
  avatar: { initials: string; tone: string };
  meta: { joined: string; tracked: number };
};

const FALLBACK_TZ = ["UTC", "Asia/Kolkata", "Asia/Dubai", "Asia/Singapore", "Europe/London", "Europe/Berlin", "America/New_York", "America/Chicago", "America/Los_Angeles", "Australia/Sydney"];

function useZones(current: string) {
  return useMemo(() => {
    let list: string[] = [];
    try { list = [...new Set([...(Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.("timeZone") ?? [], ...FALLBACK_TZ])].sort(); } catch { list = [...FALLBACK_TZ]; }
    if (!list.includes(current)) list.unshift(current);
    return list;
  }, [current]);
}

export function SettingsForm({ user, avatar, meta }: Props) {
  const router = useRouter();
  const zones = useZones(user.timezone);
  const [name, setName] = useState(user.name);
  const [tz, setTz] = useState(user.timezone);
  const [pMsg, setPMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pBusy, setPBusy] = useState(false);
  const [cur, setCur] = useState(""); const [np, setNp] = useState(""); const [cf, setCf] = useState("");
  const [wMsg, setWMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [wBusy, setWBusy] = useState(false);
  const [delOpen, setDelOpen] = useState(false);
  const [delPw, setDelPw] = useState("");
  const [delMsg, setDelMsg] = useState("");
  const [delBusy, setDelBusy] = useState(false);
  const s = passwordStrength(np);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setPMsg(null); setPBusy(true);
    const res = await updateProfileAction({ name, timezone: tz });
    setPBusy(false);
    if (res.ok) { setPMsg({ ok: true, text: "Profile saved." }); router.refresh(); } else setPMsg({ ok: false, text: res.error });
  }
  async function savePassword(e: React.FormEvent) {
    e.preventDefault();
    setWMsg(null);
    if (np !== cf) { setWMsg({ ok: false, text: "Passwords do not match" }); return; }
    setWBusy(true);
    const res = await changePasswordAction({ current: cur, next: np, confirm: cf });
    setWBusy(false);
    if (res.ok) { setWMsg({ ok: true, text: "Password updated. Other devices were signed out." }); setCur(""); setNp(""); setCf(""); } else setWMsg({ ok: false, text: res.error });
  }
  async function doDelete(e: React.FormEvent) {
    e.preventDefault();
    setDelMsg(""); setDelBusy(true);
    const res = await deleteAccountAction({ password: delPw });
    setDelBusy(false);
    if (!res.ok) setDelMsg(res.error);
  }

  return (
    <div className="set-grid">
      <form className="card" onSubmit={saveProfile}>
        <h3>Profile</h3>
        <div style={{ display: "flex", alignItems: "center", gap: 18, margin: "18px 0 22px" }}>
          <span className={`avatar avatar-big ${avatar.tone}`}>{avatar.initials}</span>
          <div><b style={{ fontSize: 17 }}>{user.name}</b><div style={{ color: "var(--ink2)", fontSize: 14 }}>Joined {meta.joined} · {meta.tracked} day{meta.tracked === 1 ? "" : "s"} tracked{user.role === "admin" ? " · admin" : ""}</div></div>
        </div>
        <div className="field"><label htmlFor="st-name">Name</label><input className="inp" id="st-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} required /></div>
        <div className="field"><label htmlFor="st-email">Email</label><input className="inp" id="st-email" value={user.email} disabled style={{ opacity: 0.65 }} /></div>
        <div className="field"><label htmlFor="st-tz">Timezone</label>
          <select className="inp" id="st-tz" value={tz} onChange={(e) => setTz(e.target.value)}>
            {zones.map((z) => <option key={z} value={z}>{z.replace(/_/g, " ")}</option>)}
          </select>
        </div>
        <div style={{ display: "flex", gap: 12, alignItems: "center", marginTop: 22, flexWrap: "wrap" }}>
          <button className="btn btn-butter" type="submit" disabled={pBusy}>{pBusy ? "Saving…" : "Save changes"} <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></button>
          <span style={{ fontSize: 13, color: "var(--ink2)" }}>Your “day” rolls over at midnight in this timezone.</span>
        </div>
        {pMsg && <div role="status" style={{ marginTop: 12, fontSize: 14, fontWeight: 600, color: pMsg.ok ? "var(--mintD)" : "var(--coralD)" }}>{pMsg.text}</div>}
      </form>

      <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        <form className="card" onSubmit={savePassword}>
          <h3>Change password</h3>
          <div className="field" style={{ marginTop: 18 }}><label htmlFor="pw-cur">Current password</label><input className="inp" id="pw-cur" type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} required maxLength={200} /></div>
          <div className="field"><label htmlFor="pw-new">New password</label><input className="inp" id="pw-new" type="password" autoComplete="new-password" placeholder="At least 8 characters" value={np} onChange={(e) => setNp(e.target.value)} required minLength={8} maxLength={200} />
            <div className="meter" aria-hidden>{[0, 1, 2].map((k) => <i key={k} className={k < s ? `f${s}` : ""} />)}</div>
          </div>
          <div className="field"><label htmlFor="pw-cf">Confirm new password</label><input className="inp" id="pw-cf" type="password" autoComplete="new-password" placeholder="Repeat new password" value={cf} onChange={(e) => setCf(e.target.value)} required minLength={8} maxLength={200} /></div>
          <button className="btn btn-mint" style={{ marginTop: 6 }} type="submit" disabled={wBusy}>{wBusy ? "Updating…" : "Update password"} <svg className="arr" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 12h15M13 6l6 6-6 6" /></svg></button>
          <p style={{ fontSize: 13, color: "var(--ink2)", marginTop: 12 }}>Changing it signs out every other device.</p>
          {wMsg && <div role="status" style={{ marginTop: 6, fontSize: 14, fontWeight: 600, color: wMsg.ok ? "var(--mintD)" : "var(--coralD)" }}>{wMsg.text}</div>}
        </form>

        <div className="danger-zone">
          <h3 style={{ font: "600 20px/1.2 var(--disp)" }}>Delete account</h3>
          <p>This permanently removes your account, every task, note and reason. It cannot be undone.</p>
          <button className="btn btn-danger" type="button" onClick={() => { setDelOpen(true); setDelMsg(""); setDelPw(""); }}>Delete my account <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 12.5h9l1-12.5M10 11v5M14 11v5" /></svg></button>
        </div>
      </div>

      {delOpen && (
        <div className="modal-back" role="dialog" aria-modal="true" aria-labelledby="del-title" onClick={(e) => { if (e.target === e.currentTarget && !delBusy) setDelOpen(false); }}>
          <form className="modal" onSubmit={doDelete} style={{ borderColor: "var(--coralD)", boxShadow: "6px 6px 0 var(--coralD)" }}>
            <h3 id="del-title">Delete your account?</h3>
            <p>Everything — tasks, notes, reasons — is erased permanently. Enter your password to confirm.</p>
            <div className="field"><label htmlFor="del-pw">Password</label><input className="inp" id="del-pw" type="password" autoComplete="current-password" value={delPw} onChange={(e) => setDelPw(e.target.value)} autoFocus required maxLength={200} /></div>
            {delMsg && <div className="err" role="alert" style={{ marginTop: 10, marginBottom: 0 }}>{delMsg}</div>}
            <div className="row-btns">
              <button type="button" className="btn btn-sm" onClick={() => setDelOpen(false)} disabled={delBusy}>Cancel</button>
              <button type="submit" className="btn btn-sm btn-danger-solid" disabled={delBusy || !delPw}>{delBusy ? "Deleting…" : "Delete forever"}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
