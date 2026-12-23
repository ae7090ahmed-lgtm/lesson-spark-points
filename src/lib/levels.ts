import settings from "@/data/settings.json";

export type Level = (typeof settings.levels)[number];

export interface LevelInfo {
  index: number;
  current: Level;
  next: Level | null;
  /** 0-100 progress toward the next level (100 at the top level). */
  percent: number;
  pointsToNext: number;
}

export function getLevelInfo(points: number, levels: Level[] = settings.levels): LevelInfo {
  const sorted = [...levels].sort((a, b) => a.minPoints - b.minPoints);
  let index = 0;
  sorted.forEach((level, i) => {
    if (points >= level.minPoints) index = i;
  });
  const current = sorted[index];
  if (!current) throw new Error("settings.levels is empty");
  const next = sorted[index + 1] ?? null;
  if (!next) return { index, current, next, percent: 100, pointsToNext: 0 };
  const span = next.minPoints - current.minPoints;
  const percent = Math.round(((points - current.minPoints) / span) * 100);
  return { index, current, next, percent, pointsToNext: next.minPoints - points };
}

/**
 * A lesson is open when it is the first, or the previous one reached the pass percent.
 * A teacher override for the class ("open" / "locked") wins over that rule.
 */
export function isLessonUnlocked(
  lessonIds: string[],
  lessonId: string,
  progress: Record<string, number>,
  passPercent: number = settings.passPercent,
  overrides: Record<string, string> = {},
): boolean {
  const override = overrides[lessonId];
  if (override === "open") return true;
  if (override === "locked") return false;
  const i = lessonIds.indexOf(lessonId);
  if (i <= 0) return i === 0;
  const prev = lessonIds[i - 1];
  return prev !== undefined && (progress[prev] ?? 0) >= passPercent;
}
