import { describe, expect, it } from "vitest";
import { getLevelInfo, isLessonUnlocked } from "@/lib/levels";

const levels = [
  { id: "tropo", name: "تروبوسفير", title: "", minPoints: 0 },
  { id: "strato", name: "ستراتوسفير", title: "", minPoints: 200 },
  { id: "exo", name: "إكسوسفير", title: "", minPoints: 2000 },
];

describe("levels", () => {
  it("starts in the troposphere and climbs with points", () => {
    expect(getLevelInfo(0, levels).current.id).toBe("tropo");
    expect(getLevelInfo(199, levels).current.id).toBe("tropo");
    expect(getLevelInfo(200, levels).current.id).toBe("strato");
    expect(getLevelInfo(5000, levels).current.id).toBe("exo");
    expect(getLevelInfo(5000, levels).next).toBeNull();
  });
  it("reports progress toward the next level", () => {
    const info = getLevelInfo(100, levels);
    expect(info.percent).toBe(50);
    expect(info.pointsToNext).toBe(100);
  });
});

describe("lesson unlocking", () => {
  const ids = ["l1", "l2", "l3"];
  it("opens only the first lesson for a new student", () => {
    expect(isLessonUnlocked(ids, "l1", {}, 70)).toBe(true);
    expect(isLessonUnlocked(ids, "l2", {}, 70)).toBe(false);
  });
  it("opens the next lesson at 70% in the previous one, not below", () => {
    expect(isLessonUnlocked(ids, "l2", { l1: 69 }, 70)).toBe(false);
    expect(isLessonUnlocked(ids, "l2", { l1: 70 }, 70)).toBe(true);
    expect(isLessonUnlocked(ids, "l3", { l1: 100 }, 70)).toBe(false);
  });
  it("lets the teacher open or lock a lesson for the class", () => {
    expect(isLessonUnlocked(ids, "l3", {}, 70, { l3: "open" })).toBe(true);
    expect(isLessonUnlocked(ids, "l1", {}, 70, { l1: "locked" })).toBe(false);
    expect(isLessonUnlocked(ids, "l2", { l1: 100 }, 70, { l2: "locked" })).toBe(false);
  });
});
