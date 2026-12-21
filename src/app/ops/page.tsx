import { opsEntry } from "@/lib/ops";

export const dynamic = "force-dynamic";

/** /ops is not a real admin page: redirects admins to the secret slug, 404 for everyone else. */
export default async function OpsRoot() {
  await opsEntry("");
}
