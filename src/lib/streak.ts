/** Today's date (YYYY-MM-DD) in Egypt, so a "day" matches the student's day. */
export function cairoToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(now);
}

function dayBefore(date: string): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
}

/** Consecutive-days streak: +1 when the last visit was yesterday, restart at 1 after a gap. */
export function nextStreak(lastActive: string | null, today: string, current: number): number {
  if (lastActive === today) return Math.max(current, 1);
  if (lastActive === dayBefore(today)) return current + 1;
  return 1;
}
