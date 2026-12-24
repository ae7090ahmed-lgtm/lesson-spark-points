import content from "@/data/content.json";
import settings from "@/data/settings.json";
import { getLevelInfo } from "./levels";

export interface StudentRow {
  id: string;
  nickname: string;
  points: number;
  streak_days: number;
  hints: number;
  lesson_progress: unknown;
  badges: string[];
  last_seen_at: string | null;
}

export const allLessons = content.units.flatMap((u) => u.lessons.map((l) => ({ id: l.id, title: l.title })));

export function progressOf(value: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const [k, v] of Object.entries(value)) if (typeof v === "number") out[k] = v;
  }
  return out;
}

export interface StudentStats {
  level: string;
  completed: number;
  totalLessons: number;
  /** Average result over the lessons the student tried; null before the first try. */
  passRate: number | null;
}

export function studentStats(
  student: Pick<StudentRow, "points" | "lesson_progress">,
  lessonIds: string[] = allLessons.map((l) => l.id),
  passPercent: number = settings.passPercent,
): StudentStats {
  const progress = progressOf(student.lesson_progress);
  const tried = lessonIds.map((id) => progress[id]).filter((v): v is number => v !== undefined);
  return {
    level: getLevelInfo(student.points).current.name,
    completed: tried.filter((v) => v >= passPercent).length,
    totalLessons: lessonIds.length,
    passRate: tried.length > 0 ? Math.round(tried.reduce((a, b) => a + b, 0) / tried.length) : null,
  };
}

/** CSV that Excel opens correctly with Arabic text (UTF-8 BOM, quoted cells). */
export function buildCsv(rows: (string | number)[][]): string {
  const cell = (v: string | number) => {
    let text = String(v);
    // Stop spreadsheet apps from running a nickname as a formula.
    if (/^[=+\-@\t\r]/.test(text) && typeof v === "string") text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
  };
  return "\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n");
}

export function formatSeen(iso: string | null): string {
  if (!iso) return "لسه ما دخلش";
  return new Intl.DateTimeFormat("ar-EG", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
}
