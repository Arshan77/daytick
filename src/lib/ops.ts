import "server-only";
import { notFound, redirect } from "next/navigation";
import { getSession } from "./auth";
import { getAdminSlug } from "./env";

/** Gate for every ops page: must be a logged-in active admin AND the URL slug must match the env secret. Anything else is a 404. */
export async function requireOps(slug: string) {
  const expected = getAdminSlug();
  if (slug !== expected) notFound();
  const s = await getSession();
  if (!s || s.user.role !== "admin" || s.user.status !== "active") notFound();
  return s;
}

export function opsBase(): string {
  return `/ops/${getAdminSlug()}`;
}

/** /ops and /ops/<wrong> land here: admins are bounced to the real secret URL, everyone else gets 404. */
export async function opsEntry(slug: string) {
  const expected = getAdminSlug();
  const s = await getSession();
  const isAdmin = !!s && s.user.role === "admin" && s.user.status === "active";
  if (isAdmin && slug !== expected) redirect(`/ops/${expected}`);
  if (slug !== expected) notFound();
  if (!isAdmin) notFound();
  return s!;
}
