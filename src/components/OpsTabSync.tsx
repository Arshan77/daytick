"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** Highlights the active ops pill tab based on the current URL. */
export function OpsTabSync() {
  const pathname = usePathname() || "";
  useEffect(() => {
    const tab = pathname.endsWith("/users") || pathname.includes("/users/") ? "users" : pathname.endsWith("/audit") ? "audit" : "overview";
    document.querySelectorAll<HTMLAnchorElement>(".ops-tab[data-tab]").forEach((a) => {
      const on = a.dataset.tab === tab;
      a.classList.toggle("on", on);
      if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
  }, [pathname]);
  return null;
}
