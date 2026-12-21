export const CATEGORIES = [
  { id: "study", label: "Study", color: "#FAEB95" },
  { id: "work", label: "Work", color: "#E65747" },
  { id: "health", label: "Health", color: "#1F8A74" },
  { id: "personal", label: "Personal", color: "#F5C46B" },
  { id: "other", label: "Other", color: "#C9B8A4" },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]["id"];
export const catLabel = (id: string) => CATEGORIES.find((c) => c.id === id)?.label ?? "Other";
export const catColor = (id: string) => CATEGORIES.find((c) => c.id === id)?.color ?? "#C9B8A4";

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return (parts[0][0] + (parts[1]?.[0] ?? "")).toUpperCase();
}
export function avatarTone(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return ["a", "b", "c", "d"][h % 4];
}

/** Password strength 0..3 matching the preview meter. */
export function passwordStrength(v: string): number {
  let s = 0;
  if (v.length >= 8) s++;
  if (/[0-9]/.test(v) && /[a-zA-Z]/.test(v)) s++;
  if (/[^a-zA-Z0-9]/.test(v) || v.length >= 12) s++;
  return s;
}
