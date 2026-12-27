import { describe, expect, it } from "vitest";
import { scoreLesson } from "@/lib/lesson-scoring";

const pts = {
  correctFirstTry: 10,
  correctSecondTry: 5,
  speedBonus: 3,
  streakOf3Bonus: 5,
  lessonComplete: 50,
  dailyChallenge: 30,
};

describe("scoreLesson", () => {
  it("gives full marks and one streak bonus for 5 first-try answers", () => {
    const r = scoreLesson(
      [1, 2, 0, 3, 1],
      [
        { first: 1, second: null },
        { first: 2, second: null },
        { first: 0, second: null },
        { first: 3, second: null },
        { first: 1, second: null },
      ],
      pts,
    );
    expect(r).toEqual({ correct: 5, total: 5, percent: 100, points: 55 });
  });

  it("pays less for a second try and never subtracts for a wrong answer", () => {
    const r = scoreLesson(
      [1, 2],
      [
        { first: 0, second: 1 },
        { first: 0, second: 0 },
      ],
      pts,
    );
    expect(r).toEqual({ correct: 1, total: 2, percent: 50, points: 5 });
  });

  it("a wrong answer breaks the streak", () => {
    const r = scoreLesson(
      [0, 0, 0, 0],
      [
        { first: 0, second: null },
        { first: 0, second: null },
        { first: 1, second: 0 },
        { first: 0, second: null },
      ],
      pts,
    );
    expect(r.points).toBe(10 + 10 + 5 + 10);
  });

  it("missing attempts count as wrong", () => {
    expect(scoreLesson([1, 1], [], pts)).toEqual({ correct: 0, total: 2, percent: 0, points: 0 });
  });
});
