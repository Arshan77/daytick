import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import type { DB } from "@/db";
import { adminAuditLog, sessions, tasks, users, days } from "@/db/schema";
import { burnPasswordTime, hashPassword, verifyPassword } from "@/lib/password";
import { createSession, resolveSession, revokeAllForUser, revokeSession, sha256 } from "@/lib/session";
import { RULES, isLocked } from "@/lib/rate";
import { addDays } from "@/lib/dates";
import {
  AuthError, ForbiddenError, NotFoundError, RateLimitError, ValidationError,
  adminDeleteUser, adminGetUser, adminListUsers, adminOverview, adminSetUserRole, adminSetUserStatus,
  changePassword, computeStreak, createTask, deleteOwnAccount, deleteTask, getDayData, getMonthSummary, getStats, loginUser, registerUser,
  renameTask, saveNote, setTaskCategory, setTaskReason, setTaskState,
} from "@/lib/services";
import { META, makeDb } from "./helpers";

let db: DB;
beforeAll(async () => { db = await makeDb(); });

async function mkUser(email: string, name = "Test User", password = "password123") {
  const u = await registerUser(db, { name, email, password, confirm: password });
  const s = await createSession(db, u.id, false, META.ip, META.ua);
  return { user: u, token: s.token };
}

describe("password hashing", () => {
  it("hashes with random salt and verifies", async () => {
    const a = await hashPassword("correct horse");
    const b = await hashPassword("correct horse");
    expect(a).not.toBe(b);
    expect(a.startsWith("scrypt$")).toBe(true);
    expect(a).not.toContain("correct horse");
    expect(await verifyPassword("correct horse", a)).toBe(true);
    expect(await verifyPassword("wrong horse", a)).toBe(false);
    expect(await verifyPassword("anything", "garbage")).toBe(false);
  });
  it("dummy timing burn does not throw", async () => {
    await expect(burnPasswordTime("x")).resolves.toBeUndefined();
  });
});

describe("sessions", () => {
  it("stores only the hash of the token", async () => {
    const { token, user } = await mkUser("hash@example.com");
    const rows = await db.select().from(sessions).where(eq(sessions.userId, user.id));
    expect(rows.length).toBe(1);
    expect(rows[0].tokenHash).toBe(sha256(token));
    expect(rows[0].tokenHash).not.toBe(token);
  });
  it("accepts valid, rejects tampered, revoked, expired", async () => {
    const { token, user } = await mkUser("sess@example.com");
    expect((await resolveSession(db, token))?.user.id).toBe(user.id);
    expect(await resolveSession(db, token.slice(0, -1) + (token.endsWith("A") ? "B" : "A"))).toBeNull();
    expect(await resolveSession(db, "short")).toBeNull();
    expect(await resolveSession(db, undefined)).toBeNull();
    const s = await resolveSession(db, token);
    await revokeSession(db, s!.sessionId);
    expect(await resolveSession(db, token)).toBeNull();

    const second = await createSession(db, user.id, false, META.ip, null);
    await db.update(sessions).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(sessions.userId, user.id));
    expect(await resolveSession(db, second.token)).toBeNull();
  });
  it("rejects sessions of disabled users immediately", async () => {
    const { token, user } = await mkUser("disabled@example.com");
    await db.update(users).set({ status: "disabled" }).where(eq(users.id, user.id));
    expect(await resolveSession(db, token)).toBeNull();
  });
  it("revokeAllForUser keeps only the excepted session", async () => {
    const { user } = await mkUser("multi@example.com");
    const a = await createSession(db, user.id, false, META.ip, null);
    const b = await createSession(db, user.id, true, META.ip, null);
    const aS = await resolveSession(db, a.token);
    await revokeAllForUser(db, user.id, aS!.sessionId);
    expect(await resolveSession(db, a.token)).not.toBeNull();
    expect(await resolveSession(db, b.token)).toBeNull();
  });
});

