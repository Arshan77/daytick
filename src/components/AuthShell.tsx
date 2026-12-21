import Link from "next/link";

export function AuthShell({ mode, children }: { mode: "login" | "register"; children: React.ReactNode }) {
  const login = mode === "login";
  return (
    <div className="auth-page">
      <header className="home-nav auth-nav">
        <Link className="logo home-logo" href="/">DayTick<i /></Link>
        <nav className="home-links" aria-label="Account">
          <Link className={"auth-tab" + (login ? " on" : "")} href="/login" aria-current={login ? "page" : undefined}>Log in</Link>
          <Link className={"auth-tab" + (!login ? " on" : "")} href="/register" aria-current={!login ? "page" : undefined}>Register</Link>
        </nav>
      </header>
      <main className="auth-main">
        <div className="auth-card">
          {children}
          <div className="divider">{login ? "NEW HERE?" : "ALREADY HAVE AN ACCOUNT?"}</div>
          <p className="alt" style={{ marginTop: 0 }}>
            {login ? (<>No account yet? <Link href="/register">Create one — it’s free</Link></>) : (<>Already have an account? <Link href="/login">Log in</Link></>)}
          </p>
        </div>
      </main>
    </div>
  );
}
