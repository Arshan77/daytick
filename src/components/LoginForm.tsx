"use client";

import { useActionState, useState } from "react";
import { loginAction, type AuthState } from "@/app/actions/auth";

const initial: AuthState = {};

export function LoginForm({ registered, deleted }: { registered?: boolean; deleted?: boolean }) {
  const [state, action, pending] = useActionState(loginAction, initial);
  const [show, setShow] = useState(false);
  return (
    <>
      <h2>Welcome back</h2>
      <p className="sub">Log in to see today’s tasks.</p>
      {registered && <div className="ok-banner" role="status">Account created. Log in to start ticking.</div>}
      {deleted && <div className="ok-banner" role="status">Your account and data were deleted.</div>}
      {state.error && (
        <div className="err" role="alert">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><circle cx="12" cy="12" r="9" /><path d="M12 7.5v5.5M12 16.2v.3" /></svg>
          {state.error}
        </div>
      )}
      <form action={action} noValidate>
        <div className="field">
          <label htmlFor="li-email">Email</label>
          <div className="inp-ic">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="3" y="5" width="18" height="14" rx="3.5" /><path d="M4 7.5l8 6 8-6" /></svg>
            <input className="inp" id="li-email" name="email" type="email" placeholder="you@example.com" defaultValue={state.values?.email ?? ""} autoComplete="email" required maxLength={254} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="li-pass">Password</label>
          <div className="inp-ic">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><rect x="4.5" y="10.5" width="15" height="10" rx="3" /><path d="M8 10.5V8a4 4 0 018 0v2.5" /></svg>
            <input className="inp" id="li-pass" name="password" type={show ? "text" : "password"} placeholder="••••••••" autoComplete="current-password" required maxLength={200} />
            <button type="button" className="icon-btn ghost eye" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide password" : "Show password"} aria-pressed={show}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" /></svg>
            </button>
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", margin: "4px 0 22px", fontSize: 14 }}>
          <label style={{ display: "flex", gap: 8, alignItems: "center", color: "var(--ink2)" }}><input type="checkbox" name="remember" style={{ accentColor: "var(--coral)", width: 16, height: 16 }} /> Keep me signed in</label>
        </div>
        <button className="btn btn-primary full" type="submit" disabled={pending} style={{ height: 56, fontSize: 17 }}>
          {pending ? "Logging in…" : "Log in"} <svg className="arr" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 12h15M13 6l6 6-6 6" /></svg>
        </button>
      </form>
    </>
  );
}