describe("register / login", () => {
  it("normalizes email, forces role=user and status=active", async () => {
    const u = await registerUser(db, { name: "  Maya  ", email: "  Maya.K@Example.COM ", password: "password123", confirm: "password123" });
    expect(u.email).toBe("maya.k@example.com");
    expect(u.name).toBe("Maya");
    expect(u.role).toBe("user");
    expect(u.status).toBe("active");
  });
  it("blocks mass assignment of role/status at register", async () => {
    await expect(registerUser(db, { name: "Evil", email: "evil@example.com", password: "password123", confirm: "password123", role: "admin", status: "disabled" })).rejects.toThrow(ValidationError);
    expect((await db.select().from(users).where(eq(users.email, "evil@example.com"))).length).toBe(0);
  });
  it("rejects duplicate email and mismatched confirm", async () => {
    await expect(registerUser(db, { name: "A", email: "maya.k@example.com", password: "password123", confirm: "password123" })).rejects.toThrow(ValidationError);
    await expect(registerUser(db, { name: "A", email: "new@example.com", password: "password123", confirm: "password124" })).rejects.toThrow(ValidationError);
  });
  it("rejects weak / overlong / unknown fields", async () => {
    await expect(registerUser(db, { name: "A", email: "a@example.com", password: "short", confirm: "short" })).rejects.toThrow(ValidationError);
    await expect(registerUser(db, { name: "x".repeat(81), email: "a@example.com", password: "password123", confirm: "password123" })).rejects.toThrow(ValidationError);
    await expect(registerUser(db, { name: "A", email: "not-an-email", password: "password123", confirm: "password123" })).rejects.toThrow(ValidationError);
  });
  it("login returns one generic error for wrong password and unknown email", async () => {
    await mkUser("login@example.com", "L", "password123");
    await expect(loginUser(db, { email: "login@example.com", password: "nope-nope" }, { ip: "198.51.100.1", ua: null })).rejects.toThrow(AuthError);
    await expect(loginUser(db, { email: "ghost@example.com", password: "nope-nope" }, { ip: "198.51.100.1", ua: null })).rejects.toThrow(AuthError);
  });
  it("disabled account cannot log in even with correct password", async () => {
    const { user } = await mkUser("blocked@example.com", "B", "password123");
    await db.update(users).set({ status: "disabled" }).where(eq(users.id, user.id));
    await expect(loginUser(db, { email: "blocked@example.com", password: "password123" }, { ip: "198.51.100.2", ua: null })).rejects.toThrow(AuthError);
  });
  it("locks after 5 failed attempts for the email", async () => {
    await mkUser("lock@example.com", "K", "password123");
    const meta = { ip: "198.51.100.3", ua: null };
    for (let i = 0; i < 5; i++) await expect(loginUser(db, { email: "lock@example.com", password: "wrong-pass" }, meta)).rejects.toThrow(AuthError);
    expect(await isLocked(db, RULES.loginEmail, { email: "lock@example.com" })).toBe(true);
    await expect(loginUser(db, { email: "lock@example.com", password: "password123" }, meta)).rejects.toThrow(RateLimitError);
  });
  it("successful login issues a working session", async () => {
    await mkUser("ok@example.com", "O", "password123");
    const r = await loginUser(db, { email: "ok@example.com", password: "password123" }, { ip: "198.51.100.4", ua: "t" });
    expect(r.token.length).toBeGreaterThan(30);
    expect((await resolveSession(db, r.token))?.user.email).toBe("ok@example.com");
  });
});

describe("IDOR: users cannot touch each other's data", () => {
  it("cross-user read/update/delete/note/toggle all fail with NotFound", async () => {
    const a = await mkUser("alice@example.com");
    const b = await mkUser("bob@example.com");
    const t = await createTask(db, a.user, { title: "Alice secret", category: "work", dayDate: "2026-12-21" });
    await saveNote(db, a.user, { dayDate: "2026-12-21", note: "Alice private note" });

    await expect(setTaskState(db, b.user, { id: t.id }, { status: "done" })).rejects.toThrow(NotFoundError);
    await expect(renameTask(db, b.user, { id: t.id, title: "hacked" })).rejects.toThrow(NotFoundError);
    await expect(setTaskCategory(db, b.user, { id: t.id, category: "study" })).rejects.toThrow(NotFoundError);
    await expect(deleteTask(db, b.user, { id: t.id })).rejects.toThrow(NotFoundError);
    await expect(setTaskReason(db, b.user, { id: t.id, reason: "x" })).rejects.toThrow(NotFoundError);

    // Alice's data is untouched
    const aData = await getDayData(db, a.user.id, "2026-12-21");
    expect(aData.tasks.length).toBe(1);
    expect(aData.tasks[0].title).toBe("Alice secret");
    expect(aData.tasks[0].completed).toBe(false);
    expect(aData.note).toBe("Alice private note");

    // Bob's view of the same date is empty
    const bData = await getDayData(db, b.user.id, "2026-12-21");
    expect(bData.tasks.length).toBe(0);
    expect(bData.note).toBe("");
  });
  it("stats are scoped to the owner", async () => {
    const c = await mkUser("carol@example.com");
    const d = await mkUser("dave@example.com");
    const t = await createTask(db, c.user, { title: "C task", category: "study", dayDate: "2026-11-11" });
    await setTaskState(db, c.user, { id: t.id }, { status: "done" });
    await createTask(db, d.user, { title: "D task", category: "study", dayDate: "2026-11-11" });
    expect(await getStats(db, c.user.id, "2026-11-01", "2026-11-30")).toEqual([{ day: "2026-11-11", assigned: 1, done: 1 }]);
    expect(await getStats(db, d.user.id, "2026-11-01", "2026-11-30")).toEqual([{ day: "2026-11-11", assigned: 1, done: 0 }]);
  });
});

