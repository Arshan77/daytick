import { opsEntry, opsBase } from "@/lib/ops";
import { OpsOverview } from "@/components/OpsOverview";
import { getDb } from "@/db";
import { adminAuditList, adminOverview } from "@/lib/services";

export const dynamic = "force-dynamic";

export default async function OpsIndex({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { user } = await opsEntry(slug);
  const db = getDb();
  const [ov, audit] = await Promise.all([adminOverview(db), adminAuditList(db, user, 6)]);
  return (
    <>
      <OpsOverview ov={ov} audit={audit.map((a) => ({ ...a, createdAt: a.createdAt.toISOString() }))} />
    </>
  );
}
