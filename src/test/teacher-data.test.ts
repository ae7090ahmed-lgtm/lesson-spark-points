import { describe, expect, it } from "vitest";
import { buildCsv, reportRows, studentStats, withLessonRule } from "@/lib/teacher-data";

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

describe("class report rows", () => {
  it("has one row per student with each lesson's result", () => {
    const rows = reportRows(
      [
        {
          id: "1",
          nickname: "نجم",
          points: 250,
          streak_days: 3,
          hints: 0,
          lesson_progress: { l1: 80 },
          badges: [],
          last_seen_at: null,
        },
      ],
      [
        { id: "l1", title: "الأول" },
        { id: "l2", title: "التاني" },
      ],
    );
    expect(rows).toHaveLength(2);
    expect(rows[1]).toEqual(["نجم", 250, "ستراتوسفير", "1/2", "80%", "80%", "", 3, "لسه ما دخلش"]);
  });
});

describe("opening and locking lessons for a class", () => {
  it("sets a rule for one lesson and removes it when back to automatic", () => {
    const locked = withLessonRule({ l2: "open" }, "l3", "locked");
    expect(locked).toEqual({ l2: "open", l3: "locked" });
    expect(withLessonRule(locked, "l2", "auto")).toEqual({ l3: "locked" });
  });
});
