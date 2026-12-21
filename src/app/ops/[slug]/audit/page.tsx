import { getDb } from "@/db";
import { requireOps } from "@/lib/ops";
import { adminAuditList } from "@/lib/services";
import { OpsTabSync } from "@/components/OpsTabSync";
import { auditLine, auditWhen } from "@/components/OpsOverview";

export const dynamic = "force-dynamic";

export default async function OpsAuditPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { user } = await requireOps(slug);
  const rows = await adminAuditList(getDb(), user, 200);
  return (
    <>
      <OpsTabSync />
      <h1>Audit log</h1>
      <p className="lead">Every admin action, newest first · last {rows.length} entries.</p>
      <div className="panel">
        {rows.length === 0 ? (
          <p style={{ color: "var(--ink2)", fontSize: 14 }}>No admin actions recorded yet.</p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead><tr><th>When</th><th>Admin</th><th>Action</th><th>Target</th><th>IP</th></tr></thead>
              <tbody>
                {rows.map((a) => {
                  const l = auditLine(a);
                  return (
                    <tr key={a.id}>
                      <td className="mono" style={{ whiteSpace: "nowrap" }}>{auditWhen(a.createdAt.toISOString())}</td>
                      <td><span className={"dot " + l.dot} style={{ display: "inline-block", marginRight: 6, verticalAlign: "middle" }} />{a.adminName ?? "Deleted admin"}<small style={{ display: "block", color: "var(--ink2)", fontSize: 12.5 }}>{a.adminEmail ?? ""}</small></td>
                      <td>{l.verb}{a.action === "user.promote" ? " → admin" : a.action === "user.demote" ? " → user" : ""}</td>
                      <td>{l.who}</td>
                      <td className="mono">{a.ip ?? "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
