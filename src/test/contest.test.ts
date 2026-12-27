import { describe, expect, it } from "vitest";
import { allQuestions, isoWeekKey, seededPick } from "@/lib/contest";

describe("contest helpers", () => {
  it("flattens all 21 questions with unique ids", () => {
    expect(allQuestions).toHaveLength(21);
    expect(new Set(allQuestions.map((q) => q.id)).size).toBe(21);
  });
  it("picks the same questions for the same seed, different ones for another", () => {
    const a = seededPick("daily:2026-12-26", allQuestions, 3).map((q) => q.id);
    const b = seededPick("daily:2026-12-26", allQuestions, 3).map((q) => q.id);
    const c = seededPick("daily:2026-12-27", allQuestions, 3).map((q) => q.id);
    expect(a).toEqual(b);
    expect(a).toHaveLength(3);
    expect(c).not.toEqual(a);
  });
  it("computes ISO weeks", () => {
    expect(isoWeekKey("2026-12-26")).toBe("2026-W52");
    expect(isoWeekKey("2027-01-01")).toBe("2026-W53");
    expect(isoWeekKey("2026-01-01")).toBe("2026-W01");
  });
});
