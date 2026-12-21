import { and, asc, count, desc, eq, gte, ilike, lte, or, sql, type SQL } from "drizzle-orm";
import type { DB } from "@/db";
import { adminAuditLog, days, sessions, tasks, users, type Category, type User } from "@/db/schema";
import { burnPasswordTime, hashPassword, verifyPassword } from "./password";
import { RULES, clearFailures, isLocked, recordAttempt } from "./rate";
import { createSession, revokeAllForUser, revokeSession } from "./session";
import { CATEGORIES, adminDeleteSchema, adminTargetSchema, changePasswordSchema, deleteAccountSchema, loginSchema, noteSchema, profileSchema, registerSchema, taskCategorySchema, taskCreateSchema, taskIdSchema, taskReasonSchema, taskTitleSchema } from "./validation";

export { NotFoundError, ValidationError, AuthError, ForbiddenError, RateLimitError };

import { AuthError, ForbiddenError, NotFoundError, RateLimitError, ValidationError } from "./errors";

function parse<T>(schema: { safeParse: (v: unknown) => { success: true; data: T } | { success: false; error: { issues: { message: string; path: PropertyKey[] }[] } } }, input: unknown): T {
  const r = schema.safeParse(input);
  if (!r.success) {
    const issues = r.error.issues;
    throw new ValidationError(issues[0]?.message ?? "Invalid input");
  }
  return r.data;
}

/* ------------------------------------------------------------------ auth */

export async function registerUser(db: DB, raw: unknown) {
  const v = parse(registerSchema, raw);
  const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, v.email)).limit(1);
  if (existing.length) throw new ValidationError("That email is already registered");
  const passwordHash = await hashPassword(v.password);
  // Role and status are never taken from input.
  const inserted = await db.insert(users).values({ email: v.email, name: v.name, passwordHash, role: "user", status: "active" }).returning();
  return inserted[0];
}

export async function loginUser(db: DB, raw: unknown, meta: { ip: string | null; ua: string | null }) {
  const v = parse(loginSchema, raw);
  if (await isLocked(db, RULES.loginEmail, { email: v.email }) || await isLocked(db, RULES.loginIp, { ip: meta.ip })) {
    throw new RateLimitError("Too many failed attempts. Try again in 15 minutes.");
  }
  const rows = await db.select().from(users).where(eq(users.email, v.email)).limit(1);
  const user = rows[0];
  if (!user) {
    await burnPasswordTime(v.password);
    await recordAttempt(db, "login", v.email, meta.ip, false);
    throw new AuthError();
  }
  const ok = await verifyPassword(v.password, user.passwordHash);
  if (!ok) {
    await recordAttempt(db, "login", v.email, meta.ip, false);
    throw new AuthError();
  }
  if (user.status !== "active") {
    await recordAttempt(db, "login", v.email, meta.ip, false);
    throw new AuthError();
  }
  await clearFailures(db, "login", v.email);
  await recordAttempt(db, "login", v.email, meta.ip, true);
  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));
  const session = await createSession(db, user.id, !!v.remember, meta.ip, meta.ua);
  return { user, ...session };
}

export async function logoutSession(db: DB, sessionId: string | null) {
  if (sessionId) await revokeSession(db, sessionId);
}

/* ------------------------------------------------------------------ tasks */

export async function createTask(db: DB, user: User, raw: unknown) {
  const v = parse(taskCreateSchema, raw);
  const rows = await db.insert(tasks).values({ userId: user.id, dayDate: v.dayDate, title: v.title, category: v.category }).returning();
  return rows[0];
}

export type TaskState = { status: "open" | "done" | "missed"; reason?: string };

export async function setTaskState(db: DB, user: User, rawId: unknown, state: TaskState) {
  const { id } = parse(taskIdSchema, rawId);
  const now = new Date();
  let values: Partial<typeof tasks.$inferInsert>;
  if (state.status === "done") values = { completed: true, completedAt: now, missed: false, incompleteReason: null };
  else if (state.status === "missed") values = { completed: false, completedAt: null, missed: true, incompleteReason: (state.reason ?? "").slice(0, 300) };
  else values = { completed: false, completedAt: null, missed: false, incompleteReason: null };
  const rows = await db.update(tasks).set({ ...values, updatedAt: now }).where(and(eq(tasks.id, id), eq(tasks.userId, user.id))).returning();
  if (!rows.length) throw new NotFoundError();
  return rows[0];
}

