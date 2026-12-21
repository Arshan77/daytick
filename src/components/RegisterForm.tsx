"use client";

import { useActionState, useState } from "react";
import { registerAction, type AuthState } from "@/app/actions/auth";
import { passwordStrength } from "@/lib/categories";

const initial: AuthState = {};
const HINTS = ["Use 8+ characters with a number or symbol.", "Weak — add a number or make it longer.", "Good — add a symbol for strong.", "Strong password."];

export function RegisterForm() {
  const [state, action, pending] = useActionState(registerAction, initial);
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const s = passwordStrength(pw);
  return (
    <>
      <h2>Create your account</h2>
      <p className="sub">Takes about 20 seconds.</p>
      {state.error && (
        <div className="err" role="alert">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><circle cx="12" cy="12" r="9" /><path d="M12 7.5v5.5M12 16.2v.3" /></svg>
          {state.error}
        </div>
      )}
      <form action={action} noValidate>
        <div className="field">
          <label htmlFor="rg-name">Name</label>
          <div className="inp-ic">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><circle cx="12" cy="8" r="4" /><path d="M4.5 20c.8-3.8 3.8-5.8 7.5-5.8s6.7 2 7.5 5.8" /></svg>
            <input className="inp" id="rg-name" name="name" placeholder="Your name" defaultValue={state.values?.name ?? ""} autoComplete="name" required maxLength={80} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="rg-email">Email</label>
          <div className="inp-ic">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="3" y="5" width="18" height="14" rx="3.5" /><path d="M4 7.5l8 6 8-6" /></svg>
            <input className="inp" id="rg-email" name="email" type="email" placeholder="you@example.com" defaultValue={state.values?.email ?? ""} autoComplete="email" required maxLength={254} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="rg-pass">Password</label>
          <div className="pw-wrap">
            <div className="inp-ic">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><rect x="4.5" y="10.5" width="15" height="10" rx="3" /><path d="M8 10.5V8a4 4 0 018 0v2.5" /></svg>
              <input className="inp" id="rg-pass" name="password" type={show ? "text" : "password"} placeholder="At least 8 characters" autoComplete="new-password" required minLength={8} maxLength={200} value={pw} onChange={(e) => setPw(e.target.value)} />
            </div>
            <button type="button" className="eye-btn" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide password" : "Show password"} aria-pressed={show}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" /></svg>
            </button>
          </div>
          <div className="meter" aria-hidden>{[0, 1, 2].map((k) => <i key={k} className={k < s ? `f${s}` : ""} />)}</div>
          <small>{HINTS[s]}</small>
        </div>
        <div className="field">
          <label htmlFor="rg-conf">Confirm password</label>
          <div className="inp-ic">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><rect x="4.5" y="10.5" width="15" height="10" rx="3" /><path d="M8 10.5V8a4 4 0 018 0v2.5" /></svg>
            <input className="inp" id="rg-conf" name="confirm" type={show ? "text" : "password"} placeholder="Repeat password" autoComplete="new-password" required minLength={8} maxLength={200} />
          </div>
        </div>
        <button className="btn btn-primary full" type="submit" disabled={pending} style={{ height: 56, fontSize: 17, marginTop: 6 }}>
          {pending ? "Creating…" : "Create account"} <svg className="arr" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 12h15M13 6l6 6-6 6" /></svg>
        </button>
      </form>
    </>
  );
}
