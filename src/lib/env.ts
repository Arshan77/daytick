import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  ADMIN_PANEL_SLUG: z.string().min(12).regex(/^[a-z0-9_-]+$/, "lowercase letters, digits, - and _ only"),
});

export function getAdminSlug(): string {
  const r = envSchema.safeParse(process.env);
  if (!r.success) throw new Error("Missing/invalid env: " + r.error.issues.map((i) => i.path.join(".")).join(", "));
  return r.data.ADMIN_PANEL_SLUG;
}

