import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";

export const metadata: Metadata = {
  title: "DayTick — plan the day, tick the box, stay consistent",
  description: "DayTick is a calm daily task tracker: plan today’s tasks, tick them off, keep a note, record why you missed one, and watch your consistency line climb.",
};

const Arrow = () => <svg className="arr" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 12h15M13 6l6 6-6 6" /></svg>;

const FEATURES = [
  { t: "Daily tasks", d: "Add what needs doing, pick a category, tick it off. The progress ring and category bars update as you go.", c: "coral", i: <><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M8.5 12.5l2.5 2.5 4.8-5" /></> },
  { t: "Calendar view", d: "Open any date to see what you planned and what got done. Every day is colour-coded at a glance.", c: "amber", i: <><rect x="3.5" y="5" width="17" height="15.5" rx="3.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /></> },
  { t: "Daily notes", d: "A small journal under your tasks. How did the day go? What got in the way? Saves itself as you type.", c: "butter", i: <><path d="M5 4h14v11l-5 5H5V4z" /><path d="M14 20v-5h5M8.5 9h7M8.5 12.5h4" /></> },
  { t: "Missed-task reasons", d: "Flag a task you didn’t finish and write a short reason. It shows up when you look back at that day.", c: "coral", i: <><path d="M5 21V4M5 4.5h11l-2.2 3.8L16 12H5" /></> },
  { t: "Consistency graph", d: "A clean line graph of tasks completed vs tasks set over time, so you can see your real habits.", c: "mint", i: <><path d="M4 20V4M4 20h16" /><path d="M7 15l4-4.5 3.2 3L19 7.5" /></> },
  { t: "Private & secure", d: "Your tasks are yours alone. Passwords are hashed with scrypt, sessions are httpOnly and hashed.", c: "mint", i: <><path d="M12 3l7.5 3v6c0 4.4-3 7.8-7.5 9-4.5-1.2-7.5-4.6-7.5-9V6L12 3z" /><path d="M9 12l2 2 4-4" /></> },
];

const STEPS = [
  { n: "01", t: "Create your free account", d: "Name, email, password. Takes about 20 seconds and your first day starts today." },
  { n: "02", t: "Plan the day, tick the boxes", d: "Add tasks with a category, tick them off as you go, and write a short note before bed." },
  { n: "03", t: "Look back and stay consistent", d: "See your streak, calendar and line graph — small days, ticked off, add up." },
];

// Dynamic render so proxy.ts can stamp the per-request CSP nonce on scripts (a prerendered page has no nonce and its JS gets blocked).
export default async function HomePage() {
  await connection();
  return (
    <div className="home-shell">
      <header className="home-top">
        <div className="home-nav">
          <span className="logo home-logo">DayTick<i /></span>
          <nav className="home-links" aria-label="Account">
            <Link className="home-link" href="/login">Log in</Link>
            <Link className="btn btn-sm btn-primary" href="/register">Register <Arrow /></Link>
          </nav>
        </div>
      </header>

      <main>
        {/* hero */}
        <section className="home-wrap home-hero">
          <div className="home-copy">
            <span className="home-kicker">DAILY TASK TRACKER</span>
            <h1>Plan the day.<br />Tick the box.<br /><em>Stay consistent.</em></h1>
            <p>DayTick is one calm place for your daily tasks, notes and streaks. Set what needs doing in the morning, tick it off through the day, and watch your consistency line climb.</p>
            <div className="home-cta">
              <Link className="btn btn-primary" href="/register">Create free account <Arrow /></Link>
              <Link className="btn" href="/login">Log in</Link>
            </div>
            <ul className="home-trust">
              <li>Free to use</li>
              <li>No ads, no noise</li>
              <li>Private to you</li>
            </ul>
          </div>

          <div className="home-art" aria-hidden="true">
            <div className="home-blob" />
            <div className="card home-card">
              <div className="home-card-head">
                <div>
                  <div className="home-card-day">MONDAY · TODAY</div>
                  <div className="home-card-title">3 tasks planned</div>
                </div>
                <span className="home-card-pill">🔥 6 day streak</span>
              </div>
              <div className="progress">
                <div className="ringwrap">
                  <svg viewBox="0 0 116 116"><circle className="bg" cx="58" cy="58" r="48" /><circle className="fg" cx="58" cy="58" r="48" strokeDasharray="301.59" strokeDashoffset="100.53" /></svg>
                  <b>67%</b>
                </div>
                <div className="p-info">
                  <div className="big">2<small> / 3 done</small></div>
                  <p>1 open · 0 missed</p>
                </div>
              </div>
              <div className="home-tasks">
                <div className="task done Study"><span className="cb">✓</span><span className="ttl">Revise DSA notes</span></div>
                <div className="task done Work"><span className="cb">✓</span><span className="ttl">Finish client report</span></div>
                <div className="task open Health"><span className="cb" /><span className="ttl">Walk 30 minutes</span></div>
              </div>
            </div>
            <div className="home-float home-float-a">
              <span className="dot-mini mint" /> All done — clean sweep!
            </div>
            <div className="home-float home-float-b">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 3c1 3.5 5.5 5.8 5.5 11a5.5 5.5 0 01-11 0c0-2 .8-3.6 2-5 .3 1.4 1 2.4 2 3 0-3.4 0-6.2 1.5-9z" /></svg>
              6 day streak
            </div>
          </div>
        </section>

        {/* how it works */}
        <section className="home-wrap home-steps" aria-label="How DayTick works">
          <div className="home-sec-head">
            <span className="home-kicker">HOW IT WORKS</span>
            <h2>Three small habits, one calm tracker.</h2>
          </div>
          <ol className="home-step-grid">
            {STEPS.map((s) => (
              <li key={s.n} className="card home-step">
                <span className="home-step-n">{s.n}</span>
                <h3>{s.t}</h3>
                <p>{s.d}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* features */}
        <section className="home-wrap home-features-sec" aria-label="Features">
          <div className="home-sec-head">
            <span className="home-kicker">WHAT’S INSIDE</span>
            <h2>Everything you need to keep going.</h2>
            <p>No clutter, no dashboards you’ll never open. Just the few things that make a daily habit stick.</p>
          </div>
          <div className="home-features">
            {FEATURES.map((f) => (
              <article key={f.t} className="card home-feature">
                <span className={"home-ic " + f.c}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{f.i}</svg></span>
                <h3>{f.t}</h3>
                <p>{f.d}</p>
              </article>
            ))}
          </div>
        </section>

        {/* dark band */}
        <section className="home-band">
          <div className="home-wrap home-band-in">
            <div>
              <span className="home-kicker light">WHY DAYTICK</span>
              <h2>Small days,<br />ticked off, <em>add up.</em></h2>
              <p>Most task apps are built for teams and sprints. DayTick is built for one person and one day: what needs doing today, and did you do it? That’s it.</p>
            </div>
            <div className="home-band-card">
              <div className="home-band-row"><b>Today</b><span>3 planned · 2 done</span></div>
              <div className="home-band-bar"><i style={{ width: "67%" }} /></div>
              <div className="home-band-row"><b>This week</b><span>14 of 18 done</span></div>
              <div className="home-band-bar"><i style={{ width: "78%" }} /></div>
              <div className="home-band-row"><b>Current streak</b><span>6 days</span></div>
              <div className="home-band-bar"><i style={{ width: "60%" }} /></div>
            </div>
          </div>
        </section>

        {/* final CTA */}
        <section className="home-wrap home-final">
          <p>Ready to tick off today? Create a free account above — it takes under a minute.</p>
        </section>
      </main>

      <footer className="home-wrap home-foot">
        <span className="logo home-logo small">DayTick<i /></span>
        <span>Plan the day. Tick the box. Stay consistent.</span>
      </footer>
    </div>
  );
}
