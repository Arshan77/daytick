"use client";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24, textAlign: "center" }}>
      <div>
        <h1 style={{ font: "800 44px/1.05 var(--disp)", letterSpacing: "-.02em" }}>Something went wrong</h1>
        <p style={{ color: "var(--ink2)", margin: "12px 0 22px" }}>Your data is safe. Try again in a moment.</p>
        <button type="button" className="btn btn-primary" onClick={reset}>Try again</button>
      </div>
    </div>
  );
}
