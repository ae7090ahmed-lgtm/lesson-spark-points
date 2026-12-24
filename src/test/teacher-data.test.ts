import { describe, expect, it } from "vitest";
import { buildCsv, studentStats } from "@/lib/teacher-data";

describe("class table numbers", () => {
  const ids = ["l1", "l2", "l3", "l4"];
  it("counts a lesson as completed at 70% and averages the tried lessons", () => {
    const stats = studentStats({ points: 0, lesson_progress: { l1: 100, l2: 70, l3: 40 } }, ids, 70);
    expect(stats.completed).toBe(2);
    expect(stats.totalLessons).toBe(4);
    expect(stats.passRate).toBe(70);
  });
  it("shows no pass rate before the first lesson", () => {
    expect(studentStats({ points: 0, lesson_progress: {} }, ids, 70).passRate).toBeNull();
  });
});

describe("class report file", () => {
  it("keeps Arabic readable in Excel and neutralises formulas in nicknames", () => {
    const csv = buildCsv([["الاسم", "النقاط"], ['=HYPERLINK("x")', 10]]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain(`"'=HYPERLINK(""x"")","10"`);
  });
});
