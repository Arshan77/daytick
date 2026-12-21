import { z } from "zod";

export const CATEGORIES = ["study", "work", "health", "personal", "other"] as const;
export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export const dateStr = z.string().regex(DATE_RE).refine((s) => {
  const d = new Date(s + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}, "Invalid date");

export const uuid = z.string().uuid();

export const emailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email());
export const passwordSchema = z.string().min(8, "Password must be at least 8 characters").max(200);
export const nameSchema = z.string().trim().min(1, "Name is required").max(80);
export const timezoneSchema = z.string().max(64).refine((tz) => {
  try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); return true; } catch { return false; }
}, "Unknown timezone");

export const registerSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  confirm: z.string().max(200),
}).strict().refine((v) => v.password === v.confirm, { message: "Passwords do not match", path: ["confirm"] });

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(200),
  remember: z.boolean().optional(),
}).strict();

export const taskCreateSchema = z.object({
  title: z.string().trim().min(1, "Task title is required").max(200),
  category: z.enum(CATEGORIES),
  dayDate: dateStr,
}).strict();

export const taskIdSchema = z.object({ id: uuid }).strict();
export const taskTitleSchema = z.object({ id: uuid, title: z.string().trim().min(1).max(200) }).strict();
export const taskReasonSchema = z.object({ id: uuid, reason: z.string().max(300) }).strict();
export const taskCategorySchema = z.object({ id: uuid, category: z.enum(CATEGORIES) }).strict();
export const noteSchema = z.object({ dayDate: dateStr, note: z.string().max(2000) }).strict();

export const profileSchema = z.object({ name: nameSchema, timezone: timezoneSchema }).strict();
export const changePasswordSchema = z.object({
  current: z.string().min(1).max(200),
  next: passwordSchema,
  confirm: z.string().max(200),
}).strict().refine((v) => v.next === v.confirm, { message: "Passwords do not match", path: ["confirm"] });
export const deleteAccountSchema = z.object({ password: z.string().min(1).max(200) }).strict();

export const adminTargetSchema = z.object({ userId: uuid }).strict();
export const adminDeleteSchema = z.object({ userId: uuid, password: z.string().min(1).max(200) }).strict();

