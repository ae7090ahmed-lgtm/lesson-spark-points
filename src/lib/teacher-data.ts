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

/** Rows of the downloadable class report: one header row, then one row per student. */
export function reportRows(
  students: StudentRow[],
  lessons: { id: string; title: string }[] = allLessons,
): (string | number)[][] {
  const header = [
    "الاسم المستعار",
    "النقاط",
    "المستوى",
    "الدروس المكتملة",
    "نسبة النجاح",
    ...lessons.map((l) => l.title),
    "سلسلة الأيام",
    "آخر دخول",
  ];
  const ids = lessons.map((l) => l.id);
  return [
    header,
    ...students.map((s) => {
      const st = studentStats(s, ids);
      const progress = progressOf(s.lesson_progress);
      return [
        s.nickname,
        s.points,
        st.level,
        `${st.completed}/${st.totalLessons}`,
        st.passRate === null ? "" : `${st.passRate}%`,
        ...ids.map((id) => (progress[id] === undefined ? "" : `${progress[id]}%`)),
        s.streak_days,
        formatSeen(s.last_seen_at),
      ];
    }),
  ];
}

export type LessonRule = "auto" | "open" | "locked";

/** The class's lesson settings after one change; "auto" removes the teacher's override. */
export function withLessonRule(
  overrides: Record<string, string>,
  lessonId: string,
  rule: LessonRule,
): Record<string, string> {
  const next = { ...overrides };
  if (rule === "auto") delete next[lessonId];
  else next[lessonId] = rule;
  return next;
}