export async function renameTask(db: DB, user: User, raw: unknown) {
  const v = parse(taskTitleSchema, raw);
  const rows = await db.update(tasks).set({ title: v.title, updatedAt: new Date() }).where(and(eq(tasks.id, v.id), eq(tasks.userId, user.id))).returning();
  if (!rows.length) throw new NotFoundError();
  return rows[0];
}

export async function setTaskCategory(db: DB, user: User, raw: unknown) {
  const v = parse(taskCategorySchema, raw);
  const rows = await db.update(tasks).set({ category: v.category, updatedAt: new Date() }).where(and(eq(tasks.id, v.id), eq(tasks.userId, user.id))).returning();
  if (!rows.length) throw new NotFoundError();
  return rows[0];
}

export async function setTaskReason(db: DB, user: User, raw: unknown) {
  const v = parse(taskReasonSchema, raw);
  // Only a missed task carries a reason; completed tasks keep none.
  const rows = await db.update(tasks).set({ incompleteReason: v.reason, updatedAt: new Date() }).where(and(eq(tasks.id, v.id), eq(tasks.userId, user.id), eq(tasks.missed, true))).returning();
  if (!rows.length) throw new NotFoundError();
  return rows[0];
}

export async function deleteTask(db: DB, user: User, rawId: unknown) {
  const { id } = parse(taskIdSchema, rawId);
  const rows = await db.delete(tasks).where(and(eq(tasks.id, id), eq(tasks.userId, user.id))).returning({ id: tasks.id });
  if (!rows.length) throw new NotFoundError();
  return rows[0];
}

/* ------------------------------------------------------------------ days / notes */

export async function saveNote(db: DB, user: User, raw: unknown) {
  const v = parse(noteSchema, raw);
  const rows = await db
    .insert(days)
    .values({ userId: user.id, dayDate: v.dayDate, note: v.note, updatedAt: new Date() })
    .onConflictDoUpdate({ target: [days.userId, days.dayDate], set: { note: v.note, updatedAt: new Date() } })
    .returning();
  return rows[0];
}

export async function getDayData(db: DB, userId: string, dayDate: string) {
  const [taskRows, noteRows] = await Promise.all([
    db.select().from(tasks).where(and(eq(tasks.userId, userId), eq(tasks.dayDate, dayDate))).orderBy(asc(tasks.createdAt), asc(tasks.id)),
    db.select().from(days).where(and(eq(days.userId, userId), eq(days.dayDate, dayDate))).limit(1),
  ]);
  return { tasks: taskRows, note: noteRows[0]?.note ?? "" };
}

/* ------------------------------------------------------------------ stats */

export type DayStat = { day: string; assigned: number; done: number };

export async function getStats(db: DB, userId: string, from: string, to: string): Promise<DayStat[]> {
  const rows = await db
    .select({ day: tasks.dayDate, assigned: count(), done: sql<number>`count(*) filter (where ${tasks.completed})::int` })
    .from(tasks)
    .where(and(eq(tasks.userId, userId), gte(tasks.dayDate, from), lte(tasks.dayDate, to)))
    .groupBy(tasks.dayDate)
    .orderBy(asc(tasks.dayDate));
  return rows.map((r) => ({ day: r.day, assigned: Number(r.assigned), done: Number(r.done) }));
}

export async function getCategoryStats(db: DB, userId: string, from: string, to: string) {
  const rows = await db
    .select({ category: tasks.category, assigned: count(), done: sql<number>`count(*) filter (where ${tasks.completed})::int` })
    .from(tasks)
    .where(and(eq(tasks.userId, userId), gte(tasks.dayDate, from), lte(tasks.dayDate, to)))
    .groupBy(tasks.category);
  const out = Object.fromEntries(CATEGORIES.map((c) => [c, { assigned: 0, done: 0 }])) as Record<Category, { assigned: number; done: number }>;
  for (const r of rows) out[r.category as Category] = { assigned: Number(r.assigned), done: Number(r.done) };
  return out;
}

export type DaySummary = { day: string; assigned: number; done: number; missed: number };