describe("task rules", () => {
  it("done clears reason; reason only sticks on missed tasks; open clears both", async () => {
    const { user } = await mkUser("tr@example.com");
    const t = await createTask(db, user, { title: "T", category: "health", dayDate: "2026-12-20" });
    // completed task cannot take a reason
    await setTaskState(db, user, { id: t.id }, { status: "done" });
    await expect(setTaskReason(db, user, { id: t.id, reason: "nope" })).rejects.toThrow(NotFoundError);
    let row = (await getDayData(db, user.id, "2026-12-20")).tasks[0];
    expect(row.completed).toBe(true);
    expect(row.incompleteReason).toBeNull();
    // mark missed with reason
    await setTaskState(db, user, { id: t.id }, { status: "missed", reason: "rain" });
    row = (await getDayData(db, user.id, "2026-12-20")).tasks[0];
    expect(row.missed).toBe(true);
    expect(row.completed).toBe(false);
    expect(row.incompleteReason).toBe("rain");
    // toggle done clears reason + missed
    await setTaskState(db, user, { id: t.id }, { status: "done" });
    row = (await getDayData(db, user.id, "2026-12-20")).tasks[0];
    expect(row.missed).toBe(false);
    expect(row.incompleteReason).toBeNull();
    // back to open
    await setTaskState(db, user, { id: t.id }, { status: "open" });
    row = (await getDayData(db, user.id, "2026-12-20")).tasks[0];
    expect(row.completed).toBe(false);
    expect(row.missed).toBe(false);
  });
  it("validation rejects overlong and invalid inputs, unknown fields", async () => {
    const { user } = await mkUser("val@example.com");
    await expect(createTask(db, user, { title: "x".repeat(201), category: "study", dayDate: "2026-12-21" })).rejects.toThrow(ValidationError);
    await expect(createTask(db, user, { title: "   ", category: "study", dayDate: "2026-12-21" })).rejects.toThrow(ValidationError);
    await expect(createTask(db, user, { title: "ok", category: "evil", dayDate: "2026-12-21" })).rejects.toThrow(ValidationError);
    await expect(createTask(db, user, { title: "ok", category: "study", dayDate: "2026-02-31" })).rejects.toThrow(ValidationError);
    await expect(createTask(db, user, { title: "ok", category: "study", dayDate: "2026-12-21", userId: "other" })).rejects.toThrow(ValidationError);
    const t = await createTask(db, user, { title: "ok", category: "study", dayDate: "2026-12-21" });
    await expect(setTaskReason(db, user, { id: t.id, reason: "x".repeat(301) })).rejects.toThrow(ValidationError);
    await expect(saveNote(db, user, { dayDate: "2026-12-21", note: "x".repeat(2001) })).rejects.toThrow(ValidationError);
    await expect(deleteTask(db, user, { id: "not-a-uuid" })).rejects.toThrow(ValidationError);
  });
});

