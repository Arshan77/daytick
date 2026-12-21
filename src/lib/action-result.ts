export type ActionResult = { ok: true } | { ok: false; error: string };
export type CreateTaskResult = { ok: true; task: { id: string; title: string; category: "study" | "work" | "health" | "personal" | "other"; completed: boolean; missed: boolean; completedAt: string | null; incompleteReason: string | null } } | { ok: false; error: string };