export async function getMonthSummary(db: DB, userId: string, start: string, end: string): Promise<DaySummary[]> {
  const rows = await db
    .select({
      day: tasks.dayDate,
      assigned: count(),
      done: sql<number>`count(*) filter (where ${tasks.completed})::int`,
      missed: sql<number>`count(*) filter (where ${tasks.missed})::int`,
    })
    .from(tasks)
    .where(and(eq(tasks.userId, userId), gte(tasks.dayDate, start), lte(tasks.dayDate, end)))
    .groupBy(tasks.dayDate)
    .orderBy(asc(tasks.dayDate));
  return rows.map((r) => ({ day: r.day, assigned: Number(r.assigned), done: Number(r.done), missed: Number(r.missed) }));
}

export type TrendPoint = { day: string; assigned: number; done: number };

/** Completion streak: consecutive days ending today (or yesterday if today has nothing yet) with ≥50% done. */
export function computeStreak(points: TrendPoint[], today: string, addDays: (d: string, n: number) => string): number {
  const map = new Map(points.map((p) => [p.day, p]));
  let cursor = today;
  if (!map.has(cursor)) cursor = addDays(today, -1);
  let streak = 0;
  for (;;) {
    const p = map.get(cursor);
    if (!p || p.assigned === 0 || p.done / p.assigned < 0.5) break;
    streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

/* ------------------------------------------------------------------ account */

export async function updateProfile(db: DB, user: User, raw: unknown) {
  const v = parse(profileSchema, raw);
  const rows = await db.update(users).set({ name: v.name, timezone: v.timezone }).where(eq(users.id, user.id)).returning();
  return rows[0];
}

export async function changePassword(db: DB, user: User, raw: unknown, currentSessionId: string) {
  const v = parse(changePasswordSchema, raw);
  if (!(await verifyPassword(v.current, user.passwordHash))) throw new AuthError("Current password is incorrect");
  const passwordHash = await hashPassword(v.next);
  await db.update(users).set({ passwordHash }).where(eq(users.id, user.id));
  await revokeAllForUser(db, user.id, currentSessionId);
}

export async function deleteOwnAccount(db: DB, user: User, raw: unknown) {
  const v = parse(deleteAccountSchema, raw);
  if (!(await verifyPassword(v.password, user.passwordHash))) throw new AuthError("Password is incorrect");
  if (user.role === "admin") {
    const admins = await db.select({ n: count() }).from(users).where(eq(users.role, "admin"));
    if ((admins[0]?.n ?? 0) <= 1) throw new ForbiddenError("You are the last admin — promote another admin first");
  }
  await db.delete(users).where(eq(users.id, user.id));
}

/* ------------------------------------------------------------------ admin */

function requireAdmin(actor: User) {
  if (!actor || actor.role !== "admin" || actor.status !== "active") throw new NotFoundError();
}

async function audit(db: DB, adminId: string, action: string, targetUserId: string | null, ip: string | null, meta?: Record<string, unknown>) {
  await db.insert(adminAuditLog).values({ adminId, action, targetUserId, ip, meta: meta ?? null });
}

export async function adminOverview(db: DB) {
  const since7 = new Date(Date.now() - 7 * 86400_000);
  const since30 = new Date(Date.now() - 30 * 86400_000);
  const [total, active, disabled, taskAgg, signups] = await Promise.all([
    db.select({ n: count() }).from(users),
    db.select({ n: count() }).from(users).where(gte(users.lastLoginAt, since7)),
    db.select({ n: count() }).from(users).where(eq(users.status, "disabled")),
    db.select({
      total: count(),
      done: sql<number>`count(*) filter (where ${tasks.completed})::int`,
      done30: sql<number>`count(*) filter (where ${tasks.completed} and ${tasks.completedAt} >= ${since30})::int`,
      total30: sql<number>`count(*) filter (where ${tasks.createdAt} >= ${since30})::int`,
    }).from(tasks),
    db.select({ n: count() }).from(users).where(gte(users.createdAt, since30)),
  ]);
  const last30 = await db.select({ createdAt: users.createdAt }).from(users).where(gte(users.createdAt, since30));
  const byDay: Record<string, number> = {};
  for (const r of last30) {
    const k = r.createdAt.toISOString().slice(0, 10);
    byDay[k] = (byDay[k] ?? 0) + 1;
  }
  return {
    totalUsers: Number(total[0]?.n ?? 0),
    active7: Number(active[0]?.n ?? 0),
    disabled: Number(disabled[0]?.n ?? 0),
    tasksTotal: Number(taskAgg[0]?.total ?? 0),
    tasksDone: Number(taskAgg[0]?.done ?? 0),
    tasksDone30: Number(taskAgg[0]?.done30 ?? 0),
    tasks30: Number(taskAgg[0]?.total30 ?? 0),
    signups30: Number(signups[0]?.n ?? 0),
    signupsByDay: byDay,
  };
}

export async function adminListUsers(db: DB, actor: User, opts: { q?: string; filter?: "all" | "active" | "disabled" | "admins"; page?: number; perPage?: number }) {
  requireAdmin(actor);
  const q = (opts.q ?? "").trim().slice(0, 100);
  const filter = opts.filter ?? "all";
  const perPage = Math.min(50, Math.max(5, opts.perPage ?? 10));
  const page = Math.max(1, Math.floor(opts.page ?? 1));
  const conds: SQL[] = [];
  if (q) {
    // escape LIKE wildcards so "%" or "_" are literal
    const like = "%" + q.replace(/[\\%_]/g, (m) => "\\" + m) + "%";
    conds.push(or(ilike(users.name, like), ilike(users.email, like))!);
  }
  if (filter === "active") conds.push(eq(users.status, "active"));
  if (filter === "disabled") conds.push(eq(users.status, "disabled"));
  if (filter === "admins") conds.push(eq(users.role, "admin"));
  const where = conds.length ? and(...conds) : undefined;
  const [rows, totalRows] = await Promise.all([
    db.select({
      id: users.id, name: users.name, email: users.email, role: users.role, status: users.status,
      createdAt: users.createdAt, lastLoginAt: users.lastLoginAt,
      tasksDone: sql<number>`(select count(*) from tasks t where t.user_id = ${users.id} and t.completed)::int`,
    }).from(users).where(where).orderBy(desc(users.createdAt)).limit(perPage).offset((page - 1) * perPage),
    db.select({ n: count() }).from(users).where(where),
  ]);
  return { rows, total: Number(totalRows[0]?.n ?? 0), page, perPage };
}

export async function adminGetUser(db: DB, actor: User, userId: string) {
  requireAdmin(actor);
  if (!/^[0-9a-f-]{36}$/i.test(userId)) throw new NotFoundError();
  const rows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const u = rows[0];
  if (!u) throw new NotFoundError();
  const [agg, tracked, noted, sess, recent] = await Promise.all([
    db.select({
      total: count(),
      done: sql<number>`count(*) filter (where ${tasks.completed})::int`,
      missed: sql<number>`count(*) filter (where ${tasks.missed})::int`,
      minDay: sql<string | null>`min(${tasks.dayDate})`,
      maxDay: sql<string | null>`max(${tasks.dayDate})`,
    }).from(tasks).where(eq(tasks.userId, u.id)),
    db.select({ n: sql<number>`count(distinct ${tasks.dayDate})::int` }).from(tasks).where(eq(tasks.userId, u.id)),
    db.select({ n: count(), last: sql<string | null>`max(${days.dayDate})` }).from(days).where(and(eq(days.userId, u.id), sql`${days.note} <> ''`)),
    db.select({ n: count() }).from(sessions).where(and(eq(sessions.userId, u.id), gte(sessions.expiresAt, new Date()))),
    db.select({
      day: tasks.dayDate,
      assigned: count(),
      done: sql<number>`count(*) filter (where ${tasks.completed})::int`,
      missed: sql<number>`count(*) filter (where ${tasks.missed})::int`,
    }).from(tasks).where(eq(tasks.userId, u.id)).groupBy(tasks.dayDate).orderBy(desc(tasks.dayDate)).limit(14),
  ]);
  const recentDays = await Promise.all(recent.map(async (r) => {
    const n = await db.select({ note: days.note }).from(days).where(and(eq(days.userId, u.id), eq(days.dayDate, r.day))).limit(1);
    return { day: r.day, assigned: Number(r.assigned), done: Number(r.done), missed: Number(r.missed), note: n[0]?.note ?? "" };
  }));
  return {
    user: { id: u.id, name: u.name, email: u.email, role: u.role, status: u.status, timezone: u.timezone, createdAt: u.createdAt, lastLoginAt: u.lastLoginAt },
    stats: {
      assigned: Number(agg[0]?.total ?? 0), done: Number(agg[0]?.done ?? 0), missed: Number(agg[0]?.missed ?? 0),
      minDay: agg[0]?.minDay ?? null, maxDay: agg[0]?.maxDay ?? null,
      daysTracked: Number(tracked[0]?.n ?? 0), notes: Number(noted[0]?.n ?? 0), lastNote: noted[0]?.last ?? null,
      activeSessions: Number(sess[0]?.n ?? 0),
    },
    recentDays,
  };
}

export async function adminSetUserStatus(db: DB, actor: User, raw: unknown, status: "active" | "disabled", ip: string | null) {
  requireAdmin(actor);
  const { userId } = parse(adminTargetSchema, raw);
  if (userId === actor.id) throw new ForbiddenError("You cannot change your own status");
  const rows = await db.update(users).set({ status }).where(eq(users.id, userId)).returning({ id: users.id, email: users.email });
  if (!rows.length) throw new NotFoundError();
  if (status === "disabled") await revokeAllForUser(db, userId);
  await audit(db, actor.id, status === "disabled" ? "user.disable" : "user.enable", userId, ip, { email: rows[0].email });
  return rows[0];
}

export async function adminSetUserRole(db: DB, actor: User, raw: unknown, role: "admin" | "user", ip: string | null) {
  requireAdmin(actor);
  const { userId } = parse(adminTargetSchema, raw);
  if (userId === actor.id) throw new ForbiddenError("You cannot change your own role");
  // Atomic guard: demotion only applies while another admin exists.
  const cond = role === "user"
    ? and(eq(users.id, userId), sql`(select count(*) from users where role = 'admin') > 1`)
    : eq(users.id, userId);
  const rows = await db.update(users).set({ role }).where(cond).returning({ id: users.id, email: users.email });
  if (!rows.length) {
    const exists = await db.select({ id: users.id }).from(users).where(eq(users.id, userId)).limit(1);
    if (!exists.length) throw new NotFoundError();
    throw new ForbiddenError("Cannot demote the last remaining admin");
  }
  await audit(db, actor.id, role === "admin" ? "user.promote" : "user.demote", userId, ip, { email: rows[0].email });
  return rows[0];
}

export async function adminDeleteUser(db: DB, actor: User, raw: unknown, ip: string | null) {
  requireAdmin(actor);
  const v = parse(adminDeleteSchema, raw);
  if (await isLocked(db, RULES.adminReauth, { ip })) throw new RateLimitError("Too many wrong passwords. Try again in 15 minutes.");
  if (v.userId === actor.id) throw new ForbiddenError("You cannot delete your own account here");
  const ok = await verifyPassword(v.password, actor.passwordHash);
  if (!ok) {
    await recordAttempt(db, "admin_reauth", actor.email, ip, false);
    throw new AuthError("Admin password is incorrect");
  }
  const cond = and(eq(users.id, v.userId), sql`(select count(*) from users where role = 'admin') > 1 or role <> 'admin'`);
  const rows = await db.delete(users).where(cond).returning({ id: users.id, email: users.email });
  if (!rows.length) {
    const exists = await db.select({ id: users.id }).from(users).where(eq(users.id, v.userId)).limit(1);
    if (!exists.length) throw new NotFoundError();
    throw new ForbiddenError("Cannot delete the last remaining admin");
  }
  await audit(db, actor.id, "user.delete", null, ip, { email: rows[0].email, deletedId: rows[0].id });
  return rows[0];
}

export async function adminAuditList(db: DB, actor: User, limit = 50) {
  requireAdmin(actor);
  const rows = await db
    .select({
      id: adminAuditLog.id, action: adminAuditLog.action, targetUserId: adminAuditLog.targetUserId,
      meta: adminAuditLog.meta, ip: adminAuditLog.ip, createdAt: adminAuditLog.createdAt,
      adminName: users.name, adminEmail: users.email,
    })
    .from(adminAuditLog)
    .leftJoin(users, eq(users.id, adminAuditLog.adminId))
    .orderBy(desc(adminAuditLog.createdAt), desc(adminAuditLog.id))
    .limit(Math.min(200, limit));
  return rows;
}