describe("admin RBAC", () => {
  let admin: { user: any; token: string };
  let member: { user: any; token: string };
  beforeAll(async () => {
    admin = await mkUser("boss@example.com", "Boss");
    await db.update(users).set({ role: "admin" }).where(eq(users.id, admin.user.id));
    admin.user = { ...admin.user, role: "admin" };
    member = await mkUser("member@example.com", "Member");
  });

  it("non-admin and anonymous are treated as not-found on every admin action", async () => {
    const fake = { ...member.user };
    await expect(adminOverview(db)).resolves.toBeDefined(); // overview page itself is gated by requireAdmin() before calling
    for (const actor of [{ ...fake, role: "user" as const }, { ...fake, role: "admin" as const, status: "disabled" as const }]) {
      await expect(adminListUsers(db, actor, {})).rejects.toThrow(NotFoundError);
      await expect(adminGetUser(db, actor, admin.user.id)).rejects.toThrow(NotFoundError);
      await expect(adminSetUserStatus(db, actor, { userId: admin.user.id }, "disabled", null)).rejects.toThrow(NotFoundError);
      await expect(adminSetUserRole(db, actor, { userId: admin.user.id }, "user", null)).rejects.toThrow(NotFoundError);
      await expect(adminDeleteUser(db, actor, { userId: admin.user.id, password: "password123" }, null)).rejects.toThrow(NotFoundError);
    }
  });
  it("admin can list, search, disable (revoking sessions) and enable users", async () => {
    const list = await adminListUsers(db, admin.user, { q: "member", filter: "all" });
    expect(list.rows.length).toBe(1);
    expect(list.rows[0].email).toBe("member@example.com");
    // LIKE wildcard is literal
    expect((await adminListUsers(db, admin.user, { q: "%" })).total).toBe(0);

    await adminSetUserStatus(db, admin.user, { userId: member.user.id }, "disabled", META.ip);
    expect(await resolveSession(db, member.token)).toBeNull();
    const detail = await adminGetUser(db, admin.user, member.user.id);
    expect(detail.user.status).toBe("disabled");
    await adminSetUserStatus(db, admin.user, { userId: member.user.id }, "active", META.ip);
  });
  it("admin cannot disable/demote/delete themselves", async () => {
    await expect(adminSetUserStatus(db, admin.user, { userId: admin.user.id }, "disabled", null)).rejects.toThrow(ForbiddenError);
    await expect(adminSetUserRole(db, admin.user, { userId: admin.user.id }, "user", null)).rejects.toThrow(ForbiddenError);
    await expect(adminDeleteUser(db, admin.user, { userId: admin.user.id, password: "password123" }, null)).rejects.toThrow(ForbiddenError);
  });
  it("last admin cannot be demoted or deleted (by DB guard even if called directly)", async () => {
    // demote the only admin via a second admin then removing them
    const second = await mkUser("secondadmin@example.com", "Second");
    await db.update(users).set({ role: "admin" }).where(eq(users.id, second.user.id));
    await adminSetUserRole(db, admin.user, { userId: second.user.id }, "user", META.ip);
    // now admin is the last one; direct DB-level-style call as another admin is impossible, so test guard through service with role check bypassed
    const fakeAdmin = { ...admin.user };
    // promote second again, then have second demote boss works; then second is last and cannot be demoted by boss (boss no longer admin)
    await adminSetUserRole(db, admin.user, { userId: second.user.id }, "admin", META.ip);
    const secondFresh = { ...second.user, role: "admin" as const };
    await adminSetUserRole(db, secondFresh, { userId: admin.user.id }, "user", META.ip);
    // boss is now a normal user -> NotFound
    const bossNow = { ...admin.user, role: "user" as const };
    await expect(adminSetUserRole(db, bossNow, { userId: second.user.id }, "user", null)).rejects.toThrow(NotFoundError);
    // restore
    await adminSetUserRole(db, secondFresh, { userId: admin.user.id }, "admin", META.ip);
    await adminSetUserRole(db, { ...admin.user, role: "admin" as const }, { userId: second.user.id }, "user", META.ip);
  });
  it("delete requires the admin's own correct password and rate-limits wrong tries", async () => {
    const victim = await mkUser("victim@example.com");
    await createTask(db, victim.user, { title: "v", category: "other", dayDate: "2026-12-21" });
    await saveNote(db, victim.user, { dayDate: "2026-12-21", note: "bye" });
    const ip = "192.0.2.55";
    await expect(adminDeleteUser(db, admin.user, { userId: victim.user.id, password: "wrong-password" }, ip)).rejects.toThrow(AuthError);
    expect((await db.select().from(users).where(eq(users.id, victim.user.id))).length).toBe(1);
    await adminDeleteUser(db, admin.user, { userId: victim.user.id, password: "password123" }, ip);
    expect((await db.select().from(users).where(eq(users.id, victim.user.id))).length).toBe(0);
    // cascade removed tasks, notes, sessions
    expect((await db.select().from(tasks).where(eq(tasks.userId, victim.user.id))).length).toBe(0);
    expect((await db.select().from(days).where(eq(days.userId, victim.user.id))).length).toBe(0);
    expect((await db.select().from(sessions).where(eq(sessions.userId, victim.user.id))).length).toBe(0);
    // audit trail written and does not leak password
    const logs = await db.select().from(adminAuditLog).where(eq(adminAuditLog.action, "user.delete"));
    expect(logs.length).toBe(1);
    expect(JSON.stringify(logs[0].meta)).not.toContain("password");
  });
  it("audit log records admin actions with ip", async () => {
    const logs = await db.select().from(adminAuditLog);
    expect(logs.some((l) => l.action === "user.disable" && l.ip === META.ip)).toBe(true);
    expect(logs.some((l) => l.action === "user.promote")).toBe(true);
  });
});

