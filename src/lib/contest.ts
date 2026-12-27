import content from "@/data/content.json";
import settings from "@/data/settings.json";

export interface FlatQuestion {
  id: string;
  lessonId: string;
  text: string;
  options: string[];
  answer: number;
  explanation: string;
  hint: string;
}

export const allQuestions: FlatQuestion[] = content.units.flatMap((u) =>
  u.lessons.flatMap((l) => l.questions.map((q) => ({ ...q, lessonId: l.id }))),
);

function hashSeed(text: string): number {
  let h = 1779033703;
  for (let i = 0; i < text.length; i += 1) {
    h = Math.imul(h ^ text.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The same seed always gives the same questions in the same order. */
export function seededPick<T>(seed: string, list: T[], count: number): T[] {
  const rand = mulberry32(hashSeed(seed));
  const a = [...list];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = a[i] as T;
    a[i] = a[j] as T;
    a[j] = tmp;
  }
  return a.slice(0, count);
}

/** "2026-W52" for a "YYYY-MM-DD" date (ISO week). */
export function isoWeekKey(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1);
  const week = Math.ceil(((d.getTime() - yearStart) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

export const dailyIds = (today: string): string[] =>
  seededPick(`daily:${today}`, allQuestions, settings.contest.dailyCount).map((q) => q.id);

export const weeklyIds = (today: string): string[] =>
  seededPick(`weekly:${isoWeekKey(today)}`, allQuestions, settings.contest.weeklyCount).map(
    (q) => q.id,
  );
