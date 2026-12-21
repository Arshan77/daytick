import Link from "next/link";

export default function NotFound() {
  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24, textAlign: "center" }}>
      <div>
        <div className="logo" style={{ color: "var(--ink)", fontSize: 30, justifyContent: "center", marginBottom: 18 }}>DayTick<i /></div>
        <h1 style={{ font: "800 54px/1 var(--disp)", letterSpacing: "-.02em" }}>404</h1>
        <p style={{ color: "var(--ink2)", margin: "12px 0 22px" }}>This page doesn’t exist.</p>
        <Link className="btn btn-primary" href="/today">Back to today <svg className="arr" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 12h15M13 6l6 6-6 6" /></svg></Link>
      </div>
    </div>
  );
}