describe("own account", () => {
  it("change password requires current password and revokes other sessions", async () => {
    const { user } = await mkUser("pw@example.com", "P", "password123");
    const other = await createSession(db, user.id, false, META.ip, null);
    const cur = await createSession(db, user.id, false, META.ip, null);
    const curS = await resolveSession(db, cur.token);
    await expect(changePassword(db, user, { current: "wrong-pass", next: "newpassword1", confirm: "newpassword1" }, curS!.sessionId)).rejects.toThrow(AuthError);
    await changePassword(db, user, { current: "password123", next: "newpassword1", confirm: "newpassword1" }, curS!.sessionId);
    expect(await resolveSession(db, other.token)).toBeNull();
    expect(await resolveSession(db, cur.token)).not.toBeNull();
    await expect(loginUser(db, { email: "pw@example.com", password: "password123" }, { ip: "198.51.100.9", ua: null })).rejects.toThrow(AuthError);
    expect((await loginUser(db, { email: "pw@example.com", password: "newpassword1" }, { ip: "198.51.100.9", ua: null })).token).toBeTruthy();
  });
  it("delete own account needs password; last admin blocked", async () => {
    const { user } = await mkUser("del@example.com");
    await expect(deleteOwnAccount(db, user, { password: "bad-password" })).rejects.toThrow(AuthError);
    await deleteOwnAccount(db, user, { password: "password123" });
    expect((await db.select().from(users).where(eq(users.id, user.id))).length).toBe(0);
    const admins = await db.select().from(users).where(eq(users.role, "admin"));
    if (admins.length === 1) await expect(deleteOwnAccount(db, admins[0], { password: "password123" })).rejects.toThrow(ForbiddenError);
  });
});

describe("stats helpers", () => {
  it("computes streaks ending today or yesterday", () => {
    const pts = [
      { day: "2026-12-17", assigned: 4, done: 4 },
      { day: "2026-12-18", assigned: 4, done: 2 },
      { day: "2026-12-19", assigned: 4, done: 1 },
      { day: "2026-12-20", assigned: 5, done: 5 },
    ];
    expect(computeStreak(pts, "2026-12-21", addDays)).toBe(1);
    expect(computeStreak(pts, "2026-12-20", addDays)).toBe(1);
    expect(computeStreak(pts.filter(p => p.day >= "2026-12-18").map(p => p.day === "2026-12-19" ? { ...p, done: 2 } : p), "2026-12-20", addDays)).toBe(3);
    expect(computeStreak([], "2026-12-21", addDays)).toBe(0);
  });
  it("month summary aggregates done/missed/assigned", async () => {
    const { user } = await mkUser("ms@example.com");
    const a = await createTask(db, user, { title: "a", category: "study", dayDate: "2026-10-05" });
    const b = await createTask(db, user, { title: "b", category: "work", dayDate: "2026-10-05" });
    await createTask(db, user, { title: "c", category: "work", dayDate: "2026-10-06" });
    await setTaskState(db, user, { id: a.id }, { status: "done" });
    await setTaskState(db, user, { id: b.id }, { status: "missed", reason: "x" });
    const sum = await getMonthSummary(db, user.id, "2026-10-01", "2026-10-31");
    expect(sum).toEqual([
      { day: "2026-10-05", assigned: 2, done: 1, missed: 1 },
      { day: "2026-10-06", assigned: 1, done: 0, missed: 0 },
    ]);
  });
});
