import settings from "@/data/settings.json";

/** One question's attempts: the first pick, and the second pick if the first was wrong. */
export interface Attempt {
  first: number;
  second: number | null;
}

export interface LessonScore {
  correct: number;
  total: number;
  /** 0-100, counting a right answer on either try. */
  percent: number;
  /** Points for this run: 10 / 5 per right answer, plus a bonus for 3 first-try wins in a row. */
  points: number;
}

export function scoreLesson(
  answers: number[],
  attempts: Attempt[],
  pts: typeof settings.points = settings.points,
): LessonScore {
  let correct = 0;
  let points = 0;
  let run = 0;
  answers.forEach((answer, i) => {
    const attempt = attempts[i];
    if (attempt && attempt.first === answer) {
      correct += 1;
      points += pts.correctFirstTry;
      run += 1;
      if (run === 3) {
        points += pts.streakOf3Bonus;
        run = 0;
      }
      return;
    }
    run = 0;
    if (attempt && attempt.second !== null && attempt.second === answer) {
      correct += 1;
      points += pts.correctSecondTry;
    }
  });
  const total = answers.length;
  return { correct, total, percent: total > 0 ? Math.round((correct / total) * 100) : 0, points };
}
