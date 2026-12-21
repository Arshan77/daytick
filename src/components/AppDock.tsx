"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { logoutAction } from "@/app/actions/auth";
import { avatarTone, initials } from "@/lib/categories";

type Tab = "today" | "calendar" | "stats" | "settings" | "ops";
type Props = {
  streak: number;
  user: { name: string; email: string; isAdmin: boolean };
};

export function AppDock({ streak, user }: Props) {
  const pathname = usePathname() || "/today";
  const active: Tab = pathname.startsWith("/ops") ? "ops" : pathname.startsWith("/calendar") ? "calendar" : pathname.startsWith("/consistency") ? "stats" : pathname.startsWith("/settings") ? "settings" : "today";
  const item = (key: Tab, href: string, label: string, icon: React.ReactNode) => (
    <Link className={"dock-item" + (active === key ? " on" : "")} href={href} aria-current={active === key ? "page" : undefined}>
      {icon}
      <span>{label}</span>
    </Link>
  );
  return (
    <div className="dock-wrap">
      <nav className="dock" aria-label="Main menu">
        <Link className="logo" href="/today">DayTick<i /></Link>
        <span className="dock-sep" />
        <div className="dock-items">
          {item("today", "/today", "Today", <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="3.5" y="5" width="17" height="15.5" rx="3.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /><path d="M8.5 14.5l2.2 2.2 4.3-4.5" strokeWidth="2.2" /></svg>)}
          {item("calendar", "/calendar", "Calendar", <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="3.5" y="5" width="17" height="15.5" rx="3.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /></svg>)}
          {item("stats", "/consistency", "Consistency", <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 20V4M4 20h16" /><path d="M7 15l4-4.5 3.2 3L19 7.5" strokeWidth="2.3" /><circle cx="19" cy="7.5" r="1.6" fill="currentColor" stroke="none" /></svg>)}
          {item("settings", "/settings", "Settings", <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><circle cx="12" cy="12" r="3.2" /><path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.8 1.8M16.7 16.7l1.8 1.8M18.5 5.5l-1.8 1.8M7.3 16.7l-1.8 1.8" /></svg>)}
          {user.isAdmin && (
            <Link className={"dock-item" + (active === "ops" ? " on" : "")} href="/ops" title="Ops console">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 3l7.5 3v6c0 4.4-3 7.8-7.5 9-4.5-1.2-7.5-4.6-7.5-9V6L12 3z" /></svg>
              <span>Ops</span>
            </Link>
          )}
        </div>
        <span className="dock-sep" />
        <span className="dock-streak" title={`${streak} day streak`}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" aria-hidden><path d="M12 3c1 3.5 5.5 5.8 5.5 11a5.5 5.5 0 01-11 0c0-2 .8-3.6 2-5 .3 1.4 1 2.4 2 3 0-3.4 0-6.2 1.5-9z" /></svg> {streak}d</span>
        <form action={logoutAction}>
          <button type="submit" className="dock-item out dock-logout" title={`Log out ${user.email}`} aria-label="Log out">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M10 4H6a2 2 0 00-2 2v12a2 2 0 002 2h4M15 8l4 4-4 4M19 12H9" /></svg>
            <span>Log out</span>
          </button>
        </form>
        <span className={"avatar " + avatarTone(user.email)} title={`${user.name} · ${user.email}`}>{initials(user.name)}</span>
      </nav>
    </div>
  );
}
