import { getDb } from "@/db";
import { requireOps, opsBase } from "@/lib/ops";
import { adminListUsers } from "@/lib/services";
import { OpsUsers } from "@/components/OpsUsers";

export const dynamic = "force-dynamic";

const FILTERS = ["all", "active", "disabled", "admins"] as const;
type Filter = (typeof FILTERS)[number];

export default async function OpsUsersPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ q?: string; filter?: string; page?: string; deleted?: string }> }) {
  const { slug } = await params;
  const { user } = await requireOps(slug);
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 100) : "";
  const filter: Filter = FILTERS.includes(sp.filter as Filter) ? (sp.filter as Filter) : "all";
  const page = Math.max(1, Math.min(10000, Number.parseInt(sp.page ?? "1", 10) || 1));
  const perPage = 10;
  const res = await adminListUsers(getDb(), user, { q, filter, page, perPage });
  return (
    <>
      <h1>Users</h1>
      <p className="lead">{res.total.toLocaleString("en-US")} account{res.total === 1 ? "" : "s"}{q ? ` matching “${q}”` : ""} · search, inspect, disable or remove.</p>
      <OpsUsers
        rows={res.rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString(), lastLoginAt: r.lastLoginAt ? r.lastLoginAt.toISOString() : null }))}
        total={res.total} page={res.page} perPage={res.perPage} q={q} filter={filter} base={opsBase()} meId={user.id}
        auditEmail={typeof sp.deleted === "string" ? sp.deleted.slice(0, 254) : null}
      />
    </>
  );
}
